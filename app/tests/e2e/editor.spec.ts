import { test, expect } from "@playwright/test";

/**
 * M04 — editor de texto enriquecido real (Tiptap/ProseMirror, ver
 * ADR-0003). Prueba edición, formato y undo/redo de verdad, no solo que
 * el componente se monta.
 */

test.describe("Editor de documento", () => {
  test("escribir texto real actualiza el contenido y marca el documento como sucio", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".tiptap");
    await editor.click();
    await page.keyboard.type("Circuito RC");
    await expect(editor).toHaveText("Circuito RC");
    await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");
  });

  test("negrita real: Ctrl+B dentro del editor aplica la marca y el botón del ribbon lo refleja", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".tiptap");
    await editor.click();
    await page.keyboard.type("negrita");
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+b");
    await expect(editor.locator("strong")).toHaveText("negrita");
    await expect(page.getByRole("button", { name: "Negrita", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("comando del ribbon aplica cursiva sin usar el teclado", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".tiptap");
    await editor.click();
    await page.keyboard.type("cursiva");
    await page.keyboard.press("Control+a");
    await page.getByRole("button", { name: "Cursiva", exact: true }).click();
    await expect(editor.locator("em")).toHaveText("cursiva");
  });

  test("deshacer/rehacer reales vía el ribbon", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".tiptap");
    await editor.click();
    await page.keyboard.type("texto");
    await expect(editor).toHaveText("texto");

    await page.getByRole("button", { name: "Deshacer", exact: true }).click();
    await expect(editor).not.toHaveText("texto");

    await page.getByRole("button", { name: "Rehacer", exact: true }).click();
    await expect(editor).toHaveText("texto");
  });

  test("cambiar de pestaña conserva el contenido de cada documento", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    await page.locator(".tiptap").click();
    await page.keyboard.type("documento uno");

    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    await page.locator(".tiptap").click();
    await page.keyboard.type("documento dos");

    await page.getByRole("button", { name: "Sin título 1", exact: true }).click();
    await expect(page.locator(".tiptap")).toHaveText("documento uno");

    await page.getByRole("button", { name: "Sin título 2", exact: true }).click();
    await expect(page.locator(".tiptap")).toHaveText("documento dos");
  });

  test("sin documento abierto, los comandos de formato están deshabilitados", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Negrita", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Deshacer", exact: true })).toBeDisabled();
  });
});
