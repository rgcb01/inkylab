import { test, expect, type Page } from "@playwright/test";
import { clickRibbonCommand, ribbonCommandLocator } from "./ribbonTestUtils";

/**
 * M04 (continuación) — tablas reales (ver docs/PROJECT_STATUS.md).
 * Usa `@tiptap/extension-table` (TableKit) real — no una simulación con
 * `<div>`s. Tablas con semántica/evaluación científica (datasets,
 * fórmulas, referencias) son M10; esto es solo la tabla enriquecida de
 * texto, igual que la tendría un procesador de texto.
 */

function clickInsertTable(page: Page) {
  return clickRibbonCommand(page, "Tabla", "Insertar");
}

test.describe("Tablas (M04, continuación)", () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test("insertar una tabla crea una tabla real de 3x3 con encabezado", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickInsertTable(page);
    await expect(editor.locator("table")).toHaveCount(1);
    await expect(editor.locator("table th")).toHaveCount(3);
    await expect(editor.locator("table td")).toHaveCount(6);
  });

  test("escribir en las celdas y navegar con Tab funciona de verdad", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickInsertTable(page);

    await editor.locator("th").first().click();
    await page.keyboard.type("Variable");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Valor");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Unidad");

    const headers = editor.locator("table th");
    await expect(headers.nth(0)).toContainText("Variable");
    await expect(headers.nth(1)).toContainText("Valor");
    await expect(headers.nth(2)).toContainText("Unidad");
    await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");
  });

  test("sin documento abierto, el comando de tabla está deshabilitado", async ({ page }) => {
    await page.goto("/");
    await expect(await ribbonCommandLocator(page, "Tabla", "Insertar")).toBeDisabled();
  });
});
