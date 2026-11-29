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
  await findBar(page).getByRole("button", { name: /siguiente/i }).click();
  await expect(findBar(page)).toContainText("2 de 2");
  await findBar(page).getByRole("button", { name: /siguiente/i }).click();
  await expect(findBar(page)).toContainText("1 de 2");
  await findBar(page).getByRole("button", { name: /anterior/i }).click();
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
