import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { chooseRibbonOption, newDocument } from "./ribbonTestUtils";

/**
 * Estilos de numeración (ADR-0063): 1., 1), a), i), A., I.; una lista
 * dentro de otra sigue el ciclo de Word (1. › a. › i.); sale igual a Word
 * y a LaTeX.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const dir = mkdtempSync(join(tmpdir(), "ink-lists-"));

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

const listStyle = (page: Page, name: string) =>
  chooseRibbonOption(page, "Párrafo", "Estilo de numeración", name);

async function exportFile(page: Page, label: string): Promise<string> {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: label, exact: true }).click();
  const d = await download;
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  return path;
}

test("una lista dentro de otra va 1. › a. › i., como en Word", async ({ page }) => {
  await start(
    page,
    "<p>Intro.</p><ol><li><p>Uno</p><ol><li><p>Dos</p><ol><li><p>Tres</p></li></ol></li></ol></li></ol>",
  );
  const types = await editor(page)
    .locator("ol")
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).listStyleType));
  expect(types).toEqual(["decimal", "lower-alpha", "lower-roman"]);
});

test("Inicio › Estilo de numeración: a) en la hoja, un paso de deshacer", async ({ page }) => {
  await start(page, "<p>Intro.</p><ol><li><p>Calor</p></li><li><p>Trabajo</p></li></ol>");
  await editor(page).getByText("Trabajo").click();
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  await listStyle(page, "a)  Letras");
  const ol = editor(page).locator("ol");
  await expect(ol).toHaveAttribute("data-list-style", "lowerAlpha");
  expect(await ol.evaluate((e) => getComputedStyle(e).listStyleType)).toBe("ink-lower-alpha-paren");
  // Marcado en el menú.
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  const panel = page.getByRole("tabpanel");
  const direct = panel.getByRole("button", { name: "Estilo de numeración", exact: true });
  if (await direct.isVisible()) await direct.click();
  else {
    await panel.getByRole("button", { name: "Párrafo", exact: true }).click();
    await page.getByRole("menuitem", { name: "Estilo de numeración", exact: true }).click();
  }
  await expect(page.getByRole("menuitemcheckbox", { name: "a)  Letras" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.keyboard.press("Escape");
  await editor(page).getByText("Trabajo").click();
  await page.keyboard.press("Control+z");
  await expect(ol).not.toHaveAttribute("data-list-style", /.+/);
});

test("sin lista, el estilo la pone", async ({ page }) => {
  await start(page, "<p>Intro.</p><p>Paso</p>");
  await editor(page).getByText("Paso").click();
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  await listStyle(page, "i)  Romanos");
  await expect(editor(page).locator('ol[data-list-style="lowerRoman"] li')).toHaveText("Paso");
  // Un solo paso de deshacer quita la lista y el estilo.
  await page.keyboard.press("Control+z");
  await expect(editor(page).locator("ol")).toHaveCount(0);
});

test("a Word y a LaTeX: el formato y el signo de cada estilo", async ({ page }) => {
  await start(
    page,
    '<p>Intro.</p><ol data-list-style="lowerAlpha"><li><p>Uno</p></li></ol>' +
      '<ol data-list-style="upperRoman"><li><p>Dos</p></li></ol>',
  );
  const zip = await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a Word")));
  const numbering = await zip.file("word/numbering.xml")!.async("string");
  expect(numbering).toMatch(/<w:numFmt w:val="lowerLetter"\/><w:lvlText w:val="%1\)"\/>/);
  expect(numbering).toMatch(/<w:numFmt w:val="upperRoman"\/><w:lvlText w:val="%1\."\/>/);
  const tex = await (
    await JSZip.loadAsync(readFileSync(await exportFile(page, "Exportar a LaTeX")))
  )
    .file("main.tex")!
    .async("string");
  expect(tex).toContain("\\usepackage{enumitem}");
  // Las anidadas, como en la hoja: 1. › a. › i.
  expect(tex).toContain("\\setlist[enumerate,2]{label=\\alph*.}");
  expect(tex).toContain("\\setlist[enumerate,3]{label=\\roman*.}");
  expect(tex).toContain("\\begin{enumerate}[label=\\alph*)]");
  expect(tex).toContain("\\begin{enumerate}[label=\\Roman*.]");
});
