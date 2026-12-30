import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Cajas de libro (ADR-0018): Ejemplo (numerado por capítulo, con título y
 * citable) y Problemas (lista numerada 3.1, 3.2…).
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const boxes = (page: Page) => editor(page).locator(".textbook-box");
const pseudo = (page: Page, selector: string, which: "::before" | "::after", n = 0) =>
  editor(page)
    .locator(selector)
    .nth(n)
    .evaluate((el, p) => getComputedStyle(el, p).content, which);

const BOXES = [
  "Ejemplo",
  "Problemas",
  "Definición",
  "Teorema",
  "Nota",
  "Advertencia",
  "Objetivos",
  "Resumen",
];

async function insert(page: Page, name: string) {
  // Referencias cruzadas e índices viven en Referencias (ADR-0020).
  const tab = ["Referencia cruzada", "Índices"].includes(name) ? "Referencias" : "Insertar";
  await page.getByRole("tab", { name: tab, exact: true }).click();
  if (BOXES.includes(name)) {
    // Las cuatro cajas van en el menú «Caja» (ADR-0026).
    await page.getByRole("tabpanel").getByRole("button", { name: "Caja", exact: true }).click();
    await page.getByRole("menuitem", { name, exact: true }).click();
    // Al cerrar el menú, el foco vuelve al editor en otra tarea: escribir
    // antes perdía las primeras letras. Se espera el cursor en la caja.
    await expect
      .poll(() =>
        editor(page).evaluate((root) => {
          const node = document.getSelection()?.anchorNode;
          const el = node instanceof Element ? node : node?.parentElement;
          return document.activeElement === root && !!el?.closest(".textbook-box");
        }),
      )
      .toBe(true);
    return;
  }
  await page.getByRole("tabpanel").getByRole("button", { name, exact: true }).click();
}

async function toEnd(page: Page) {
  await editor(page).locator(":scope > p").last().click();
  await page.keyboard.press("End");
}

test("Ejemplo trae enunciado y Solución, y se numera por capítulo", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insert(page, "Ejemplo");
  await expect(boxes(page)).toHaveCount(1);
  await expect(boxes(page)).toHaveAttribute("data-textbook-box", "example");
  await expect(boxes(page).locator("p strong")).toHaveText("Solución");
  // El cursor queda en el enunciado.
  await page.keyboard.type("Calcule el trabajo.");
  await expect(boxes(page).locator("p").first()).toHaveText("Calcule el trabajo.");
  expect(await pseudo(page, ".textbook-box", "::before")).toBe('"Ejemplo 1"');

  await inspector(page).locator("#inspector-box-title").fill("Expansión isotérmica");
  await expect(boxes(page)).toHaveAttribute("data-box-title", "Expansión isotérmica");
  expect(await pseudo(page, ".textbook-box", "::before")).toBe('"Ejemplo 1  Expansión isotérmica"');

  // Con capítulos: lo de adentro de un capítulo es "Ejemplo 1.1".
  await toEnd(page);
  await insert(page, "Capítulo nuevo");
  await toEnd(page);
  await insert(page, "Ejemplo");
  await page.waitForTimeout(300);
  expect(await pseudo(page, ".textbook-box", "::before", 1)).toBe('"Ejemplo 1.1"');
  await expect(inspector(page).getByText("Caja: Ejemplo 1.1")).toBeVisible();
});

test("Problemas numera cada problema con su capítulo", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insert(page, "Capítulo nuevo");
  await insert(page, "Capítulo nuevo");
  await toEnd(page);
  await insert(page, "Problemas");
  await page.keyboard.type("Primero");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Segundo");
  const items = boxes(page).locator(":scope > ol > li");
  await expect(items).toHaveCount(2);
  expect(await pseudo(page, ".textbook-box", "::before")).toBe('"Problemas"');
  // El número lo pone problems.ts (ADR-0045): capítulo y lugar.
  expect(await pseudo(page, ".textbook-box > ol > li", "::before", 0)).toBe('"2.1"');
  expect(await pseudo(page, ".textbook-box > ol > li", "::before", 1)).toBe('"2.2"');
});

test("una caja no va dentro de otra; Quitar la caja deja lo escrito", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insert(page, "Ejemplo");
  await page.keyboard.type("Enunciado");
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  // Dentro de una caja no va otra: el menú «Caja» entero se desactiva.
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Caja", exact: true }),
  ).toBeDisabled();

  await page.waitForTimeout(600);
  await inspector(page).getByRole("button", { name: "Quitar la caja" }).click();
  await expect(boxes(page)).toHaveCount(0);
  await expect(editor(page).locator(":scope > p").first()).toHaveText("Enunciado");
  await expect(editor(page).locator(":scope > p strong")).toHaveText("Solución");

  // Deshacer la devuelve, con todo adentro.
  await editor(page).locator(":scope > p").first().click();
  await page.keyboard.press("Control+z");
  await expect(boxes(page)).toHaveCount(1);
  await expect(boxes(page).locator("p").first()).toHaveText("Enunciado");
});

test("con varios párrafos seleccionados, la caja los envuelve", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Uno");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Dos");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Fuera");
  await editor(page).locator("p").first().click();
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+End");
  await insert(page, "Ejemplo");
  await expect(boxes(page).locator("p")).toHaveText(["Uno", "Dos"]);
  await expect(editor(page).locator(":scope > p")).toHaveText(["Fuera"]);
});

test("un Ejemplo se cita con referencia cruzada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insert(page, "Ejemplo");
  await inspector(page).locator("#inspector-box-title").fill("Gas ideal");
  await page.waitForTimeout(600);
  await toEnd(page);
  await page.keyboard.type("Como en el ");
  await insert(page, "Referencia cruzada");
  const dialog = page.getByRole("dialog", { name: "Referencia cruzada" });
  await expect(dialog.getByLabel("Referirse a").locator("option")).toHaveText([
    "Ejemplo 1: Gas ideal",
  ]);
  await dialog.getByRole("button", { name: "Insertar", exact: true }).click();
  await expect.poll(() => pseudo(page, "span.xref", "::before")).toBe('"Ejemplo 1"');
});

test("una caja larga sigue en la hoja siguiente con su encabezado arriba", async ({ page }) => {
  // Escribe una caja de más de una hoja, tecla por tecla: tarda de 20 a
  // 30 s según la máquina (medido antes y después de ADR-0021), al borde
  // del límite por defecto.
  test.setTimeout(60_000);
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  for (let i = 0; i < 14; i++) {
    await page.keyboard.type(`Párrafo ${i}`);
    await page.keyboard.press("Enter");
  }
  await insert(page, "Problemas");
  for (let i = 1; i <= 24; i++) {
    await page.keyboard.type(`Problema ${i} con un enunciado de una línea.`);
    if (i < 24) await page.keyboard.press("Enter");
  }
  const slot = page.locator(".editor-slot.active");
  await expect(slot.locator(".page-sheet")).toHaveCount(2);
  const sheets = await slot
    .locator(".page-sheet")
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  const tops = await boxes(page).evaluate((box) => ({
    box: box.getBoundingClientRect().top,
    first: box.querySelector("li")!.getBoundingClientRect().top,
    last: [...box.querySelectorAll("li")].pop()!.getBoundingClientRect().top,
  }));
  // Empieza en la primera hoja (no saltó entera), con su encabezado y el
  // primer problema juntos, y termina en la segunda.
  expect(tops.box).toBeLessThan(sheets[1]);
  expect(tops.first).toBeLessThan(sheets[1]);
  expect(tops.last).toBeGreaterThan(sheets[1]);
});

test("la sección Caja del Inspector pasa axe", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insert(page, "Ejemplo");
  await expect(inspector(page).getByText("Caja: Ejemplo 1")).toBeVisible();
  const results = await new AxeBuilder({ page }).include(".inspector").analyze();
  expect(results.violations).toEqual([]);
});

test("Definición y Teorema: numerados por capítulo, cada uno con su contador, y citables", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insert(page, "Definición");
  await page.keyboard.type("Entalpía: h = u + Pv.");
  await expect(boxes(page)).toHaveCount(1);
  expect(await pseudo(page, ".textbook-box-definition", "::before")).toBe('"Definición 1"');
  // Título en el Inspector: va entre paréntesis en el encabezado.
  await inspector(page).locator("#inspector-box-title").fill("entalpía");
  await expect
    .poll(() => pseudo(page, ".textbook-box-definition", "::before"))
    .toBe('"Definición 1  (entalpía)"');
  await page.waitForTimeout(600);

  // Un teorema después: su propio contador (1, no 2) y en cursiva.
  await toEnd(page);
  await insert(page, "Teorema");
  await page.keyboard.type("La energía se conserva.");
  await expect(editor(page).locator(".textbook-box-theorem")).toHaveCount(1);
  expect(await pseudo(page, ".textbook-box-theorem", "::before")).toBe('"Teorema 1"');
  await expect(editor(page).locator(".textbook-box-theorem > p").first()).toHaveCSS(
    "font-style",
    "italic",
  );
  await expect(editor(page).locator(".textbook-box-definition > p").first()).toHaveCSS(
    "font-style",
    "normal",
  );
  await page.waitForTimeout(600);

  // Se citan con su nombre.
  await toEnd(page);
  await page.keyboard.type("Por el ");
  await insert(page, "Referencia cruzada");
  const dialog = page.getByRole("dialog", { name: "Referencia cruzada" });
  const target = dialog.getByLabel("Referirse a");
  await expect(target.locator("option")).toHaveText(["Definición 1: entalpía", "Teorema 1: "]);
  await target.selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Insertar", exact: true }).click();
  await expect.poll(() => pseudo(page, "span.xref", "::before")).toBe('"Teorema 1"');
});

test("Nota, Advertencia, Objetivos y Resumen: sin número, con su encabezado y su título", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  // Con un capítulo, para comprobar que ninguna toma número.
  await insert(page, "Capítulo nuevo");
  await toEnd(page);
  await insert(page, "Objetivos");
  await expect(boxes(page)).toHaveAttribute("data-textbook-box", "objectives");
  // Trae una lista de viñetas con el cursor en su primer renglón.
  await page.keyboard.type("Aplicar la primera ley.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Calcular el trabajo de frontera.");
  await expect(boxes(page).locator("ul > li")).toHaveCount(2);
  expect(await pseudo(page, ".textbook-box", "::before")).toBe('"Objetivos"');

  await toEnd(page);
  await insert(page, "Nota");
  await page.keyboard.type("El calor no es una propiedad.");
  await expect(boxes(page).nth(1).locator(":scope > p")).toHaveText(
    "El calor no es una propiedad.",
  );
  await inspector(page).locator("#inspector-box-title").fill("Calor y trabajo");
  expect(await pseudo(page, ".textbook-box", "::before", 1)).toBe('"Nota  Calor y trabajo"');
  await expect(inspector(page).getByText("Caja: Nota")).toBeVisible();
  await expect(
    inspector(page).getByText("El encabezado (Nota, Advertencia…) lo pone la caja"),
  ).toBeVisible();

  await toEnd(page);
  await insert(page, "Advertencia");
  expect(await pseudo(page, ".textbook-box", "::before", 2)).toBe('"⚠ Advertencia"');
  // Ámbar: encabezado y rayas, distinto del azul de las demás cajas.
  const color = await editor(page)
    .locator(".textbook-box-warning")
    .evaluate((el) => getComputedStyle(el, "::before").color);
  expect(color).toBe("rgb(138, 69, 16)");

  await toEnd(page);
  await insert(page, "Resumen");
  await expect(boxes(page).nth(3)).toHaveAttribute("data-textbook-box", "summary");
  await expect(boxes(page).nth(3).locator("ul > li")).toHaveCount(1);
  expect(await pseudo(page, ".textbook-box", "::before", 3)).toBe('"Resumen"');

  // Un Ejemplo después sigue siendo el 1.1: estas cajas no cuentan.
  await toEnd(page);
  await insert(page, "Ejemplo");
  await page.waitForTimeout(300);
  expect(await pseudo(page, ".textbook-box", "::before", 4)).toBe('"Ejemplo 1.1"');
  // Una no va dentro de otra.
  await boxes(page).nth(1).locator("p").first().click();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Caja", exact: true }),
  ).toBeDisabled();
});
