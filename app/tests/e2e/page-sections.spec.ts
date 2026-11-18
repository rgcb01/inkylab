import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Páginas conceptuales con formato propio y orientación (ADR-0008, esquema
 * 3). Una marca «Página nueva» empieza hoja nueva; lo que sigue hasta la
 * siguiente marca es una página que puede fijar tamaño, márgenes y
 * orientación (Inspector › Esta página); lo demás lo hereda del documento.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const slot = (page: Page) => page.locator(".editor-slot.active");
const editor = (page: Page) => slot(page).locator(".tiptap");
const sheets = (page: Page) => slot(page).locator(".page-sheet");
const sheetSize = (page: Page, i: number) =>
  sheets(page)
    .nth(i)
    .evaluate((el) => [
      Number(el.getAttribute("data-sheet-width")),
      Number(el.getAttribute("data-sheet-height")),
    ]);
const indicator = (page: Page) => page.getByTestId("page-indicator");
const thisPage = (page: Page) => page.getByRole("button", { name: "Esta página" });

async function docWithNewPage(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await page.keyboard.type("Portada");
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Página nueva", exact: true })
    .click();
  await page.keyboard.type("Diagrama apaisado");
}

test("Página nueva empieza hoja nueva y hereda el formato del documento", async ({ page }) => {
  await docWithNewPage(page);
  await expect(editor(page).locator(".page-start-marker")).toHaveText("Página nueva");
  await expect(sheets(page)).toHaveCount(2);
  await expect(indicator(page)).toHaveText("Página 2 de 2");
  expect(await sheetSize(page, 0)).toEqual([210, 297]);
  expect(await sheetSize(page, 1)).toEqual([210, 297]);
  // El texto de la página nueva está en la segunda hoja.
  const [textTop, sheetTop] = await slot(page).evaluate((s) => [
    [...s.querySelectorAll(".tiptap > p")].at(-1)!.getBoundingClientRect().top,
    s.querySelectorAll(".page-sheet")[1].getBoundingClientRect().top,
  ]);
  expect(textTop).toBeGreaterThan(sheetTop);
  // La marca tiene identidad propia en el HTML del documento.
  const html = await editor(page).evaluate((el) => el.innerHTML);
  expect(html).toMatch(/data-page-start/);
  expect(html).toMatch(/data-page-id="[0-9a-f-]{36}"/);
});

test("Esta página: horizontal solo para esa página; el texto usa su ancho", async ({ page }) => {
  await docWithNewPage(page);
  await expect(thisPage(page)).toBeVisible();
  const select = page.locator("#inspector-this-page-orientation");
  await expect(select).toHaveValue("");
  await expect(select.locator("option").first()).toHaveText("Como el documento (Vertical)");
  await select.selectOption("landscape");

  await expect(editor(page).locator(".page-start-marker")).toHaveText("Página nueva · Horizontal");
  await expect.poll(() => sheetSize(page, 1)).toEqual([297, 210]);
  expect(await sheetSize(page, 0)).toEqual([210, 297]);
  // Ancho del texto: hoja horizontal menos sus márgenes (25.4 mm).
  const mm = 96 / 25.4;
  const widths = await slot(page).evaluate((s) =>
    [...s.querySelectorAll(".tiptap > p")].map((p) => p.getBoundingClientRect().width),
  );
  expect(Math.abs(widths[0] - (210 - 50.8) * mm)).toBeLessThan(2);
  expect(Math.abs(widths[1] - (297 - 50.8) * mm)).toBeLessThan(2);

  // En la primera página no hay «Esta página».
  await editor(page).locator("p").first().click();
  await expect(thisPage(page)).toHaveCount(0);

  // Deshacer devuelve el formato heredado.
  await editor(page).locator("p").last().click();
  await page.keyboard.press("Control+z");
  await expect.poll(() => sheetSize(page, 1)).toEqual([210, 297]);
});

test("Una página horizontal larga ocupa varias hojas horizontales", async ({ page }) => {
  await docWithNewPage(page);
  await page.locator("#inspector-this-page-orientation").selectOption("landscape");
  await editor(page).locator("p").last().click();
  for (let i = 0; i < 18; i++) {
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type(`Fila ${i + 1} de datos del ensayo de tracción`);
  }
  await expect.poll(() => sheets(page).count()).toBeGreaterThanOrEqual(3);
  const n = await sheets(page).count();
  for (let i = 1; i < n; i++) expect(await sheetSize(page, i)).toEqual([297, 210]);
});

test("Orientación del documento desde Disposición", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Orientación", exact: true })
    .click();
  await page.getByRole("menuitemcheckbox", { name: "Orientación: Horizontal" }).click();
  await expect.poll(() => sheetSize(page, 0)).toEqual([297, 210]);
  await expect(page.locator("#inspector-orientation")).toHaveValue("landscape");
  await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");
});

test("pegar dos marcas con el mismo id les da identidades distintas", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const id = "11111111-2222-3333-4444-555555555555";
  const html =
    `<p>Uno</p><div data-page-start data-page-id="${id}" data-page-orientation="landscape"></div>` +
    `<p>Dos</p><div data-page-start data-page-id="${id}"></div><p>Tres</p>`;
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
  await expect(editor(page).locator(".page-start-marker")).toHaveCount(2);
  const ids = await editor(page)
    .locator(".page-start-marker")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-page-id")));
  expect(new Set(ids).size).toBe(2);
  expect(ids).toContain(id);
  await expect(sheets(page)).toHaveCount(3);
  expect(await sheetSize(page, 1)).toEqual([297, 210]);
  expect(await sheetSize(page, 2)).toEqual([210, 297]);
});

type PdfPage = { paperMm: number[]; scale: number; texts: number[][] };

/**
 * Lee de un PDF de Chromium, página a página: el papel (mm), la escala de
 * px CSS a puntos (0.75 = 1:1, sin encoger) y dónde empieza cada texto (px).
 * Se descomprime en el navegador (DecompressionStream): sin dependencias.
 */
function readPdf(page: Page, pdfBase64: string): Promise<PdfPage[]> {
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    let src = "";
    for (let i = 0; i < bytes.length; i += 8192)
      src += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const objs = new Map<number, { body: string; at: number }>();
    for (const mt of src.matchAll(/(\d+) 0 obj([\s\S]*?)endobj/g))
      objs.set(Number(mt[1]), { body: mt[2], at: mt.index! + mt[0].indexOf(mt[2]) });
    const inflate = async (n: number) => {
      const { body, at } = objs.get(n)!;
      let start = body.indexOf("stream") + 6;
      while (body[start] === "\r" || body[start] === "\n") start++;
      // El fin de línea antes de `endstream` no es parte de los datos (un
      // DecompressionStream lo rechaza como basura tras el final).
      let end = body.lastIndexOf("endstream");
      while (body[end - 1] === "\r" || body[end - 1] === "\n") end--;
      const raw = bytes.subarray(at + start, at + end);
      const out = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate"));
      return new TextDecoder("latin1").decode(await new Response(out).arrayBuffer());
    };
    const pages: { paperMm: number[]; scale: number; texts: number[][] }[] = [];
    for (const [, { body }] of [...objs].sort((x, y) => x[0] - y[0])) {
      if (!/\/Type\s*\/Page\b/.test(body)) continue;
      const mb = body.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/)!;
      const c = await inflate(Number(body.match(/\/Contents\s+(\d+) 0 R/)![1]));
      const cms = [...c.matchAll(/([-\d.]+) [-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ cm/g)];
      pages.push({
        paperMm: [Number(mb[1]), Number(mb[2])].map((pt) => Math.round((pt / 72) * 25.4)),
        scale: Number(cms[0][1]) * Number(cms[1][1]),
        texts: [...c.matchAll(/[-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm/g)].map(
          (t) => [Number(t[1]), Number(t[2])],
        ),
      });
    }
    return pages;
  }, pdfBase64);
}

test("PDF: cada página en su papel, sin encoger, con su pie en su sitio", async ({ page }) => {
  await docWithNewPage(page);
  await page.locator("#inspector-this-page-orientation").selectOption("landscape");
  await expect.poll(() => sheetSize(page, 1)).toEqual([297, 210]);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Pie de página", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Pie de página, derecha" }).fill("Hoja {página}");
  // Regla @page con nombre para la sección y `page` en sus nodos.
  await expect
    .poll(() => page.evaluate(() => document.getElementById("page-rule")?.textContent ?? ""))
    .toMatch(/@page ink-sec-1 \{ size: 297\.00mm 210\.00mm/);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const pages = await readPdf(page, pdf.toString("base64"));
  expect(pages.map((p) => p.paperMm)).toEqual([
    [210, 297],
    [297, 210],
  ]);
  // 1:1 en las dos: una hoja más ancha no hace encoger el documento.
  for (const p of pages) expect(p.scale).toBeCloseTo(0.75, 3);
  const mm = 96 / 25.4;
  // Texto al margen izquierdo (25.4 mm) y pie derecho cerca del borde
  // derecho de SU papel (no del vertical).
  for (const [i, p] of pages.entries()) {
    const xs = p.texts.map((t) => t[0] / mm);
    expect(Math.min(...xs)).toBeCloseTo(25.4, 0);
    const paperWidth = p.paperMm[0];
    expect(Math.max(...xs), `pie de la hoja ${i + 1}`).toBeGreaterThan(paperWidth - 60);
    expect(Math.max(...xs)).toBeLessThan(paperWidth - 25.4);
  }
});
