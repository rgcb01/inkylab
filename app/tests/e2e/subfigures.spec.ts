import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { chooseRibbonOption, newDocument } from "./ribbonTestUtils";

/**
 * Subfiguras (ADR-0060): dos a cuatro figuras lado a lado bajo un solo
 * número, cada una con su letra y su pie, citables como «Figura 1b»; salen
 * igual a Word (tabla sin bordes) y a LaTeX (subcaption).
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const dir = mkdtempSync(join(tmpdir(), "ink-subfig-"));

const figure = (caption: string) =>
  `<figure data-ink-figure><img data-ink-image data-ink-width="90" src="${png}" alt="${caption}"><figcaption>${caption}</figcaption></figure>`;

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

/** Pega «Intro», tres figuras y un párrafo, y agrupa desde la primera. */
async function grouped(page: Page) {
  await start(page);
  await paste(
    page,
    "<p>Intro.</p>" +
      figure("Vista superior") +
      figure("Vista lateral") +
      figure("Corte") +
      "<p>Fin.</p>",
  );
  await editor(page).locator("figure[data-ink-figure] img").first().click();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await chooseRibbonOption(page, "Imágenes", "Subfiguras", "Agrupar en subfiguras", "menuitem");
  const group = editor(page).locator(".figure-group");
  await expect(group).toHaveCount(1);
  return group;
}

test("agrupar figuras: lado a lado, una letra cada una y un solo número", async ({ page }) => {
  const group = await grouped(page);
  const figures = group.locator("figure[data-ink-figure]");
  await expect(figures).toHaveCount(3);
  // Lado a lado: misma base, de izquierda a derecha.
  const boxes = await figures.evaluateAll((els) =>
    els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, bottom: r.bottom })),
  );
  expect(boxes[1].x).toBeGreaterThan(boxes[0].x);
  expect(boxes[2].x).toBeGreaterThan(boxes[1].x);
  expect(Math.abs(boxes[0].bottom - boxes[2].bottom)).toBeLessThan(2);
  // La letra va delante del pie de cada una.
  const labels = await figures.evaluateAll((els) =>
    els.map((e) => getComputedStyle(e.querySelector("figcaption")!, "::before").content),
  );
  expect(labels).toEqual(['"(a) "', '"(b) "', '"(c) "']);
  // El conjunto es la Figura 1, con su pie abajo.
  await expect(group).toHaveClass(/numbered-figure/);
  const after = await group.evaluate((e) => getComputedStyle(e, "::after").content);
  expect(after).toContain("Figura 1.");

  // Pie del conjunto desde el Inspector, con la subfigura seleccionada.
  await figures.nth(1).locator("img").click();
  const inspector = page.getByRole("complementary", { name: "Propiedades del documento" });
  const field = inspector.getByRole("textbox", { name: "Pie del conjunto" });
  await field.fill("Pieza A");
  await expect(group).toHaveAttribute("data-caption", "Pieza A");
  await expect(inspector.getByText("Numerada como Figura 1b.")).toBeVisible();

  // Separar: cada figura vuelve a tener su número.
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await chooseRibbonOption(page, "Imágenes", "Subfiguras", "Separar subfiguras", "menuitem");
  await expect(editor(page).locator(".figure-group")).toHaveCount(0);
  await expect(editor(page).locator("figure[data-ink-figure]")).toHaveCount(3);
  // Y se deshace con un paso.
  await page.keyboard.press("Control+z");
  await expect(editor(page).locator(".figure-group")).toHaveCount(1);
});

test("una subfigura se cita como «Figura 1b»", async ({ page }) => {
  const group = await grouped(page);
  await expect(group).toHaveCount(1);
  const ids = await editor(page).evaluate((el) => {
    const editor = (
      el as unknown as { editor: { state: { doc: import("@tiptap/pm/model").Node } } }
    ).editor;
    const out: string[] = [];
    editor.state.doc.descendants((n) => {
      if (n.type.name === "portableImage") out.push(String(n.attrs.id));
    });
    return out;
  });
  expect(ids).toHaveLength(3);
  // Al final (pegar sobre el grupo seleccionado lo reemplazaría).
  await page.keyboard.press("Control+End");
  await expect
    .poll(() =>
      editor(page).evaluate(
        (el) =>
          (
            el as unknown as {
              editor: { state: { selection: { $from: { parent: { textContent: string } } } } };
            }
          ).editor.state.selection.$from.parent.textContent,
      ),
    )
    .toBe("Fin.");
  await paste(page, `<p>Ver <span data-xref="${ids[1]}"></span>.</p>`);
  const xref = editor(page).locator("span.xref").last();
  await expect(xref).toHaveClass(/xref-ok/);
  expect(await xref.evaluate((e) => getComputedStyle(e).getPropertyValue("--xref-label"))).toBe(
    '"Figura 1b"',
  );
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

test("a Word: una tabla sin bordes con una celda por subfigura y el pie del conjunto", async ({
  page,
}) => {
  await grouped(page);
  const zip = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const xml = await zip.file("word/document.xml")!.async("string");
  const table = xml.slice(xml.indexOf("<w:tbl>"), xml.indexOf("</w:tbl>"));
  expect(table.match(/<w:tc>/g)).toHaveLength(3);
  expect(table.match(/<w:drawing>/g)).toHaveLength(3);
  expect(table).toContain("(a) ");
  expect(table).toContain("(c) ");
  expect(table).toContain("Vista lateral");
  // Después de la tabla, el número del conjunto.
  expect(xml.slice(xml.indexOf("</w:tbl>"))).toContain("Figura 1");
});

test("a LaTeX: figure con subfigure, subcaption y etiquetas propias", async ({ page }) => {
  await grouped(page);
  const zip = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a LaTeX")));
  const tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\usepackage{subcaption}");
  expect(tex.match(/\\begin\{subfigure\}\[b\]\{0\.\d+\\linewidth\}/g)).toHaveLength(3);
  expect(tex).toContain("\\caption{Vista superior}");
  expect(tex).toMatch(/\\end\{subfigure\}\\hfill\n\\begin\{subfigure\}/);
  expect(tex.match(/\\label\{fig:/g)).toHaveLength(4);
  expect(tex.match(/\\begin\{figure\}/g)).toHaveLength(1);
});
