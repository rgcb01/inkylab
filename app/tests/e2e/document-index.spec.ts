import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { newDocument } from "./ribbonTestUtils";

/**
 * Índices automáticos (ADR-0019): Contenido, Índice de figuras e Índice
 * de tablas, con número de hoja, que se rehacen solos y llevan a su lugar.
 * Índice de ejemplos (ADR-0101): los ejemplos resueltos con su título.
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

/** Una caja de libro, del menú «Caja» (ADR-0026). */
async function insertBox(page: Page, name: string) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Caja", exact: true }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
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

test("el Índice de ejemplos lista los ejemplos con su título y su hoja", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertIndex(page, "Índice de ejemplos");
  const index = editor(page).locator('.document-index[data-document-index="examples"]');
  await expect(index.locator(".document-index-title")).toHaveText("Índice de ejemplos");
  await expect(index.locator(".document-index-empty")).toHaveText("Sin ejemplos todavía.");

  await chapter(page, "Primera ley");
  await toEnd(page);
  await insertBox(page, "Ejemplo");
  await inspector(page).locator("#inspector-box-title").fill("Expansión isotérmica");
  await toEnd(page);
  await insertBox(page, "Ejemplo"); // sin título: con su número solo
  // Una Definición no es un ejemplo.
  await toEnd(page);
  await insertBox(page, "Definición");
  await expect
    .poll(() => shown(page))
    .toEqual(["Ejemplo 1.1|Expansión isotérmica|2", "Ejemplo 1.2||2"]);
  await expect(index.locator(".document-index-empty")).toBeHidden();

  // Clic en una entrada: el cursor va a ese ejemplo (el Inspector muestra
  // su caja).
  await editor(page).locator(":scope > p").last().click();
  await entries(page).filter({ hasText: "Expansión isotérmica" }).click();
  await expect(inspector(page).locator("#inspector-box-title")).toHaveValue("Expansión isotérmica");
  expect((await new AxeBuilder({ page }).include(".document-index").analyze()).violations).toEqual(
    [],
  );

  // LaTeX: \listofexamples, y cada ejemplo se anota en el archivo .loe.
  const fileView = page.getByRole("dialog", { name: "Archivo" });
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView.getByRole("button", { name: "Exportar a LaTeX", exact: true }).click();
  const d = await download;
  const path = join(mkdtempSync(join(tmpdir(), "ink-examples-")), d.suggestedFilename());
  await d.saveAs(path);
  const tex = await (await JSZip.loadAsync(readFileSync(path))).file("main.tex")!.async("string");
  expect(tex).toContain("\\listofexamples");
  expect(tex).toContain(
    "\\newcommand\\listofexamples{\\chapter*{Índice de ejemplos}\\@starttoc{loe}}",
  );
  expect(tex).toContain(
    "\\addcontentsline{loe}{example}{\\protect\\numberline{\\theejemplo}Expansión isotérmica}",
  );
  // La Definición no se anota.
  expect(tex.match(/addcontentsline\{loe\}/g)).toHaveLength(2);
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

// ADR-0021: un índice más largo que una hoja sigue en la siguiente,
// partido entre dos entradas, con las entradas fuera del margen de abajo.
test("un índice largo sigue en la hoja siguiente", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertIndex(page, "Contenido");
  await toEnd(page);
  for (let i = 1; i <= 50; i++) {
    await page.keyboard.press("Control+Alt+1");
    await page.keyboard.type(`Título ${i}`);
    await page.keyboard.press("Enter");
  }
  await expect(entries(page)).toHaveCount(50);
  const index = editor(page).locator(".document-index");
  // Una entrada empieza hoja (y solo esa lleva el corte).
  await expect(index.locator("li.page-start-break")).toHaveCount(1);
  const layout = await slot(page).evaluate((root) => {
    const sheets = [...root.querySelectorAll<HTMLElement>(".page-sheet")].map((s) => {
      const r = s.getBoundingClientRect();
      const margin = parseFloat(getComputedStyle(s).getPropertyValue("--sheet-margin"));
      return { top: r.top, textBottom: r.bottom - margin, textTop: r.top + margin };
    });
    const items = [...root.querySelectorAll<HTMLElement>(".document-index-entry")].map((li) => {
      const r = li.getBoundingClientRect();
      const top = r.top + parseFloat(getComputedStyle(li).paddingTop);
      const sheet = sheets.findLastIndex((s) => s.top <= top + 1);
      return { top, bottom: r.bottom, sheet };
    });
    return { sheets, items };
  });
  const onSheet = (n: number) => layout.items.filter((it) => it.sheet === n);
  expect(onSheet(0).length).toBeGreaterThan(10);
  expect(onSheet(1).length).toBeGreaterThan(0);
  // Ninguna entrada en el margen de abajo de su hoja.
  for (const it of layout.items)
    expect(it.bottom).toBeLessThanOrEqual(layout.sheets[it.sheet].textBottom + 1);
  // La primera entrada de la hoja 2 empieza en su margen de arriba.
  const first2 = onSheet(1)[0];
  expect(Math.abs(first2.top - layout.sheets[1].textTop)).toBeLessThan(2);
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
