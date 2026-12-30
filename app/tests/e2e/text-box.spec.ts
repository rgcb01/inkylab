import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { newDocument } from "./ribbonTestUtils";

/**
 * Cuadro de texto (ADR-0069): Insertar › Texto › Cuadro de texto. Flota
 * a un lado con el texto alrededor; lado y ancho desde el mismo menú.
 * Word: tabla flotante con borde; LaTeX: wrapfigure con \fbox.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const dir = mkdtempSync(join(tmpdir(), "ink-textbox-"));
const LONG =
  "El calor y el trabajo son formas de energía en tránsito; ninguno es una propiedad del sistema. ".repeat(
    6,
  );

async function start(page: Page) {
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
  }, `<p>Dato clave.</p><p>${LONG}</p>`);
}

async function choose(page: Page, option: string) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Cuadro de texto", exact: true })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: option, exact: true })
    .or(page.getByRole("menuitem", { name: option, exact: true }))
    .click();
}

const box = (page: Page) => editor(page).locator("aside.text-box");

test("pone el párrafo en un cuadro a la derecha; el texto lo rodea; lado, ancho y deshacer", async ({
  page,
}) => {
  await start(page);
  // Seleccionar el primer párrafo entero y ponerlo en un cuadro.
  await editor(page).getByText("Dato clave.").click({ clickCount: 3 });
  await choose(page, "Insertar cuadro de texto");
  await expect(box(page)).toHaveCount(1);
  await expect(box(page)).toHaveText("Dato clave.");
  await expect(box(page)).toHaveAttribute("data-ink-wrap", "right");
  const geo = () =>
    editor(page).evaluate((root) => {
      const b = root.querySelector("aside.text-box")!.getBoundingClientRect();
      const p = root.querySelector(":scope > p")!.getBoundingClientRect();
      const col = (root as HTMLElement).clientWidth;
      const pad =
        parseFloat(getComputedStyle(root).paddingLeft) +
        parseFloat(getComputedStyle(root).paddingRight);
      return {
        bLeft: b.left,
        bRight: b.right,
        bTop: b.top,
        bWidth: b.width,
        pLeft: p.left,
        pTop: p.top,
        colW: col - pad,
      };
    });
  let g = await geo();
  // A la derecha, 40 % de la columna, y el párrafo empieza a su lado (a
  // la misma altura), no debajo.
  expect(g.bWidth / g.colW).toBeCloseTo(0.4, 1);
  expect(g.bLeft).toBeGreaterThan(g.pLeft + g.colW / 2);
  expect(Math.abs(g.pTop - g.bTop)).toBeLessThan(20);
  // A la izquierda y al 30 %.
  await choose(page, "A la izquierda");
  await expect(box(page)).toHaveAttribute("data-ink-wrap", "left");
  await choose(page, "Ancho 30 %");
  await expect(box(page)).toHaveAttribute("data-width", "30");
  g = await geo();
  expect(g.bWidth / g.colW).toBeCloseTo(0.3, 1);
  expect(g.bRight).toBeLessThan(g.pLeft + g.colW / 2);
  // Deshacer de a uno.
  await page.keyboard.press("Control+z");
  await expect(box(page)).toHaveAttribute("data-width", "40");
  // Quitar el cuadro deja el texto.
  await choose(page, "Quitar el cuadro (deja el texto)");
  await expect(box(page)).toHaveCount(0);
  await expect(editor(page).getByText("Dato clave.")).toBeVisible();
});

test("se guarda en el HTML y vuelve a leerse", async ({ page }) => {
  await start(page);
  await editor(page).getByText("Dato clave.").click({ clickCount: 3 });
  await choose(page, "Insertar cuadro de texto");
  await choose(page, "Ancho 50 %");
  const html = await editor(page).evaluate((el) =>
    (el as unknown as { editor: { getHTML(): string } }).editor.getHTML(),
  );
  expect(html).toMatch(/<aside[^>]*data-text-box[^>]*data-ink-wrap="right"[^>]*data-width="50"/);
  await editor(page).evaluate((el, h) => {
    (
      el as unknown as { editor: { commands: { setContent(h: string): void } } }
    ).editor.commands.setContent(h);
  }, html);
  await expect(box(page)).toHaveAttribute("data-width", "50");
  await expect(box(page)).toHaveText("Dato clave.");
});

async function exportFile(page: Page, label: string) {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("dialog", { name: "Archivo" })
    .getByRole("button", { name: label, exact: true })
    .click();
  const d = await download;
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  return path;
}

test("Word: tabla flotante con borde; LaTeX: wrapfigure con recuadro", async ({ page }) => {
  await start(page);
  await editor(page).getByText("Dato clave.").click({ clickCount: 3 });
  await choose(page, "Insertar cuadro de texto");
  await expect(box(page)).toHaveCount(1);
  const docx = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const xml = await docx.file("word/document.xml")!.async("string");
  const table = xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/)![0];
  expect(table).toMatch(/<w:tblpPr [^>]*w:tblpXSpec="right"/);
  expect(table).toMatch(/<w:top w:val="single"/);
  expect(table).toContain("Dato clave.");
  const tex = await (
    await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a LaTeX")))
  )
    .file("main.tex")!
    .async("string");
  expect(tex).toContain("\\usepackage{wrapfig}");
  expect(tex).toMatch(
    /\\begin\{wrapfigure\}\{r\}\{0\.40\\linewidth\}\n\\fbox\{\\begin\{minipage\}[^\n]*\nDato clave\.\n\\end\{minipage\}\}\n\\end\{wrapfigure\}/,
  );
});
