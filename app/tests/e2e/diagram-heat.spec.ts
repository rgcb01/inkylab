import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), transferencia de calor (ADR-0107):
 * solo dibujo, al final de la galería Térmica y fluidos. El trazo sale de
 * la física: eso es lo que se comprueba aquí.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const HEAT: [string, string][] = [
  ["Pared compuesta", "heat.compositeWall"],
  ["Red de resistencias térmicas", "heat.resistances"],
  ["Aleta", "heat.fin"],
  ["Tubo aislado", "heat.insulatedPipe"],
  ["Capa límite de convección", "heat.convection"],
  ["Radiación de una superficie", "heat.radiation"],
];
const GROUP = "Térmica y fluidos";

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

/** Puntos del primer `path` de la figura (el trazo principal), líneas y
    círculos. */
async function parts(page: Page, index: number) {
  return blocks(page)
    .locator(".diagram-symbol")
    .nth(index)
    .evaluate((g) => ({
      curve: ((g.querySelector("path")?.getAttribute("d") ?? "").match(/-?[\d.]+(e-?\d+)?/g) ?? [])
        .map(Number)
        .reduce<{ x: number; y: number }[]>(
          (pts, v, i, all) => (i % 2 ? pts : [...pts, { x: v, y: all[i + 1] }]),
          [],
        ),
      lines: [...g.querySelectorAll("line")].map((l) => ({
        x1: Number(l.getAttribute("x1")),
        y1: Number(l.getAttribute("y1")),
        x2: Number(l.getAttribute("x2")),
        y2: Number(l.getAttribute("y2")),
        dash: l.classList.contains("diagram-sym-dash"),
        hatch: l.classList.contains("diagram-sym-hatch"),
      })),
      circles: [...g.querySelectorAll("circle")].map((c) => ({
        cx: Number(c.getAttribute("cx")),
        cy: Number(c.getAttribute("cy")),
        r: Number(c.getAttribute("r")),
      })),
    }));
}

test("la galería Térmica y fluidos ofrece las figuras de calor", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: GROUP })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: `Más: ${GROUP}` });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of HEAT) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada figura de calor entra seleccionada", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id] of HEAT) {
    await clickRibbonCommand(page, name, GROUP);
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
  }
});

test("en la pared compuesta, k·dT/dx es el mismo en cada capa", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Pared compuesta", GROUP);
  await expect(field(page, "text")).toHaveValue(
    "T_{\\infty1}, T_1, T_2, T_3, T_4, T_{\\infty2}, k_1, k_2, k_3, \\dot{Q}",
  );
  const { curve } = await parts(page, 0);
  expect(curve).toHaveLength(4);
  // Conductividades de las capas: 0.8, 0.3 y 0.8 (el aislante en medio).
  const k = [0.8, 0.3, 0.8];
  const flux = k.map(
    (ki, i) => (ki * (curve[i + 1].y - curve[i].y)) / (curve[i + 1].x - curve[i].x),
  );
  for (const f of flux) expect(f / flux[0]).toBeCloseTo(1, 6);
  // La temperatura baja en el sentido del calor (y crece en la hoja).
  expect(flux[0]).toBeGreaterThan(0);
});

test("la red de resistencias tiene un nudo por temperatura", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Red de resistencias térmicas", GROUP);
  await expect(handles(page)).toHaveCount(6);
  await expect(blocks(page).locator(".diagram-label")).toHaveCount(12);
});

test("la aleta de punta aislada sigue cosh m(L − x) / cosh mL", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Aleta", GROUP);
  const { curve, lines } = await parts(page, 0);
  const [base, tip] = [curve[0], curve[curve.length - 1]];
  // La marca de 1 en el eje θ/θ_b: la última línea.
  const one = lines[lines.length - 1];
  const axisY = lines.find((l) => l.y1 === l.y2 && l.x1 === base.x && !l.dash && !l.hatch)!.y1;
  const scale = axisY - one.y1;
  expect((axisY - base.y) / scale).toBeCloseTo(1, 6);
  expect((axisY - tip.y) / scale).toBeCloseTo(1 / Math.cosh(1.5), 6);
  // Punta aislada: la curva llega plana (pendiente casi cero).
  const n = curve.length;
  const endSlope = (curve[n - 1].y - curve[n - 2].y) / (curve[n - 1].x - curve[n - 2].x);
  const startSlope = (curve[1].y - curve[0].y) / (curve[1].x - curve[0].x);
  expect(Math.abs(endSlope)).toBeLessThan(Math.abs(startSlope) * 0.05);
  // La curva está alineada con la aleta: de la pared a la punta.
  const dashed = lines.find((l) => l.dash)!;
  expect(tip.x).toBeCloseTo(dashed.x1, 6);
});

test("el tubo aislado: tres círculos concéntricos, r1 < r2 < r3", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Tubo aislado", GROUP);
  const { circles } = await parts(page, 0);
  const rings = circles.filter((c) => c.r > 10);
  expect(rings).toHaveLength(3);
  for (const c of rings) expect([c.cx, c.cy]).toEqual([rings[0].cx, rings[0].cy]);
  expect(rings[0].r).toBeLessThan(rings[1].r);
  expect(rings[1].r).toBeLessThan(rings[2].r);
});

test("la capa límite sigue el perfil cúbico y vale u_∞ fuera de ella", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Capa límite de convección", GROUP);
  const { curve, lines } = await parts(page, 0);
  const [wall, ...tips] = curve;
  // δ: la punteada horizontal.
  const delta = wall.y - lines.find((l) => l.dash)!.y1;
  const uInf = Math.max(...tips.map((p) => p.x - wall.x));
  for (const p of tips) {
    const eta = (wall.y - p.y) / delta;
    const u = eta >= 1 ? 1 : 1.5 * eta - 0.5 * eta ** 3;
    expect((p.x - wall.x) / uInf).toBeCloseTo(u, 6);
  }
});

test("una figura de calor no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Pared compuesta", "Aleta", "Radiación de una superficie"])
    await clickRibbonCommand(page, name, GROUP);
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
