import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { newDocument } from "./ribbonTestUtils";

/**
 * Salto de columna (ADR-0067): en un tramo a dos columnas, lo que sigue
 * empieza la columna derecha. Word: sección continua a dos columnas con
 * `w:br w:type="column"`; LaTeX: `\columnbreak`.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const dir = mkdtempSync(join(tmpdir(), "ink-colbreak-"));

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  const html =
    "<p>Intro.</p><div data-columns>" +
    ["Uno", "Dos", "Tres", "Cuatro", "Cinco", "Seis"].map((t) => `<p>${t}</p>`).join("") +
    "</div><p>Fin.</p>";
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

/** Clic en el párrafo y cursor a su principio; espera a que el editor
    lo tenga (con la prueba en paralelo, la hoja puede moverse aún). */
async function cursorAtStartOf(page: Page, text: string) {
  await expect
    .poll(async () => {
      await editor(page).getByText(text, { exact: true }).click();
      await page.keyboard.press("Home");
      return editor(page).evaluate((el) => {
        const sel = (
          el as unknown as {
            editor: {
              state: {
                selection: { $from: { parent: { textContent: string }; parentOffset: number } };
              };
            };
          }
        ).editor.state.selection;
        return `${sel.$from.parent.textContent}@${sel.$from.parentOffset}`;
      });
    })
    .toBe(`${text}@0`);
}

const rightTexts = (page: Page) =>
  editor(page)
    .locator(".two-columns > p.col-right, .two-columns > p.col-right ~ p")
    .allTextContents();

test("lo que sigue al salto empieza la columna derecha; Deshacer lo quita", async ({ page }) => {
  await start(page);
  // Equilibradas: tres y tres.
  await expect.poll(() => rightTexts(page)).toEqual(["Cuatro", "Cinco", "Seis"]);
  // Salto antes de «Tres» (Ctrl+Mayús+Enter).
  await cursorAtStartOf(page, "Tres");
  await page.keyboard.press("Control+Shift+Enter");
  await expect(editor(page).locator(".two-columns > [data-column-break]")).toHaveCount(1);
  await expect.poll(() => rightTexts(page)).toEqual(["Tres", "Cuatro", "Cinco", "Seis"]);
  // La izquierda y la derecha empiezan a la misma altura.
  const tops = await editor(page).evaluate((root) =>
    ["Uno", "Tres"].map(
      (t) =>
        [...root.querySelectorAll(".two-columns > p")]
          .find((p) => p.textContent === t)!
          .getBoundingClientRect().top,
    ),
  );
  expect(Math.abs(tops[0] - tops[1])).toBeLessThan(2);
  await page.keyboard.press("Control+z");
  await expect(editor(page).locator("[data-column-break]")).toHaveCount(0);
  await expect.poll(() => rightTexts(page)).toEqual(["Cuatro", "Cinco", "Seis"]);
});

test("desactivado fuera de un tramo a dos columnas", async ({ page }) => {
  await start(page);
  await editor(page).getByText("Intro.").click();
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Salto de columna" }),
  ).toBeDisabled();
  await editor(page).getByText("Dos", { exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Salto de columna" }),
  ).toBeEnabled();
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

test("Word: sección continua a dos columnas con salto; LaTeX: \\columnbreak", async ({ page }) => {
  await start(page);
  // Que la paginación ya haya repartido las columnas (los bloques se
  // mueven) antes de hacer clic.
  await expect.poll(() => rightTexts(page)).toEqual(["Cuatro", "Cinco", "Seis"]);
  await cursorAtStartOf(page, "Tres");
  await page.keyboard.press("Control+Shift+Enter");
  await expect(editor(page).locator("[data-column-break]")).toHaveCount(1);
  const docx = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const xml = await docx.file("word/document.xml")!.async("string");
  expect(xml).toContain('<w:br w:type="column"/>');
  // Tres secciones: antes (una columna), el tramo (dos) y después (una,
  // continua).
  const sects = xml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/g)!;
  expect(sects).toHaveLength(3);
  expect(sects[1]).toMatch(/<w:cols [^>]*w:num="2"/);
  expect(sects[1]).toContain('<w:type w:val="continuous"/>');
  expect(sects[2]).toContain('<w:type w:val="continuous"/>');
  expect(sects[2]).not.toMatch(/w:num="2"/);
  // «Uno» antes del salto y «Tres» después, en la sección de dos columnas.
  // El salto va al principio del párrafo de «Tres», no en uno propio.
  expect(xml).toMatch(
    /<w:p>(<w:pPr>.*?<\/w:pPr>)?<w:r><w:br w:type="column"\/><\/w:r><w:r><w:t[^>]*>Tres<\/w:t>/,
  );
  const tex = await (
    await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a LaTeX")))
  )
    .file("main.tex")!
    .async("string");
  expect(tex).toMatch(/Dos\n\n?\\columnbreak\n\n?Tres/);
});
