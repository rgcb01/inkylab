import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), procesos químicos (ADR-0109): solo
 * dibujo, al final de la galería Térmica y fluidos: columnas con sus
 * platos y su relleno, reactores, equipos e instrumentos de ISA-5.1.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const handles = (page: Page) => blocks(page).locator(".diagram-connect-handle[data-connect-port]");

const PROCESS: [string, string, number][] = [
  ["Columna de destilación", "process.distillation", 3],
  ["Columna de platos", "process.trayColumn", 3],
  ["Columna empacada", "process.packedColumn", 4],
  ["Reactor agitado", "process.cstr", 2],
  ["Reactor con chaqueta", "process.jacketedCstr", 2],
  ["Reactor tubular", "process.pfr", 2],
  ["Tambor separador", "process.drum", 3],
  ["Intercambiador de tubos y coraza", "process.shellTube", 4],
  ["Ciclón", "process.cyclone", 3],
  ["Instrumento en campo", "process.instrumentField", 4],
  ["Instrumento en tablero", "process.instrumentPanel", 4],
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

type Line = { x1: number; y1: number; x2: number; y2: number; cls: string };

async function lines(page: Page, index: number): Promise<Line[]> {
  return blocks(page)
    .locator(".diagram-symbol")
    .nth(index)
    .evaluate((g) =>
      [...g.querySelectorAll("line")].map((l) => ({
        x1: Number(l.getAttribute("x1")),
        y1: Number(l.getAttribute("y1")),
        x2: Number(l.getAttribute("x2")),
        y2: Number(l.getAttribute("y2")),
        cls: l.getAttribute("class") ?? "",
      })),
    );
}

test("la galería Térmica y fluidos ofrece los equipos de proceso", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: GROUP })
    .first();
  // Completa en la cinta o, si no cabe, compacta en "Más" (ADR-0037).
  const more = gallery.getByRole("button", { name: `Más: ${GROUP}` });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const [name] of PROCESS) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("cada boquilla es un punto de conexión", async ({ page }) => {
  await emptyDiagram(page);
  for (const [name, id, ports] of PROCESS) {
    await clickRibbonCommand(page, name, GROUP);
    await expect(symbol(page, id)).toHaveClass(/diagram-shape-selected/);
    await expect(handles(page)).toHaveCount(ports);
  }
});

test("los platos van parejos, con el bajante de un lado y del otro", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Columna de platos", GROUP);
  const all = await lines(page, 0);
  // Sin la boquilla de alimentación, que arranca en el borde (x = 0).
  const trays = all.filter(
    (l) => l.y1 === l.y2 && l.x2 - l.x1 > 5 && l.x1 > 1 && l.cls === "diagram-sym-ink",
  );
  expect(trays).toHaveLength(8);
  const gaps = trays.slice(1).map((t, i) => t.y1 - trays[i].y1);
  for (const g of gaps) expect(g).toBeCloseTo(gaps[0], 6);
  // Alternan: uno pegado a la pared izquierda, el siguiente a la derecha.
  const left = Math.min(...trays.map((t) => t.x1));
  const right = Math.max(...trays.map((t) => t.x2));
  trays.forEach((t, i) => {
    if (i % 2 === 0) {
      expect(t.x1).toBeCloseTo(left, 6);
      expect(t.x2).toBeLessThan(right - 1);
    } else {
      expect(t.x2).toBeCloseTo(right, 6);
      expect(t.x1).toBeGreaterThan(left + 1);
    }
  });
});

test("el relleno lleva rayado cruzado a ±45° dentro de su lecho", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Columna empacada", GROUP);
  const hatch = (await lines(page, 0)).filter((l) => l.cls === "diagram-sym-hatch");
  const slopes = hatch.map((l) => (l.y2 - l.y1) / (l.x2 - l.x1));
  expect(slopes.filter((m) => Math.abs(m + 1) < 1e-6).length).toBeGreaterThan(5);
  expect(slopes.filter((m) => Math.abs(m - 1) < 1e-6).length).toBeGreaterThan(5);
  expect(slopes.every((m) => Math.abs(Math.abs(m) - 1) < 1e-6)).toBe(true);
  // Los dos lechos: entre 22–46 % y 54–78 % del alto (200).
  for (const l of hatch) {
    const y = (l.y1 + l.y2) / 2;
    expect((y >= 44 && y <= 92) || (y >= 108 && y <= 156)).toBe(true);
  }
});

test("la destilación entra por la izquierda y saca destilado y fondos", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Columna de destilación", GROUP);
  await expect(field(page, "text")).toHaveValue("F, D, B");
  const ports = await handles(page).evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }),
  );
  const [feed, distillate, bottoms] = ports;
  expect(feed.x).toBeLessThan(distillate.x);
  expect(distillate.x).toBeCloseTo(bottoms.x, 0);
  expect(distillate.y).toBeLessThan(feed.y);
  expect(bottoms.y).toBeGreaterThan(feed.y);
  // Los rótulos F, D y B junto a sus corrientes.
  const labels = blocks(page).locator(".diagram-label");
  await expect(labels).toHaveText(["F", "D", "B"]);
});

test("el instrumento de tablero lleva su raya; el de campo, no", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Instrumento en campo", GROUP);
  await clickRibbonCommand(page, "Instrumento en tablero", GROUP);
  expect(await lines(page, 0)).toHaveLength(0);
  const [bar] = await lines(page, 1);
  expect(bar.y1).toBeCloseTo(27, 6);
  expect(bar.y2).toBeCloseTo(27, 6);
  // En cada burbuja: letras arriba de la raya y número abajo, adentro.
  await expect(field(page, "text")).toHaveValue("TC, 101");
  const circles = await blocks(page)
    .locator(".diagram-symbol circle")
    .evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      }),
    );
  expect(circles).toHaveLength(2);
  const labels = await blocks(page)
    .locator(".diagram-label")
    .evaluateAll((els) =>
      // El texto mismo, no su caja (que es más ancha y lo centra).
      els.map((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        const r = range.getBoundingClientRect();
        return { text: e.textContent?.trim(), x: r.x, y: r.y, w: r.width, h: r.height };
      }),
    );
  expect(labels).toHaveLength(4);
  for (const l of labels) {
    const cx = l.x + l.w / 2;
    const c = circles.find((k) => cx > k.x && cx < k.x + k.w)!;
    expect(l.x).toBeGreaterThanOrEqual(c.x);
    expect(l.x + l.w).toBeLessThanOrEqual(c.x + c.w);
    const mid = c.y + c.h / 2;
    if (l.text === "TC") expect(l.y + l.h / 2).toBeLessThan(mid);
    else expect(l.y + l.h / 2).toBeGreaterThan(mid);
  }
});

test("un equipo de proceso no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  for (const name of ["Columna de destilación", "Reactor con chaqueta", "Instrumento en tablero"])
    await clickRibbonCommand(page, name, GROUP);
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
