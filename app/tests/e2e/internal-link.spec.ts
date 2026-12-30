import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { newDocument } from "./ribbonTestUtils";

/**
 * Vínculos a un lugar del documento (ADR-0071).
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const dir = mkdtempSync(join(tmpdir(), "ink-ilink-"));

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  await editor(page).evaluate((el) => {
    (
      el as unknown as { editor: { commands: { setContent(h: string): void } } }
    ).editor.commands.setContent(
      "<p>Ver el balance de energía.</p>" +
        Array.from({ length: 60 }, (_, i) => `<p>Relleno ${i + 1}.</p>`).join("") +
        '<h1 data-heading-id="h-e">Energía</h1><p>Fin.</p>',
    );
  });
}

async function linkWord(page: Page, word: string) {
  // Seleccionar la palabra con doble clic y abrir el diálogo.
  await editor(page).getByText("Ver el balance de energía.").click();
  await page.keyboard.press("Home");
  const text = "Ver el balance de energía.";
  const at = text.indexOf(word);
  for (let i = 0; i < at; i++) await page.keyboard.press("ArrowRight");
  for (let i = 0; i < word.length; i++) await page.keyboard.press("Shift+ArrowRight");
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Hipervínculo", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Hipervínculo" });
  await dialog.getByLabel("Vincular a").selectOption({ label: "Un lugar de este documento" });
  await expect(dialog.getByLabel("Lugar")).toHaveValue("h-e");
  await dialog.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

test("vínculo a un título: Ctrl+clic lleva ahí; borrado el título, se marca roto", async ({
  page,
}) => {
  await start(page);
  await linkWord(page, "balance");
  const link = editor(page).locator('a[href="#h-e"]');
  await expect(link).toHaveText("balance");
  await expect(link.locator(".link-internal, :scope.link-internal").first()).toBeAttached();
  // Un clic normal no salta (es para escribir).
  await link.click();
  await expect(editor(page).locator("h1")).not.toBeInViewport();
  // Ctrl+clic: el cursor va al título y se ve.
  await link.click({ modifiers: ["Control"] });
  await expect(editor(page).locator("h1")).toBeInViewport();
  const parent = await editor(page).evaluate(
    (el) =>
      (
        el as unknown as {
          editor: { state: { selection: { $from: { parent: { textContent: string } } } } };
        }
      ).editor.state.selection.$from.parent.textContent,
  );
  expect(parent).toBe("Energía");
  // El diálogo de un vínculo existente muestra el lugar.
  await editor(page).evaluate((el) => {
    const ed = (el as unknown as { editor: { commands: { setTextSelection(p: number): void } } })
      .editor;
    ed.commands.setTextSelection(10);
  });
  // Borrar el título: el vínculo queda roto.
  await editor(page).evaluate((el) => {
    const ed = (
      el as unknown as {
        editor: {
          state: {
            doc: {
              forEach(
                f: (n: { type: { name: string }; nodeSize: number }, o: number) => void,
              ): void;
            };
          };
          commands: { deleteRange(r: { from: number; to: number }): void };
        };
      }
    ).editor;
    let range: { from: number; to: number } | null = null;
    ed.state.doc.forEach((n, o) => {
      if (n.type.name === "heading") range = { from: o, to: o + n.nodeSize };
    });
    if (range) ed.commands.deleteRange(range);
  });
  await expect(editor(page).locator("a .link-broken, a.link-broken, .link-broken")).toHaveCount(1);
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

test("Word: vínculo al marcador del título; LaTeX: \\hyperref a su etiqueta", async ({ page }) => {
  await start(page);
  await linkWord(page, "balance");
  await expect(editor(page).locator('a[href="#h-e"]')).toHaveCount(1);
  const docx = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const xml = await docx.file("word/document.xml")!.async("string");
  expect(xml).toMatch(/<w:hyperlink [^>]*w:anchor="_inkhe"[^>]*>[\s\S]*?balance[\s\S]*?<\/w:hyperlink>/);
  expect(xml).toMatch(/<w:bookmarkStart [^>]*w:name="_inkhe"/);
  const tex = await (
    await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a LaTeX")))
  )
    .file("main.tex")!
    .async("string");
  expect(tex).toContain("Ver el \\hyperref[sec:h-e]{balance} de energía.");
  expect(tex).toMatch(/\\section\{Energía\}\\label\{sec:h-e\}/);
});
