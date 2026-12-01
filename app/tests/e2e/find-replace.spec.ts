import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, ribbonCommandLocator } from "./ribbonTestUtils";

/**
 * Buscar/Reemplazar (ADR-0013) — barra flotante NO modal (Ctrl+F abre
 * solo Buscar, Ctrl+H también muestra Reemplazar), sin bloquear el
 * resto de la interfaz. Las coincidencias se calculan por bloque (ver
 * FindReplaceExtension.ts): dentro del MISMO párrafo, una coincidencia
 * puede cruzar una marca (negrita/cursiva), pero nunca cruza dos
 * párrafos distintos.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const findBar = (page: Page) => page.locator(".find-bar");
const searchInput = (page: Page) => findBar(page).getByPlaceholder(m_find);
const replaceInput = (page: Page) => findBar(page).getByPlaceholder(m_replace);
// Los placeholders reales son bilingües; la app corre en español en las
// pruebas (ver otros archivos de este directorio) — "Buscar"/"Reemplazar por".
const m_find = "Buscar";
const m_replace = "Reemplazar por";

test.use({ viewport: { width: 1600, height: 900 } });

test("Ctrl+F abre la barra y encuentra todas las coincidencias, resaltando la actual", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato perro gato pájaro gato");
  await page.keyboard.press("Control+f");
  await expect(findBar(page)).toBeVisible();
  await searchInput(page).fill("gato");
  await expect(editor(page).locator(".find-match")).toHaveCount(3);
  await expect(editor(page).locator(".find-match-current")).toHaveCount(1);
  await expect(findBar(page)).toContainText("1 de 3");
});

test("una coincidencia que cruza una marca de negrita se encuentra igual", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("hola ");
  await page.keyboard.press("Control+b");
  await page.keyboard.type("mun");
  await page.keyboard.press("Control+b");
  await page.keyboard.type("do");
  await page.keyboard.press("Control+f");
  await searchInput(page).fill("mundo");
  // Una sola coincidencia LÓGICA que cruza la marca de negrita se
  // renderiza como DOS fragmentos de decoración en el DOM (uno dentro
  // de <strong>, uno fuera — comportamiento normal de ProseMirror al
  // decorar un rango que cruza una marca), así que el conteo real a
  // verificar es el contador de la barra ("1 de 1"), no los elementos
  // `.find-match` del DOM.
  await expect(findBar(page)).toContainText("1 de 1");
});

test("Siguiente/Anterior navegan de forma cíclica", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato perro gato");
  await page.keyboard.press("Control+f");
  await searchInput(page).fill("gato");
  await expect(findBar(page)).toContainText("1 de 2");
  await findBar(page)
    .getByRole("button", { name: /siguiente/i })
    .click();
  await expect(findBar(page)).toContainText("2 de 2");
  await findBar(page)
    .getByRole("button", { name: /siguiente/i })
    .click();
  await expect(findBar(page)).toContainText("1 de 2");
  await findBar(page)
    .getByRole("button", { name: /anterior/i })
    .click();
  await expect(findBar(page)).toContainText("2 de 2");
});

test("Reemplazar cambia la coincidencia actual y avanza a la siguiente", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato perro gato");
  await page.keyboard.press("Control+h");
  await searchInput(page).fill("gato");
  await replaceInput(page).fill("perro");
  await findBar(page).getByRole("button", { name: "Reemplazar", exact: true }).click();
  await expect(editor(page)).toContainText("perro perro gato");
  await expect(editor(page).locator(".find-match")).toHaveCount(1);
});

test("Reemplazar todo cambia todas las coincidencias en un solo paso de deshacer", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato perro gato");
  await page.waitForTimeout(600);
  await page.keyboard.press("Control+h");
  await searchInput(page).fill("gato");
  await replaceInput(page).fill("perro");
  await findBar(page).getByRole("button", { name: "Reemplazar todo" }).click();
  await expect(editor(page)).toContainText("perro perro perro");
  await page.keyboard.press("Control+z");
  await expect(editor(page)).toContainText("gato perro gato");
});

test("busca dentro de una celda de tabla", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Tabla", "Insertar");
  await editor(page).locator("table td").first().click();
  await page.keyboard.type("buscame");
  await page.keyboard.press("Control+f");
  await searchInput(page).fill("buscame");
  await expect(editor(page).locator(".find-match")).toHaveCount(1);
});

test("no encuentra nada dentro de una ecuación ni rompe nada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Ecuación", "Insertar");
  await page.evaluate(() => {
    const mf = document.querySelector("math-field") as unknown as { value: string };
    mf.value = "zyx^2";
    document.querySelector("math-field")!.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await editor(page).click();
  await page.keyboard.press("Control+f");
  await searchInput(page).fill("zyx");
  await expect(editor(page).locator(".find-match")).toHaveCount(0);
  await expect(findBar(page)).toContainText("Sin resultados");
});

test("Escape cierra la barra, limpia el resaltado y devuelve el foco al documento", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato");
  await page.keyboard.press("Control+f");
  await searchInput(page).fill("gato");
  await expect(editor(page).locator(".find-match")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(findBar(page)).toBeHidden();
  await page.keyboard.type(" más texto");
  await expect(editor(page)).toContainText("gato más texto");
});

test("Escape cierra la barra incluso con el foco en un botón (justo tras Reemplazar todo)", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato");
  await page.keyboard.press("Control+h");
  await searchInput(page).fill("gato");
  await replaceInput(page).fill("perro");
  await findBar(page).getByRole("button", { name: "Reemplazar todo" }).click();
  await page.keyboard.press("Escape");
  await expect(findBar(page)).toBeHidden();
});

test("una coincidencia no cruza una ecuación en línea insertada en medio de una frase", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("valor ()");
  await page.keyboard.press("ArrowLeft");
  await clickRibbonCommand(page, "Ecuación", "Insertar");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+f");
  await searchInput(page).fill("()");
  await expect(findBar(page)).toContainText("Sin resultados");
  await expect(editor(page).locator(".find-match")).toHaveCount(0);
});

test("Reemplazar avanza a la siguiente coincidencia aunque el reemplazo siga coincidiendo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato perro gato");
  await page.keyboard.press("Control+h");
  await searchInput(page).fill("gato");
  await replaceInput(page).fill("Gato");
  const replaceBtn = findBar(page).getByRole("button", { name: "Reemplazar", exact: true });
  await replaceBtn.click();
  await replaceBtn.click();
  await expect(editor(page)).toContainText("Gato perro Gato");
});

test("ir a una coincidencia lejana desplaza la vista hasta ella", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  // `insertText` en vez de `type`: inserta cada línea de una vez (sin
  // despachar una tecla por carácter) — con `type`, escribir 60 líneas de
  // relleno carácter por carácter podía superar el timeout de 30s de la
  // prueba bajo carga (confirmado con `--repeat-each`, encontrado al traer
  // el trabajo de otra rama que amplió mucho la suite).
  for (let i = 0; i < 60; i++) {
    await page.keyboard.insertText("línea de relleno");
    await page.keyboard.press("Enter");
  }
  await page.keyboard.insertText("buscame aqui");
  const scrollContainer = page.locator(".app-shell-workspace");
  await scrollContainer.evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.keyboard.press("Control+f");
  await searchInput(page).fill("buscame");
  const match = editor(page).locator(".find-match-current");
  await expect(match).toBeVisible();
  const box = await match.boundingBox();
  const containerBox = await scrollContainer.boundingBox();
  expect(box).not.toBeNull();
  expect(containerBox).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(containerBox!.y);
  expect(box!.y).toBeLessThanOrEqual(containerBox!.y + containerBox!.height);
});

test("Escape que cierra la paleta de comandos no cierra también la barra de Buscar", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.press("Control+f");
  await expect(findBar(page)).toBeVisible();
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog");
  await expect(palette).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
  await expect(findBar(page)).toBeVisible();
});

test("Ctrl+F con la barra ya abierta vuelve a enfocar el campo de búsqueda", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato");
  await page.keyboard.press("Control+f");
  await expect(searchInput(page)).toBeFocused();
  await editor(page).click();
  await expect(searchInput(page)).not.toBeFocused();
  await page.keyboard.press("Control+f");
  await expect(searchInput(page)).toBeFocused();
});

test("cambiar de pestaña de documento actualiza la búsqueda al documento activo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato gato");
  await page.keyboard.press("Control+f");
  await searchInput(page).fill("gato");
  await expect(findBar(page)).toContainText("1 de 2");
  await page.locator(".document-tab").first().click();
  await expect(findBar(page)).toContainText("1 de 1");
  await expect(editor(page).locator(".find-match")).toHaveCount(1);
});

test("sin violaciones de axe con la barra de Buscar/Reemplazar abierta", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato perro gato");
  await page.keyboard.press("Control+h");
  await searchInput(page).fill("gato");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("sin documento abierto, el comando Buscar está deshabilitado", async ({ page }) => {
  await page.goto("/");
  await expect(await ribbonCommandLocator(page, "Buscar", "Edición")).toBeDisabled();
});

test("buscar tras una minúscula Unicode expandida no cambia caracteres vecinos", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.insertText("İ gato 🧪 gato");
  await page.keyboard.press("Control+h");
  await searchInput(page).fill("gato");
  await expect(findBar(page)).toContainText("1 de 2");
  await replaceInput(page).fill("perro");
  await findBar(page).getByRole("button", { name: "Reemplazar todo" }).click();
  await expect(editor(page).locator("p").first()).toHaveText("İ perro 🧪 perro");
});

test("una búsqueda parcial de una minúscula expandida no parte el carácter", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.insertText("İ i");
  await page.keyboard.press("Control+h");
  await searchInput(page).fill("i");
  await expect(findBar(page)).toContainText("1 de 1");
  await replaceInput(page).fill("x");
  await findBar(page).getByRole("button", { name: "Reemplazar todo" }).click();
  await expect(editor(page).locator("p").first()).toHaveText("İ x");
});

for (const command of ["Reemplazar", "Reemplazar todo"]) {
  test(`${command} con texto vacío conserva el párrafo`, async ({ page }) => {
    await page.goto("/");
    await newDocument(page);
    await editor(page).click();
    await page.keyboard.type("antes");
    await page.keyboard.press("Enter");
    await page.keyboard.type("borrar");
    await page.keyboard.press("Enter");
    await page.keyboard.type("después");
    await page.keyboard.press("Control+h");
    await searchInput(page).fill("borrar");
    await replaceInput(page).fill("");
    await findBar(page).getByRole("button", { name: command, exact: true }).click();
    const paragraphs = editor(page).locator("p");
    await expect(paragraphs).toHaveCount(3);
    await expect(paragraphs.nth(0)).toHaveText("antes");
    await expect(paragraphs.nth(1)).toHaveText("");
    await expect(paragraphs.nth(2)).toHaveText("después");
  });
}
