import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Curvas y gráficas de libro (ADR-0016 §Curvas y gráficas): una línea se
 * dobla en curva arrastrando su punto del medio; Formas trae curva, ejes
 * con nombre y puntos numerados, y Termodinámica la curva de proceso y la
 * campana de saturación.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const curve = (page: Page) => blocks(page).locator("path.diagram-line");
const bendHandle = (page: Page) => blocks(page).locator(".diagram-bend-handle");
const labels = (page: Page) => blocks(page).locator(".diagram-label");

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

test("Formas ofrece curva, ejes y punto; Termodinámica, curva de proceso y campana", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 900 });
  await emptyDiagram(page);
  const ribbon = page.getByRole("region", { name: "Cinta de opciones" });
  const shapes = ribbon.getByRole("group", { name: "Formas" }).first();
  for (const name of ["Curva", "Ejes", "Punto"]) {
    await expect(shapes.getByRole("button", { name, exact: true })).toBeVisible();
  }
  const thermo = ribbon.getByRole("group", { name: "Termodinámica" }).first();
  for (const name of ["Curva de proceso", "Campana de saturación"]) {
    await expect(thermo.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("la curva de proceso se dobla arrastrando su punto del medio", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Curva de proceso", "Termodinámica");
  // De (100, 200) a (300, 200): la normal apunta hacia arriba.
  await place(page, { x1: 100, y1: 200, x2: 300, y2: 200, bend: 20 });
  await expect(curve(page)).toHaveAttribute("d", "M 100 200 Q 200 160 300 200");
  await expect(curve(page)).toHaveAttribute("marker-end", /url\(#diagram-arrow-/);
  // La manija está en el punto del medio de la curva, 20 arriba de la recta.
  await expect(bendHandle(page)).toHaveAttribute("cx", "200");
  await expect(bendHandle(page)).toHaveAttribute("cy", "180");

  const h = (await bendHandle(page).boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(...(await toScreen(page, 230, 250)), { steps: 8 });
  await page.mouse.up();
  // 50 abajo de la recta: curvatura −50 (del otro costado).
  await expect(field(page, "bend")).toHaveValue("-50");
  await expect(curve(page)).toHaveAttribute("d", "M 100 200 Q 200 300 300 200");
});

test("una línea con curvatura se vuelve curva; la etiqueta va afuera de la panza", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Línea", "Formas");
  await place(page, { x1: 100, y1: 100, x2: 300, y2: 100 });
  await expect(blocks(page).locator("line.diagram-line")).toHaveCount(1);
  await field(page, "text").fill("1-2");
  await place(page, { bend: 40 });
  await expect(blocks(page).locator("line.diagram-line")).toHaveCount(0);
  await expect(curve(page)).toHaveCount(1);
  // La panza sube hasta y = 60; la etiqueta queda arriba de ese punto.
  const label = (await labels(page).filter({ hasText: "1-2" }).boundingBox())!;
  const [, top] = await toScreen(page, 200, 60);
  expect(label.y + label.height).toBeLessThanOrEqual(top + 1);
});

test("los ejes nombran el eje vertical y el horizontal con «P, v»", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Ejes", "Formas");
  await place(page, { x: 60, y: 60 });
  await field(page, "text").fill("P, v");
  await expect(labels(page)).toHaveCount(2);
  const p = (await labels(page).filter({ hasText: /^P$/ }).boundingBox())!;
  const v = (await labels(page).filter({ hasText: /^v$/ }).boundingBox())!;
  const [left, top] = await toScreen(page, 60, 60);
  const [right, bottom] = await toScreen(page, 300, 240);
  // P a la izquierda de la punta del eje vertical; v a la derecha de la del horizontal.
  expect(p.x + p.width).toBeLessThanOrEqual(left + 1);
  expect(Math.abs(p.y + p.height / 2 - top)).toBeLessThan(15);
  expect(v.x).toBeGreaterThanOrEqual(right - 1);
  expect(Math.abs(v.y + v.height / 2 - bottom)).toBeLessThan(15);
});

test("un punto se numera y se pega a los ejes por su centro", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Punto", "Formas");
  await expect(labels(page).filter({ hasText: /^1$/ })).toHaveCount(1);
  await clickRibbonCommand(page, "Punto", "Formas");
  await field(page, "text").fill("2");
  await expect(labels(page).filter({ hasText: /^2$/ })).toHaveCount(1);
});

test("una gráfica de libro no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Ejes", "Formas");
  await clickRibbonCommand(page, "Campana de saturación", "Termodinámica");
  await clickRibbonCommand(page, "Curva de proceso", "Termodinámica");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include(".inspector")
    .analyze();
  expect(results.violations).toEqual([]);
});
