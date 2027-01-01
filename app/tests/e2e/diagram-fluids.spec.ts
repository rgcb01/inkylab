import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), biblioteca Fluidos (ADR-0099):
 * figuras de libro de mecánica de fluidos, solo dibujo, en la galería
 * «Térmica y fluidos» junto con las de termodinámica.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const FLUIDS: [string, string, number][] = [
  ["Depósito abierto", "fluids.openTank", 3],
  ["Superficie libre", "fluids.freeSurface", 2],
  ["Manómetro en U", "fluids.uManometer", 2],
  ["Piezómetro", "fluids.piezometer", 2],
  ["Tubo de Pitot", "fluids.pitot", 2],
  ["Tubo de Venturi", "fluids.venturi", 4],
  ["Compuerta sumergida", "fluids.submergedGate", 2],
  ["Tubería", "fluids.pipe", 2],
  ["Codo", "fluids.elbow", 2],
  ["Te", "fluids.tee", 3],
  ["Reducción", "fluids.reducer", 2],
];

test.use({ viewport: { width: 1920, height: 900 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
  await expect(blocks(page).locator("[data-shape-id]")).toHaveCount(0);
}

test("la galería Térmica y fluidos de la cinta ofrece las figuras de fluidos", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Térmica y fluidos" })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: "Más: Térmica y fluidos" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of FLUIDS) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
  // Van después de los 22 de termodinámica; al final, las 6 de calor
  // (ADR-0107), las 11 de procesos químicos (ADR-0109) y las 19 de
  // química orgánica (ADR-0110).
  await expect(where.locator(".symbol-preview svg")).toHaveCount(22 + FLUIDS.length + 6 + 11 + 19);
});

test("cada figura entra con sus puntos de conexión", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id, ports] of FLUIDS) {
    await clickRibbonCommand(page, name, "Térmica y fluidos");
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
    await expect(handles(page)).toHaveCount(ports);
  }
});

test("el depósito abierto marca la superficie libre con ▽", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Depósito abierto", "Térmica y fluidos");
  await expect(inspector(page).getByText("Selección: Depósito abierto")).toBeVisible();
  // El ▽: un triángulo con la punta abajo (en la superficie).
  const tri = blocks(page).locator(".diagram-symbol polygon").first();
  const pts = ((await tri.getAttribute("points")) ?? "")
    .trim()
    .split(/\s+/)
    .map((p) => p.split(",").map(Number));
  expect(pts).toHaveLength(3);
  expect(pts[2][1]).toBeGreaterThan(pts[0][1]);
  expect(pts[2][1]).toBeGreaterThan(pts[1][1]);
});

test("el manómetro en U lleva la etiqueta h; la compuerta, sus flechas de presión", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Manómetro en U", "Térmica y fluidos");
  await expect(field(page, "text")).toHaveValue("h");
  await clickRibbonCommand(page, "Compuerta sumergida", "Térmica y fluidos");
  // Seis flechas que crecen con la profundidad: seis puntas de flecha y
  // el ▽ de la superficie.
  const gate = blocks(page).locator(".diagram-symbol").nth(1);
  await expect(gate.locator("polygon")).toHaveCount(7);
  const lengths = await gate.locator("line").evaluateAll((lines) =>
    lines
      .map((l) => ({
        y1: Number(l.getAttribute("y1")),
        y2: Number(l.getAttribute("y2")),
        len: Number(l.getAttribute("x2")) - Number(l.getAttribute("x1")),
      }))
      .filter((l) => l.y1 === l.y2 && l.len > 0),
  );
  // Las horizontales de las flechas (sin la superficie ni el fondo), de
  // arriba abajo, son cada vez más largas.
  const arrows = lengths.slice(-6).map((l) => l.len);
  for (let i = 1; i < arrows.length; i++) expect(arrows[i]).toBeGreaterThan(arrows[i - 1]);
});

test("un tubo de Venturi tiene tomas de presión a la entrada y en la garganta", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Tubo de Venturi", "Térmica y fluidos");
  await field(page, "x").fill("100");
  await field(page, "y").fill("100");
  await expect(field(page, "y")).toHaveValue("100");
  // Ancho 140 × alto 50: entrada (100, 125), salida (240, 125), tomas en
  // la pared de arriba.
  const centers = await handles(page).evaluateAll((els) =>
    els.map((el) => [
      Math.round(Number(el.getAttribute("cx")) * 10) / 10,
      Math.round(Number(el.getAttribute("cy")) * 10) / 10,
    ]),
  );
  expect(centers).toEqual([
    [100, 125],
    [240, 125],
    [116.8, 104],
    [165.8, 116],
  ]);
});

test("una instalación de fluidos no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Depósito abierto", "Tubería", "Codo", "Manómetro en U"])
    await clickRibbonCommand(page, name, "Térmica y fluidos");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
