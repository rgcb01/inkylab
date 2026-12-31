import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { chooseRibbonOption, newDocument } from "./ribbonTestUtils";

/**
 * Figura arriba o abajo de la página (ADR-0074): va al principio o al
 * final del área de texto de la hoja de su ancla, a todo el ancho; el
 * texto sigue sin cortarse. Igual al imprimir, en Word y en LaTeX.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const dir = mkdtempSync(join(tmpdir(), "ink-place-"));
const OUT = process.env.OUT;

const para = (i: number) =>
  `<p>Párrafo ${i}: la primera ley de la termodinámica dice que la energía no se crea ni se destruye, solo se transforma; en un sistema cerrado, el cambio de energía interna es el calor que entra menos el trabajo que sale.</p>`;
const paras = (from: number, n: number) =>
  Array.from({ length: n }, (_, k) => para(from + k)).join("");
const figure = (alt: string, wrap: string) =>
  `<figure data-ink-figure data-ink-wrap="${wrap}"><img data-ink-image data-ink-width="50" src="${png}" alt="${alt}"><figcaption>${alt}</figcaption></figure>`;

async function start(page: Page, html: string) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

/** Hoja (desde 0) y distancias al área de texto de cada figura, y que
    ningún párrafo se encime con ella. */
const geometry = (page: Page) =>
  page.evaluate(() => {
    const slot = document.querySelector(".editor-slot.active")!;
    const zoom = Number(getComputedStyle(slot).zoom) || 1;
    const sheets = [...slot.querySelectorAll<HTMLElement>(".page-sheet")].map((e) => ({
      r: e.getBoundingClientRect(),
      margin: parseFloat(getComputedStyle(e).getPropertyValue("--sheet-margin")) * zoom,
    }));
    // El texto de cada párrafo, sin el relleno de corte de página.
    const paras = [...slot.querySelectorAll(".tiptap > p")].map((p) => {
      const r = p.getBoundingClientRect();
      return { top: r.top + parseFloat(getComputedStyle(p).paddingTop) * zoom, bottom: r.bottom };
    });
    return [...slot.querySelectorAll<HTMLElement>(".tiptap > figure[data-ink-figure]")].map((f) => {
      const r = f.getBoundingClientRect();
      const sheet = sheets.findIndex((s) => r.top >= s.r.top && r.bottom <= s.r.bottom);
      const s = sheets[sheet];
      const overlaps = paras.some((p) => p.bottom > r.top + 1 && p.top < r.bottom - 1);
      return {
        wrap: f.dataset.inkWrap,
        sheet,
        fromTop: s ? (r.top - (s.r.top + s.margin)) / zoom : NaN,
        fromBottom: s ? (s.r.bottom - s.margin - r.bottom) / zoom : NaN,
        width: r.width / zoom,
        overlaps,
      };
    });
  });

test("arriba y abajo de su página, sin encimarse con el texto; deshacer", async ({ page }) => {
  // La de arriba llega a media hoja 1; la de abajo, en la hoja 2.
  await start(
    page,
    paras(1, 3) + figure("Viga", "top") + paras(4, 6) + figure("Nudo", "bottom") + paras(10, 4),
  );
  await expect
    .poll(async () => (await geometry(page)).map((g) => [g.wrap, g.sheet]))
    .toEqual([
      ["top", 0],
      ["bottom", 1],
    ]);
  const [top, bottom] = await geometry(page);
  expect(Math.abs(top.fromTop)).toBeLessThan(2);
  expect(Math.abs(bottom.fromBottom)).toBeLessThan(2);
  expect(top.overlaps).toBe(false);
  expect(bottom.overlaps).toBe(false);
  // A todo el ancho del texto (159.2 mm en A4 con márgenes normales).
  expect(top.width).toBeCloseTo((159.2 * 96) / 25.4, -1);
  // El primer párrafo de la hoja 1 queda debajo de la figura.
  const firstTop = await editor(page)
    .locator("p")
    .first()
    .evaluate(
      (p) =>
        p.getBoundingClientRect().top +
        parseFloat(getComputedStyle(p).paddingTop) *
          (Number(getComputedStyle(p.closest(".editor-slot")!).zoom) || 1),
    );
  const figBottom = await editor(page)
    .locator("figure")
    .first()
    .evaluate((f) => f.getBoundingClientRect().bottom);
  expect(firstTop).toBeGreaterThan(figBottom);
  if (OUT) await page.screenshot({ path: `${OUT}/place-sheet.png`, fullPage: false });

  // Desde la cinta: «En línea con el texto» la regresa al flujo.
  await editor(page).locator("figure img").first().click();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await chooseRibbonOption(page, "Imágenes", "Texto alrededor", "En línea con el texto");
  await expect(editor(page).locator("figure").first()).not.toHaveAttribute("data-ink-wrap");
  await expect(editor(page).locator("figure").first()).toHaveCSS("position", "static");
  await page.keyboard.press("Control+z");
  await expect(editor(page).locator("figure").first()).toHaveAttribute("data-ink-wrap", "top");
  await chooseRibbonOption(page, "Imágenes", "Texto alrededor", "Abajo de la página");
  // La hoja no cambia (la figura ya estaba en la 0): se espera también a
  // que la paginación la lleve abajo.
  await expect
    .poll(async () =>
      (await geometry(page)).map((g) => [g.wrap, g.sheet, Math.abs(g.fromBottom) < 2]),
    )
    .toEqual([
      ["bottom", 0, true],
      ["bottom", 1, true],
    ]);
  const [moved] = await geometry(page);
  expect(moved.overlaps).toBe(false);
});

test("al imprimir cada figura queda en su página", async ({ page }) => {
  await start(
    page,
    paras(1, 3) + figure("Viga", "top") + paras(4, 6) + figure("Nudo", "bottom") + paras(10, 4),
  );
  await expect.poll(async () => (await geometry(page)).map((g) => g.sheet)).toEqual([0, 1]);
  const sheets = await page.locator(".editor-slot.active .page-sheet").count();
  await page.emulateMedia({ media: "print" });
  // En papel: la figura de arriba, al principio del área de texto de la
  // hoja 1; la de abajo, al final de la hoja 2.
  const printed = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".editor-slot.active .tiptap > figure")].map((f) =>
      parseFloat(getComputedStyle(f).top),
    ),
  );
  const paper = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".editor-slot.active .page-sheet")].map((s) =>
      parseFloat(getComputedStyle(s).getPropertyValue("--print-top")),
    ),
  );
  const margin = (25.4 * 96) / 25.4;
  expect(printed[0] - paper[0]).toBeCloseTo(margin, 0);
  expect(printed[1]).toBeGreaterThan(paper[1]);
  expect(printed[1]).toBeLessThan(paper[2] ?? Infinity);
  // Sin emulación (con «screen», page.pdf imprimiría la pantalla).
  await page.emulateMedia({ media: null });
  const pdf = await page.pdf({ preferCSSPageSize: true });
  writeFileSync(join(OUT ?? dir, "place.pdf"), pdf);
  const pages = pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? [];
  expect(pages).toHaveLength(sheets);
});

async function exportFile(page: Page, label: string): Promise<string> {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: label, exact: true }).click();
  const d = await download;
  const path = join(OUT ?? dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  return path;
}

test("a Word: tabla flotante anclada al margen de arriba o de abajo; a LaTeX: [t] y [b]", async ({
  page,
}) => {
  await start(page, figure("Viga", "top") + para(1) + figure("Nudo", "bottom") + para(2));
  const docx = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const xml = await docx.file("word/document.xml")!.async("string");
  const floats = xml.match(/<w:tblpPr [^>]*\/>/g) ?? [];
  expect(floats).toHaveLength(2);
  expect(floats[0]).toContain('w:vertAnchor="margin"');
  expect(floats[0]).toContain('w:tblpYSpec="top"');
  expect(floats[0]).toContain('w:tblpXSpec="center"');
  expect(floats[1]).toContain('w:tblpYSpec="bottom"');

  const zip = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a LaTeX")));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\begin{figure}[t]");
  expect(tex).toContain("\\begin{figure}[b]");
});

test("en página aparte: sola en la hoja que sigue a su ancla, centrada; el texto sigue después", async ({
  page,
}) => {
  await start(page, paras(1, 3) + figure("Viga", "page") + paras(4, 12));
  const layout = () =>
    page.evaluate(() => {
      const slot = document.querySelector(".editor-slot.active")!;
      const sheets = [...slot.querySelectorAll(".page-sheet")].map((e) =>
        e.getBoundingClientRect(),
      );
      const sheetOf = (top: number) => sheets.findIndex((s) => top >= s.top && top <= s.bottom);
      const fig = slot.querySelector<HTMLElement>(".tiptap > figure")!.getBoundingClientRect();
      // Cada párrafo, por la hoja de su primer renglón (sin el relleno).
      const paras = [...slot.querySelectorAll<HTMLElement>(".tiptap > p")]
        .filter((p) => p.textContent?.trim())
        .map((p) => sheetOf(p.getBoundingClientRect().bottom - 4));
      const s = sheets[sheetOf(fig.top)];
      return {
        figure: sheetOf(fig.top),
        paras,
        // Centrada: lo mismo arriba que abajo (± margen distinto).
        above: s ? fig.top - s.top : NaN,
        below: s ? s.bottom - fig.bottom : NaN,
      };
    });
  await expect.poll(async () => (await layout()).figure).toBe(1);
  const l = await layout();
  // Párrafos 1–3 y los que caben en la hoja 0; ninguno en la hoja 1.
  expect(l.paras).not.toContain(1);
  expect(l.paras[0]).toBe(0);
  expect(l.paras[l.paras.length - 1]).toBeGreaterThanOrEqual(2);
  expect(Math.abs(l.above - l.below)).toBeLessThan(4);
  if (OUT) await page.screenshot({ path: `${OUT}/place-page.png` });

  // Al imprimir: tres páginas, la figura en la segunda.
  const pdfPages = async () =>
    (
      (await page.pdf({ preferCSSPageSize: true }))
        .toString("latin1")
        .match(/\/Type\s*\/Page[^s]/g) ?? []
    ).length;
  expect(await pdfPages()).toBe(3);
  await page.emulateMedia({ media: "print" });
  const printed = await page.evaluate(() => {
    const top = (e: Element) => parseFloat(getComputedStyle(e).top);
    const sheets = [...document.querySelectorAll(".editor-slot.active .page-sheet")].map((s) =>
      parseFloat(getComputedStyle(s).getPropertyValue("--print-top")),
    );
    return { figure: top(document.querySelector(".editor-slot.active .tiptap > figure")!), sheets };
  });
  expect(printed.figure).toBeGreaterThan(printed.sheets[1]);
  expect(printed.figure).toBeLessThan(printed.sheets[2]);
  await page.emulateMedia({ media: null });

  // A LaTeX: [p]. A Word: un salto antes y otro después.
  const zip = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a LaTeX")));
  expect(await zip.file("main.tex")!.async("string")).toContain("\\begin{figure}[p]");
  const docx = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const xml = await docx.file("word/document.xml")!.async("string");
  expect(xml.match(/<w:br w:type="page"\/>/g) ?? []).toHaveLength(2);
});

test("en página aparte al final del documento: una hoja más, también en papel", async ({
  page,
}) => {
  await start(page, paras(1, 3) + figure("Viga", "page"));
  await expect(page.locator(".editor-slot.active .page-sheet")).toHaveCount(2);
  const pdf = await page.pdf({ preferCSSPageSize: true });
  if (OUT) writeFileSync(join(OUT, "page-end.pdf"), pdf);
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).toHaveLength(2);
});
