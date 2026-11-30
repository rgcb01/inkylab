import { test, expect } from "@playwright/test";
import { clickRibbonCommand, newDocument } from "./ribbonTestUtils";

test("crear, editar y quitar hipervínculo conserva el texto seleccionado", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await page.keyboard.type("Referencia");
  await page.keyboard.press("Control+a");
  await clickRibbonCommand(page, "Hipervínculo", "Texto");
  await page.getByLabel("Dirección", { exact: true }).fill("https://example.org/paper");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar", exact: true }).click();
  const link = editor.locator("a");
  await expect(link).toHaveText("Referencia");
  await expect(link).toHaveAttribute("href", "https://example.org/paper");
  await link.click();
  await clickRibbonCommand(page, "Hipervínculo", "Texto");
  await expect(page.getByLabel("Dirección", { exact: true })).toHaveValue(
    "https://example.org/paper",
  );
  await page.getByLabel("Dirección", { exact: true }).fill("https://example.org/revised");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(link).toHaveAttribute("href", "https://example.org/revised");
  await link.click();
  await clickRibbonCommand(page, "Hipervínculo", "Texto");
  await page.getByRole("button", { name: "Quitar enlace" }).click();
  await expect(link).toHaveCount(0);
  await expect(editor).toHaveText("Referencia");
});

test("insertar vínculo desde cursor y bloquear direcciones inseguras", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await page.locator(".editor-slot.active .tiptap").click();
  await clickRibbonCommand(page, "Hipervínculo", "Texto");
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Guardar", exact: true });
  await page.getByLabel("Texto visible").fill("Documento");
  await page.getByLabel("Dirección", { exact: true }).fill("javascript:alert(1)");
  await expect(save).toBeDisabled();
  await page.getByLabel("Dirección", { exact: true }).fill("file:///C:/archivo");
  await expect(save).toBeDisabled();
  await page.getByLabel("Dirección", { exact: true }).fill("https://example.org");
  await save.click();
  await expect(page.locator(".editor-slot.active .tiptap a")).toHaveText("Documento");
});

test("pegar enlaces externos conserva solo destinos admitidos", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await editor.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      '<p><a href="https://example.org">Correcto</a> <a href="javascript:alert(1)">Inválido</a></p>',
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  await expect(editor.locator("a")).toHaveCount(1);
  await expect(editor.locator("a")).toHaveText("Correcto");
  await expect(editor).toContainText("Inválido");
});
