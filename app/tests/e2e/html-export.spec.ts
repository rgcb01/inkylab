import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import JSZip from "jszip";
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

test("exportar a ePub: un archivo por capítulo, índice, notas y vínculos entre archivos", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
  // Un diagrama antes del primer capítulo: va en `inicio.xhtml`, en SVG.
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Ilustraciones");
  await page.keyboard.press("Escape");
  await editor(page).press("Control+End");
  await paste(
    page,
    BOOK +
      `<div data-chapter-start data-chapter-title="Gases"></div><h1>Gas ideal</h1>` +
      `<p>Como en <span data-xref="eq1"></span>.</p>` +
      `<figure data-ink-figure><img data-ink-image src="${png}" alt="Pistón"><figcaption>Un pistón</figcaption></figure>`,
  );
  await page.waitForTimeout(800);

  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: "Exportar a ePub", exact: true }).click();
  const d = await download;
  expect(d.suggestedFilename()).toMatch(/\.epub$/);
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  const bytes = readFileSync(path);
  // `mimetype` primero y sin comprimir.
  expect(bytes.subarray(30, 38).toString()).toBe("mimetype");
  expect(bytes.subarray(38, 58).toString()).toBe("application/epub+zip");
  const zip = await JSZip.loadAsync(bytes);
  const read = (f: string) => zip.file(f)!.async("string");

  expect(await read("META-INF/container.xml")).toContain('full-path="OEBPS/content.opf"');
  const opf = await read("OEBPS/content.opf");
  expect(opf).toContain('properties="nav"');
  expect(opf).toMatch(/href="capitulo-1\.xhtml"[^>]*properties="mathml"/);
  expect(opf).toContain('media-type="image/png"');
  expect(opf.match(/<itemref /g)).toHaveLength(5); // portada, inicio, dos capítulos, notas
  // Portada (ADR-0086): la imagen que muestra la biblioteca del lector, en
  // 1600 × 2400, y su página, la primera.
  expect(opf).toContain(
    '<item id="cover-image" href="img/portada.png" media-type="image/png" properties="cover-image"/>',
  );
  expect(opf).toMatch(/<spine>\s*<itemref idref="cover"\/>/);
  const cover = await zip.file("OEBPS/img/portada.png")!.async("nodebuffer");
  expect(cover.subarray(1, 4).toString()).toBe("PNG");
  expect([cover.readUInt32BE(16), cover.readUInt32BE(20)]).toEqual([1600, 2400]);
  expect(await read("OEBPS/portada.xhtml")).toContain('epub:type="cover"');
  expect(opf).toMatch(/href="inicio\.xhtml"[^>]*properties="svg"/);

  const ch1 = await read("OEBPS/capitulo-1.xhtml");
  const ch2 = await read("OEBPS/capitulo-2.xhtml");
  expect(ch1).toContain('<html xmlns="http://www.w3.org/1999/xhtml"');
  expect(ch1).toContain("Primera ley");
  expect(ch1).not.toContain("Gas ideal");
  // La referencia del capítulo 2 a la ecuación del 1 va a su archivo.
  expect(ch2).toContain('href="capitulo-1.xhtml#eq1"');
  expect(ch1).toContain('href="notas.xhtml#nota-1"');
  expect(await read("OEBPS/notas.xhtml")).toContain('href="capitulo-1.xhtml#ref-nota-1"');
  expect(ch2).toMatch(/<img [^>]*src="img\/imagen-1\.png"/);
  expect(zip.file("OEBPS/img/imagen-1.png")).not.toBeNull();
  const nav = await read("OEBPS/nav.xhtml");
  expect(nav).toContain('epub:type="toc"');
  expect(nav).toContain('href="capitulo-2.xhtml#');
  expect(nav).toContain('<a epub:type="cover" href="portada.xhtml">');
  expect(nav).toMatch(/<a epub:type="bodymatter" href="[^"]+\.xhtml">/);

  // Cada capítulo es XHTML que el navegador abre como XML.
  const out = mkdtempSync(join(tmpdir(), "ink-epub-"));
  for (const name of Object.keys(zip.files)) {
    const f = zip.file(name);
    if (!f) continue;
    const target = join(out, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, await f.async("nodebuffer"));
  }
  const book = await page.context().newPage();
  await book.goto(`file://${join(out, "OEBPS/capitulo-1.xhtml")}`);
  await expect(book.locator("parsererror")).toHaveCount(0);
  await expect(book.locator("h1.chapter")).toHaveText(/Capítulo 1\s*Energía/);
  await expect(book.locator(".equation .eq-number")).toHaveText("(1.1)");
  if (process.env.OUT)
    await book.screenshot({ path: `${process.env.OUT}/epub.png`, fullPage: true });
  await book.close();
});

test("portada del ePub con los papeles de la portada del documento", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await paste(
    page,
    `<div data-title-page><p>Termodinámica para ingenieros</p><p>Primeros principios</p>` +
      `<p>Ana Ruiz</p><p>Segunda edición</p><p>Editorial Ejemplo, 2026</p></div><p>Texto.</p>`,
  );
  await expect(editor(page).locator(".title-page p")).toHaveCount(5);
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: "Exportar a ePub", exact: true }).click();
  const path = join(dir, `${Date.now()}-portada.epub`);
  await (await download).saveAs(path);
  const zip = await JSZip.loadAsync(readFileSync(path));
  expect(await zip.file("OEBPS/portada.xhtml")!.async("string")).toContain(
    'alt="Portada: Termodinámica para ingenieros"',
  );
  const png = await zip.file("OEBPS/img/portada.png")!.async("base64");
  if (process.env.OUT)
    writeFileSync(`${process.env.OUT}/epub-cover.png`, Buffer.from(png, "base64"));
  // La portada tiene texto dibujado: no es un cuadro de un solo color.
  const inked = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 400;
    c.height = 600;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, 400, 600);
    const d = ctx.getImageData(0, 0, 400, 600).data;
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 100) dark++;
    return dark;
  }, png);
  expect(inked).toBeGreaterThan(1000);
});
