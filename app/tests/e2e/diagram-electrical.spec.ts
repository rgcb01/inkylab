import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), biblioteca Eléctrica: símbolos de
 * libro de circuitos dentro del bloque Diagrama. Solo dibujo: nada se
 * manda a resolver (eso es el bloque Circuito, ADR-0014).
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);

const ELECTRICAL = [
  "Resistencia",
  "Capacitor",
  "Inductor",
  "Batería",
  "Fuente de voltaje",
  "Fuente de corriente",
  "Fuente de CA",
  "Tierra",
  "Interruptor",
  "Diodo",
  "Amperímetro",
  "Voltímetro",
  "Amplificador operacional",
  "Nodo (unión)",
  "Conductor",
];

test.use({ viewport: { width: 1600, height: 900 } });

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

test("la galería Eléctrica de la cinta ofrece los símbolos de circuitos", async ({ page }) => {
  // Desplegada entera hace falta el ancho de un monitor grande: con
  // menos, las bibliotecas se compactan (ribbon-compact-gallery.spec.ts).
  await page.setViewportSize({ width: 2560, height: 900 });
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Eléctrica" })
    .first();
  for (const name of ELECTRICAL) {
    await expect(gallery.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await expect(gallery.locator(".symbol-preview svg")).toHaveCount(ELECTRICAL.length);
});

test("una resistencia entra en horizontal con sus dos terminales y la etiqueta R", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Resistencia", "Eléctrica");
  await expect(symbol(page, "electrical.resistor")).toHaveClass(/diagram-shape-selected/);
  await expect(field(page, "width")).toHaveValue("80");
  await expect(field(page, "height")).toHaveValue("20");
  await expect(inspector(page).getByText("Selección: Resistencia")).toBeVisible();
  await expect(blocks(page).locator(".diagram-label")).toHaveText("R");
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(2);
});

test("el amplificador operacional tiene tres terminales: −, + y salida", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Amplificador operacional", "Eléctrica");
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(3);
});

test("un amperímetro girado sigue con la letra A derecha", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Amperímetro", "Eléctrica");
  const letter = blocks(page).locator(".diagram-symbol text");
  await expect(letter).toHaveText("A");
  await expect(letter).not.toHaveAttribute("transform", /./);
  await clickRibbonCommand(page, "Girar 90°", "Edición");
  await expect(blocks(page).locator(".diagram-symbol")).toHaveAttribute(
    "transform",
    /rotate\(90\)/,
  );
  await expect(blocks(page).locator(".diagram-symbol text")).toHaveAttribute(
    "transform",
    /rotate\(-90\)/,
  );
  // Una letra derecha es más alta que ancha; tumbada sería al revés.
  const box = (await blocks(page).locator(".diagram-symbol text").boundingBox())!;
  expect(box.height).toBeGreaterThan(box.width * 0.8);
  expect(box.width).toBeGreaterThan(box.height * 0.4);
});

test("una fuente girada pone su terminal positiva arriba", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Fuente de voltaje", "Eléctrica");
  await place(page, { x: 100, y: 100 });
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Girar 90°", "Edición");
  // 80×40 con centro (140, 120) → 40×80; terminal 0 (+) arriba al centro.
  await expect(field(page, "x")).toHaveValue("120");
  await expect(field(page, "y")).toHaveValue("80");
  const port0 = blocks(page).locator('.diagram-connect-handle[data-connect-port="0"]');
  await expect(port0).toHaveAttribute("cx", "140");
  await expect(port0).toHaveAttribute("cy", "80");
});

test("el extremo de un conductor se engancha exacto a la terminal de una resistencia", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Resistencia", "Eléctrica");
  await place(page, { x: 200, y: 100 });
  await clickRibbonCommand(page, "Conductor", "Eléctrica");
  const wire = blocks(page).locator("line.diagram-line");
  await expect(wire).not.toHaveAttribute("marker-end", /./);
  await place(page, { x1: 100, y1: 200, x2: 160, y2: 200 });

  // Terminal derecha de la resistencia: (280, 110). Se arrastra el
  // extremo 2 del cable hasta unas 5 unidades de ahí.
  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="2"]');
  const start = (await handle.boundingBox())!;
  const sx = start.x + start.width / 2;
  const sy = start.y + start.height / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + (283 - 160), sy + (113 - 200), { steps: 6 });
  await page.mouse.up();
  await expect(field(page, "x2")).toHaveValue("280");
  await expect(field(page, "y2")).toHaveValue("110");
});

test("un diagrama eléctrico no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Resistencia", "Eléctrica");
  await clickRibbonCommand(page, "Voltímetro", "Eléctrica");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});
