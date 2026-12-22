import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Conectores con codos a 90°, etiqueta y puntas a elección (ADR-0016
 * §Conectores): lo que hace falta para un diagrama de bloques o un
 * ciclo de libro.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const connector = (page: Page) => blocks(page).locator(".diagram-connector");
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);

test.use({ viewport: { width: 1600, height: 900 } });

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

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
}

async function add(page: Page, name: string, x: number, y: number) {
  await clickRibbonCommand(page, name, "Control");
  await field(page, "x").fill(String(x));
  await field(page, "y").fill(String(y));
  await expect(field(page, "y")).toHaveValue(String(y));
}

/** Arrastra desde el punto de conexión `port` del símbolo seleccionado
    hasta (x, y) del diagrama. */
async function dragFromPort(page: Page, port: number, x: number, y: number) {
  const h = (await blocks(page)
    .locator(`.diagram-connect-handle[data-connect-port="${port}"]`)
    .boundingBox())!;
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(svg.x + (x * svg.width) / 560, svg.y + (y * svg.height) / 360, {
    steps: 8,
  });
  await page.mouse.up();
}

/** Un bloque G(s) en (100, 100) y otro, más abajo y a la derecha, en
    (260, 200), conectados de la salida del primero a la entrada del
    segundo: (180, 124) → (260, 224). */
async function twoBlocksConnected(page: Page) {
  await emptyDiagram(page);
  await add(page, "Bloque G(s)", 100, 100);
  await add(page, "Bloque G(s)", 260, 200);
  await symbol(page, "control.block").first().click();
  await dragFromPort(page, 1, 262, 224);
  await expect(connector(page)).toHaveCount(1);
}

test("un conector entre bloques desalineados va con codos a 90°", async ({ page }) => {
  await twoBlocksConnected(page);
  const pts = await points(connector(page));
  expect(pts.length).toBeGreaterThanOrEqual(3);
  expect(pts[0]).toEqual([180, 124]);
  expect(pts[pts.length - 1]).toEqual([260, 224]);
  // Cada tramo es horizontal o vertical.
  for (let i = 0; i + 1 < pts.length; i++) {
    const [[ax, ay], [bx, by]] = [pts[i], pts[i + 1]];
    expect(ax === bx || ay === by, `tramo ${i}`).toBe(true);
  }
  // Sale hacia la derecha (del lado de salida) y entra desde la izquierda.
  expect(pts[1][0]).toBeGreaterThan(pts[0][0]);
  expect(pts[pts.length - 2][0]).toBeLessThan(pts[pts.length - 1][0]);
  await expect(connector(page)).toHaveAttribute("marker-end", /url\(#diagram-arrow-/);
});

test("entre bloques alineados el conector es un solo tramo recto", async ({ page }) => {
  await emptyDiagram(page);
  await add(page, "Bloque G(s)", 100, 100);
  await add(page, "Bloque G(s)", 260, 100);
  await symbol(page, "control.block").first().click();
  await dragFromPort(page, 1, 262, 124);
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(1);
  expect(await points(connector(page))).toEqual([
    [180, 124],
    [260, 124],
  ]);
});

test("al mover un bloque, el conector se rehace con codos a 90°", async ({ page }) => {
  await twoBlocksConnected(page);
  await symbol(page, "control.block").nth(1).click();
  await field(page, "y").fill("40");
  await expect(field(page, "y")).toHaveValue("40");
  const pts = await points(connector(page));
  expect(pts[pts.length - 1]).toEqual([260, 64]);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [[ax, ay], [bx, by]] = [pts[i], pts[i + 1]];
    expect(ax === bx || ay === by).toBe(true);
  }
});

test("el Inspector cambia el trazado, las puntas y el punteado del conector", async ({ page }) => {
  await twoBlocksConnected(page);
  await connector(page).click({ force: true });
  await expect(inspector(page).getByText("Conector entre dos formas")).toBeVisible();
  const box = (name: string) => inspector(page).getByRole("checkbox", { name });
  await expect(box("Codos a 90°")).toBeChecked();
  await expect(box("Flecha al final")).toBeChecked();
  await expect(box("Flecha al inicio")).not.toBeChecked();

  await page.waitForTimeout(600);
  await inspector(page).getByText("Codos a 90°").click();
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(1);
  expect(await points(connector(page))).toEqual([
    [180, 124],
    [260, 224],
  ]);

  await inspector(page).getByText("Flecha al final").click();
  await expect(connector(page)).not.toHaveAttribute("marker-end", /./);
  await inspector(page).getByText("Flecha al inicio").click();
  await expect(connector(page)).toHaveAttribute("marker-start", /url\(#diagram-arrow-/);
  await inspector(page).getByText("Línea punteada").click();
  await expect(connector(page)).toHaveClass(/diagram-dashed/);

  // Cada cambio es su propio paso de deshacer; aquí se deshacen todos los
  // del Inspector juntos (menos de 500 ms entre ellos) y vuelve el codo.
  await page.keyboard.press("Control+z");
  await expect(blocks(page).locator("polyline.diagram-connector")).toHaveCount(1);
});

test("un conector lleva etiqueta: desde el Inspector o con doble clic", async ({ page }) => {
  await twoBlocksConnected(page);
  await connector(page).click({ force: true });
  await field(page, "text").fill("E(s)");
  // Las otras dos etiquetas son las G(s) de los bloques.
  const label = blocks(page).locator(".diagram-label").filter({ hasNotText: "G(s)" });
  await expect(label).toHaveText("E(s)");

  await page.waitForTimeout(600);
  await connector(page).dblclick({ force: true });
  const ta = blocks(page).locator("textarea.diagram-text-editor");
  await expect(ta).toBeVisible();
  await expect(ta).toHaveValue("E(s)");
  await ta.fill("u_1(t)");
  await ta.press("Enter");
  await expect(label).toHaveText("u1(t)");
  await expect(label.locator("sub")).toHaveText("1");
});

test("conectores con codos y etiqueta sin violaciones de accesibilidad", async ({ page }) => {
  await twoBlocksConnected(page);
  await connector(page).click({ force: true });
  await field(page, "text").fill("Y(s)");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include(".inspector")
    .analyze();
  expect(results.violations).toEqual([]);
});
