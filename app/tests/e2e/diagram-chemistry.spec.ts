import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";
import {
  BOND_LENGTH,
  labelBoxFor,
  ringAtoms,
  ringBonds,
  stereoShape,
  type BondLike,
} from "../../src/lib/shell/moleculeBonds";

/**
 * Química (ADR-0113): dibujar moléculas rápido, como en ChemDraw. La
 * pestaña Química tiene las herramientas (enlaces, cuñas, anillos,
 * átomos); un clic hace lo de la herramienta en blanco, en un átomo o en
 * un enlace; con el puntero encima, las teclas cambian el átomo o el
 * enlace de abajo, y se ve de antemano lo que hará el clic.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const ribbon = (page: Page) => page.getByRole("region", { name: "Cinta de opciones" });

test.use({ viewport: { width: 1920, height: 900 } });

type P = { x: number; y: number };

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
  await expect(blocks(page).locator("[data-shape-id]")).toHaveCount(0);
}

async function pickTool(page: Page, name: string) {
  const tab = page.getByRole("tab", { name: /Química$/ });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await ribbon(page).getByRole("button", { name, exact: true }).click();
  await expect(ribbon(page).getByRole("button", { name, exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
}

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

async function clickAt(page: Page, p: P) {
  const c = await client(page, p);
  await page.mouse.click(c.x, c.y);
}

async function hoverAt(page: Page, p: P) {
  const c = await client(page, p);
  await page.mouse.move(c.x - 3, c.y - 3);
  await page.mouse.move(c.x, c.y);
}

type Bond = { id: string; x1: number; y1: number; x2: number; y2: number; bond: number };

/** Los enlaces dibujados (ver diagram-molecule.spec.ts). Una cuña cuenta
    como una raya. */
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
            bond: svg.querySelectorAll(`.diagram-line[data-shape-id="${id}"]`).length,
          };
        }),
    );
}

const mid = (b: Bond): P => ({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 });
const doubles = (bs: Bond[]) => bs.filter((b) => b.bond === 2).length;

test("la geometría: anillo suelto, en un átomo y fusionado; Kekulé; cuñas; símbolo", () => {
  const L = BOND_LENGTH;
  const loose = ringAtoms([], "benzene", { point: { x: 100, y: 100 } });
  expect(loose).toHaveLength(6);
  for (let k = 0; k < 6; k++) {
    const a = loose[k];
    const b = loose[(k + 1) % 6];
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(L, 1);
  }
  // Un átomo arriba.
  expect(loose[0].x).toBeCloseTo(100, 3);
  expect(loose[0].y).toBeLessThan(100);
  const bondsOf = (ring: P[], order: (k: number) => number): BondLike[] =>
    ring.map((a, k) => {
      const b = ring[(k + 1) % ring.length];
      return { id: `b${k}`, kind: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y, bond: order(k) as 1 };
    });
  const kekule = ringBonds([], loose, true);
  expect(kekule.filter((b) => b.bond === 2)).toHaveLength(3);
  const benzene = bondsOf(
    loose,
    (k) =>
      kekule.find((b) => b.a === loose[k] || (b.a.x === loose[k].x && b.a.y === loose[k].y))!.bond,
  );
  // Fusionado al enlace 1–2: comparte esos dos átomos, el resto del otro lado.
  const fused = ringAtoms(benzene, 6, { bond: benzene[1] });
  expect(fused[0]).toEqual(loose[1]);
  expect(fused[1]).toEqual(loose[2]);
  const side = (q: P) =>
    (q.x - loose[1].x) * (loose[2].y - loose[1].y) - (q.y - loose[1].y) * (loose[2].x - loose[1].x);
  expect(Math.sign(side(fused[3]))).not.toBe(Math.sign(side({ x: 100, y: 100 })));
  // Sus enlaces nuevos: cinco (el compartido ya está); en benceno, sin
  // dos dobles en un átomo.
  const naph = ringBonds(benzene, fused, true);
  expect(naph).toHaveLength(5);
  // En un átomo de una cadena: el anillo tiene ese vértice, lejos del vecino.
  const chain: BondLike[] = [{ id: "c", kind: "line", x1: 0, y1: 0, x2: 26, y2: 15, bond: 1 }];
  const onAtom = ringAtoms(chain, 6, { atom: { x: 26, y: 15 } });
  expect(onAtom[0]).toEqual({ x: 26, y: 15 });
  const cx = onAtom.reduce((s, q) => s + q.x, 0) / 6;
  expect(cx).toBeGreaterThan(26);
  // Cuña: triángulo angosto en el átomo 1; punteada: rayas que crecen.
  const wedge = stereoShape(
    { id: "w", kind: "line", x1: 0, y1: 0, x2: 30, y2: 0, bond: 1, stereo: "wedge" },
    [],
  );
  expect(wedge && "polygon" in wedge && wedge.polygon[0]).toEqual({ x: 0, y: 0 });
  const hash = stereoShape(
    { id: "h", kind: "line", x1: 0, y1: 0, x2: 30, y2: 0, bond: 1, stereo: "hash" },
    [],
  );
  const lines = hash && "hashes" in hash ? hash.hashes : [];
  expect(lines.length).toBeGreaterThanOrEqual(3);
  const w = (s: (typeof lines)[number]) => Math.abs(s.y2 - s.y1);
  expect(w(lines[lines.length - 1])).toBeGreaterThan(w(lines[0]));
  // La primera letra de "OH" queda centrada en el átomo.
  const box = labelBoxFor({ x: 50, y: 50 }, { text: 18, first: 10 });
  expect(box.x + 2 + 10 / 2).toBe(50);
  expect(box.y + box.height / 2).toBe(50);
});

test("la pestaña Química sale con el diagrama y la herramienta prende el modo", async ({
  page,
}) => {
  await emptyDiagram(page);
  const tab = page.getByRole("tab", { name: /Química$/ });
  await expect(tab).toBeVisible();
  await pickTool(page, "Benceno");
  await expect(blocks(page).locator("svg.diagram-canvas")).toHaveClass(/diagram-bond-mode/);
  await expect(ribbon(page).getByRole("button", { name: "Molécula" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Un clic en el lienzo pone el anillo; Escape termina el modo.
  await clickAt(page, { x: 120, y: 110 });
  await page.keyboard.press("Escape");
  await expect(ribbon(page).getByRole("button", { name: "Benceno" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("anillos de un clic: benceno, naftaleno fusionado y un ciclohexilo en la punta", async ({
  page,
}) => {
  await emptyDiagram(page);
  await pickTool(page, "Benceno");
  await clickAt(page, { x: 120, y: 110 });
  let bs = await bonds(page);
  expect(bs).toHaveLength(6);
  expect(doubles(bs)).toBe(3);
  // En un enlace: fusionado. 11 enlaces, sin dos dobles en un átomo.
  const right = bs.reduce((a, b) => (mid(b).x > mid(a).x ? b : a));
  await clickAt(page, mid(right));
  bs = await bonds(page);
  expect(bs).toHaveLength(11);
  const ends = new Map<string, number>();
  for (const b of bs.filter((x) => x.bond === 2))
    for (const k of [
      `${Math.round(b.x1)},${Math.round(b.y1)}`,
      `${Math.round(b.x2)},${Math.round(b.y2)}`,
    ])
      ends.set(k, (ends.get(k) ?? 0) + 1);
  expect(Math.max(...ends.values())).toBe(1);
  // Deshacer quita el anillo entero de un paso.
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await bonds(page)).length).toBe(6);
  // Ciclohexano en un átomo: 6 enlaces más, todos sencillos.
  await pickTool(page, "Ciclohexano");
  const top = bs.reduce((a, b) => (Math.min(b.y1, b.y2) < Math.min(a.y1, a.y2) ? b : a));
  const atom = top.y1 < top.y2 ? { x: top.x1, y: top.y1 } : { x: top.x2, y: top.y2 };
  await clickAt(page, atom);
  bs = await bonds(page);
  expect(bs).toHaveLength(12);
  expect(doubles(bs)).toBe(3);
});

test("con el puntero encima: la vista previa, y las teclas del átomo y del enlace", async ({
  page,
}) => {
  await emptyDiagram(page);
  await pickTool(page, "Ciclohexano");
  // En blanco: se ve el anillo que pondría el clic.
  await hoverAt(page, { x: 120, y: 110 });
  await expect(blocks(page).locator('[data-shape-id^="__ghost"].diagram-line')).toHaveCount(6);
  await clickAt(page, { x: 120, y: 110 });
  const bs = await bonds(page);
  expect(bs).toHaveLength(6);
  // Sobre un átomo: resaltado; «o» le pone O; «l», Cl.
  const atom = { x: bs[0].x1, y: bs[0].y1 };
  await hoverAt(page, atom);
  await expect(blocks(page).locator("circle.diagram-bond-hover")).toHaveCount(1);
  await page.keyboard.press("o");
  await expect(blocks(page).getByText("O", { exact: true })).toBeVisible();
  await page.keyboard.press("l");
  await expect(blocks(page).getByText("Cl", { exact: true })).toBeVisible();
  await expect(blocks(page).getByText("O", { exact: true })).toHaveCount(0);
  // El enlace se recorta en la letra.
  const trimmed = await blocks(page)
    .locator(`line.diagram-line[data-shape-id="${bs[0].id}"]`)
    .first()
    .evaluate((l) => ({ x: Number(l.getAttribute("x1")), y: Number(l.getAttribute("y1")) }));
  expect(Math.hypot(trimmed.x - atom.x, trimmed.y - atom.y)).toBeGreaterThan(4);
  // Sobre un enlace: 2 lo hace doble, w cuña, h punteada, Suprimir lo borra.
  const other = bs[3];
  await hoverAt(page, mid(other));
  await expect(blocks(page).locator("line.diagram-bond-hover")).toHaveCount(1);
  await page.keyboard.press("2");
  await expect.poll(async () => (await bonds(page)).find((b) => b.id === other.id)?.bond).toBe(2);
  await page.keyboard.press("w");
  await expect(
    blocks(page).locator(`polygon.diagram-bond-wedge[data-shape-id="${other.id}"]`),
  ).toHaveCount(1);
  await page.keyboard.press("h");
  await expect(blocks(page).locator(`path.diagram-line[data-shape-id="${other.id}"]`)).toHaveCount(
    1,
  );
  await page.keyboard.press("Delete");
  await expect.poll(async () => (await bonds(page)).length).toBe(5);
  // Una tecla con nada abajo no escribe en la hoja ni borra el diagrama.
  await hoverAt(page, { x: 400, y: 250 });
  await page.keyboard.press("o");
  await page.keyboard.press("Backspace");
  await expect(blocks(page)).toHaveCount(1);
  expect(await bonds(page)).toHaveLength(5);
});

test("herramientas de enlace: el doble en un enlace, la cuña y voltearla, el átomo N", async ({
  page,
}) => {
  await emptyDiagram(page);
  await pickTool(page, "Enlace sencillo");
  await clickAt(page, { x: 80, y: 120 });
  let [b] = await bonds(page);
  await pickTool(page, "Enlace doble");
  await clickAt(page, mid(b));
  await expect.poll(async () => (await bonds(page))[0].bond).toBe(2);
  // Cuña desde el segundo átomo: agrega una cuña.
  await pickTool(page, "Cuña");
  await clickAt(page, { x: b.x2, y: b.y2 });
  await expect(
    blocks(page).locator("polygon.diagram-bond-wedge:not([data-shape-id^='__'])"),
  ).toHaveCount(1);
  const wedgeTip = () =>
    blocks(page)
      .locator("polygon.diagram-bond-wedge:not([data-shape-id^='__'])")
      .evaluate((p) => p.getAttribute("points")!.split(" ")[0]);
  const before = await wedgeTip();
  const w = (await bonds(page)).find((x) => x.id !== b.id)!;
  await clickAt(page, mid(w));
  await expect.poll(wedgeTip).not.toBe(before);
  // Cuña punteada en la doble: la vuelve sencilla y punteada.
  await pickTool(page, "Cuña punteada");
  await clickAt(page, mid(b));
  await expect(blocks(page).locator(`path.diagram-line[data-shape-id="${b.id}"]`)).toHaveCount(1);
  // Átomo N en el primer átomo.
  await pickTool(page, "Átomo N");
  [b] = await bonds(page);
  await clickAt(page, { x: b.x1, y: b.y1 });
  await expect(blocks(page).getByText("N", { exact: true })).toBeVisible();
});

test("la pestaña Química pasa axe", async ({ page }) => {
  await emptyDiagram(page);
  await pickTool(page, "Benceno");
  await clickAt(page, { x: 120, y: 110 });
  const results = await new AxeBuilder({ page })
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});

test("cadena de un arrastre: crece hasta el puntero, muestra cuántos y es un paso", async ({
  page,
}) => {
  await emptyDiagram(page);
  await pickTool(page, "Cadena");
  const a = await client(page, { x: 60, y: 150 });
  const b = await client(page, { x: 60 + 6 * BOND_LENGTH * Math.cos(Math.PI / 6), y: 150 });
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, a.y);
  await page.mouse.move(b.x, b.y);
  await expect(blocks(page).locator("text.diagram-bond-count")).toHaveText("6");
  await page.mouse.up();
  const bs = await bonds(page);
  expect(bs).toHaveLength(6);
  // Zigzag: todos del mismo largo, alternando ±30° de la horizontal.
  for (const x of bs) expect(Math.hypot(x.x2 - x.x1, x.y2 - x.y1)).toBeCloseTo(BOND_LENGTH, 1);
  const ys = [...new Set(bs.flatMap((x) => [Math.round(x.y1), Math.round(x.y2)]))];
  expect(ys).toHaveLength(2);
  await expect(blocks(page).locator("text.diagram-bond-count")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await bonds(page)).length).toBe(0);
});

test("cargas y pares: herramienta y teclas, en el lado libre; se van con el átomo", async ({
  page,
}) => {
  await emptyDiagram(page);
  await pickTool(page, "Enlace sencillo");
  await clickAt(page, { x: 100, y: 150 });
  const [b] = await bonds(page);
  const atom = { x: b.x2, y: b.y2 };
  await pickTool(page, "Carga positiva");
  await clickAt(page, atom);
  await expect(blocks(page).getByText("+", { exact: true })).toBeVisible();
  // Con el puntero encima: − la cambia; − otra vez la quita.
  await hoverAt(page, atom);
  await page.keyboard.press("-");
  await expect(blocks(page).getByText("−", { exact: true })).toBeVisible();
  await expect(blocks(page).getByText("+", { exact: true })).toHaveCount(0);
  await page.keyboard.press("-");
  await expect(blocks(page).getByText("−", { exact: true })).toHaveCount(0);
  // Par: el enlace llega desde abajo a la izquierda, así que el primero
  // va del lado contrario (a la derecha) y el segundo, arriba.
  await pickTool(page, "Par de electrones");
  await clickAt(page, atom);
  await hoverAt(page, atom);
  await page.keyboard.press(".");
  const pairs = blocks(page).locator("g.diagram-pair");
  await expect(pairs).toHaveCount(2);
  const centerOf = (g: Element) => {
    const [a, b] = [...g.querySelectorAll("circle")].map((c) => ({
      x: Number(c.getAttribute("cx")),
      y: Number(c.getAttribute("cy")),
    }));
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const first = await pairs.first().evaluate(centerOf);
  expect(first.x).toBeGreaterThan(atom.x + 5);
  const second = await pairs.nth(1).evaluate(centerOf);
  expect(second.y).toBeLessThan(atom.y - 5);
  // Suprimir el átomo se lleva sus pares.
  await hoverAt(page, atom);
  await page.keyboard.press("Delete");
  await expect(pairs).toHaveCount(0);
});

test("flecha de mecanismo: del enlace al átomo, curva, y sigue al enlace", async ({ page }) => {
  await emptyDiagram(page);
  await pickTool(page, "Enlace sencillo");
  await clickAt(page, { x: 100, y: 150 });
  await clickAt(page, { x: 200, y: 150 });
  const [b1, b2] = await bonds(page);
  await pickTool(page, "Flecha de mecanismo");
  const from = await client(page, mid(b1));
  const to = await client(page, { x: b2.x2, y: b2.y2 });
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2);
  await page.mouse.move(to.x, to.y);
  await page.mouse.up();
  const curve = blocks(page).locator("path.diagram-line:not([data-shape-id^='__'])");
  await expect(curve).toHaveCount(1);
  const d0 = await curve.getAttribute("d");
  expect(d0).toContain("Q");
  // Fuera del modo, mover el enlace de la cola: la flecha lo sigue.
  await page.keyboard.press("Escape");
  await clickAt(page, mid(b1));
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => curve.getAttribute("d")).not.toBe(d0);
  const start = await curve.evaluate((p) => {
    const [x, y] = p
      .getAttribute("d")!
      .replace(/^M\s*/, "")
      .split(/[\s,]+/)
      .map(Number);
    return { x, y };
  });
  const moved = (await bonds(page)).find((x) => x.id === b1.id)!;
  expect(start.x).toBeCloseTo(mid(moved).x, 0);
  expect(start.y).toBeCloseTo(mid(moved).y, 0);
});

test("Insertar › Molécula: un diagrama vacío en el modo, con la pestaña Química", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Molécula", "Contenido científico");
  await expect(blocks(page)).toHaveCount(1);
  await expect(blocks(page).locator("[data-shape-id]")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /Química$/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(blocks(page).locator("svg.diagram-canvas")).toHaveClass(/diagram-bond-mode/);
  await clickAt(page, { x: 100, y: 150 });
  await expect.poll(async () => (await bonds(page)).length).toBe(1);
});
