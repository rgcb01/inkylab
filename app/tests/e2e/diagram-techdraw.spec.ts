import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), dibujo técnico (ADR-0108): solo
 * dibujo, al final de la galería Dinámica, con las líneas de ISO 128 (la
 * de centro, raya y punto, es nueva) y vistas que se corresponden.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const TECHDRAW: [string, string][] = [
  ["Vistas ortogonales", "techdraw.threeViews"],
  ["Corte", "techdraw.section"],
  ["Plano de corte", "techdraw.cuttingPlane"],
  ["Cota con tolerancia", "techdraw.linearDimension"],
  ["Cota de diámetro", "techdraw.diameter"],
  ["Línea de centro", "techdraw.centerLine"],
  ["Círculo con ejes", "techdraw.circleCenters"],
  ["Acabado superficial", "techdraw.surfaceFinish"],
  ["Soldadura de filete", "techdraw.weld"],
];
const GROUP = "Dinámica";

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

type Line = { x1: number; y1: number; x2: number; y2: number; cls: string };
type Box = { x: number; y: number; w: number; h: number };

/** Líneas (con su clase de trazo), rectángulos y polígonos de la figura. */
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
        cls: l.getAttribute("class") ?? "",
      })),
      rects: [...g.querySelectorAll("rect")].map((r) => ({
        x: Number(r.getAttribute("x")),
        y: Number(r.getAttribute("y")),
        w: Number(r.getAttribute("width")),
        h: Number(r.getAttribute("height")),
      })),
      polygons: [...g.querySelectorAll("polygon")].map((p) =>
        (p.getAttribute("points") ?? "")
          .trim()
          .split(/\s+/)
          .map((xy) => xy.split(",").map(Number))
          .map(([x, y]) => ({ x, y })),
      ),
    })) as Promise<{ lines: Line[]; rects: Box[]; polygons: { x: number; y: number }[][] }>;
}

const bounds = (pts: { x: number; y: number }[]): Box => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

test("la galería Dinámica ofrece el dibujo técnico", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: GROUP })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: `Más: ${GROUP}` });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of TECHDRAW) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada figura de dibujo técnico entra seleccionada", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id] of TECHDRAW) {
    await clickRibbonCommand(page, name, GROUP);
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
  }
});

test("las vistas se corresponden: mismo ancho, misma altura, misma profundidad", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Vistas ortogonales", GROUP);
  await expect(field(page, "text")).toHaveValue("Frontal, Superior, Lateral derecha");
  const { rects, polygons, lines } = await parts(page, 0);
  // Los dos primeros rectángulos: frontal y superior; la lateral, el polígono.
  const [front, top] = rects;
  const side = bounds(polygons[0]);
  // Tercer ángulo: la superior encima de la frontal, la lateral a su derecha.
  expect(top.y + top.h).toBeLessThan(front.y);
  expect(side.x).toBeGreaterThan(front.x + front.w);
  // Frontal y superior: el mismo ancho, alineadas.
  expect(top.x).toBeCloseTo(front.x, 6);
  expect(top.w).toBeCloseTo(front.w, 6);
  // Frontal y lateral: la misma altura, alineadas.
  expect(side.y).toBeCloseTo(front.y, 6);
  expect(side.h).toBeCloseTo(front.h, 6);
  // Superior y lateral: la misma profundidad, en unidades de la pieza
  // (la frontal mide 60 de ancho y 40 de alto; la pieza, 40 de fondo).
  const [ux, uy] = [front.w / 60, front.h / 40];
  expect(top.h / uy).toBeCloseTo(40, 6);
  expect(side.w / ux).toBeCloseTo(40, 6);
  // El agujero: oculto (a trazos) en la frontal y en la lateral, y con
  // su eje de raya y punto en las tres vistas.
  expect(lines.filter((l) => l.cls === "diagram-sym-dash")).toHaveLength(4);
  expect(lines.filter((l) => l.cls === "diagram-sym-center")).toHaveLength(4);
});

test("la línea de centro es de raya y punto, en la hoja y en el SVG exportado", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Línea de centro", GROUP);
  const line = blocks(page).locator(".diagram-symbol line.diagram-sym-center").first();
  // Raya y punto: cuatro valores (raya, hueco, punto, hueco).
  const dashes = await line.evaluate((el) => getComputedStyle(el).strokeDasharray);
  expect(dashes.split(/[ ,]+/).filter(Boolean)).toHaveLength(4);
  await page.evaluate(() => {
    const w = window as unknown as { __lastBlob?: Blob };
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (obj: Blob | MediaSource) => {
      if (obj instanceof Blob) w.__lastBlob = obj;
      return original(obj);
    };
  });
  const pending = page.waitForEvent("download");
  await clickRibbonCommand(page, "Exportar como SVG", "Exportar imagen");
  await pending;
  const svg = await page.evaluate(() =>
    (window as unknown as { __lastBlob: Blob }).__lastBlob.text(),
  );
  // Los estilos van ya resueltos, como atributos: stroke-dasharray="12px, 3px, 2px, 3px".
  expect(svg).toMatch(/stroke-dasharray="12(px)?[ ,]+3(px)?[ ,]+2(px)?[ ,]+3(px)?"/);
});

test("el corte raya el material y deja libre el agujero", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Corte", GROUP);
  await expect(field(page, "text")).toHaveValue("Corte A–A");
  const { lines, polygons } = await parts(page, 0);
  const hatch = lines.filter((l) => l.cls === "diagram-sym-hatch");
  expect(hatch.length).toBeGreaterThan(20);
  // Todas a 45°.
  for (const l of hatch) expect(Math.abs((l.y2 - l.y1) / (l.x2 - l.x1))).toBeCloseTo(1, 6);
  // El hueco entre las dos mitades (agujero y caja) queda sin rayar.
  const [left, right] = polygons.map(bounds);
  for (const l of hatch) {
    const mx = (l.x1 + l.x2) / 2;
    expect(mx < left.x + left.w + 1e-6 || mx > right.x - 1e-6).toBe(true);
  }
  // Y dentro de la pieza.
  for (const l of hatch) {
    for (const [x, y] of [
      [l.x1, l.y1],
      [l.x2, l.y2],
    ]) {
      expect(x).toBeGreaterThanOrEqual(left.x - 1e-6);
      expect(x).toBeLessThanOrEqual(right.x + right.w + 1e-6);
      expect(y).toBeGreaterThanOrEqual(left.y - 1e-6);
      expect(y).toBeLessThanOrEqual(left.y + left.h + 1e-6);
    }
  }
});

test("el acabado superficial tiene sus patas a 60° de la superficie", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Acabado superficial", GROUP);
  await expect(field(page, "text")).toHaveValue("Ra 1.6");
  const { lines } = await parts(page, 0);
  const [shortLeg, longLeg, bar] = lines;
  const angle = (l: Line) => (Math.atan2(l.y1 - l.y2, Math.abs(l.x2 - l.x1)) * 180) / Math.PI;
  expect(angle(shortLeg)).toBeCloseTo(60, 6);
  expect(angle(longLeg)).toBeCloseTo(60, 6);
  // Una a cada lado, la larga más larga; la raya cierra el triángulo.
  expect(shortLeg.x2).toBeLessThan(shortLeg.x1);
  expect(longLeg.x2).toBeGreaterThan(longLeg.x1);
  expect(longLeg.y1 - longLeg.y2).toBeGreaterThan(shortLeg.y1 - shortLeg.y2);
  expect(bar.y1).toBeCloseTo(bar.y2, 6);
});

test("el filete va bajo la línea de referencia, con la pata vertical a la izquierda", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Soldadura de filete", GROUP);
  const { lines, polygons } = await parts(page, 0);
  const ref = lines[0];
  // El primer polígono es la punta de la flecha; el último, el filete.
  const [a, b, c] = polygons[polygons.length - 1];
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(Math.min(a.x, b.x)).toBeLessThan(c.x);
  for (const p of [a, b, c]) expect(p.y).toBeGreaterThanOrEqual(ref.y1 - 1e-6);
});

test("las cotas llevan el texto editable y un punto de conexión en cada borde", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Cota con tolerancia", GROUP);
  await expect(field(page, "text")).toHaveValue("50 \\pm 0.1");
  await expect(blocks(page).locator(".diagram-label")).toHaveText("50 ± 0.1");
  await expect(handles(page)).toHaveCount(2);
  await field(page, "text").fill("25 \\pm 0.05");
  await expect(blocks(page).locator(".diagram-label")).toHaveText("25 ± 0.05");
});

test("una figura de dibujo técnico no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Vistas ortogonales", "Corte", "Soldadura de filete"])
    await clickRibbonCommand(page, name, GROUP);
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
