import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), máquinas y mecanismos (ADR-0102):
 * solo dibujo, al final de la galería Dinámica, pero con la geometría de
 * un mecanismo de verdad: eso es lo que se comprueba aquí.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const MECHANISMS: [string, string, number][] = [
  ["Biela-manivela", "mechanisms.sliderCrank", 3],
  ["Mecanismo de cuatro barras", "mechanisms.fourBar", 2],
  ["Engranes", "mechanisms.gears", 4],
  ["Disco que rueda", "mechanisms.rollingDisk", 3],
  ["Bloque con fricción", "mechanisms.frictionBlock", 4],
  ["Transmisión por banda", "mechanisms.beltDrive", 2],
  ["Leva y seguidor", "mechanisms.cam", 2],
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

type Circle = { x: number; y: number; r: number; dash: boolean };
type Seg = { x1: number; y1: number; x2: number; y2: number };

/** Los círculos y los segmentos de la figura `index`. */
async function geometry(page: Page, index: number) {
  return blocks(page)
    .locator(".diagram-symbol")
    .nth(index)
    .evaluate((g) => ({
      circles: [...g.querySelectorAll("circle")].map((c) => ({
        x: Number(c.getAttribute("cx")),
        y: Number(c.getAttribute("cy")),
        r: Number(c.getAttribute("r")),
        dash: c.classList.contains("diagram-sym-dash"),
      })),
      lines: [...g.querySelectorAll("line")].map((l) => ({
        x1: Number(l.getAttribute("x1")),
        y1: Number(l.getAttribute("y1")),
        x2: Number(l.getAttribute("x2")),
        y2: Number(l.getAttribute("y2")),
      })),
    })) as Promise<{ circles: Circle[]; lines: Seg[] }>;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
/** Las articulaciones: los círculos de radio 3.5. */
const pins = (g: { circles: Circle[] }) => g.circles.filter((c) => c.r === 3.5);

test("la galería Dinámica ofrece las máquinas y mecanismos", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Dinámica" })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: "Más: Dinámica" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of MECHANISMS) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada figura entra con sus puntos de conexión", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id, ports] of MECHANISMS) {
    await clickRibbonCommand(page, name, "Dinámica");
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
    await expect(handles(page)).toHaveCount(ports);
  }
});

test("la biela-manivela y el cuatro barras cierran con sus longitudes", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Biela-manivela", "Dinámica");
  await expect(field(page, "text")).toHaveValue("O, A, B");
  await clickRibbonCommand(page, "Mecanismo de cuatro barras", "Dinámica");
  await expect(field(page, "text")).toHaveValue("A, B, O_2, O_4");
  // Biela-manivela de 190 × 90: manivela 0.15·190, biela 0.45·190, y la
  // corredera B a la altura del eje O.
  const [O, A, B] = pins(await geometry(page, 0));
  expect(dist(O, A)).toBeCloseTo(0.15 * 190, 2);
  expect(dist(A, B)).toBeCloseTo(0.45 * 190, 2);
  expect(B.y).toBeCloseTo(O.y, 2);
  // Cuatro barras de 180 de ancho: manivela 0.2, acoplador 0.58 y
  // balancín 0.38 del ancho.
  const [O2, O4, A2, B2] = pins(await geometry(page, 1));
  expect(dist(O2, A2)).toBeCloseTo(0.2 * 180, 2);
  expect(dist(A2, B2)).toBeCloseTo(0.58 * 180, 2);
  expect(dist(O4, B2)).toBeCloseTo(0.38 * 180, 2);
  expect(O2.y).toBeCloseTo(O4.y, 2);
});

test("los engranes se tocan en sus círculos primitivos y la banda es tangente", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Engranes", "Dinámica");
  await clickRibbonCommand(page, "Transmisión por banda", "Dinámica");
  // Los primitivos (punteados): la distancia entre centros es la suma de
  // los radios.
  const [p1, p2] = (await geometry(page, 0)).circles.filter((c) => c.dash);
  expect(dist(p1, p2)).toBeCloseTo(p1.r + p2.r, 2);
  // La banda: cada tramo recto es perpendicular al radio en sus dos
  // puntos de tangencia, y empieza y acaba sobre las poleas.
  const belt = await geometry(page, 1);
  const [c1, c2] = belt.circles.filter((c) => c.r > 5);
  expect(belt.lines).toHaveLength(2);
  for (const l of belt.lines) {
    const t1 = { x: l.x1, y: l.y1 };
    const t2 = { x: l.x2, y: l.y2 };
    expect(dist(t1, c1)).toBeCloseTo(c1.r, 2);
    expect(dist(t2, c2)).toBeCloseTo(c2.r, 2);
    const dx = t2.x - t1.x;
    const dy = t2.y - t1.y;
    const len = Math.hypot(dx, dy);
    expect(((t1.x - c1.x) * dx + (t1.y - c1.y) * dy) / (c1.r * len)).toBeCloseTo(0, 3);
    expect(((t2.x - c2.x) * dx + (t2.y - c2.y) * dy) / (c2.r * len)).toBeCloseTo(0, 3);
  }
});

test("el disco rueda sobre el piso: toca en P, con ω y v", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Disco que rueda", "Dinámica");
  await expect(field(page, "text")).toHaveValue("\\omega, v, P");
  const disk = await geometry(page, 0);
  const wheel = disk.circles.reduce((a, b) => (b.r > a.r ? b : a));
  // El piso: la primera línea, horizontal; el disco lo toca.
  const floor = disk.lines[0];
  expect(floor.y1).toBeCloseTo(floor.y2, 3);
  expect(wheel.y + wheel.r).toBeCloseTo(floor.y1, 2);
  // P, en el punto de contacto.
  expect(disk.circles.some((c) => c.r === 2.5 && c.x === wheel.x && c.y === floor.y1)).toBe(true);
});

test("un mecanismo no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Biela-manivela", "Engranes", "Leva y seguidor"])
    await clickRibbonCommand(page, name, "Dinámica");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
