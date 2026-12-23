import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Editar varias formas a la vez y conectores que esquivan (ADR-0016
 * §Selección múltiple y §Conectores): recuadro y Mayús+clic, mover en
 * grupo, Supr, copiar/pegar/duplicar, flechas, Alinear y Repartir, y el
 * tramo del medio de un conector.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbols = (page: Page) => blocks(page).locator(".diagram-symbol-hit");
const connector = (page: Page) => blocks(page).locator(".diagram-connector");

test.use({ viewport: { width: 1600, height: 900 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
}

/** Un bloque G(s) (80×48) con su esquina en (x, y). */
async function addBlock(page: Page, x: number, y: number) {
  await clickRibbonCommand(page, "Bloque G(s)", "Control");
  await field(page, "x").fill(String(x));
  await field(page, "y").fill(String(y));
  await expect(field(page, "y")).toHaveValue(String(y));
}

/** Punto (x, y) del diagrama en la pantalla. */
async function screen(page: Page, x: number, y: number) {
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  return { x: svg.x + (x * svg.width) / 560, y: svg.y + (y * svg.height) / 360 };
}

async function drag(page: Page, from: [number, number], to: [number, number]) {
  const a = await screen(page, ...from);
  const b = await screen(page, ...to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
}

/** Esquinas de los símbolos, en el orden del documento. */
async function corners(page: Page) {
  return symbols(page).evaluateAll((els) =>
    els.map((el) => [Number(el.getAttribute("x")), Number(el.getAttribute("y"))]),
  );
}

async function points(el: Locator) {
  return el.evaluate((node) => {
    if (node.tagName === "line") {
      const n = (a: string) => Number(node.getAttribute(a));
      return [
        [n("x1"), n("y1")],
        [n("x2"), n("y2")],
      ];
    }
    return (node.getAttribute("points") ?? "")
      .trim()
      .split(/\s+/)
      .map((p) => p.split(",").map(Number));
  });
}

/** Clic sobre el conector, en el medio de su tramo más largo. */
async function clickConnector(page: Page) {
  const pts = await points(connector(page));
  let best = 0;
  let bestLen = -1;
  for (let i = 0; i + 1 < pts.length; i++) {
    const len = Math.abs(pts[i + 1][0] - pts[i][0]) + Math.abs(pts[i + 1][1] - pts[i][1]);
    if (len > bestLen) [best, bestLen] = [i, len];
  }
  const p = await screen(
    page,
    (pts[best][0] + pts[best + 1][0]) / 2,
    (pts[best][1] + pts[best + 1][1]) / 2,
  );
  await page.mouse.click(p.x, p.y);
}

/** Tres bloques: (40, 40), (200, 100) y (360, 160). */
async function threeBlocks(page: Page) {
  await emptyDiagram(page);
  await addBlock(page, 40, 40);
  await addBlock(page, 200, 100);
  await addBlock(page, 360, 160);
  await page.waitForTimeout(600);
}

/** Un recuadro que abarca los tres bloques. */
async function selectAllByBox(page: Page) {
  await drag(page, [10, 10], [500, 280]);
  await expect(inspector(page).getByText("Selección: 3 formas")).toBeVisible();
}

test("un recuadro sobre el lienzo vacío selecciona lo que queda adentro", async ({ page }) => {
  await threeBlocks(page);
  // Solo los dos primeros quedan enteros adentro.
  await drag(page, [10, 10], [300, 170]);
  await expect(inspector(page).getByText("Selección: 2 formas")).toBeVisible();
  await expect(blocks(page).locator(".diagram-group-outline")).toHaveCount(2);
  // Un clic en el lienzo vacío deselecciona.
  await drag(page, [540, 340], [540, 340]);
  await expect(blocks(page).locator(".diagram-group-outline")).toHaveCount(0);
});

test("Mayús+clic agrega una forma a la selección o la quita", async ({ page }) => {
  await threeBlocks(page);
  await symbols(page).nth(0).click();
  await symbols(page)
    .nth(2)
    .click({ modifiers: ["Shift"] });
  await expect(inspector(page).getByText("Selección: 2 formas")).toBeVisible();
  await symbols(page)
    .nth(1)
    .click({ modifiers: ["Shift"] });
  await expect(inspector(page).getByText("Selección: 3 formas")).toBeVisible();
  await symbols(page)
    .nth(0)
    .click({ modifiers: ["Shift"] });
  await expect(inspector(page).getByText("Selección: 2 formas")).toBeVisible();
});

test("arrastrar una forma del grupo mueve el grupo entero, en un paso de deshacer", async ({
  page,
}) => {
  await threeBlocks(page);
  await selectAllByBox(page);
  await drag(page, [240, 124], [280, 164]);
  expect(await corners(page)).toEqual([
    [80, 80],
    [240, 140],
    [400, 200],
  ]);
  await page.keyboard.press("Control+z");
  expect(await corners(page)).toEqual([
    [40, 40],
    [200, 100],
    [360, 160],
  ]);
});

test("Supr borra la forma seleccionada, no el diagrama entero", async ({ page }) => {
  await threeBlocks(page);
  await symbols(page).nth(1).click();
  await page.keyboard.press("Delete");
  await expect(blocks(page)).toHaveCount(1);
  await expect(symbols(page)).toHaveCount(2);
  await drag(page, [10, 10], [500, 280]);
  await page.keyboard.press("Backspace");
  await expect(blocks(page)).toHaveCount(1);
  await expect(symbols(page)).toHaveCount(0);
});

test("Ctrl+C y Ctrl+V pegan copias corridas, con sus conectores", async ({ page }) => {
  await emptyDiagram(page);
  await addBlock(page, 40, 40);
  await addBlock(page, 200, 40);
  await symbols(page).first().click();
  const h = (await blocks(page)
    .locator('.diagram-connect-handle[data-connect-port="1"]')
    .boundingBox())!;
  const target = await screen(page, 204, 64);
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.up();
  await expect(connector(page)).toHaveCount(1);
  await page.waitForTimeout(600);

  await drag(page, [10, 10], [400, 200]);
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+v");
  await expect(symbols(page)).toHaveCount(4);
  await expect(connector(page)).toHaveCount(2);
  expect((await corners(page)).slice(2)).toEqual([
    [60, 60],
    [220, 60],
  ]);
  // Lo pegado queda seleccionado; pegar otra vez sigue en escalera.
  await expect(inspector(page).getByText("Selección: 2 formas")).toBeVisible();
  await page.keyboard.press("Control+v");
  expect((await corners(page)).slice(4)).toEqual([
    [80, 80],
    [240, 80],
  ]);
});

test("Duplicar (cinta o Ctrl+D) copia la selección al lado", async ({ page }) => {
  await threeBlocks(page);
  await symbols(page).nth(0).click();
  await clickRibbonCommand(page, "Duplicar", "Edición");
  await expect(symbols(page)).toHaveCount(4);
  expect((await corners(page))[3]).toEqual([60, 60]);
  // El foco vuelve al documento: el teclado sigue actuando sobre la copia.
  await page.keyboard.press("Control+d");
  await expect(symbols(page)).toHaveCount(5);
  expect((await corners(page))[4]).toEqual([80, 80]);
});

test("las flechas mueven la selección una celda; con Mayús, una unidad", async ({ page }) => {
  await threeBlocks(page);
  await symbols(page).nth(0).click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowLeft");
  expect((await corners(page))[0]).toEqual([59, 60]);
});

test("Alinear y Repartir ordenan la selección", async ({ page }) => {
  await threeBlocks(page);
  await selectAllByBox(page);
  await clickRibbonCommand(page, "Alinear arriba", "Organizar");
  expect((await corners(page)).map(([, y]) => y)).toEqual([40, 40, 40]);
  await clickRibbonCommand(page, "Alinear a la izquierda", "Organizar");
  expect((await corners(page)).map(([x]) => x)).toEqual([40, 40, 40]);
  await clickRibbonCommand(page, "Centrar en vertical", "Organizar");

  // Repartir: los de los extremos quedan, el del medio a igual distancia.
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect
    .poll(() => corners(page))
    .toEqual([
      [40, 40],
      [200, 100],
      [360, 160],
    ]);
  await symbols(page).nth(1).click();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await selectAllByBox(page);
  await clickRibbonCommand(page, "Repartir en horizontal", "Organizar");
  expect((await corners(page)).map(([x]) => x)).toEqual([40, 200, 360]);
});

test("Alinear y Repartir piden dos o tres formas", async ({ page }) => {
  await threeBlocks(page);
  await symbols(page).nth(0).click();
  await page.getByRole("tab", { name: "Herramientas de diagrama Diagrama" }).click();
  const ribbon = page.getByRole("region", { name: "Cinta de opciones" });
  const align = ribbon.getByRole("button", { name: "Alinear", exact: true });
  await expect(align).toBeDisabled();
  await symbols(page)
    .nth(1)
    .click({ modifiers: ["Shift"] });
  await expect(align).toBeEnabled();
  // Repartir, en el mismo menú (como en Word), necesita tres.
  await align.click();
  await expect(page.getByRole("menuitem", { name: "Alinear arriba" })).toBeEnabled();
  await expect(page.getByRole("menuitem", { name: "Repartir en horizontal" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await symbols(page)
    .nth(2)
    .click({ modifiers: ["Shift"] });
  await align.click();
  await expect(page.getByRole("menuitem", { name: "Repartir en horizontal" })).toBeEnabled();
  await page.keyboard.press("Escape");
});

test("un conector con codos rodea la forma que tiene en medio", async ({ page }) => {
  await emptyDiagram(page);
  await addBlock(page, 40, 100);
  await addBlock(page, 400, 100);
  await symbols(page).first().click();
  const h = (await blocks(page)
    .locator('.diagram-connect-handle[data-connect-port="1"]')
    .boundingBox())!;
  const target = await screen(page, 404, 124);
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.up();
  // Recto, mientras no hay nada en medio.
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(1);

  // Un bloque en medio: el conector lo rodea, siempre con tramos a 90°.
  await addBlock(page, 220, 100);
  const pts = await points(connector(page));
  expect(pts[0]).toEqual([120, 124]);
  expect(pts[pts.length - 1]).toEqual([400, 124]);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [[ax, ay], [bx, by]] = [pts[i], pts[i + 1]];
    expect(ax === bx || ay === by).toBe(true);
    // Ningún tramo pasa por adentro del bloque del medio (220..300, 100..148).
    const crosses =
      Math.max(ay, by) > 100 &&
      Math.min(ay, by) < 148 &&
      Math.max(ax, bx) > 220 &&
      Math.min(ax, bx) < 300;
    expect(crosses, `tramo ${i}`).toBe(false);
  }
});

test("el tramo del medio de un conector se corre arrastrando su manija", async ({ page }) => {
  await emptyDiagram(page);
  await addBlock(page, 40, 40);
  await addBlock(page, 300, 200);
  await symbols(page).first().click();
  const h = (await blocks(page)
    .locator('.diagram-connect-handle[data-connect-port="1"]')
    .boundingBox())!;
  const target = await screen(page, 304, 224);
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  // Tramo vertical del medio a mitad de camino: x = (134 + 286) / 2 = 210.
  expect((await points(connector(page)))[1][0]).toBe(210);

  await clickConnector(page);
  const handle = blocks(page).locator(".diagram-mid-handle");
  await expect(handle).toHaveAttribute("data-axis", "x");
  const box = (await handle.boundingBox())!;
  const to = await screen(page, 160, 0);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  expect((await points(connector(page)))[1][0]).toBe(160);

  // Al mover un bloque, el tramo queda donde se lo dejó.
  await symbols(page).nth(1).click();
  await field(page, "y").fill("240");
  await expect(field(page, "y")).toHaveValue("240");
  expect((await points(connector(page)))[1][0]).toBe(160);

  // Apagar y prender "Codos a 90°" lo vuelve a automático.
  await clickConnector(page);
  await inspector(page).getByText("Codos a 90°").click();
  await inspector(page).getByText("Codos a 90°").click();
  expect((await points(connector(page)))[1][0]).toBe(210);
});

test("selección múltiple sin violaciones de accesibilidad", async ({ page }) => {
  await threeBlocks(page);
  await selectAllByBox(page);
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include(".inspector")
    .analyze();
  expect(results.violations).toEqual([]);
});
