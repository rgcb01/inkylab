import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";
import { naphthalene } from "../../src/lib/shell/diagramLibraries/organic";

/**
 * Sistema único de dibujo (ADR-0016), química orgánica (ADR-0110): solo
 * dibujo, con las convenciones de la ACS. Lo que se comprueba es la
 * química del trazo: anillos regulares, Kekulé válido, 120° en las
 * cadenas, la silla con lados opuestos paralelos, Newman escalonada.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const ORGANIC: [string, string, number][] = [
  ["Benceno (Kekulé)", "organic.benzene", 6],
  ["Benceno aromático", "organic.benzeneAromatic", 6],
  ["Ciclohexano", "organic.cyclohexane", 6],
  ["Ciclopentano", "organic.cyclopentane", 5],
  ["Naftaleno", "organic.naphthalene", 10],
  ["Silla de ciclohexano", "organic.chair", 6],
  ["Cadena en zigzag", "organic.zigzag", 6],
  ["Enlace doble", "organic.doubleBond", 2],
  ["Enlace triple", "organic.tripleBond", 2],
  ["Enlace en cuña", "organic.wedge", 2],
  ["Enlace en cuña punteada", "organic.hashedWedge", 2],
  ["Grupo carbonilo", "organic.carbonyl", 3],
  ["Proyección de Fischer", "organic.fischer", 4],
  ["Proyección de Newman", "organic.newman", 6],
  ["Flecha de reacción", "organic.reactionArrow", 2],
  ["Flecha de equilibrio", "organic.equilibrium", 2],
  ["Flecha retrosintética", "organic.retro", 2],
  ["Flecha curva de par de electrones", "organic.curvedArrow", 2],
  ["Flecha de anzuelo", "organic.fishhook", 2],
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

type P = { x: number; y: number };
type Line = { x1: number; y1: number; x2: number; y2: number };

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
      })),
      polygons: [...g.querySelectorAll("polygon")].map((p) =>
        (p.getAttribute("points") ?? "")
          .trim()
          .split(/\s+/)
          .map((xy) => xy.split(",").map(Number))
          .map(([x, y]) => ({ x, y })),
      ),
      path: (
        (g.querySelector("path")?.getAttribute("d") ?? "").match(/-?[\d.]+(e-?\d+)?/g) ?? []
      ).map(Number),
    })) as Promise<{ lines: Line[]; polygons: P[][]; path: number[] }>;
}

const dist = (a: P, b: P) => Math.hypot(b.x - a.x, b.y - a.y);
const angleAt = (a: P, v: P, b: P) => {
  const [u, w] = [
    { x: a.x - v.x, y: a.y - v.y },
    { x: b.x - v.x, y: b.y - v.y },
  ];
  return (
    (Math.acos((u.x * w.x + u.y * w.y) / (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y))) * 180) /
    Math.PI
  );
};

test("la galería Térmica y fluidos ofrece la química orgánica", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: GROUP })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: `Más: ${GROUP}` });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of ORGANIC) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada átomo de un anillo o una cadena es un punto de conexión", async ({ page }) => {
  // Diecinueve figuras, una tras otra.
  test.setTimeout(90_000);
  await emptyDiagram(page);
  for (const [name, id, ports] of ORGANIC) {
    await clickRibbonCommand(page, name, GROUP);
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
    await expect(handles(page)).toHaveCount(ports);
  }
});

test("el benceno es un hexágono regular con tres dobles enlaces por dentro", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Benceno (Kekulé)", GROUP);
  const { polygons, lines } = await parts(page, 0);
  const ring = polygons[0];
  expect(ring).toHaveLength(6);
  const sides = ring.map((p, i) => dist(p, ring[(i + 1) % 6]));
  for (const s of sides) expect(s).toBeCloseTo(sides[0], 1);
  for (let i = 0; i < 6; i++)
    expect(angleAt(ring[(i + 5) % 6], ring[i], ring[(i + 1) % 6])).toBeCloseTo(120, 0);
  // Tres rayas por dentro, paralelas a lados alternados y más cortas.
  expect(lines).toHaveLength(3);
  const c = { x: ring.reduce((s, p) => s + p.x, 0) / 6, y: ring.reduce((s, p) => s + p.y, 0) / 6 };
  const used = lines.map((l) => {
    const k = ring.findIndex((p, i) => {
      const q = ring[(i + 1) % 6];
      const cross = (q.x - p.x) * (l.y2 - l.y1) - (q.y - p.y) * (l.x2 - l.x1);
      const mid = { x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2 };
      const near = dist(mid, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }) < 0.3 * sides[0];
      return Math.abs(cross) < 1e-6 && near;
    });
    expect(k).toBeGreaterThanOrEqual(0);
    const l0 = dist({ x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 });
    expect(l0).toBeCloseTo(0.7 * sides[k], 1);
    // Por dentro: más cerca del centro que su lado.
    const mid = { x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2 };
    const sideMid = {
      x: (ring[k].x + ring[(k + 1) % 6].x) / 2,
      y: (ring[k].y + ring[(k + 1) % 6].y) / 2,
    };
    expect(dist(mid, c)).toBeLessThan(dist(sideMid, c));
    return k;
  });
  // Alternados: ningún átomo con dos dobles enlaces.
  expect(new Set(used.map((k) => k % 2)).size).toBe(1);
});

test("el naftaleno es una estructura de Kekulé válida", () => {
  const { atoms, bonds, doubles } = naphthalene();
  expect(atoms).toHaveLength(10);
  expect(bonds).toHaveLength(11);
  // Cada doble enlace es un enlace del anillo, y cada átomo tiene uno solo.
  const key = ([a, b]: [number, number]) => [a, b].sort((x, y) => x - y).join("-");
  const all = new Set(bonds.map(key));
  for (const d of doubles) expect(all.has(key(d))).toBe(true);
  const count = atoms.map((_, i) => doubles.filter(([a, b]) => a === i || b === i).length);
  expect(count).toEqual(Array(10).fill(1));
  // Enlaces del mismo largo (en el marco de 104 × 60).
  const len = bonds.map(([a, b]) =>
    Math.hypot((atoms[a].x - atoms[b].x) * 104, (atoms[a].y - atoms[b].y) * 60),
  );
  for (const l of len) expect(l).toBeCloseTo(len[0], 0);
});

test("la cadena en zigzag lleva sus enlaces a 120°", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Cadena en zigzag", GROUP);
  const { path } = await parts(page, 0);
  const pts: P[] = [];
  for (let i = 0; i < path.length; i += 2) pts.push({ x: path[i], y: path[i + 1] });
  expect(pts).toHaveLength(6);
  for (let i = 1; i < 5; i++) expect(angleAt(pts[i - 1], pts[i], pts[i + 1])).toBeCloseTo(120, 0);
});

test("la silla tiene sus lados opuestos paralelos", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Silla de ciclohexano", GROUP);
  const [ring] = (await parts(page, 0)).polygons;
  const edge = (i: number) => ({
    x: ring[(i + 1) % 6].x - ring[i].x,
    y: ring[(i + 1) % 6].y - ring[i].y,
  });
  for (let i = 0; i < 3; i++) {
    const [a, b] = [edge(i), edge(i + 3)];
    expect((a.x * b.y - a.y * b.x) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y))).toBeCloseTo(
      0,
      6,
    );
  }
  // Y no es un hexágono plano: una punta más arriba que la otra.
  const xs = ring.map((p) => p.x);
  const left = ring[xs.indexOf(Math.min(...xs))];
  const right = ring[xs.indexOf(Math.max(...xs))];
  expect(right.y).toBeLessThan(left.y);
});

test("la Newman es escalonada: los enlaces de atrás a 60° de los de adelante", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Proyección de Newman", GROUP);
  const { lines } = await parts(page, 0);
  expect(lines).toHaveLength(6);
  const dir = (l: Line) => (Math.atan2(-(l.y2 - l.y1), l.x2 - l.x1) * 180) / Math.PI;
  const angles = lines
    .map(dir)
    .map((a) => (a + 360) % 360)
    .sort((a, b) => a - b);
  for (let i = 1; i < 6; i++) expect(angles[i] - angles[i - 1]).toBeCloseTo(60, 6);
});

test("el carbonilo: C=O con los dos R a 120°", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Grupo carbonilo", GROUP);
  await expect(field(page, "text")).toHaveValue("O, R, R'");
  const { lines } = await parts(page, 0);
  const [, , r1, r2] = lines;
  const C = { x: r1.x1, y: r1.y1 };
  const O = { x: (lines[0].x2 + lines[1].x2) / 2, y: lines[0].y2 };
  expect(angleAt(O, C, { x: r1.x2, y: r1.y2 })).toBeCloseTo(120, 4);
  expect(angleAt(O, C, { x: r2.x2, y: r2.y2 })).toBeCloseTo(120, 4);
});

test("la flecha de equilibrio: dos arpones, uno de ida y otro de vuelta", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Flecha de equilibrio", GROUP);
  const { lines, polygons } = await parts(page, 0);
  expect(lines).toHaveLength(2);
  expect(polygons).toHaveLength(2);
  const [top, bottom] = [...lines].sort((a, b) => a.y1 - b.y1);
  const [headTop, headBottom] = [...polygons].sort(
    (a, b) => Math.min(...a.map((p) => p.y)) - Math.min(...b.map((p) => p.y)),
  );
  // El de arriba apunta a la derecha con la barba arriba; el de abajo, a
  // la izquierda con la barba abajo.
  expect(Math.max(...headTop.map((p) => p.x))).toBeGreaterThan(top.x1 + 50);
  expect(Math.min(...headTop.map((p) => p.y))).toBeLessThan(top.y1);
  expect(Math.max(...headTop.map((p) => p.y))).toBeCloseTo(top.y1, 6);
  expect(Math.min(...headBottom.map((p) => p.x))).toBeLessThan(bottom.x2 - 50);
  expect(Math.max(...headBottom.map((p) => p.y))).toBeGreaterThan(bottom.y1);
  expect(Math.min(...headBottom.map((p) => p.y))).toBeCloseTo(bottom.y1, 6);
});

test("un enlace se gira a cualquier ángulo y sus puntos giran con él", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Enlace en cuña", GROUP);
  // «Ángulo (°)»: en sentido horario, como y crece hacia abajo en la hoja.
  const angle = field(page, "angle");
  await angle.fill("30");
  await angle.press("Enter");
  await expect
    .poll(async () => {
      const ports = await handles(page).evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        }),
      );
      const a = (Math.atan2(ports[1].y - ports[0].y, ports[1].x - ports[0].x) * 180) / Math.PI;
      return Math.round(a);
    })
    .toBe(30);
});

test("una figura de química no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Benceno (Kekulé)", "Proyección de Fischer", "Flecha de reacción"])
    await clickRibbonCommand(page, name, GROUP);
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
