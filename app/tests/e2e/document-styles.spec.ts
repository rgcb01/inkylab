import { test, expect } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

test("el perfil modifica todos los títulos sin borrar el formato directo", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await newDocument(page);
  const slot = page.locator(".editor-slot.active");
  const editor = slot.locator(".tiptap");
  await editor.click();
  await editor.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      '<h1>Primero</h1><h1>Segundo</h1><p><span data-ink-size="24">Manual</span></p>',
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  const headings = editor.locator("h1");
  await expect(headings).toHaveCount(2);
  const original = await headings.first().evaluate((el) => getComputedStyle(el).fontSize);
  const profile = page.locator("#inspector-style-profile");
  await profile.selectOption("editorial");
  await expect(slot).toHaveAttribute("data-style-profile", "editorial");
  await expect(headings.first()).not.toHaveCSS("font-size", original);
  const updated = await headings.first().evaluate((el) => getComputedStyle(el).fontSize);
  await expect(headings.last()).toHaveCSS("font-size", updated);
  await expect(editor.locator('[data-ink-size="24"]')).toHaveCSS("font-size", "32px");
  await profile.selectOption("classic");
  await expect(headings.first()).toHaveCSS("font-size", original);
});

test("personalizar título modifica sus instancias y conserva formato directo", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await editor.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      '<h1>Uno</h1><h1><span data-ink-size="14">Dos</span></h1><h2>Tres</h2><p>Texto</p>',
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  const headings = editor.locator("h1");
  await expect(headings).toHaveCount(2);
  const original = await headings.first().evaluate((el) => getComputedStyle(el).fontSize);
  const h2Size = await editor.locator("h2").evaluate((el) => getComputedStyle(el).fontSize);
  await page.getByRole("button", { name: "Personalizar estilos" }).click();
  await page.locator("#style-role").selectOption("h1");
  await page.locator("#style-field-size").selectOption("24");
  await page.locator("#style-field-align").selectOption("center");
  await expect(headings.first()).toHaveCSS("font-size", "32px");
  await expect(headings.last()).toHaveCSS("font-size", "32px");
  await expect(headings.first()).toHaveCSS("text-align", "center");
  await expect(editor.locator('[data-ink-size="14"]')).toHaveCSS("font-size", "18.6667px");
  await expect(editor.locator("h2")).toHaveCSS("font-size", h2Size);
  await page.getByRole("button", { name: "Restablecer estilo" }).click();
  await expect(headings.first()).toHaveCSS("font-size", original);
  await expect(page.locator("#style-field-size")).toHaveValue("");
});
