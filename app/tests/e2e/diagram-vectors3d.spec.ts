import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), vectores en el espacio (ADR-0103):
 * solo dibujo, al final de la galería Estática, en la proyección oblicua
 * de los libros; las componentes caen de verdad en los planos.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const VECTORS: [string, string][] = [
  ["Ejes x, y, z", "vectors3d.axes"],
  ["Vector en el espacio", "vectors3d.vector"],
  ["Ángulos directores", "vectors3d.directionAngles"],
  ["Vectores unitarios i, j, k", "vectors3d.unitVectors"],
  ["Fuerza en la diagonal de una caja", "vectors3d.boxDiagonal"],
  ["Producto cruz", "vectors3d.crossProduct"],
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

async function lines(page: Page, index: number) {
  return blocks(page)
    .locator(".diagram-symbol")
    .nth(index)
    .evaluate((g) =>
      [...g.querySelectorAll("line")].map((l) => ({
        x1: Number(l.getAttribute("x1")),
        y1: Number(l.getAttribute("y1")),
        x2: Number(l.getAttribute("x2")),
        y2: Number(l.getAttribute("y2")),
        dash: l.classList.contains("diagram-sym-dash"),
      })),
    ) as Promise<Seg[]>;
}

test("la galería Estática ofrece los vectores en el espacio", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Estática" })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: "Más: Estática" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of VECTORS) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada figura entra con sus puntos de conexión", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id] of VECTORS) {
    await clickRibbonCommand(page, name, "Estática");
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
    await expect(handles(page)).toHaveCount(3);
  }
});

test("las componentes del vector caen en los planos: vertical, y paralela a y y a x", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Vector en el espacio", "Estática");
  await expect(field(page, "text")).toHaveValue("F");
  // Las punteadas, en orden: P→Q (baja al plano xy), Q→A (paralela a y,
  // hasta el eje x), Q→B (paralela a x, hasta el eje y) y O→Q.
  const [pq, qa, qb, oq] = (await lines(page, 0)).filter((l) => l.dash);
  expect(pq.x1).toBeCloseTo(pq.x2, 3);
  expect(pq.y1).toBeLessThan(pq.y2);
  expect(qa.y1).toBeCloseTo(qa.y2, 3);
  // x en la hoja: (−0.62, 0.42) por unidad.
  expect((qb.y2 - qb.y1) / (qb.x2 - qb.x1)).toBeCloseTo(0.42 / -0.62, 3);
  // O→Q termina en Q, donde empiezan las otras dos.
  expect([oq.x2, oq.y2]).toEqual([qa.x1, qa.y1]);
});

test("los ángulos directores son arcos en el espacio, uno desde cada eje", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Ángulos directores", "Estática");
  await expect(blocks(page).locator(".diagram-label")).toHaveCount(4);
  const arcs = await blocks(page)
    .locator(".diagram-symbol")
    .first()
    .locator("path")
    .evaluateAll((ps) =>
      ps.map((p) => (p.getAttribute("d") ?? "").match(/-?[\d.]+/g)!.map(Number)),
    );
  expect(arcs).toHaveLength(3);
  // Origen: donde empiezan los ejes.
  const [axis] = await lines(page, 0);
  const o = { x: axis.x1, y: axis.y1 };
  const [ax, ay, az] = arcs;
  // θx empieza sobre el eje x (abajo a la izquierda), θy sobre el y (a la
  // derecha) y θz sobre el z (arriba).
  expect((ax[1] - o.y) / (ax[0] - o.x)).toBeCloseTo(0.42 / -0.62, 3);
  expect(ay[1]).toBeCloseTo(o.y, 3);
  expect(ay[0]).toBeGreaterThan(o.x);
  expect(az[0]).toBeCloseTo(o.x, 3);
  expect(az[1]).toBeLessThan(o.y);
});

test("los vectores unitarios se escriben en negrita, como en los libros", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Vectores unitarios i, j, k", "Estática");
  const labels = blocks(page).locator(".diagram-label");
  await expect(labels).toHaveCount(3);
  await expect(labels.locator("math")).toHaveCount(3);
  for (const letter of ["i", "j", "k"]) {
    await expect(labels.locator(`mi:text-is("${letter}")`)).toHaveAttribute("mathvariant", "bold");
  }
});

test("una figura de vectores en el espacio no tiene violaciones de accesibilidad", async ({
  page,
}) => {
  await emptyDiagram(page);
  for (const name of ["Vector en el espacio", "Fuerza en la diagonal de una caja", "Producto cruz"])
    await clickRibbonCommand(page, name, "Estática");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
