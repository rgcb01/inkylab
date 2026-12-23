import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Tamaño del lienzo a medida (ADR-0016 §Tamaño del lienzo): cada diagrama
 * guarda su ancho y alto; se cambian en el Inspector, arrastrando el borde
 * del lienzo o con Ajustar al dibujo, siempre en la grilla y sin recortar
 * lo dibujado.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const canvas = (page: Page) => blocks(page).locator(".diagram-canvas");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const canvasWidth = (page: Page) => field(page, "canvas-width");
const canvasHeight = (page: Page) => field(page, "canvas-height");

test.use({ viewport: { width: 1600, height: 1000 } });

/** Un diagrama con su rectángulo inicial en (40, 40) de 160 × 100 y nada
    seleccionado adentro (el bloque sí). */
async function diagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await field(page, "x").fill("40");
  await field(page, "y").fill("40");
  await field(page, "width").fill("160");
  await field(page, "height").fill("100");
  await expect(field(page, "height")).toHaveValue("100");
  await clickEmpty(page);
}

/** Un clic en el lienzo donde no hay nada (cerca de su esquina de abajo a
    la izquierda). */
async function clickEmpty(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  await page.mouse.click(box.x + 30, box.y + box.height - 30);
  await expect(canvasWidth(page)).toBeVisible();
}

async function setSize(page: Page, width: string, height: string) {
  await canvasWidth(page).fill(width);
  await canvasWidth(page).press("Enter");
  await canvasHeight(page).fill(height);
  await canvasHeight(page).press("Enter");
}

test("un diagrama nuevo mide 560 × 360 y se cambia en el Inspector, en la grilla", async ({
  page,
}) => {
  await diagram(page);
  await expect(canvasWidth(page)).toHaveValue("560");
  await expect(canvasHeight(page)).toHaveValue("360");
  await setSize(page, "485", "612");
  await expect(canvas(page)).toHaveAttribute("viewBox", "0 0 480 620");
  await expect(canvasWidth(page)).toHaveValue("480");
  await expect(canvasHeight(page)).toHaveValue("620");
  // A tamaño natural: 480 px de ancho y 620 de alto en la hoja.
  const box = (await canvas(page).boundingBox())!;
  expect(Math.round(box.width)).toBe(480);
  expect(Math.round(box.height)).toBe(620);
  await expect(blocks(page).locator(".diagram-border")).toHaveAttribute("height", "619");
});

test("más ancho que la columna se achica entero para caber", async ({ page }) => {
  await diagram(page);
  await setSize(page, "1200", "400");
  await expect(canvas(page)).toHaveAttribute("viewBox", "0 0 1200 400");
  const box = (await canvas(page).boundingBox())!;
  const column = (await editor(page).boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(column.width);
  // Mismas proporciones: 1200 × 400.
  expect(Math.abs(box.width / box.height - 3)).toBeLessThan(0.02);
});

test("nunca queda más chico que lo dibujado", async ({ page }) => {
  await diagram(page);
  await setSize(page, "100", "60");
  // El rectángulo llega hasta (200, 140): el lienzo no baja de ahí.
  await expect(canvas(page)).toHaveAttribute("viewBox", "0 0 200 140");
});

test("arrastrar el borde de abajo y la esquina cambia el tamaño, y se deshace en un paso", async ({
  page,
}) => {
  await diagram(page);
  const bottom = blocks(page).locator('[data-canvas-handle="s"]');
  await expect(bottom).toBeVisible();
  const h = (await bottom.boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + 103, { steps: 8 });
  await page.mouse.up();
  await expect(canvas(page)).toHaveAttribute("viewBox", "0 0 560 460");

  await page.waitForTimeout(600);
  const corner = (await blocks(page).locator('[data-canvas-handle="se"]').boundingBox())!;
  await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
  await page.mouse.down();
  await page.mouse.move(corner.x - 159, corner.y - 41, { steps: 8 });
  await page.mouse.up();
  await expect(canvas(page)).toHaveAttribute("viewBox", "0 0 400 420");

  await page.waitForTimeout(600);
  await page.keyboard.press("Control+z");
  await expect(canvas(page)).toHaveAttribute("viewBox", "0 0 560 460");
});

test("las manijas del lienzo solo se ven sin ninguna forma seleccionada", async ({ page }) => {
  await diagram(page);
  await expect(blocks(page).locator("[data-canvas-handle]")).toHaveCount(3);
  await blocks(page).locator("rect.diagram-shape").first().click();
  await expect(blocks(page).locator("[data-canvas-handle]")).toHaveCount(0);
});

test("Ajustar al dibujo deja el lienzo justo alrededor, con dos celdas de margen", async ({
  page,
}) => {
  await diagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  await field(page, "x").fill("300");
  await field(page, "y").fill("200");
  await expect(field(page, "y")).toHaveValue("200");
  await clickRibbonCommand(page, "Ajustar al dibujo", "Lienzo");
  // El rectángulo pasa a (40, 40) y el lienzo mide 160 + 80 por 100 + 80.
  await expect(canvas(page)).toHaveAttribute("viewBox", "0 0 240 180");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await expect(field(page, "x")).toHaveValue("40");
  await expect(field(page, "y")).toHaveValue("40");
});

test("el tamaño del lienzo en el Inspector no tiene violaciones de accesibilidad", async ({
  page,
}) => {
  await diagram(page);
  const results = await new AxeBuilder({ page }).include(".inspector").analyze();
  expect(results.violations).toEqual([]);
});
