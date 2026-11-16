import { test, expect, type Page, type Locator } from "@playwright/test";
import { clickRibbonCommand, ribbonCommandLocator, TABLE_TAB } from "./ribbonTestUtils";

/**
 * M04 (continuación) — combinar/dividir celdas reales, ver
 * docs/PROJECT_STATUS.md. `prosemirror-tables` ya trae los comandos
 * (`mergeCells`, `splitCell`); esta porción solo los expone en el ribbon.
 */

async function selectCellRange(page: Page, from: Locator, to: Locator) {
  const fromBox = await from.boundingBox();
  const toBox = await to.boundingBox();
  if (!fromBox || !toBox) throw new Error("No se pudo obtener la posición de las celdas");
  await page.mouse.move(fromBox.x + fromBox.width / 2, fromBox.y + fromBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(toBox.x + toBox.width / 2, toBox.y + toBox.height / 2, { steps: 5 });
  await page.mouse.up();
}

test.describe("Combinar/dividir celdas (M04, continuación)", () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test("seleccionar dos celdas y combinar las une en una sola", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickRibbonCommand(page, "Tabla", "Insertar");

    const cells = editor.locator("table td");
    await selectCellRange(page, cells.nth(0), cells.nth(1));

    await clickRibbonCommand(page, "Combinar celdas", "Celdas");
    await expect(editor.locator("table td")).toHaveCount(5);
    await expect(editor.locator("table td[colspan='2']")).toHaveCount(1);
    await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");
  });

  test("dividir una celda combinada la vuelve a separar", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickRibbonCommand(page, "Tabla", "Insertar");

    const cells = editor.locator("table td");
    await selectCellRange(page, cells.nth(0), cells.nth(1));
    await clickRibbonCommand(page, "Combinar celdas", "Celdas");
    await expect(editor.locator("table td")).toHaveCount(5);

    await editor.locator("table td[colspan='2']").click();
    await clickRibbonCommand(page, "Dividir celda", "Celdas");
    await expect(editor.locator("table td")).toHaveCount(6);
    await expect(editor.locator("table td[colspan='2']")).toHaveCount(0);
  });

  test("sin selección de celdas, combinar y dividir quedan deshabilitados", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickRibbonCommand(page, "Tabla", "Insertar");
    await editor.locator("table td").first().click();

    await expect(await ribbonCommandLocator(page, "Combinar celdas", "Celdas")).toBeDisabled();
    await expect(await ribbonCommandLocator(page, "Dividir celda", "Celdas")).toBeDisabled();
  });

  test("sin tabla (o sin documento), la pestaña contextual Tabla no aparece", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("tab", { name: TABLE_TAB })).toHaveCount(0);
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    await page.keyboard.type("texto fuera de una tabla");
    await expect(page.getByRole("tab", { name: TABLE_TAB })).toHaveCount(0);
  });
});
