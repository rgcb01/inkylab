import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), armaduras y marcos (ADR-0105):
 * solo dibujo, al final de la galería Estática. Cada armadura es simple y
 * estáticamente determinada (m = 2j − 3), y cada nudo lleva su letra.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const TRUSSES: [string, string, number][] = [
  ["Armadura Pratt", "trusses.pratt", 8],
  ["Armadura Howe", "trusses.howe", 8],
  ["Armadura Warren", "trusses.warren", 9],
  ["Armadura de techo", "trusses.roof", 8],
  ["Marco en A", "trusses.aFrame", 5],
  ["Cable con cargas", "trusses.cable", 5],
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

type P = { x: number; y: number };
type Seg = { x1: number; y1: number; x2: number; y2: number };

/** Nudos (círculos de radio 3) y barras (líneas de nudo a nudo). */
async function truss(page: Page, index: number) {
  const g = await blocks(page)
    .locator(".diagram-symbol")
    .nth(index)
    .evaluate((el) => ({
      joints: [...el.querySelectorAll('circle[r="3"]')].map((c) => ({
        x: Number(c.getAttribute("cx")),
        y: Number(c.getAttribute("cy")),
      })),
      lines: [...el.querySelectorAll("line")].map((l) => ({
        x1: Number(l.getAttribute("x1")),
        y1: Number(l.getAttribute("y1")),
        x2: Number(l.getAttribute("x2")),
        y2: Number(l.getAttribute("y2")),
      })),
    }));
  const isJoint = (p: P) => g.joints.some((j) => Math.abs(j.x - p.x) + Math.abs(j.y - p.y) < 1e-6);
  const members = g.lines.filter(
    (l: Seg) => isJoint({ x: l.x1, y: l.y1 }) && isJoint({ x: l.x2, y: l.y2 }),
  );
  return { joints: g.joints, members };
}

test("la galería Estática ofrece las armaduras y los marcos", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Estática" })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: "Más: Estática" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of TRUSSES) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada nudo es un punto de conexión", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id, joints] of TRUSSES) {
    await clickRibbonCommand(page, name, "Estática");
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
    await expect(handles(page)).toHaveCount(joints);
  }
});

test("cada armadura es simple y determinada: m = 2j − 3", async ({ page }) => {
  await emptyDiagram(page);
  const names = ["Armadura Pratt", "Armadura Howe", "Armadura Warren", "Armadura de techo"];
  for (const name of names) await clickRibbonCommand(page, name, "Estática");
  for (let i = 0; i < names.length; i++) {
    const { joints, members } = await truss(page, i);
    expect(members.length, names[i]).toBe(2 * joints.length - 3);
    // Ninguna barra repetida.
    const keys = members.map((m) =>
      [
        [m.x1, m.y1],
        [m.x2, m.y2],
      ]
        .map((p) => p.join(","))
        .sort()
        .join("|"),
    );
    expect(new Set(keys).size, names[i]).toBe(keys.length);
  }
});

test("en la Pratt las diagonales bajan hacia el centro; en la Howe, suben", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Armadura Pratt", "Estática");
  await clickRibbonCommand(page, "Armadura Howe", "Estática");
  /** Las diagonales interiores: ni horizontales, ni verticales, ni de
      los extremos (las que tocan el primer o el último nudo de abajo). */
  const diagonals = async (i: number) => {
    const { joints, members } = await truss(page, i);
    const xs = joints.map((j) => j.x);
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    return members.filter(
      (m) =>
        Math.abs(m.x1 - m.x2) > 1e-6 &&
        Math.abs(m.y1 - m.y2) > 1e-6 &&
        ![m.x1, m.x2].some((x) => Math.abs(x - left) < 1e-6 || Math.abs(x - right) < 1e-6),
    );
  };
  // En la hoja, y crece hacia abajo. De izquierda a derecha, una
  // diagonal de la mitad izquierda de la Pratt baja (y aumenta).
  const descendsToRight = (m: Seg) => ((m.x2 - m.x1) * (m.y2 - m.y1) > 0 ? true : false);
  const [pratt, howe] = [await diagonals(0), await diagonals(1)];
  expect(pratt).toHaveLength(2);
  expect(howe).toHaveLength(2);
  const mid = (m: Seg) => (m.x1 + m.x2) / 2;
  const [pL, pR] = [...pratt].sort((a, b) => mid(a) - mid(b));
  expect(descendsToRight(pL)).toBe(true);
  expect(descendsToRight(pR)).toBe(false);
  const [hL, hR] = [...howe].sort((a, b) => mid(a) - mid(b));
  expect(descendsToRight(hL)).toBe(false);
  expect(descendsToRight(hR)).toBe(true);
});

test("cada nudo lleva su letra, arriba o abajo de él", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Armadura Pratt", "Estática");
  await expect(field(page, "text")).toHaveValue("A, B, C, D, E, F, G, H");
  const labels = blocks(page).locator(".diagram-label");
  await expect(labels).toHaveCount(8);
  const box = async (letter: string) =>
    (await labels.filter({ hasText: new RegExp(`^${letter}$`) }).boundingBox())!;
  const handle = async (i: number) => (await handles(page).nth(i).boundingBox())!;
  // C (abajo, al centro) debajo de su nudo; G (arriba, al centro) encima;
  // A a la izquierda del primer nudo.
  const [c, g, a] = [await box("C"), await box("G"), await box("A")];
  const [jc, jg, ja] = [await handle(2), await handle(6), await handle(0)];
  expect(c.y).toBeGreaterThan(jc.y + jc.height / 2);
  expect(Math.abs(c.x + c.width / 2 - (jc.x + jc.width / 2))).toBeLessThan(2);
  expect(g.y + g.height).toBeLessThan(jg.y + jg.height / 2);
  expect(a.x + a.width).toBeLessThan(ja.x + ja.width / 2);
  // Girada 180°, el lado gira con la figura: C queda encima de su nudo.
  await clickRibbonCommand(page, "Girar 90°", "Edición");
  await clickRibbonCommand(page, "Girar 90°", "Edición");
  await expect
    .poll(async () => {
      const [c2, j2] = [await box("C"), await handle(2)];
      return c2.y + c2.height < j2.y + j2.height / 2;
    })
    .toBe(true);
});

test("el cable se acomoda en tramos rectos entre las cargas", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Cable con cargas", "Estática");
  const { members } = await truss(page, 0);
  // Cuatro tramos, cada uno más empinado hacia arriba que el anterior
  // (el cable cuelga: su forma es convexa hacia abajo).
  expect(members).toHaveLength(4);
  const slopes = members.map((m) => (m.y2 - m.y1) / (m.x2 - m.x1));
  for (let i = 1; i < slopes.length; i++) expect(slopes[i]).toBeLessThan(slopes[i - 1]);
});

test("una armadura no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Armadura Warren", "Marco en A", "Cable con cargas"])
    await clickRibbonCommand(page, name, "Estática");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
