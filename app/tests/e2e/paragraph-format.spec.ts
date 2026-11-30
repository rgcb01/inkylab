import { test, expect, type Page } from "@playwright/test";
import { chooseRibbonOption, clickRibbonCommand, newDocument } from "./ribbonTestUtils";

test.use({ viewport: { width: 1600, height: 900 } });
const choose = (page: Page, menu: string, option: string) =>
  chooseRibbonOption(page, "Formato de párrafo", menu, option);

test("el formato afecta solo los párrafos seleccionados y puede combinarse", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await page.keyboard.type("Primero");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Segundo");
  const first = editor.locator("p").nth(0);
  const second = editor.locator("p").nth(1);
  await choose(page, "Alineación", "Alineación: Centro");
  await choose(page, "Interlineado", "Interlineado: 2");
  await choose(page, "Sangría izquierda", "Sangría izquierda: 12 mm");
  await choose(page, "Sangría de primera línea", "Sangría de primera línea: 5 mm");
  await expect(first).not.toHaveAttribute("data-ink-align");
  await expect(second).toHaveAttribute("data-ink-align", "center");
  await expect(second).toHaveAttribute("data-ink-line-height", "2");
  await expect(second).toHaveAttribute("data-ink-indent", "12");
  await expect(second).toHaveAttribute("data-ink-first-line", "5");
  await expect(second).toHaveCSS("text-align", "center");
  await expect(second).toHaveCSS("line-height", "32px");

  await choose(page, "Interlineado", "Interlineado: Predeterminado");
  await expect(second).not.toHaveAttribute("data-ink-line-height");
  await expect(second).toHaveAttribute("data-ink-indent", "12");
  await clickRibbonCommand(page, "Borrar formato", "Fuente");
  for (const attr of ["align", "line-height", "indent", "first-line"]) {
    await expect(second).not.toHaveAttribute(`data-ink-${attr}`);
  }
  await expect(second).toHaveText("Segundo");
});

test("selección de varios párrafos aplica alineación y se deshace en una operación", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await page.keyboard.type("Uno");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Dos");
  await page.keyboard.press("Control+a");
  await choose(page, "Alineación", "Alineación: Justificar");
  await expect(editor.locator('p[data-ink-align="justify"]')).toHaveCount(2);
  await clickRibbonCommand(page, "Deshacer", "Deshacer");
  await expect(editor.locator("p[data-ink-align]")).toHaveCount(0);
  await expect(editor.locator("p")).toHaveText(["Uno", "Dos"]);
});
