import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), señales y respuesta (ADR-0106):
 * solo dibujo, al final de la galería Control. Las curvas salen de su
 * fórmula: eso es lo que se comprueba aquí.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const SIGNALS: [string, string][] = [
  ["Escalón", "signals.step"],
  ["Impulso", "signals.impulse"],
  ["Rampa", "signals.ramp"],
  ["Senoide", "signals.sine"],
  ["Onda cuadrada", "signals.square"],
  ["Onda triangular", "signals.triangle"],
  ["Decaimiento exponencial", "signals.decay"],
  ["Respuesta al escalón", "signals.stepResponse"],
  ["Diagrama de Bode", "signals.bode"],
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

type Seg = { x1: number; y1: number; x2: number; y2: number; dash: boolean };

/** Líneas, puntos marcados y la curva (el primer `path`) de la figura. */
async function parts(page: Page, index: number) {
  return blocks(page)
    .locator(".diagram-symbol")
    .nth(index)
    .evaluate((g) => ({
      lines: [...g.querySelectorAll("line")].map((l) => ({
        x1: Number(l.getAttribute("x1")),
        y1: Number(l.getAttribute("y1")),
        x2: Number(l.getAttribute("x2")),
        y2: Number(l.getAttribute("y2")),
        dash: l.classList.contains("diagram-sym-dash"),
      })),
      dots: [...g.querySelectorAll('circle[r="2.5"]')].map((c) => ({
        x: Number(c.getAttribute("cx")),
        y: Number(c.getAttribute("cy")),
      })),
      curve: ((g.querySelector("path")?.getAttribute("d") ?? "").match(/-?[\d.]+(e-?\d+)?/g) ?? [])
        .map(Number)
        .reduce<{ x: number; y: number }[]>(
          (pts, v, i, all) => (i % 2 ? pts : [...pts, { x: v, y: all[i + 1] }]),
          [],
        ),
    })) as Promise<{
    lines: Seg[];
    dots: { x: number; y: number }[];
    curve: { x: number; y: number }[];
  }>;
}

test("la galería Control ofrece las señales y la respuesta", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Control" })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: "Más: Control" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of SIGNALS) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada señal entra con el origen como punto de conexión", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id] of SIGNALS) {
    await clickRibbonCommand(page, name, "Control");
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
    await expect(handles(page)).toHaveCount(1);
  }
});

test("la respuesta subamortiguada sobrepasa lo que dice la fórmula (ζ = 0.3)", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Respuesta al escalón", "Control");
  await expect(field(page, "text")).toHaveValue("c(t), M_p, t_p, t_s");
  const { lines, dots } = await parts(page, 0);
  // El eje t es la primera línea; el valor final, la primera punteada.
  const axisY = lines[0].y1;
  const final = lines.find((l) => l.dash)!;
  const [peak] = dots;
  const overshoot = Math.exp((-0.3 * Math.PI) / Math.sqrt(1 - 0.09));
  expect((axisY - peak.y) / (axisY - final.y1)).toBeCloseTo(1 + overshoot, 3);
});

test("el decaimiento pasa por 1/e en τ, donde su tangente en 0 corta el eje", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Decaimiento exponencial", "Control");
  const { lines, dots, curve } = await parts(page, 0);
  const axisY = lines[0].y1;
  const start = curve[0];
  const amp = axisY - start.y;
  const [mark] = dots;
  expect((axisY - mark.y) / amp).toBeCloseTo(Math.exp(-1), 3);
  // La tangente: la primera punteada, de la curva en 0 al eje, en x = τ.
  const tangent = lines.find((l) => l.dash)!;
  expect([tangent.x1, tangent.y1]).toEqual([start.x, start.y]);
  expect(tangent.y2).toBeCloseTo(axisY, 3);
  expect(tangent.x2).toBeCloseTo(mark.x, 3);
  // Y es tangente de verdad: tiene la pendiente de la curva en 0.
  const slope = (curve[1].y - curve[0].y) / (curve[1].x - curve[0].x);
  const tSlope = (tangent.y2 - tangent.y1) / (tangent.x2 - tangent.x1);
  expect(tSlope / slope).toBeCloseTo(1, 1);
});

test("en Bode, la curva real pasa 3 dB abajo de las asíntotas en ω_c", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Diagrama de Bode", "Control");
  await expect(field(page, "text")).toHaveValue("|G| (dB), \\omega_c, −20 dB/déc");
  const { lines, curve } = await parts(page, 0);
  // Asíntotas punteadas: la plana, la que baja y la marca de ω_c.
  const [flat, slope, corner] = lines.filter((l) => l.dash);
  expect(flat.y1).toBeCloseTo(flat.y2, 3);
  expect(corner.x1).toBeCloseTo(flat.x2, 3);
  const atCorner = curve.find((p) => Math.abs(p.x - corner.x1) < 1e-6)!;
  // 40 dB ocupan 0.55 del alto (110): 3.01 dB abajo de la esquina.
  const dbScale = (0.55 * 110) / 40;
  expect((atCorner.y - flat.y1) / dbScale).toBeCloseTo(10 * Math.log10(2), 2);
  // −20 dB por década: una década a la derecha baja 20 dB.
  const decade = slope.x2 - slope.x1;
  expect((slope.y2 - slope.y1) / dbScale).toBeCloseTo((20 * decade) / (flat.x2 - flat.x1), 2);
});

test("la onda cuadrada pasa la mitad del periodo arriba y la mitad abajo", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Onda cuadrada", "Control");
  const { curve } = await parts(page, 0);
  const flats = curve
    .slice(1)
    .map((p, i) => ({ dx: p.x - curve[i].x, dy: p.y - curve[i].y }))
    .filter((s) => Math.abs(s.dy) < 1e-6);
  expect(flats.length).toBeGreaterThanOrEqual(4);
  for (const f of flats) expect(f.dx).toBeCloseTo(flats[0].dx, 3);
});

test("una figura de señales no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Senoide", "Respuesta al escalón", "Diagrama de Bode"])
    await clickRibbonCommand(page, name, "Control");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
