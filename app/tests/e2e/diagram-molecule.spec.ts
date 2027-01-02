import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";
import {
  BOND_LENGTH,
  bondStrokes,
  nextBondAngle,
  snapAngle,
  type BondLike,
} from "../../src/lib/shell/moleculeBonds";

/**
 * Molécula (ADR-0112): dibujar enlace por enlace, como ChemDraw. Un clic
 * agrega un enlace a 120° de los del átomo; un arrastre lo apunta de a
 * 30°; el final cae en un átomo cercano (anillos); un clic en un enlace
 * cambia su orden; doble clic en un átomo escribe su símbolo.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");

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
type Bond = { id: string; x1: number; y1: number; x2: number; y2: number; bond: number };

const toggle = (page: Page) =>
  page.getByRole("region", { name: "Cinta de opciones" }).getByRole("button", { name: "Molécula" });

/** Punto de la pantalla de un punto del lienzo. */
async function client(page: Page, p: P): Promise<P> {
  return blocks(page)
    .locator("svg.diagram-canvas")
    .evaluate((svg: SVGSVGElement, q) => {
      const pt = svg.createSVGPoint();
      pt.x = q.x;
      pt.y = q.y;
      const r = pt.matrixTransform(svg.getScreenCTM()!);
      return { x: r.x, y: r.y };
    }, p);
}

async function clickAt(page: Page, p: P, clickCount = 1) {
  const c = await client(page, p);
  await page.mouse.click(c.x, c.y, { clickCount });
}

async function dragFrom(page: Page, p: P, angle: number) {
  const a = await client(page, p);
  const r = (angle * Math.PI) / 180;
  const b = await client(page, { x: p.x + 24 * Math.cos(r), y: p.y + 24 * Math.sin(r) });
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2);
  await page.mouse.move(b.x, b.y);
  await page.mouse.up();
}

/** Los enlaces dibujados: su eje es la zona de clic (invisible) de la
    línea y su orden, cuántas rayas tiene. */
async function bonds(page: Page): Promise<Bond[]> {
  return blocks(page)
    .locator("svg.diagram-canvas")
    .evaluate((svg) =>
      [...svg.querySelectorAll("line.diagram-shape-hitarea")]
        .filter((l) => !l.getAttribute("data-shape-id")!.startsWith("__"))
        .map((l) => {
          const id = l.getAttribute("data-shape-id")!;
          const n = (k: string) => Number(l.getAttribute(k));
          return {
            id,
            x1: n("x1"),
            y1: n("y1"),
            x2: n("x2"),
            y2: n("y2"),
            bond: svg.querySelectorAll(`line.diagram-line[data-shape-id="${id}"]`).length,
          };
        }),
    );
}

const angleOf = (b: Bond) => (Math.atan2(b.y2 - b.y1, b.x2 - b.x1) * 180) / Math.PI;
const lengthOf = (b: Bond) => Math.hypot(b.x2 - b.x1, b.y2 - b.y1);

test("la geometría: de a 30°, 120° en la cadena, el tercero por el hueco", () => {
  expect(snapAngle(10, -4)).toBe(330);
  expect(snapAngle(0, 10)).toBe(90);
  expect(snapAngle(-10, 0.5)).toBe(180);
  const bond = (id: string, a: P, b: P, order = 1): BondLike => ({
    id,
    kind: "line",
    x1: a.x,
    y1: a.y,
    x2: b.x,
    y2: b.y,
    bond: order as 1,
  });
  const c = { x: 100, y: 100 };
  // Sin enlaces: 30° hacia arriba a la derecha.
  expect(nextBondAngle([], c)).toBe(330);
  // Con uno que va a la izquierda y abajo (150°, y hacia abajo): el
  // siguiente, a la derecha y abajo (30°): la cadena en zigzag.
  const left = { x: 100 - 26, y: 115 };
  expect(nextBondAngle([bond("a", left, c)], c)).toBeCloseTo(30, 1);
  // Con dos a 120°: el tercero, a 120° de los dos.
  const right = { x: 126, y: 115 };
  const third = nextBondAngle([bond("a", left, c), bond("b", c, right)], c);
  expect(third).toBeCloseTo(270, 0);
});

test("las rayas: doble de anillo por dentro y más corta; doble de cadena centrado; triple", () => {
  const L = BOND_LENGTH;
  // Tres enlaces de un hexágono, el del medio doble.
  const hex = Array.from({ length: 4 }, (_, k) => {
    const a = ((-90 + 60 * k) * Math.PI) / 180;
    return { x: 100 + L * Math.cos(a), y: 100 + L * Math.sin(a) };
  });
  const ring: BondLike[] = [0, 1, 2].map((k) => ({
    id: `r${k}`,
    kind: "line",
    x1: hex[k].x,
    y1: hex[k].y,
    x2: hex[k + 1].x,
    y2: hex[k + 1].y,
    bond: k === 1 ? 2 : 1,
  }));
  const [outer, inner] = bondStrokes(ring[1], ring);
  expect(outer).toEqual({ x1: hex[1].x, y1: hex[1].y, x2: hex[2].x, y2: hex[2].y });
  const midIn = { x: (inner.x1 + inner.x2) / 2, y: (inner.y1 + inner.y2) / 2 };
  // Hacia el centro (100, 100), a 0.18 L, recortada 0.15 L por punta.
  expect(Math.hypot(midIn.x - 100, midIn.y - 100)).toBeLessThan(
    Math.hypot((hex[1].x + hex[2].x) / 2 - 100, (hex[1].y + hex[2].y) / 2 - 100),
  );
  expect(Math.hypot(inner.x2 - inner.x1, inner.y2 - inner.y1)).toBeCloseTo(0.7 * L, 6);
  // El mismo doble enlace suelto: dos rayas a ±0.09 L del eje.
  const alone = bondStrokes({ ...ring[1] }, [ring[1]]);
  expect(alone).toHaveLength(2);
  const d = (s: { x1: number; y1: number }) =>
    ((s.x1 - hex[1].x) * -(hex[2].y - hex[1].y) + (s.y1 - hex[1].y) * (hex[2].x - hex[1].x)) / L;
  expect(d(alone[0])).toBeCloseTo(-d(alone[1]), 6);
  expect(Math.abs(d(alone[0]))).toBeCloseTo(0.09 * L, 6);
  // Triple: tres.
  expect(bondStrokes({ ...ring[1], bond: 3 }, [ring[1]])).toHaveLength(3);
  // Un átomo con símbolo recorta el enlace en el borde de la letra
  // (ADR-0113): la caja de 32 de ancho y la letra de ±7 de alto; el
  // enlace sale a 210°, así que corta el borde de arriba a 7 / sin 30° =
  // 14, y 2 más.
  const label: BondLike = {
    id: "o",
    kind: "rect",
    figure: "text",
    x: hex[1].x - 16,
    y: hex[1].y - 11,
    width: 32,
    height: 22,
    text: "O",
  };
  const [cut] = bondStrokes(ring[0], [ring[0], label]);
  expect(Math.hypot(cut.x2 - hex[1].x, cut.y2 - hex[1].y)).toBeCloseTo(16, 6);
});

test("clic a clic, una cadena en zigzag de enlaces iguales a 120°", async ({ page }) => {
  await emptyDiagram(page);
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  const start = { x: 100, y: 200 };
  await clickAt(page, start);
  await expect.poll(async () => (await bonds(page)).length).toBe(1);
  for (let i = 0; i < 4; i++) {
    const last = (await bonds(page)).at(-1)!;
    await clickAt(page, { x: last.x2, y: last.y2 });
    await expect.poll(async () => (await bonds(page)).length).toBe(i + 2);
  }
  const chain = await bonds(page);
  expect(chain[0]).toMatchObject({ x1: 100, y1: 200 });
  for (const b of chain) expect(lengthOf(b)).toBeCloseTo(BOND_LENGTH, 2);
  expect(angleOf(chain[0])).toBeCloseTo(-30, 2);
  // Cada enlace sale del final del anterior, a 120°: arriba, abajo, arriba…
  for (let i = 1; i < chain.length; i++) {
    expect(chain[i].x1).toBeCloseTo(chain[i - 1].x2, 2);
    expect(chain[i].y1).toBeCloseTo(chain[i - 1].y2, 2);
    expect(Math.abs(angleOf(chain[i]) - angleOf(chain[i - 1]))).toBeCloseTo(60, 2);
  }
  // Se deshace de a un enlace.
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await bonds(page)).length).toBe(4);
});

test("arrastrando de a 30°, el sexto enlace cierra el anillo en el primer átomo", async ({
  page,
}) => {
  await emptyDiagram(page);
  await toggle(page).click();
  let at = { x: 100, y: 200 };
  for (const angle of [0, 60, 120, 180, 240, 300]) {
    const n = (await bonds(page)).length;
    // Un poco desviado: el enlace va igual a su múltiplo de 30°.
    await dragFrom(page, at, angle + 8);
    await expect.poll(async () => (await bonds(page)).length).toBe(n + 1);
    const last = (await bonds(page)).at(-1)!;
    expect(angleOf(last)).toBeCloseTo(angle > 180 ? angle - 360 : angle, 2);
    at = { x: last.x2, y: last.y2 };
  }
  const ring = await bonds(page);
  expect(ring[5].x2).toBe(100);
  expect(ring[5].y2).toBe(200);
});

test("un clic en un enlace lo hace doble, triple y otra vez sencillo", async ({ page }) => {
  await emptyDiagram(page);
  await toggle(page).click();
  await clickAt(page, { x: 100, y: 200 });
  await expect.poll(async () => (await bonds(page)).length).toBe(1);
  const b = (await bonds(page))[0];
  const mid = { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 };
  const strokes = blocks(page).locator(`line.diagram-line[data-shape-id="${b.id}"]`);
  await expect(strokes).toHaveCount(1);
  for (const [order, lines] of [
    [2, 2],
    [3, 3],
    [1, 1],
  ]) {
    await page.waitForTimeout(350);
    await clickAt(page, mid);
    await expect.poll(async () => (await bonds(page))[0].bond).toBe(order);
    await expect(strokes).toHaveCount(lines);
  }
  expect(await bonds(page)).toHaveLength(1);
});

test("doble clic en un átomo: su símbolo, y el enlace no lo tacha", async ({ page }) => {
  await emptyDiagram(page);
  await toggle(page).click();
  await clickAt(page, { x: 100, y: 200 });
  await expect.poll(async () => (await bonds(page)).length).toBe(1);
  const b = (await bonds(page))[0];
  await page.waitForTimeout(350);
  await clickAt(page, { x: b.x2, y: b.y2 }, 2);
  const input = blocks(page).locator("textarea.diagram-text-editor");
  await expect(input).toBeVisible();
  await input.fill("OH");
  await input.press("Enter");
  // El doble clic no dejó un enlace de más.
  expect(await bonds(page)).toHaveLength(1);
  await expect(blocks(page).getByText("OH", { exact: true })).toHaveCount(1);
  const line = blocks(page).locator(`line.diagram-line[data-shape-id="${b.id}"]`);
  const x2 = Number(await line.getAttribute("x2"));
  const y2 = Number(await line.getAttribute("y2"));
  // Recortado en el borde de la O (ADR-0113), que queda sobre el átomo.
  const cut = Math.hypot(x2 - b.x2, y2 - b.y2);
  expect(cut).toBeGreaterThan(5);
  expect(cut).toBeLessThan(12);
});

test("Escape termina el modo; Conectar también lo apaga", async ({ page }) => {
  await emptyDiagram(page);
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  await toggle(page).click();
  await clickRibbonCommand(page, "Conectar", "Edición");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
});

test("el modo Molécula no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  await toggle(page).click();
  await clickAt(page, { x: 100, y: 200 });
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
