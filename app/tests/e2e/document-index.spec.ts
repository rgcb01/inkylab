import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Índices automáticos (ADR-0019): Contenido, Índice de figuras e Índice
 * de tablas, con número de hoja, que se rehacen solos y llevan a su lugar.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const slot = (page: Page) => page.locator(".editor-slot.active");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const entries = (page: Page, n = 0) =>
  editor(page).locator(".document-index").nth(n).locator(".document-index-link");
/** Lo que se ve de cada entrada: número, texto y hoja, separados por "|". */
const shown = (page: Page, n = 0) =>
  entries(page, n).evaluateAll((els) =>
    els.map((el) =>
      [".document-index-label", ".document-index-text", ".document-index-page"]
        .map((c) => el.querySelector(c)?.textContent ?? "")
        .join("|"),
    ),
  );

async function insert(page: Page, name: string) {
  // Referencias cruzadas e índices viven en Referencias (ADR-0020).
  const tab = ["Referencia cruzada", "Índices"].includes(name) ? "Referencias" : "Insertar";
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name, exact: true }).click();
}

async function insertIndex(page: Page, name: string) {
  await insert(page, "Índices");
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function toEnd(page: Page) {
  await editor(page).locator(":scope > p").last().click();
  await page.keyboard.press("End");
}

async function chapter(page: Page, title: string) {
  await toEnd(page);
  await insert(page, "Capítulo nuevo");
  await editor(page).locator(".chapter-title-input").last().fill(title);
}

async function heading(page: Page, text: string) {
  await toEnd(page);
  await page.keyboard.press("Control+Alt+1");
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
  await page.keyboard.type("Texto.");
}

test("Contenido lista capítulos y títulos con su hoja y se rehace solo", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertIndex(page, "Contenido");
  const index = editor(page).locator(".document-index");
  await expect(index.locator(".document-index-title")).toHaveText("Contenido");
  await expect(index.locator(".document-index-empty")).toBeVisible();

  await chapter(page, "Primera ley");
  await heading(page, "Sistemas cerrados");
  await chapter(page, "Segunda ley");
  await heading(page, "Ciclo de Carnot");
  await expect
    .poll(() => shown(page))
    .toEqual(["1|Primera ley|2", "|Sistemas cerrados|2", "2|Segunda ley|3", "|Ciclo de Carnot|3"]);
  await expect(index.locator(".document-index-empty")).toBeHidden();

  // Renombrar un capítulo se ve en el índice.
  await editor(page).locator(".chapter-title-input").first().fill("La primera ley");
  await expect.poll(async () => (await shown(page))[0]).toBe("1|La primera ley|2");

  // Clic en una entrada: el cursor va a ese título.
  await entries(page).filter({ hasText: "Ciclo de Carnot" }).click();
  await page.keyboard.type("¡");
  await expect(editor(page).locator("h1").last()).toHaveText("¡Ciclo de Carnot");
});

test("los índices de figuras y tablas listan lo numerado", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertIndex(page, "Índice de figuras");
  await toEnd(page);
  await insertIndex(page, "Índice de tablas");
  await expect(editor(page).locator(".document-index-empty")).toHaveText([
    "Sin figuras con pie todavía.",
    "Sin tablas con título todavía.",
  ]);

  await toEnd(page);
  await insert(page, "Diagrama");
  await inspector(page).locator("#inspector-number-caption").fill("Ciclo de Carnot");
  await toEnd(page);
  await insert(page, "Diagrama"); // sin pie: no entra
  await toEnd(page);
  await insert(page, "Tabla");
  await inspector(page).locator("#inspector-number-caption").fill("Propiedades del agua");
  await expect.poll(() => shown(page, 0)).toEqual(["Figura 1|Ciclo de Carnot|1"]);
  await expect.poll(() => shown(page, 1)).toEqual(["Tabla 1|Propiedades del agua|2"]);
  // La tabla cae en la segunda hoja (los dos diagramas llenan la primera).
  const sheet2 = await slot(page)
    .locator(".page-sheet")
    .nth(1)
    .evaluate((el) => el.getBoundingClientRect().top);
  const table = await editor(page).locator("table").boundingBox();
  expect(table!.y).toBeGreaterThan(sheet2);
  // Para el lector de pantalla, la hoja se nombra.
  await expect(entries(page, 0)).toHaveAccessibleName("Figura 1 Ciclo de Carnot , página 1");
});

test("la raya de un capítulo empieza con él en su hoja nueva", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Portada");
  await insert(page, "Capítulo nuevo");
  await expect(slot(page).locator(".page-sheet")).toHaveCount(2);
  const sheet2 = await slot(page)
    .locator(".page-sheet")
    .nth(1)
    .evaluate((s) => s.getBoundingClientRect().top);
  const rule = await editor(page)
    .locator(".chapter-start-marker")
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.top + parseFloat(getComputedStyle(el).paddingTop);
    });
  expect(rule).toBeGreaterThan(sheet2);
});

test("un índice pasa axe", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertIndex(page, "Contenido");
  await chapter(page, "Uno");
  await expect(entries(page)).toHaveCount(1);
  const results = await new AxeBuilder({ page }).include(".document-index").analyze();
  expect(results.violations).toEqual([]);
});
