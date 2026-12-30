import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clickRibbonCommand, newDocument } from "./ribbonTestUtils";

/**
 * Exportar a HTML (ADR-0084): Archivo › Exportar a HTML da un solo
 * `.html` con el índice, las ecuaciones en MathML, los diagramas en SVG y
 * las referencias como vínculos. Aquí se guarda, se lee y se abre.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const dir = mkdtempSync(join(tmpdir(), "ink-html-"));

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

async function exportHtml(page: Page): Promise<{ path: string; html: string }> {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: "Exportar a HTML", exact: true }).click();
  const d = await download;
  expect(d.suggestedFilename()).toMatch(/\.html$/);
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  await expect(page.getByText(/exportado a HTML/)).toBeVisible();
  return { path, html: readFileSync(path, "utf8") };
}

const BOOK =
  `<div data-chapter-start data-chapter-title="Energía"></div>` +
  `<h1>Primera ley</h1>` +
  `<p>La <strong>entalpía</strong> es <em>función de estado</em>.` +
  `<sup data-footnote-id="n1"><span class="footnote-body">Ver Çengel.</span></sup></p>` +
  `<div data-math-block data-numbered="true" data-math-id="eq1" data-latex="\\dot{Q}-\\dot{W}=\\frac{dE}{dt}"></div>` +
  `<p>Por <span data-xref="eq1"></span>, con <span data-math-inline data-latex="h=u+pv"></span> <span data-cite="r1"></span>.</p>` +
  `<h2>Propiedades</h2>` +
  `<table data-caption="Propiedades" data-table-id="t1"><tr><th><p>T</p></th><th><p>p</p></th></tr><tr><td><p>100</p></td><td><p>101.3</p></td></tr></table>` +
  `<div data-textbook-box="theorem" data-box-title="de Carnot"><p>Ninguna máquina supera a la reversible.</p></div>` +
  `<div data-bibliography><p data-ref-id="r1">Çengel, Y. Termodinámica. 2015.</p></div>`;

test("exportar a HTML: índice, números, MathML, vínculos, notas y diagrama", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Ilustraciones");
  await page.keyboard.press("Escape");
  await editor(page).press("Control+End");
  await paste(page, BOOK);
  await page.waitForTimeout(800);

  const { path, html } = await exportHtml(page);
  // Sin restos del editor.
  expect(html).not.toContain("contenteditable");
  expect(html).not.toContain("math-field");
  // Ecuaciones en MathML, con su número.
  expect(html).toContain('<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">');
  // Diagrama en SVG dentro del archivo.
  expect(html).toMatch(
    /<div class="figure-canvas"><svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/,
  );

  // Se abre en el navegador, sin el editor.
  const book = await page.context().newPage();
  await book.goto(`file://${path}`);
  const main = book.locator("main");
  await expect(main.locator("h1.chapter")).toHaveText(/Capítulo 1\s*Energía/);
  await expect(main.locator("h1").nth(1)).toHaveText("Primera ley");
  await expect(main.locator(".equation .eq-number")).toHaveText("(1.1)");
  await expect(main.locator('a[href="#eq1"]')).toHaveText("(1.1)");
  await expect(main.locator("#eq1")).toHaveCount(1);
  await expect(main.locator("a.citation")).toHaveText("[1]");
  await expect(main.locator("a.citation")).toHaveAttribute("href", "#r1");
  await expect(main.locator("#r1")).toContainText("[1]");
  await expect(main.locator("figure.table figcaption")).toHaveText(/^Tabla 1\.1\.?\s+Propiedades$/);
  await expect(main.getByText("Tabla 1.1")).toHaveCount(1);
  await expect(main.locator("[data-textbook-box]")).toContainText("Teorema 1.1");
  // La nota al pie va al final, con vínculo de ida y vuelta.
  await expect(main.locator('sup a[href="#nota-1"]')).toHaveText("1");
  await expect(main.locator(".footnotes #nota-1")).toContainText("Ver Çengel.");
  // El índice lleva a cada título.
  const nav = book.getByRole("navigation", { name: "Contenido" });
  await expect(nav.getByRole("link")).toHaveText([
    /Energía/,
    /Primera ley/,
    /Propiedades/,
    /Referencias/,
  ]);
  if (process.env.OUT)
    await book.screenshot({ path: `${process.env.OUT}/html.png`, fullPage: true });
  await book.close();
});
