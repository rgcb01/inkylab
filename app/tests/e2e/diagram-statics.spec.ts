import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, ribbonCommandLocator } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), primera biblioteca: Estática. Los
 * símbolos de libro (viga, apoyos, cargas, cotas) viven en el mismo
 * bloque "Diagrama", se ofrecen desde la cinta y no calculan nada.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);

const STATICS = [
  "Viga",
  "Apoyo articulado",
  "Apoyo de rodillo",
  "Apoyo empotrado",
  "Suelo",
  "Nudo",
  "Flecha de fuerza",
  "Par (momento)",
  "Carga distribuida",
  "Carga triangular",
  "Cota",
  "Cota angular",
];

/** Las dos puntas de un conector, sea recto (`<line>`) o con codos a 90°
    (`<polyline>`, ADR-0016 §Conectores). */
async function connectorEnds(connector: Locator) {
  return connector.evaluate((el) => {
    if (el.tagName === "line") {
      const n = (a: string) => Number(el.getAttribute(a));
      return { x1: n("x1"), y1: n("y1"), x2: n("x2"), y2: n("y2") };
    }
    const pts = (el.getAttribute("points") ?? "")
      .trim()
      .split(/\s+/)
      .map((p) => p.split(",").map(Number));
    const [a, b] = [pts[0], pts[pts.length - 1]];
    return { x1: a[0], y1: a[1], x2: b[0], y2: b[1] };
  });
}

test.use({ viewport: { width: 1600, height: 900 } });

/** Documento nuevo con un diagrama vacío (sin el rectángulo inicial). */
async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
  await expect(blocks(page).locator("[data-shape-id]")).toHaveCount(0);
}

async function place(page: Page, values: Record<string, number>) {
  for (const [key, value] of Object.entries(values)) {
    await field(page, key).fill(String(value));
    await expect(field(page, key)).toHaveValue(String(value));
  }
}

/** Arrastra un ítem de la cinta hasta un punto del lienzo (unidades del
    diagrama; el lienzo se dibuja 1:1 a este viewport). */
async function dragFromRibbon(page: Page, name: string, x: number, y: number) {
  const item = (await (await ribbonCommandLocator(page, name, "Estática")).boundingBox())!;
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.move(item.x + item.width / 2, item.y + item.height / 2);
  await page.mouse.down();
  await page.mouse.move(svg.x + (x * svg.width) / 560, svg.y + (y * svg.height) / 360, {
    steps: 8,
  });
  await page.mouse.up();
}

test("la galería Estática de la cinta ofrece los símbolos de libro", async ({ page }) => {
  // Desplegada entera hace falta el ancho de un monitor grande: con
  // menos, las bibliotecas se compactan (ribbon-compact-gallery.spec.ts).
  await page.setViewportSize({ width: 2560, height: 900 });
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Estática" })
    .first();
  // Completa o, si no cabe (desde ADR-0038, con Formas más ancha),
  // compacta con el resto en "Más".
  const more = gallery.getByRole("button", { name: "Más: Estática" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const name of STATICS) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
  // Cada muestra es el mismo dibujo del lienzo, no un icono genérico.
  // Con las 8 de resistencia de materiales (ADR-0100) y las 6 de vectores
  // en el espacio (ADR-0103) y las 6 de armaduras (ADR-0105) al final.
  await expect(where.locator(".symbol-preview svg")).toHaveCount(STATICS.length + 8 + 6 + 6);
});

test("un clic en Viga agrega el símbolo seleccionado, con su tamaño y su nombre", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Viga", "Estática");
  const beam = symbol(page, "statics.beam");
  await expect(beam).toHaveCount(1);
  await expect(beam).toHaveClass(/diagram-shape-selected/);
  await expect(field(page, "width")).toHaveValue("200");
  await expect(field(page, "height")).toHaveValue("12");
  await expect(inspector(page).getByText("Selección: Viga")).toBeVisible();
  // Estilo de libro: el dibujo es tinta, no el color de acento.
  const stroke = await blocks(page)
    .locator(".diagram-symbol .diagram-sym-solid")
    .first()
    .evaluate((el) => getComputedStyle(el).stroke);
  const accent = await blocks(page)
    .locator(".diagram-canvas")
    .evaluate((el) => getComputedStyle(el).getPropertyValue("--document-accent").trim());
  expect(stroke).not.toBe(accent);
  // Un símbolo tiene manijas de conexión en sus puntos de conexión.
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(8);
});

test("un apoyo soltado cerca del extremo de la viga se engancha por su pasador", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Viga", "Estática");
  await place(page, { x: 100, y: 100 });

  // Pasador del apoyo (40×36, punto de conexión arriba al centro) a
  // unas 5 unidades de la esquina inferior izquierda de la viga (100, 112).
  await dragFromRibbon(page, "Apoyo articulado", 103, 112 + 18 + 4);
  await expect(symbol(page, "statics.pin")).toHaveClass(/diagram-shape-selected/);
  await expect(field(page, "x")).toHaveValue("80");
  await expect(field(page, "y")).toHaveValue("112");
});

test("Girar 90° y Voltear transforman el símbolo sobre su centro; deshacer los revierte", async ({
  page,
}) => {
  await emptyDiagram(page);
  const rotate = await ribbonCommandLocator(page, "Girar 90°", "Edición");
  await expect(rotate).toBeDisabled();

  await clickRibbonCommand(page, "Apoyo articulado", "Estática");
  await place(page, { x: 80, y: 112 });
  await expect(rotate).toBeEnabled();
  // El historial agrupa los cambios de menos de 500 ms en un solo paso.
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Girar 90°", "Edición");
  // Caja 40×36 con centro (100, 130) → 36×40 con el mismo centro.
  await expect(field(page, "width")).toHaveValue("36");
  await expect(field(page, "height")).toHaveValue("40");
  await expect(field(page, "x")).toHaveValue("82");
  await expect(field(page, "y")).toHaveValue("110");
  const drawing = blocks(page).locator(".diagram-symbol").first();
  await expect(drawing).toHaveAttribute("transform", /rotate\(90\)/);

  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Voltear", "Edición");
  // A 90°, voltear lo visible izquierda↔derecha es voltear y dar media vuelta.
  await expect(drawing).toHaveAttribute("transform", /rotate\(270\) scale\(-1 1\)/);

  await page.keyboard.press("Control+z");
  await expect(blocks(page).locator(".diagram-symbol").first()).toHaveAttribute(
    "transform",
    /rotate\(90\) scale\(1 1\)/,
  );
  await page.keyboard.press("Control+z");
  await expect(field(page, "width")).toHaveValue("40");
});

test("una figura de flujo se gira (ADR-0016 §Giro libre) pero no se voltea", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Rectángulo", "Formas");
  await expect(await ribbonCommandLocator(page, "Girar 90°", "Edición")).toBeEnabled();
  await expect(await ribbonCommandLocator(page, "Voltear", "Edición")).toBeDisabled();
});

test("la flecha de fuerza es una línea con punta y etiqueta en notación de libro", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Flecha de fuerza", "Estática");
  const line = blocks(page).locator("line.diagram-line");
  await expect(line).toHaveCount(1);
  await expect(line).toHaveAttribute("marker-end", /url\(#diagram-arrow-/);
  await expect(line).not.toHaveAttribute("marker-start", /./);
  await expect(field(page, "text")).toHaveValue("F");
  await expect(inspector(page).getByRole("checkbox", { name: "Flecha al final" })).toBeChecked();

  await field(page, "text").fill("F_{AB}");
  const label = blocks(page).locator(".diagram-label");
  await expect(label).toHaveText("FAB");
  await expect(label.locator("sub")).toHaveText("AB");

  await inspector(page).getByText("Línea punteada").click();
  await expect(line).toHaveClass(/diagram-dashed/);
  await inspector(page).getByText("Flecha al inicio").click();
  await expect(line).toHaveAttribute("marker-start", /url\(#diagram-arrow-/);
});

test("la cota lleva flecha en ambos extremos", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Cota", "Estática");
  const line = blocks(page).locator("line.diagram-line");
  await expect(line).toHaveAttribute("marker-start", /url\(#diagram-arrow-/);
  await expect(line).toHaveAttribute("marker-end", /url\(#diagram-arrow-/);
  await expect(blocks(page).locator(".diagram-label")).toHaveText("L");
});

test("doble clic en un símbolo edita su etiqueta, con letras griegas y subíndices", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Apoyo articulado", "Estática");
  await symbol(page, "statics.pin").dblclick();
  const ta = blocks(page).locator("textarea.diagram-text-editor");
  await expect(ta).toBeVisible();
  await page.waitForTimeout(600);
  await ta.fill("\\theta_A");
  await ta.press("Enter");
  const label = blocks(page).locator(".diagram-label");
  await expect(label).toHaveText("θA");
  await expect(label.locator("sub")).toHaveText("A");
  // La etiqueta queda fuera del dibujo: nunca tapa el símbolo.
  const hit = (await symbol(page, "statics.pin").boundingBox())!;
  const text = (await label.locator("..").boundingBox())!;
  expect(text.x + text.width).toBeLessThanOrEqual(hit.x + 1);
  await page.keyboard.press("Control+z");
  await expect(blocks(page).locator(".diagram-label")).toHaveCount(0);
});

test("una etiqueta es texto, nunca HTML", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Nudo", "Estática");
  await field(page, "text").fill("<img src=x onerror=alert(1)>");
  const label = blocks(page).locator(".diagram-label");
  await expect(label).toHaveText("<img src=x onerror=alert(1)>");
  await expect(label.locator("img")).toHaveCount(0);
});

test("conectar desde el extremo de la viga sale exactamente de ese punto", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Nudo", "Estática");
  await place(page, { x: 400, y: 200 });
  await clickRibbonCommand(page, "Viga", "Estática");
  await place(page, { x: 100, y: 100 });

  // Punto de conexión 1 de la viga: extremo derecho, centro (300, 106).
  const handle = blocks(page).locator('.diagram-connect-handle[data-connect-port="1"]');
  const from = (await handle.boundingBox())!;
  const target = (await symbol(page, "statics.joint").boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 6 });
  await page.mouse.up();

  const connector = blocks(page).locator(".diagram-connector");
  await expect(connector).toHaveCount(1);
  // Sale del extremo de la viga y llega al centro del nudo (su único
  // punto de conexión), con codos a 90° entre medio.
  expect(await connectorEnds(connector)).toEqual({ x1: 300, y1: 106, x2: 406, y2: 206 });
});

test("un diagrama de estática no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Viga", "Estática");
  await clickRibbonCommand(page, "Flecha de fuerza", "Estática");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
