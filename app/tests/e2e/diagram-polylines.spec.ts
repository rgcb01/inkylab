import { test, expect, type Page } from "@playwright/test";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Curvas libres, polilíneas y arcos (ADR-0038): una línea puede tener
 * vértices de en medio (tramos rectos o una curva suave por ellos), o ser
 * un arco de círculo de verdad; el Inspector cambia de un trazo a otro.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const stroke = (page: Page) => blocks(page).locator(".diagram-line");
const vertexes = (page: Page) => blocks(page).locator(".diagram-vertex-handle");
const adders = (page: Page) => blocks(page).locator(".diagram-vertex-add");

test.use({ viewport: { width: 1600, height: 900 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
}

async function place(page: Page, values: Record<string, number>) {
  for (const [key, value] of Object.entries(values)) {
    await field(page, key).fill(String(value));
    await field(page, key).press("Enter");
    await expect(field(page, key)).toHaveValue(String(value));
  }
}

async function toScreen(page: Page, x: number, y: number) {
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  return [svg.x + (x * svg.width) / 560, svg.y + (y * svg.height) / 360] as const;
}

async function center(page: Page, handle: ReturnType<Page["locator"]>) {
  const b = (await handle.boundingBox())!;
  return [b.x + b.width / 2, b.y + b.height / 2] as const;
}

async function at(handle: ReturnType<Page["locator"]>) {
  return [Number(await handle.getAttribute("cx")), Number(await handle.getAttribute("cy"))];
}

test("Formas trae curva libre, polilínea y arco; Estática, la cota angular", async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 900 });
  await emptyDiagram(page);
  const ribbon = page.getByRole("region", { name: "Cinta de opciones" });
  const shapes = ribbon.getByRole("group", { name: "Formas" }).first();
  for (const name of ["Curva libre", "Polilínea", "Arco"]) {
    await expect(shapes.getByRole("button", { name, exact: true })).toBeVisible();
  }

  // La cota angular: un arco con sus dos puntas y θ.
  await clickRibbonCommand(page, "Cota angular", "Estática");
  await expect(field(page, "trace")).toHaveValue("arc");
  await expect(stroke(page)).toHaveAttribute("marker-start", /url\(#diagram-arrow-/);
  await expect(stroke(page)).toHaveAttribute("marker-end", /url\(#diagram-arrow-/);
  await expect(blocks(page).locator(".diagram-label")).toHaveText("θ");
});

test("un arco es un arco de círculo de verdad por sus extremos y su punto del medio", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Arco", "Formas");
  await expect(field(page, "trace")).toHaveValue("arc");
  // De (100, 200) a (300, 200) con panza 100: media circunferencia de
  // radio 100 con centro en (200, 200).
  await place(page, { x1: 100, y1: 200, x2: 300, y2: 200, bend: 100 });
  await expect(stroke(page)).toHaveAttribute("d", "M 100 200 A 100 100 0 0 1 300 200");
  // Cada punto del trazo está a 100 del centro.
  const radii = await stroke(page).evaluate((el) => {
    const path = el as SVGPathElement;
    const len = path.getTotalLength();
    return [0.1, 0.25, 0.5, 0.75, 0.9].map((t) => {
      const p = path.getPointAtLength(len * t);
      return Math.hypot(p.x - 200, p.y - 200);
    });
  });
  for (const r of radii) expect(r).toBeCloseTo(100, 1);
  const top = await stroke(page).evaluate((el) => {
    const path = el as SVGPathElement;
    const p = path.getPointAtLength(path.getTotalLength() / 2);
    return [p.x, p.y];
  });
  expect(top[0]).toBeCloseTo(200, 1);
  expect(top[1]).toBeCloseTo(100, 1);

  // Pasar a curva vuelve a la Bézier con la misma panza.
  await field(page, "trace").selectOption("curve");
  await expect(stroke(page)).toHaveAttribute("d", "M 100 200 Q 200 0 300 200");
});

test("polilínea: mover, agregar y quitar vértices; curva libre y recta", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Polilínea", "Formas");
  await expect(field(page, "trace")).toHaveValue("polyline");
  await expect(vertexes(page)).toHaveCount(2);
  await expect(adders(page)).toHaveCount(3);
  await expect(inspector(page).getByText(/2 vértices/)).toBeVisible();
  // Sin curvatura: la polilínea no la usa.
  await expect(field(page, "bend")).toHaveCount(0);

  // Mover el primer vértice a (200, 60).
  await page.waitForTimeout(600);
  await page.mouse.move(...(await center(page, vertexes(page).first())));
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 200, 60)), { steps: 8 });
  await page.mouse.up();
  expect(await at(vertexes(page).first())).toEqual([200, 60]);
  await expect(stroke(page)).toHaveAttribute("d", /L 200 60 /);

  // Agregar uno arrastrando el punto chico del primer tramo.
  await page.waitForTimeout(600);
  await page.mouse.move(...(await center(page, adders(page).first())));
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 120, 160)), { steps: 8 });
  await page.mouse.up();
  await expect(vertexes(page)).toHaveCount(3);
  expect(await at(vertexes(page).first())).toEqual([120, 160]);
  await expect(inspector(page).getByText(/3 vértices/)).toBeVisible();

  // Doble clic en un vértice lo quita; Ctrl+Z lo devuelve.
  await page.waitForTimeout(600);
  await page.mouse.dblclick(...(await center(page, vertexes(page).first())));
  await expect(vertexes(page)).toHaveCount(2);
  await page.waitForTimeout(600);
  await page.keyboard.press("Control+z");
  await expect(vertexes(page)).toHaveCount(3);

  // Curva libre: una curva suave por los mismos vértices.
  await field(page, "trace").selectOption("smooth");
  await expect(stroke(page)).toHaveAttribute("d", /^M [\d.]+ [\d.]+ C /);
  await expect(vertexes(page)).toHaveCount(3);

  // Moverla entera (agarrándola lejos de sus manijas) corre también
  // sus vértices, lo mismo en x que en y.
  const before = await at(vertexes(page).nth(1));
  await page.waitForTimeout(600);
  const grab = await stroke(page).evaluate((el) => {
    const path = el as SVGPathElement;
    const p = path.getPointAtLength(path.getTotalLength() * 0.15);
    return [p.x, p.y] as const;
  });
  const from = await toScreen(page, grab[0], grab[1]);
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(from[0] + 40, from[1] + 40, { steps: 8 });
  await page.mouse.up();
  const after = await at(vertexes(page).nth(1));
  expect(after[0]).toBeGreaterThan(before[0]);
  expect(after[0] - before[0]).toBe(after[1] - before[1]);

  // Recta: sin vértices, un <line>.
  await field(page, "trace").selectOption("straight");
  await expect(vertexes(page)).toHaveCount(0);
  await expect(blocks(page).locator("line.diagram-line")).toHaveCount(1);
});
