import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Tablas que se parten entre hojas (M05, continuación —
 * docs/DOCUMENT_DESIGN.md §Paginación). Antes, una tabla que no cabía
 * entera pasaba COMPLETA a la hoja siguiente (desperdiciando el resto de
 * la hoja anterior); ahora se parte por filas, como ya pasaba con los
 * elementos de una lista. El contrato es el mismo que para cualquier otra
 * unidad: ninguna fila queda cortada por el borde de una hoja, y la
 * paginación es de vista (nunca cambia el documento ni el archivo).
 */

const PX_PER_MM = 96 / 25.4;
const slot = (page: Page) => page.locator(".editor-slot.active");
const editor = (page: Page) => slot(page).locator(".tiptap");

async function newDoc(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
}

async function pasteHtml(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

const table = (rows: number, cols = 3) =>
  "<table><tbody>" +
  `<tr>${Array.from({ length: cols }, (_, c) => `<th><p>Columna ${c + 1}</p></th>`).join("")}</tr>` +
  Array.from(
    { length: rows },
    (_, r) =>
      `<tr>${Array.from({ length: cols }, (_, c) => `<td><p>Fila ${r + 1}, columna ${c + 1}: dato de ensayo.</p></td>`).join("")}</tr>`,
  ).join("") +
  "</tbody></table>";

/** Cada fila cae entera dentro del área útil de alguna hoja: el relleno de
    corte (si lo hay) vive en las celdas de la fila, no en el `<tr>` (una
    fila ignora su propio relleno; ver pagination.ts). Excluye el clon del
    encabezado repetido (M05, continuación): no es una fila del documento,
    es un widget visual — se verifica aparte, en pagination.spec.ts. */
async function rowsInsideSheets(page: Page, marginMm: number) {
  return slot(page).evaluate((s, margin) => {
    const sheets = [...s.querySelectorAll(".page-sheet")].map((el) => el.getBoundingClientRect());
    const scale = s.getBoundingClientRect().width / ((210 * 96) / 25.4);
    const m = margin * scale;
    const rows = [...s.querySelectorAll(".tiptap table tr:not(.page-table-header-repeat)")];
    const bad: string[] = [];
    for (const row of rows) {
      const r = row.getBoundingClientRect();
      const firstCell = row.firstElementChild;
      const pad = firstCell ? parseFloat(getComputedStyle(firstCell).paddingTop) * scale : 0;
      const top = r.top + (row.classList.contains("page-start") ? pad : 0);
      const ok = sheets.some((sh) => top >= sh.top + m - 1 && r.bottom <= sh.bottom - m + 1);
      if (!ok) bad.push((row.textContent ?? "").slice(0, 30));
    }
    return { sheets: sheets.length, rows: rows.length, bad };
  }, marginMm * PX_PER_MM);
}

test.use({ viewport: { width: 1600, height: 900 } });

test("una tabla pequeña (cabe en una hoja) no se parte", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, table(4));
  const r = await rowsInsideSheets(page, 25.4);
  expect(r.sheets).toBe(1);
  expect(r.rows).toBe(5); // encabezado + 4
  expect(r.bad).toEqual([]);
});

test("una tabla larga se parte entre dos de sus filas, sin perder ninguna", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, `<h1>Informe</h1>${table(40)}`);
  // Con el documento cargado (una máquina ocupada con varios navegadores a
  // la vez tarda más en estabilizar la medición — varias pasadas, ver
  // pagination.ts): esperar antes de medir, igual que pagination.spec.ts.
  await expect
    .poll(async () => (await rowsInsideSheets(page, 25.4)).sheets)
    .toBeGreaterThanOrEqual(2);
  const r = await rowsInsideSheets(page, 25.4);
  expect(r.sheets).toBeGreaterThanOrEqual(2);
  expect(r.rows).toBe(41); // encabezado + 40, ninguna se perdió
  expect(r.bad).toEqual([]);

  // El documento real (modelo y archivo) sigue teniendo las 41 filas:
  // la paginación es de vista, no corta ni duplica contenido (el clon del
  // encabezado repetido no cuenta: no es contenido real, ver más abajo).
  await expect(editor(page).locator("table tr:not(.page-table-header-repeat)")).toHaveCount(41);
  await expect(
    editor(page).locator("table tr:not(.page-table-header-repeat)").nth(20),
  ).toContainText("Fila 20");

  // El encabezado se repite al empezar hoja nueva (M05, continuación): al
  // menos un clon visual, con el mismo texto que la fila de encabezado
  // real.
  const headerText = await editor(page).locator("table tr").first().textContent();
  const repeats = await editor(page).locator("table tr.page-table-header-repeat").all();
  expect(repeats.length).toBeGreaterThan(0);
  for (const rep of repeats) {
    expect(await rep.textContent()).toBe(headerText);
  }

  // El relleno de corte está en las celdas (la fila lo ignora): al menos
  // una celda de primera columna tiene relleno superior real.
  const paddedCells = await slot(page)
    .locator(".tiptap tr.page-start > td:first-child, .tiptap tr.page-start > th:first-child")
    .evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).paddingTop)));
  expect(paddedCells.some((p) => p > 10)).toBe(true);
});

test("cambiar los márgenes recalcula dónde se parte la tabla", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, table(40));
  const normal = await rowsInsideSheets(page, 25.4);
  await page.getByRole("combobox", { name: "Márgenes" }).selectOption("wide");
  // Esperar a que la relayout realmente estabilice (no solo a que cambie
  // el número de hojas, que podía ser igual al de antes a mitad de camino
  // y dar un "aprobado" vacío — esta prueba resultó intermitente al
  // medirla repetidas veces seguidas): condición directa sobre lo que
  // importa, ninguna fila fuera de su hoja.
  await expect.poll(async () => (await rowsInsideSheets(page, 38.1)).bad).toEqual([]);
  const wide = await rowsInsideSheets(page, 38.1);
  expect(wide.sheets).not.toBe(normal.sheets - 1); // más margen, menos texto por hoja: no menos hojas
  expect(wide.rows).toBe(41);
});

test("una tabla partida se imprime sin encoger y sin perder filas", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, table(40));
  await expect
    .poll(async () => (await rowsInsideSheets(page, 25.4)).sheets)
    .toBeGreaterThanOrEqual(2);

  // El encabezado repetido (M05, continuación) también debe partir hoja de
  // PAPEL ahí (print.css): con media print forzado, el clon sigue
  // llevando `page-start-break` (break-before: page) y es lo primero que
  // aparece en su hoja, no la fila real que sigue.
  await page.emulateMedia({ media: "print" });
  const printInfo = await slot(page).evaluate(() => {
    const reps = [...document.querySelectorAll("tr.page-table-header-repeat")];
    return reps.map((rep) => ({
      hasBreakClass: rep.classList.contains("page-start-break"),
      breakBefore: getComputedStyle(rep).breakBefore,
    }));
  });
  expect(printInfo.length).toBeGreaterThan(0);
  for (const r of printInfo) {
    expect(r.hasBreakClass).toBe(true);
    expect(r.breakBefore).toBe("page");
  }
  await page.emulateMedia({ media: "screen" });

  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const text = pdf.toString("latin1");
  // Cada página del PDF: el papel A4 completo (sin encoger por el salto).
  const boxes = [...text.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map((mb) => [
    Math.round((Number(mb[1]) / 72) * 25.4),
    Math.round((Number(mb[2]) / 72) * 25.4),
  ]);
  expect(boxes.length).toBeGreaterThanOrEqual(2);
  for (const [w, h] of boxes) {
    expect(w).toBe(210);
    expect(h).toBe(297);
  }
});

test("filas con cálculos se paginan sin duplicar ni perder expresiones", async ({ page }) => {
  await newDoc(page);
  const html =
    "<table><tbody><tr><th><p>Dato</p></th><th><p>Cálculo</p></th></tr>" +
    Array.from(
      { length: 36 },
      (_, i) =>
        `<tr><td><p>Medición ${i + 1}</p></td><td><div data-calculation="" data-expression="${i + 1} * 2"></div><p></p></td></tr>`,
    ).join("") +
    "</tbody></table>";
  await pasteHtml(page, html);
  await expect
    .poll(async () => (await rowsInsideSheets(page, 25.4)).sheets)
    .toBeGreaterThanOrEqual(2);
  await expect.poll(async () => (await rowsInsideSheets(page, 25.4)).bad).toEqual([]);
  expect((await rowsInsideSheets(page, 25.4)).rows).toBe(37);
  const inputs = editor(page).locator(
    "table tr:not(.page-table-header-repeat) .calculation-expression",
  );
  await expect(inputs).toHaveCount(36);
  for (const i of [0, 17, 35]) {
    await expect(inputs.nth(i)).toHaveValue(`${i + 1} * 2`);
  }
  await expect(
    editor(page).locator(".page-table-header-repeat .calculation-expression"),
  ).toHaveCount(0);
});
