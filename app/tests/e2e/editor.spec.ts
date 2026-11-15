import { test, expect, type Page } from "@playwright/test";
import { clickRibbonCommand } from "./ribbonTestUtils";

/**
 * M04 — editor de texto enriquecido real (Tiptap/ProseMirror, ver
 * ADR-0003). Prueba edición, formato y undo/redo de verdad, no solo que
 * el componente se monta.
 *
 * Cada documento abierto tiene su propia instancia de Tiptap montada todo
 * el tiempo (ver EditorInstance.svelte); solo la del documento activo está
 * visible. Por eso `.tiptap` puede resolver a más de un elemento con varios
 * documentos abiertos — `activeEditor()` siempre apunta al visible.
 */
function activeEditor(page: Page) {
  return page.locator(".editor-slot.active .tiptap");
}

test.describe("Editor de documento", () => {
  test("escribir texto real actualiza el contenido y marca el documento como sucio", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = activeEditor(page);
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
    const editor = activeEditor(page);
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
    const editor = activeEditor(page);
    await editor.click();
    await page.keyboard.type("cursiva");
    await page.keyboard.press("Control+a");
    await page.getByRole("button", { name: "Cursiva", exact: true }).click();
    await expect(editor.locator("em")).toHaveText("cursiva");
  });

  test("encabezados y listas reales desde el ribbon", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = activeEditor(page);
    await editor.click();
    await page.keyboard.type("Introducción");
    await clickRibbonCommand(page, "Título 1", "Párrafo");
    await expect(editor.locator("h1")).toHaveText("Introducción");

    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("elemento uno");
    await clickRibbonCommand(page, "Lista con viñetas", "Párrafo");
    await expect(editor.locator("ul li")).toHaveText("elemento uno");
  });

  test("deshacer/rehacer reales vía el ribbon", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = activeEditor(page);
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
    await activeEditor(page).click();
    await page.keyboard.type("documento uno");

    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    await activeEditor(page).click();
    await page.keyboard.type("documento dos");

    await page.getByRole("button", { name: "Sin título 1", exact: true }).click();
    await expect(activeEditor(page)).toHaveText("documento uno");

    await page.getByRole("button", { name: "Sin título 2", exact: true }).click();
    await expect(activeEditor(page)).toHaveText("documento dos");
  });

  test("el historial de deshacer de cada documento sobrevive a cambiar de pestaña y volver", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    await activeEditor(page).click();
    await page.keyboard.type("uno");

    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    await activeEditor(page).click();
    await page.keyboard.type("dos");

    // Vuelve al primer documento: su "Deshacer" debe seguir disponible y
    // deshacer SU propio texto, no quedar reiniciado por haber visitado
    // otro documento mientras tanto.
    await page.getByRole("button", { name: "Sin título 1", exact: true }).click();
    await expect(page.getByRole("button", { name: "Deshacer", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "Deshacer", exact: true }).click();
    await expect(activeEditor(page)).not.toHaveText("uno");

    await page.getByRole("button", { name: "Sin título 2", exact: true }).click();
    await expect(activeEditor(page)).toHaveText("dos");
  });

  test("sin documento abierto, los comandos de formato están deshabilitados", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Negrita", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Deshacer", exact: true })).toBeDisabled();
  });
});
