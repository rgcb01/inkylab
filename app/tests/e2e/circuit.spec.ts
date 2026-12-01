import { test, expect, type Page } from "@playwright/test";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Circuito eléctrico (M13, primera porción) — docs/adr/0014-electrical-circuits.md:
 * resistencia y fuente de tensión DC seleccionables, con terminales
 * fijos, cable que conecta terminales por referencia (nunca coordenadas
 * propias en sus extremos), rotación en pasos de 90° y un valor real con
 * unidad evaluado por el motor de expresiones ya existente — sin
 * resolución de circuito todavía.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".circuit-block");

function insertCircuit(page: Page) {
  return clickRibbonCommand(page, "Circuito", "Contenido científico");
}

test.use({ viewport: { width: 1600, height: 900 } });

test("insertar un circuito crea una resistencia y una fuente visibles, sin nada seleccionado", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-source")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-selected")).toHaveCount(0);
});

test("hacer clic en un componente lo selecciona y muestra sus campos exactos", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();
  await expect(blocks(page).locator(".circuit-resistor")).toHaveClass(/circuit-selected/);
  await expect(blocks(page).getByLabel("X", { exact: true })).toHaveValue("60");
  await expect(blocks(page).getByLabel("Y", { exact: true })).toHaveValue("80");
  await expect(blocks(page).getByLabel("Nombre")).toHaveValue("R1");
  await expect(blocks(page).getByLabel("Valor")).toHaveValue("1 kΩ");
});

test("hacer clic en el lienzo vacío deselecciona el componente", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();
  await expect(blocks(page).locator(".circuit-selected")).toHaveCount(1);
  await blocks(page).locator(".circuit-canvas").click({ position: { x: 5, y: 5 } });
  await expect(blocks(page).locator(".circuit-selected")).toHaveCount(0);
});

test("arrastrar un componente lo mueve y queda como UN solo paso de deshacer", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });
  await blocks(page).locator(".circuit-resistor").click();
  const originalX = await xField.inputValue();
  const originalY = await yField.inputValue();
  // Esperar a que el arrastre caiga en su propio grupo de deshacer,
  // separado de la inserción (newGroupDelay de prosemirror-history) —
  // mismo patrón que diagram.spec.ts.
  await page.waitForTimeout(600);

  const box = (await blocks(page).locator(".circuit-resistor").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 53, box.y + box.height / 2 + 27, { steps: 5 });
  await page.mouse.up();

  await expect(xField).not.toHaveValue(originalX);
  await expect(yField).not.toHaveValue(originalY);

  await page.keyboard.press("Control+z");
  await expect(xField).toHaveValue(originalX);
  await expect(yField).toHaveValue(originalY);
});
