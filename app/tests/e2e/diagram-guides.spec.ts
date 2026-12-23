import { test, expect, type Page } from "@playwright/test";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Guías de alineación al arrastrar (ADR-0016 §Guías de alineación): cerca
 * del borde o del centro de otra forma, lo que se arrastra se alinea
 * exacto y una guía punteada lo muestra; lejos de todo, va a la grilla.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const guides = (page: Page) => blocks(page).locator(".diagram-guide");

test.use({ viewport: { width: 1600, height: 900 } });

async function place(page: Page, values: Record<string, number>) {
  for (const [key, value] of Object.entries(values)) {
    await field(page, key).fill(String(value));
    await expect(field(page, key)).toHaveValue(String(value));
  }
}

async function values(page: Page, keys: string[]) {
  const out: number[] = [];
  for (const k of keys) out.push(Number(await field(page, k).inputValue()));
  return out;
}

async function toScreen(page: Page, x: number, y: number) {
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  return [svg.x + (x * svg.width) / 560, svg.y + (y * svg.height) / 360] as const;
}

/** Un rectángulo A en (40, 40) de 160 × 100 (centro x = 120) y otro, B,
    en (300, 220) de 60 × 40, seleccionado. */
async function twoRects(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await place(page, { x: 40, y: 40, width: 160, height: 100 });
  await clickRibbonCommand(page, "Rectángulo", "Formas");
  await place(page, { x: 300, y: 220, width: 60, height: 40 });
}

test("cerca del centro de otra forma se alinea exacto y muestra la guía", async ({ page }) => {
  await twoRects(page);
  // Del centro de B (330, 240) a 3 unidades a la derecha del centro de A:
  // el centro de B queda en x = 123, se alinea a 120.
  await page.mouse.move(...(await toScreen(page, 330, 240)));
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 123, 233)), { steps: 8 });
  const vertical = guides(page).and(blocks(page).locator('[x1="120"][x2="120"]'));
  await expect(vertical).toHaveCount(1);
  // La guía va de A (y 40) hasta B (y 233 ± 20), con un margen de 8.
  expect(Number(await vertical.getAttribute("y1"))).toBe(32);
  await page.mouse.up();
  await expect(guides(page)).toHaveCount(0);
  // x = 120 − 30; en y no hay nada que alinear: grilla (213 → 220).
  expect(await values(page, ["x", "y"])).toEqual([90, 220]);
});

test("cerca del borde de abajo de otra forma se alinea con ese borde", async ({ page }) => {
  await twoRects(page);
  // Borde de abajo de B a 4 unidades del de A (y = 140), lejos en x.
  await page.mouse.move(...(await toScreen(page, 330, 240)));
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 410, 124)), { steps: 8 });
  await expect(guides(page).and(blocks(page).locator('[y1="140"][y2="140"]'))).toHaveCount(1);
  await page.mouse.up();
  expect(await values(page, ["x", "y"])).toEqual([380, 100]);
});

test("lejos de toda otra forma va a la grilla, sin guías", async ({ page }) => {
  await twoRects(page);
  await page.mouse.move(...(await toScreen(page, 330, 240)));
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 447, 293)), { steps: 8 });
  await expect(guides(page)).toHaveCount(0);
  await page.mouse.up();
  expect(await values(page, ["x", "y"])).toEqual([420, 280]);
});
