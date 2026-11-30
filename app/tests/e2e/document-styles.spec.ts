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
