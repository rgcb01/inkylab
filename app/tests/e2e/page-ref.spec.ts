import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { newDocument } from "./ribbonTestUtils";

/**
 * Referencia a página (ADR-0066): «ver la página 12», con el número de la
 * hoja donde está lo citado; se actualiza si el texto se mueve. Word:
 * PAGEREF; LaTeX: \pageref.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const dir = mkdtempSync(join(tmpdir(), "ink-pageref-"));
const filler = (n: number) =>
  Array.from({ length: n }, (_, i) => `<p>Párrafo de relleno ${i + 1}.</p>`).join("");

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  // «Ver página» al principio; el título «Energía» en la hoja 3.
  const html =
    "<p>Ver la página .</p>" + filler(70) + '<h1 data-heading-id="h-e">Energía</h1><p>Fin.</p>';
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

const shown = (page: Page) =>
  editor(page)
    .locator("span.xref")
    .evaluate((el) => getComputedStyle(el, "::before").content);

async function insertPageRef(page: Page) {
  // Cursor antes del punto de «Ver la página .».
  await editor(page).locator("p").first().click();
  await page.keyboard.press("Home");
  for (let i = 0; i < "Ver la página ".length; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Referencia cruzada", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Referencia cruzada" });
  await dialog.getByLabel("Insertar").selectOption({ label: "El número de página" });
  await dialog.getByLabel("Referirse a").selectOption({ label: "Título 1: Energía" });
  await dialog.getByRole("button", { name: "Insertar", exact: true }).click();
}

const sheetOf = (page: Page) =>
  editor(page).evaluate((root) => {
    // Donde empieza su texto: el relleno de corte lo sube a la hoja
    // anterior.
    const el = root.querySelector('h1[data-heading-id="h-e"]')!;
    const h = el.getBoundingClientRect().top + parseFloat(getComputedStyle(el).paddingTop);
    const sheets = [...document.querySelectorAll(".editor-slot.active .page-sheet")];
    let label = "";
    for (const s of sheets)
      if (s.getBoundingClientRect().top <= h + 1)
        label = (s as HTMLElement).dataset.pageLabel ?? "";
    return label;
  });

test("muestra la hoja del título citado y la sigue si el texto se mueve", async ({ page }) => {
  await start(page);
  await insertPageRef(page);
  const xref = editor(page).locator("span.xref");
  await expect(xref).toHaveAttribute("data-xref", "h-e");
  await expect(xref).toHaveAttribute("data-xref-page", "");
  const first = await sheetOf(page);
  expect(Number(first)).toBeGreaterThan(1);
  await expect.poll(() => shown(page)).toBe(`"${first}"`);
  // Se borra relleno: el título sube de hoja y la referencia lo sigue.
  await editor(page).evaluate((el) => {
    const ed = (
      el as unknown as {
        editor: {
          state: { doc: { child(i: number): { nodeSize: number } } };
          commands: { deleteRange(r: { from: number; to: number }): void };
        };
      }
    ).editor;
    let to = 0;
    for (let i = 0; i < 46; i++) to += ed.state.doc.child(i).nodeSize;
    const from = ed.state.doc.child(0).nodeSize;
    ed.commands.deleteRange({ from, to });
  });
  await expect.poll(() => sheetOf(page)).not.toBe(first);
  // La hoja que se ve y el número de la referencia coinciden.
  await expect
    .poll(async () => `${await shown(page)} ${await sheetOf(page)}`)
    .toMatch(/^"(\w+)" \1$/);
  expect(await sheetOf(page)).not.toBe(first);
  // Deshacer la inserción la quita.
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect(editor(page).locator("span.xref")).toHaveCount(0);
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

test("Word: PAGEREF con la hoja escrita; LaTeX: \\pageref y la etiqueta del título", async ({
  page,
}) => {
  await start(page);
  await insertPageRef(page);
  const sheet = await sheetOf(page);
  await expect.poll(() => shown(page)).toBe(`"${sheet}"`);
  const docx = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const xml = await docx.file("word/document.xml")!.async("string");
  expect(xml).toMatch(/PAGEREF _inkhe \\h/);
  // El número ya escrito en el campo, sin actualizar.
  expect(xml).toMatch(
    new RegExp(`PAGEREF _inkhe \\\\h.*?w:fldCharType="separate"/>.*?<w:t[^>]*>${sheet}</w:t>`),
  );
  expect(xml).toMatch(/<w:bookmarkStart w:name="_inkhe"/);
  const tex = await (
    await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a LaTeX")))
  )
    .file("main.tex")!
    .async("string");
  expect(tex).toContain("Ver la página \\pageref{sec:h-e}.");
  expect(tex).toContain("\\section{Energía}\\label{sec:h-e}");
});
