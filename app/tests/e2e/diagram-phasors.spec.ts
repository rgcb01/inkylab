import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), fasores y potencia (ADR-0104):
 * solo dibujo, al final de la galería Eléctrica, con los ángulos de
 * verdad en la figura.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const PHASORS: [string, string, number][] = [
  ["Diagrama fasorial", "phasors.diagram", 2],
  ["Triángulo de potencias", "phasors.powerTriangle", 2],
  ["Triángulo de impedancias", "phasors.impedanceTriangle", 2],
  ["Fasores trifásicos", "phasors.threePhase", 1],
  ["Conexión en estrella", "phasors.wye", 4],
  ["Conexión en delta", "phasors.delta", 3],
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

/** Los trazos continuos de la figura `index`: el cuerpo de cada flecha. */
async function shafts(page: Page, index: number) {
  return blocks(page)
    .locator(".diagram-symbol")
    .nth(index)
    .evaluate((g) =>
      [...g.querySelectorAll("line")]
        .map((l) => ({
          x1: Number(l.getAttribute("x1")),
          y1: Number(l.getAttribute("y1")),
          x2: Number(l.getAttribute("x2")),
          y2: Number(l.getAttribute("y2")),
          dash: l.classList.contains("diagram-sym-dash"),
        }))
        .filter((l) => !l.dash),
    ) as Promise<Seg[]>;
}

/** Ángulo de un trazo en grados, contra las manecillas (y hacia arriba). */
const angleOf = (l: Seg) => (Math.atan2(l.y1 - l.y2, l.x2 - l.x1) * 180) / Math.PI;

test("la galería Eléctrica ofrece los fasores y la potencia", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Eléctrica" })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: "Más: Eléctrica" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of PHASORS) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada figura entra con sus puntos de conexión", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id, ports] of PHASORS) {
    await clickRibbonCommand(page, name, "Eléctrica");
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
    await expect(handles(page)).toHaveCount(ports);
  }
});

test("la corriente se atrasa φ y el rótulo escribe la φ griega", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Diagrama fasorial", "Eléctrica");
  await expect(field(page, "text")).toHaveValue("V, I, \\varphi");
  await expect(blocks(page).locator(".diagram-label").filter({ hasText: "φ" })).toHaveCount(1);
  await expect(blocks(page).locator(".diagram-label").filter({ hasText: "varphi" })).toHaveCount(0);
  const [V, I] = await shafts(page, 0);
  expect(angleOf(V)).toBeCloseTo(0, 3);
  expect(angleOf(I)).toBeCloseTo(-30, 3);
  // Los dos salen del mismo punto.
  expect([I.x1, I.y1]).toEqual([V.x1, V.y1]);
});

test("el triángulo de potencias es recto: P horizontal, Q vertical y S los une", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Triángulo de potencias", "Eléctrica");
  await expect(field(page, "text")).toHaveValue("P, Q, S, \\varphi");
  const [P, Q, S] = await shafts(page, 0);
  expect(angleOf(P)).toBeCloseTo(0, 3);
  expect(angleOf(Q)).toBeCloseTo(90, 3);
  expect(angleOf(S)).toBeCloseTo(35, 3);
  // S empieza con P y acaba con Q (donde acaban las puntas).
  expect([S.x1, S.y1]).toEqual([P.x1, P.y1]);
  expect(Q.x1).toBeCloseTo(P.x2 + 6, 3);
  await clickRibbonCommand(page, "Triángulo de impedancias", "Eléctrica");
  await expect(field(page, "text")).toHaveValue("R, X_L, Z, \\theta");
});

test("los fasores trifásicos miden lo mismo y van a 120°; la estrella, igual", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Fasores trifásicos", "Eléctrica");
  const three = await shafts(page, 0);
  expect(three).toHaveLength(3);
  const lengths = three.map((l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1));
  for (const len of lengths) expect(len).toBeCloseTo(lengths[0], 3);
  expect(three.map(angleOf).map((a) => Math.round(a))).toEqual([0, -120, 120]);
  // La estrella: tres ramas del neutro a los bornes a, b y c, a 120°.
  await clickRibbonCommand(page, "Conexión en estrella", "Eléctrica");
  await expect(field(page, "text")).toHaveValue("a, b, c, n");
  const dots = await blocks(page)
    .locator(".diagram-symbol")
    .nth(1)
    .locator("circle")
    .evaluateAll((cs) =>
      cs.map((c) => [Number(c.getAttribute("cx")), Number(c.getAttribute("cy"))]),
    );
  const [a, b, c, n] = dots;
  const arm = (p: number[]) => Math.hypot(p[0] - n[0], p[1] - n[1]);
  expect(arm(b)).toBeCloseTo(arm(a), 3);
  expect(arm(c)).toBeCloseTo(arm(a), 3);
  const ang = (p: number[]) => (Math.atan2(n[1] - p[1], p[0] - n[0]) * 180) / Math.PI;
  expect([a, b, c].map(ang).map((x) => Math.round(x))).toEqual([90, -30, -150]);
});

test("un circuito trifásico no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Diagrama fasorial", "Conexión en estrella", "Conexión en delta"])
    await clickRibbonCommand(page, name, "Eléctrica");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
