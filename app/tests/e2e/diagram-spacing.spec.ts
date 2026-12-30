import { test, expect, type Page } from "@playwright/test";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Espaciado igual al arrastrar (ADR-0078), como en draw.io: si el hueco
 * con la vecina queda cerca de otro hueco de la misma fila, se iguala y
 * una cota en cada hueco lo muestra; también al centrar entre dos. Alt al
 * arrastrar mueve libre: sin guías ni grilla.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const gaps = (page: Page) => blocks(page).locator(".diagram-gap");
const guides = (page: Page) => blocks(page).locator(".diagram-guide");

test.use({ viewport: { width: 1600, height: 900 } });

async function place(page: Page, values: Record<string, number>) {
  for (const [key, value] of Object.entries(values)) {
    await field(page, key).fill(String(value));
    await expect(field(page, key)).toHaveValue(String(value));
  }
}

const values = async (page: Page, keys: string[]) => {
  const out: number[] = [];
  for (const k of keys) out.push(Number(await field(page, k).inputValue()));
  return out;
};

async function toScreen(page: Page, x: number, y: number) {
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  return [svg.x + (x * svg.width) / 560, svg.y + (y * svg.height) / 360] as const;
}

/** A en (40, 40) y B en (200, 40), de 100 × 60: hueco de 60. C, de
    60 × 40, abajo en (300, 240), seleccionada. */
async function threeRects(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await place(page, { x: 40, y: 40, width: 100, height: 60 });
  await clickRibbonCommand(page, "Rectángulo", "Formas");
  await place(page, { x: 200, y: 40, width: 100, height: 60 });
  await clickRibbonCommand(page, "Rectángulo", "Formas");
  await place(page, { x: 300, y: 240, width: 60, height: 40 });
}

test("a la derecha de B, con un hueco casi de 60, lo iguala y muestra las dos cotas", async ({
  page,
}) => {
  await threeRects(page);
  // Del centro de C (330, 260) a x = 364 + 30: C empezaría en 364 (hueco
  // de 64 con B); y = 63 + 20, en la fila de A y B, lejos de sus bordes.
  await page.mouse.move(...(await toScreen(page, 330, 260)));
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 394, 77)), { steps: 10 });
  await expect(gaps(page)).toHaveCount(2);
  await expect(gaps(page).first()).toHaveAttribute("data-gap", "60");
  if (process.env.OUT) await blocks(page).screenshot({ path: `${process.env.OUT}/gaps.png` });
  await page.mouse.up();
  await expect(gaps(page)).toHaveCount(0);
  // x = 300 + 60; y a la grilla (57 → 60).
  expect(await values(page, ["x", "y"])).toEqual([360, 60]);
});

test("entre A y B lejos, se centra: dos huecos iguales", async ({ page }) => {
  await threeRects(page);
  // B más lejos: de 140 a 300 hay 160; C (60) centrada empieza en 190.
  await blocks(page).locator("rect.diagram-shape").nth(1).click();
  await place(page, { x: 300 });
  await blocks(page).locator("rect.diagram-shape").nth(2).click();
  await page.mouse.move(...(await toScreen(page, 330, 260)));
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 224, 77)), { steps: 10 });
  await expect(gaps(page)).toHaveCount(2);
  await expect(gaps(page).first()).toHaveAttribute("data-gap", "50");
  await page.mouse.up();
  expect((await values(page, ["x"]))[0]).toBe(190);
});

test("con Alt se mueve libre: sin guías, sin cotas y sin grilla", async ({ page }) => {
  await threeRects(page);
  await page.mouse.move(...(await toScreen(page, 330, 260)));
  await page.keyboard.down("Alt");
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 394, 77)), { steps: 10 });
  await expect(gaps(page)).toHaveCount(0);
  await expect(guides(page)).toHaveCount(0);
  await page.mouse.up();
  await page.keyboard.up("Alt");
  const [x, y] = await values(page, ["x", "y"]);
  // Donde quedó el ratón (364, 57), redondeado, no a la grilla ni al hueco.
  expect(Math.abs(x - 364)).toBeLessThanOrEqual(1);
  expect(Math.abs(y - 57)).toBeLessThanOrEqual(1);
});
