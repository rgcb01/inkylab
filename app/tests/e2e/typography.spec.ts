import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

test.use({ viewport: { width: 1920, height: 1080 } });

async function choose(page: Page, menu: string, option: string) {
  const panel = page.getByRole("tabpanel");
  const direct = panel.getByRole("button", { name: menu, exact: true });
  if (await direct.isVisible()) await direct.click();
  else {
    await panel.getByRole("button", { name: "Tipografía", exact: true }).click();
    await page.getByRole("menuitem", { name: menu, exact: true }).click();
  }
  await page.getByRole("menuitemcheckbox", { name: option, exact: true }).click();
}

async function toggle(page: Page, name: string) {
  const panel = page.getByRole("tabpanel");
  const direct = panel.getByRole("button", { name, exact: true });
  if (await direct.isVisible()) await direct.click();
  else {
    await panel.getByRole("button", { name: "Tipografía", exact: true }).click();
    await page.getByRole("menuitemcheckbox", { name, exact: true }).click();
  }
}

test("tipografía combina marcas y permite quitar una sin borrar las otras", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await page.keyboard.type("dato");
  await page.keyboard.press("Control+a");
  await choose(page, "Familia tipográfica", "Fuente: IBM Plex Mono");
  await choose(page, "Tamaño de fuente", "Tamaño: 18 pt");
  await choose(page, "Color de texto", "Color: Rojo");
  await choose(page, "Resaltado de texto", "Resaltado: Amarillo");
  await expect(editor.locator('[data-ink-font="mono"]')).toHaveText("dato");
  await expect(editor.locator('[data-ink-size="18"]')).toHaveText("dato");
  await expect(editor.locator('[data-ink-color="red"]')).toHaveText("dato");
  await expect(editor.locator('[data-ink-highlight="yellow"]')).toHaveText("dato");
  await expect(editor.locator('[data-ink-size="18"]')).toHaveCSS("font-size", "24px");
  await choose(page, "Color de texto", "Color: Predeterminado");
  await expect(editor.locator("[data-ink-color]")).toHaveCount(0);
  await expect(editor.locator('[data-ink-size="18"]')).toHaveText("dato");
  await expect(editor.locator('[data-ink-highlight="yellow"]')).toHaveText("dato");
});

test("superíndice y subíndice son mutuamente excluyentes", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await page.keyboard.type("2");
  await page.keyboard.press("Control+a");
  await toggle(page, "Superíndice de texto");
  await expect(editor.locator("sup")).toHaveText("2");
  await toggle(page, "Subíndice de texto");
  await expect(editor.locator("sub")).toHaveText("2");
  await expect(editor.locator("sup")).toHaveCount(0);
  await toggle(page, "Subíndice de texto");
  await expect(editor.locator("sub")).toHaveCount(0);
});
