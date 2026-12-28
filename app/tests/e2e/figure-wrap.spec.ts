import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { chooseRibbonOption, clickRibbonCommand, newDocument } from "./ribbonTestUtils";

/**
 * Figura con el texto alrededor (ADR-0040): una imagen o un diagrama flota
 * a la izquierda o a la derecha y el texto corre junto a ella; en la hoja
 * se pagina con su texto, y sale igual a PDF, a Word y a LaTeX.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const slot = (page: Page) => page.locator(".editor-slot.active");
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const dir = mkdtempSync(join(tmpdir(), "ink-wrap-"));

const para = (i: number) =>
  `<p>Párrafo ${i}: la primera ley de la termodinámica dice que la energía no se crea ni se destruye, solo se transforma; en un sistema cerrado, el cambio de energía interna es el calor que entra menos el trabajo que sale.</p>`;

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
}

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

async function wrapImage(page: Page, option: string) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await chooseRibbonOption(page, "Imágenes", "Texto alrededor", option);
}

test("la imagen flota a la derecha desde la cinta y el texto corre a su lado", async ({ page }) => {
  await start(page);
  await paste(
    page,
    `<figure data-ink-figure><img data-ink-image data-ink-width="50" src="${png}" alt="Viga"><figcaption>Viga en voladizo</figcaption></figure>${para(1)}${para(2)}`,
  );
  const figure = editor(page).locator("figure[data-ink-figure]");
  await expect(figure).toHaveCSS("float", "none");
  await figure.locator("img").click();

  // Sin figura seleccionada no hay nada que ajustar.
  await wrapImage(page, "Figura a la derecha");
  await expect(figure).toHaveAttribute("data-ink-wrap", "right");
  await expect(figure).toHaveCSS("float", "right");

  // La figura mide la mitad de la columna y el texto está a su izquierda,
  // a la misma altura.
  const column = (await editor(page).locator("p").first().boundingBox())!;
  const box = (await figure.boundingBox())!;
  const text = await editor(page)
    .locator("p")
    .first()
    .evaluate((p) => {
      const range = document.createRange();
      range.setStart(p.firstChild!, 0);
      range.setEnd(p.firstChild!, 1);
      const r = range.getBoundingClientRect();
      return { left: r.left, top: r.top };
    });
  expect(box.x + box.width).toBeCloseTo(column.x + column.width, 0);
  expect(text.top).toBeGreaterThanOrEqual(box.y - 2);
  expect(text.top).toBeLessThan(box.y + box.height);
  const lineRight = await editor(page)
    .locator("p")
    .first()
    .evaluate((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return Math.max(...[...range.getClientRects()].slice(0, 2).map((r) => r.right));
    });
  expect(lineRight).toBeLessThan(box.x);

  // El Inspector dice lo mismo y lo cambia.
  const select = page.getByRole("combobox", { name: "Texto alrededor" });
  await expect(select).toHaveValue("right");
  await select.selectOption("left");
  await expect(figure).toHaveAttribute("data-ink-wrap", "left");
  await expect(figure).toHaveCSS("float", "left");

  // En línea quita el atributo.
  await figure.locator("img").click();
  await wrapImage(page, "En línea con el texto");
  await expect(figure).not.toHaveAttribute("data-ink-wrap");
  await expect(figure).toHaveCSS("float", "none");
});

test("sin una imagen o un diagrama seleccionados, el ajuste está apagado", async ({ page }) => {
  await start(page);
  await paste(page, para(1));
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  const panel = page.getByRole("tabpanel");
  const direct = panel.getByRole("button", { name: "Texto alrededor", exact: true });
  if (!(await direct.isVisible())) {
    await panel.getByRole("button", { name: "Imágenes", exact: true }).click();
  }
  await expect(
    page.getByRole("menuitem", { name: "Texto alrededor", exact: true }).or(direct),
  ).toBeDisabled();
});

test("el diagrama flota desde el Inspector o la cinta, a su ancho", async ({ page }) => {
  await start(page);
  await paste(page, `${para(1)}${para(2)}`);
  await editor(page).locator("p").first().click();
  await page.keyboard.press("Control+Home");
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  const block = editor(page).locator(".diagram-block");
  await expect(block).toHaveCount(1);
  // Con el diagrama activo (nada seleccionado adentro), el Inspector
  // muestra el lienzo con «Texto alrededor».
  const select = page.getByRole("combobox", { name: "Texto alrededor" });
  await expect(select).toHaveValue("none");
  await select.selectOption("right");
  await expect(block).toHaveAttribute("data-ink-wrap", "right");
  // Y la cinta (Insertar › Imágenes) también actúa sobre el diagrama activo.
  await wrapImage(page, "Figura a la izquierda");
  await expect(block).toHaveAttribute("data-ink-wrap", "left");
  await expect(block).toHaveCSS("float", "left");
  const box = (await block.boundingBox())!;
  const svg = (await block.locator("svg.diagram-canvas").boundingBox())!;
  expect(Math.abs(box.width - svg.width)).toBeLessThan(2);
  expect(box.width).toBeLessThan(600);

  // El texto que sigue al diagrama corre a su derecha.
  const textLeft = await editor(page)
    .locator(".diagram-block + p")
    .evaluate((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return range.getClientRects()[0].left;
    });
  expect(textLeft).toBeGreaterThan(box.x + box.width);
});

test("la figura que no cabe pasa a la hoja siguiente con su texto, y así se imprime", async ({
  page,
}) => {
  await start(page);
  let html = "";
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 9; i++) html += para(k * 10 + i);
    html += `<figure data-ink-figure data-ink-wrap="${k % 2 ? "right" : "left"}"><img data-ink-image data-ink-width="40" src="${png}" alt="F${k}"><figcaption>Figura de prueba ${k}</figcaption></figure>`;
    html += `<p>Junto a la figura ${k}.</p>`;
  }
  for (let i = 0; i < 4; i++) html += para(90 + i);
  await paste(page, html);
  await expect(slot(page)).toHaveAttribute("data-pages", "4");

  // Cada figura queda entera en una hoja y el párrafo que la sigue
  // empieza en la misma hoja, junto a ella.
  const layout = await page.evaluate(() => {
    const sheets = [...document.querySelectorAll(".editor-slot.active .page-sheet")].map((e) =>
      e.getBoundingClientRect(),
    );
    const sheetOf = (y: number) => sheets.findIndex((s) => y >= s.top && y <= s.bottom);
    return [...document.querySelectorAll(".editor-slot.active figure[data-ink-figure]")].map(
      (f) => {
        const r = f.getBoundingClientRect();
        let next = f.nextElementSibling;
        while (next && next.tagName !== "P") next = next.nextElementSibling;
        const n = next!.getBoundingClientRect();
        return { top: sheetOf(r.top), bottom: sheetOf(r.bottom), next: sheetOf(n.top) };
      },
    );
  });
  for (const f of layout) {
    expect(f.top).toBeGreaterThanOrEqual(0);
    expect(f.bottom).toBe(f.top);
    expect(f.next).toBe(f.top);
  }
  // Las tres figuras se cortaron: la primera hoja no tiene ninguna.
  expect(layout.map((f) => f.top)).toEqual([1, 2, 3]);
  await expect(editor(page).locator(".page-float-spacer.page-float-break")).toHaveCount(3);

  // Al imprimir: mismas hojas, y cada figura en la hoja de su texto.
  const pdf = await page.pdf({ preferCSSPageSize: true });
  const pdfPath = join(dir, "wrap.pdf");
  writeFileSync(pdfPath, pdf);
  const pages = pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? [];
  expect(pages).toHaveLength(4);
});

async function exportFile(page: Page, label: string): Promise<string> {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: label, exact: true }).click();
  const d = await download;
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  return path;
}

test("a Word: la figura flotante es una tabla flotante con imagen y pie", async ({ page }) => {
  await start(page);
  await paste(
    page,
    `<figure data-ink-figure data-ink-wrap="right"><img data-ink-image data-ink-width="50" src="${png}" alt="Viga"><figcaption>Viga</figcaption></figure>${para(1)}` +
      `<figure data-ink-figure><img data-ink-image data-ink-width="25" src="${png}" alt="Nudo"></figure>`,
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const xml = await zip.file("word/document.xml")!.async("string");
  // Una sola tabla flotante, al margen derecho, 5 mm (283 twips) del texto.
  const floats = xml.match(/<w:tblpPr [^>]*\/>/g) ?? [];
  expect(floats).toHaveLength(1);
  expect(floats[0]).toContain('w:horzAnchor="margin"');
  expect(floats[0]).toContain('w:tblpXSpec="right"');
  expect(floats[0]).toContain('w:leftFromText="283"');
  // Adentro van la imagen y su pie; la otra imagen sigue en línea.
  const table = xml.slice(xml.indexOf("<w:tbl>"), xml.indexOf("</w:tbl>"));
  expect(table).toContain("<w:drawing>");
  expect(table).toContain("Viga");
  expect(xml.match(/<w:drawing>/g)).toHaveLength(2);
});

test("a LaTeX: la figura flotante es un wrapfigure", async ({ page }) => {
  await start(page);
  await paste(
    page,
    `<figure data-ink-figure data-ink-wrap="left"><img data-ink-image data-ink-width="40" src="${png}" alt="Viga"><figcaption>Viga en voladizo</figcaption></figure>${para(1)}${para(2)}`,
  );
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: "Exportar a LaTeX", exact: true }).click();
  const d = await download;
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  const zip = await JSZip.loadAsync(readFileSync(path));
  if (process.env.INK_LATEX_WRAP_OUT)
    writeFileSync(process.env.INK_LATEX_WRAP_OUT, await zip.generateAsync({ type: "nodebuffer" }));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\usepackage{wrapfig}");
  expect(tex).toContain("\\begin{wrapfigure}{l}{0.4\\linewidth}");
  expect(tex).toContain("\\includegraphics[width=\\linewidth]{figuras/figura-1.png}");
  expect(tex).toContain("\\caption{Viga en voladizo}");
  expect(tex).not.toContain("\\begin{figure}");
});
