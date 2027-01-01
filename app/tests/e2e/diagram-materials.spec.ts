import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), resistencia de materiales
 * (ADR-0100): secciones con su centroide, elemento de esfuerzos, círculo
 * de Mohr y viga deformada; solo dibujo, al final de la galería Estática.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const MATERIALS: [string, string, number][] = [
  ["Sección rectangular", "materials.sectionRect", 4],
  ["Sección I", "materials.sectionI", 4],
  ["Sección T", "materials.sectionT", 4],
  ["Sección canal (C)", "materials.sectionChannel", 4],
  ["Sección circular hueca", "materials.sectionHollowCircle", 4],
  ["Elemento de esfuerzos", "materials.stressElement", 4],
  ["Círculo de Mohr", "materials.mohrCircle", 2],
  ["Viga deformada", "materials.deflectedBeam", 3],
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

/** El centroide (⊕) de la sección, en fracciones de su marco. */
async function centroid(page: Page, index: number) {
  const sym = blocks(page).locator(".diagram-symbol").nth(index);
  return sym.evaluate((g) => {
    const mark = g.querySelector('circle[r="3.5"]')!;
    const lines = [...g.querySelectorAll("line")];
    // Los ejes punteados van de borde a borde del marco.
    const xs = lines.flatMap((l) => [Number(l.getAttribute("x1")), Number(l.getAttribute("x2"))]);
    const ys = lines.flatMap((l) => [Number(l.getAttribute("y1")), Number(l.getAttribute("y2"))]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return {
      x: (Number(mark.getAttribute("cx")) - x0) / (x1 - x0),
      y: (Number(mark.getAttribute("cy")) - y0) / (y1 - y0),
    };
  });
}

test("la galería Estática ofrece las figuras de resistencia de materiales", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Estática" })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: "Más: Estática" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of MATERIALS) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada figura entra con sus puntos de conexión", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id, ports] of MATERIALS) {
    await clickRibbonCommand(page, name, "Estática");
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
    await expect(handles(page)).toHaveCount(ports);
  }
});

test("el centroide de cada sección cae donde debe: la T arriba, la canal hacia el alma", async ({
  page,
}) => {
  await emptyDiagram(page);
  for (const name of ["Sección rectangular", "Sección I", "Sección T", "Sección canal (C)"])
    await clickRibbonCommand(page, name, "Estática");
  const [rect, i, t, c] = [
    await centroid(page, 0),
    await centroid(page, 1),
    await centroid(page, 2),
    await centroid(page, 3),
  ];
  // Simétricas: al centro.
  for (const s of [rect, i]) {
    expect(s.x).toBeCloseTo(0.5, 3);
    expect(s.y).toBeCloseTo(0.5, 3);
  }
  // T (patín arriba): en el eje de simetría y arriba de la mitad. Patín
  // y alma de 20 % del alto y del ancho del perfil, que ocupa el 72 % del
  // marco: ȳ = (0.2·0.1 + 0.16·0.6)/0.36 = 0.3222 del perfil, o sea
  // 0.14 + 0.72·0.3222 = 0.372 del marco.
  expect(t.x).toBeCloseTo(0.5, 3);
  expect(t.y).toBeCloseTo(0.372, 3);
  // Canal (alma a la izquierda): a media altura y hacia el alma.
  expect(c.y).toBeCloseTo(0.5, 3);
  expect(c.x).toBeLessThan(0.45);
});

test("el elemento de esfuerzos lleva σx, σy y τxy; el círculo de Mohr, sus ejes y puntos", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Elemento de esfuerzos", "Estática");
  await expect(field(page, "text")).toHaveValue("\\sigma_x, \\sigma_y, \\tau_{xy}");
  // Las tres etiquetas, cada una en su lugar, con letra griega y subíndice.
  const element = blocks(page).locator(".diagram-label").filter({ hasText: "σ" });
  await expect(element).toHaveCount(2);
  await expect(blocks(page).locator(".diagram-label").filter({ hasText: "τ" })).toHaveCount(1);
  // Ocho flechas: cuatro normales y cuatro cortantes.
  await expect(blocks(page).locator(".diagram-symbol").first().locator("polygon")).toHaveCount(8);
  await clickRibbonCommand(page, "Círculo de Mohr", "Estática");
  await expect(field(page, "text")).toHaveValue("\\sigma, \\tau, C, X, Y");
  const mohr = blocks(page).locator(".diagram-symbol").nth(1);
  // Los extremos X y Y del diámetro quedan en el círculo, opuestos por el
  // centro C.
  const pts = await mohr.evaluate((g) => {
    const cs = [...g.querySelectorAll("circle")].map((c) => ({
      x: Number(c.getAttribute("cx")),
      y: Number(c.getAttribute("cy")),
      r: Number(c.getAttribute("r")),
    }));
    return { circle: cs[0], marks: cs.slice(1) };
  });
  const [center, x, y] = pts.marks;
  expect(center.x).toBeCloseTo(pts.circle.x, 3);
  expect(center.y).toBeCloseTo(pts.circle.y, 3);
  expect(Math.hypot(x.x - center.x, x.y - center.y)).toBeCloseTo(pts.circle.r, 3);
  expect(x.x + y.x).toBeCloseTo(2 * center.x, 3);
  expect(x.y + y.y).toBeCloseTo(2 * center.y, 3);
});

test("la viga deformada baja entre los apoyos y acota la flecha máxima", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Viga deformada", "Estática");
  await expect(field(page, "text")).toHaveValue("\\delta_{max}");
  const beam = blocks(page).locator(".diagram-symbol").first();
  // La elástica: una cuadrática que sale y llega a la altura del eje.
  const d = (await beam.locator("path").first().getAttribute("d")) ?? "";
  const n = d.match(/-?[\d.]+/g)!.map(Number);
  expect(n).toHaveLength(6);
  expect(n[1]).toBeCloseTo(n[5], 3);
  expect(n[3]).toBeGreaterThan(n[1]);
  // El eje sin carga, punteado.
  await expect(beam.locator("line.diagram-sym-dash")).toHaveCount(1);
});

test("un ejercicio de resistencia de materiales no tiene violaciones de accesibilidad", async ({
  page,
}) => {
  await emptyDiagram(page);
  for (const name of ["Sección T", "Elemento de esfuerzos", "Círculo de Mohr", "Viga deformada"])
    await clickRibbonCommand(page, name, "Estática");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
