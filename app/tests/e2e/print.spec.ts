import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * M05 — impresión y PDF (docs/DOCUMENT_DESIGN.md §Impresión y PDF).
 * La hoja de estilos de impresión se comprueba emulando el medio `print` y
 * generando un PDF real con Chromium (`page.pdf`, mismo motor que
 * WebView2). La exportación con WebView2 (PrintToPdf) y la vista previa de
 * impresión se verifican en la app nativa (app/scripts/native-print-check.mjs).
 */

test.use({ viewport: { width: 1600, height: 900 } });

const PX_PER_MM = 96 / 25.4;
const A4_H = 297 * PX_PER_MM;
const slot = (page: Page) => page.locator(".editor-slot.active");

async function setup(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __calls: number }).__calls = 0;
    window.print = () => void (window as unknown as { __calls: number }).__calls++;
  });
  await page.goto("/");
  await newDocument(page);
  await expect(slot(page).locator(".tiptap")).toBeFocused();
}
const printCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __calls: number }).__calls);

async function threePages(page: Page) {
  const html = Array.from(
    { length: 70 },
    (_, i) => `<p>Párrafo ${i + 1}: medición de la constante de tiempo del circuito RC.</p>`,
  ).join("");
  await slot(page)
    .locator(".tiptap")
    .evaluate((el, h) => {
      const dt = new DataTransfer();
      dt.setData("text/html", h);
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
      );
    }, html);
  await expect(slot(page)).toHaveAttribute("data-pages", /^[3-9]$/);
}

test("en impresión las hojas van sin separación y cada corte es un salto de papel", async ({
  page,
}) => {
  await setup(page);
  await threePages(page);
  const pages = Number(await slot(page).getAttribute("data-pages"));
  await page.emulateMedia({ media: "print" });
  const tops = await slot(page)
    .locator(".page-sheet")
    .evaluateAll((els) => els.map((e) => (e as HTMLElement).offsetTop));
  expect(tops).toHaveLength(pages);
  // Chromium corta el papel en px enteros hacia arriba (1123 px por A4):
  // cada hoja va donde empieza su papel, sin derivar página a página.
  tops.forEach((t, i) => expect(t).toBe(i * Math.ceil(A4_H)));
  // Un corte real por hoja siguiente, con salto de papel y solo el margen.
  const breaks = slot(page).locator(".tiptap .page-start-break");
  await expect(breaks).toHaveCount(pages - 1);
  const css = await breaks.first().evaluate((e) => {
    const s = getComputedStyle(e);
    return { breakBefore: s.breakBefore, padding: parseFloat(s.paddingTop) };
  });
  expect(css.breakBefore).toBe("page");
  expect(css.padding).toBeCloseTo(25.4 * PX_PER_MM, 0);

  // De vuelta en pantalla: hojas separadas y los mismos cortes de antes
  // (la paginación no midió con estilos de impresión).
  await page.emulateMedia({ media: "screen" });
  await expect
    .poll(() =>
      slot(page)
        .locator(".page-sheet")
        .nth(1)
        .evaluate((e) => (e as HTMLElement).offsetTop),
    )
    .toBeCloseTo(A4_H + 16, 0);
  await expect(breaks).toHaveCount(pages - 1);
  expect(await slot(page).getAttribute("data-pages")).toBe(String(pages));
});

test("PDF real (Chromium): tantas páginas como hojas, del tamaño del papel", async ({ page }) => {
  await setup(page);
  await threePages(page);
  const pages = Number(await slot(page).getAttribute("data-pages"));
  await page.locator(".editor-slot.active .tiptap").evaluate((el) => (el as HTMLElement).blur());
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString(
    "latin1",
  );
  expect((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(pages);
  const box = pdf.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/)!;
  expect(Number(box[1])).toBeCloseTo(595.3, 0); // 210 mm en puntos
  expect(Number(box[2])).toBeCloseTo(841.9, 0); // 297 mm
});

test("la regla de papel sigue al formato del documento (Carta)", async ({ page }) => {
  await setup(page);
  await expect
    .poll(() => page.evaluate(() => document.getElementById("page-rule")?.textContent))
    .toMatch(/size: 210mm 297mm; margin: 0/);
  await page.getByRole("combobox", { name: "Tamaño de página" }).selectOption("letter");
  await expect
    .poll(() => page.evaluate(() => document.getElementById("page-rule")?.textContent))
    .toMatch(/size: 215\.9mm 279\.4mm; margin: 0/);
});

test("en el medio de impresión solo queda el documento, desde el borde del papel", async ({
  page,
}) => {
  await setup(page);
  await page.keyboard.type("Informe de laboratorio");
  await page.emulateMedia({ media: "print" });
  for (const sel of [".ribbon", ".status-bar", ".inspector", ".nav-pane", ".document-tabs-bar"])
    await expect(page.locator(sel).first()).toBeHidden();
  await expect(slot(page)).toBeVisible();
  const box = (await slot(page).boundingBox())!;
  expect(box.x).toBeCloseTo(0, 0);
  expect(box.y).toBeCloseTo(0, 0);
  expect(box.width).toBeCloseTo(210 * PX_PER_MM, 0); // sin zoom
  const sheet = slot(page).locator(".page-sheet").first();
  expect(await sheet.evaluate((e) => getComputedStyle(e).boxShadow)).toBe("none");
});

test("en impresión, el salto de página no muestra su rótulo pero conserva su alto", async ({
  page,
}) => {
  await setup(page);
  await page.keyboard.type("Uno");
  await page.keyboard.press("Control+Enter");
  const marker = slot(page).locator(".page-break");
  const h = (await marker.boundingBox())!.height;
  await page.emulateMedia({ media: "print" });
  expect(await marker.evaluate((e) => getComputedStyle(e).visibility)).toBe("hidden");
  expect((await marker.boundingBox())!.height).toBeCloseTo(h, 0);
});

test("Ctrl+P imprime; el documento no cambia", async ({ page }) => {
  await setup(page);
  await threePages(page);
  const html = await slot(page).locator(".tiptap").innerHTML();
  await page.keyboard.press("Control+p");
  await expect.poll(() => printCalls(page)).toBe(1);
  expect(await slot(page).locator(".tiptap").innerHTML()).toBe(html);
});

test("Archivo ofrece Imprimir y Exportar a PDF; fuera de escritorio el PDF dice por qué no", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const view = page.getByRole("dialog", { name: "Archivo" });
  const pdf = view.getByRole("button", { name: "Exportar a PDF", exact: true });
  await expect(pdf).toBeDisabled();
  await expect(pdf).toHaveAttribute("title", "Solo disponible en la aplicación de escritorio");
  await view.getByRole("button", { name: "Imprimir", exact: true }).click();
  await expect.poll(() => printCalls(page)).toBe(1);
});

test("sin documento, Ctrl+P no hace nada", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __calls: number }).__calls = 0;
    window.print = () => void (window as unknown as { __calls: number }).__calls++;
  });
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.keyboard.press("Control+p");
  await page.waitForTimeout(200);
  expect(await printCalls(page)).toBe(0);
});
