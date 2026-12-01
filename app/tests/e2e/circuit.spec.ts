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

/** Clic en un terminal de un componente por su CLASE (`.circuit-resistor`
    o `.circuit-source`) — resuelve el id real leyendo `data-shape-id` del
    símbolo ya renderizado, así la prueba nunca necesita conocer el id
    generado de antemano. Solo existe un elemento `[data-terminal]` por
    terminal mientras el modo "Cable" está activo (ver CircuitExtension.ts). */
async function clickTerminal(page: Page, shapeClass: string, terminal: "a" | "b") {
  const componentId = await blocks(page).locator(shapeClass).first().getAttribute("data-shape-id");
  const target = blocks(page).locator(
    `[data-component-id="${componentId}"][data-terminal="${terminal}"]`,
  );
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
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

test("Cable conecta dos terminales con dos clics, recortado en cada uno", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});

test("Cable: clic en el mismo terminal dos veces no crea nada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-resistor", "b");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(0);
});

test("mover un componente con un cable enganchado mueve el cable con él", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  const wire = blocks(page).locator(".circuit-wire");
  const beforeX1 = await wire.getAttribute("x1");
  const beforeY1 = await wire.getAttribute("y1");
  const beforeX2 = await wire.getAttribute("x2");
  const beforeY2 = await wire.getAttribute("y2");

  await blocks(page).locator(".circuit-resistor").click();
  await page.waitForTimeout(600);
  const box = (await blocks(page).locator(".circuit-resistor").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 20, { steps: 5 });
  await page.mouse.up();

  const afterX1 = await wire.getAttribute("x1");
  const afterY1 = await wire.getAttribute("y1");
  const afterX2 = await wire.getAttribute("x2");
  const afterY2 = await wire.getAttribute("y2");
  // El lado de la resistencia (x1/y1, el primer terminal conectado) debe
  // cambiar; el lado de la fuente (x2/y2) no se tocó.
  expect(afterX1 === beforeX1 && afterY1 === beforeY1).toBe(false);
  expect(afterX2).toBe(beforeX2);
  expect(afterY2).toBe(beforeY2);
});

test("Rotar gira el componente seleccionado 90° y mueve el cable al lado nuevo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");

  await blocks(page).locator(".circuit-resistor").click();
  await blocks(page).getByRole("button", { name: "Rotar" }).click();

  // Tras rotar 90°, el terminal "b" de la resistencia (x=60,y=80,
  // horizontal) pasa a (60, 180) — vertical hacia abajo, sin residuo de
  // coma flotante.
  const wire = blocks(page).locator(".circuit-wire");
  expect(await wire.getAttribute("x1")).toBe("60");
  expect(await wire.getAttribute("y1")).toBe("180");
});

test("borrar un componente borra también su cable, en un solo paso de deshacer", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);

  await blocks(page).locator(".circuit-resistor").click();
  // Mismo motivo que el resto de las pruebas de arrastre de este
  // archivo: separar del paso de deshacer anterior (crear el cable),
  // para que UN Ctrl+Z revierta solo el borrado.
  await page.waitForTimeout(600);
  await blocks(page).getByRole("button", { name: "Eliminar componente" }).click();
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(0);
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(0);

  await page.keyboard.press("Control+z");
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});
