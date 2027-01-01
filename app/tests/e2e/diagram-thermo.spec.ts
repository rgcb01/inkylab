import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Sistema único de dibujo (ADR-0016), biblioteca Termodinámica: equipos
 * y diagramas de libro (ciclos, Carnot, cilindro con pistón), solo dibujo.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);

const THERMO = [
  "Cilindro con pistón",
  "Frontera del sistema",
  "Recipiente",
  "Turbina",
  "Compresor",
  "Bomba",
  "Intercambiador de calor",
  "Válvula de estrangulamiento",
  "Tobera",
  "Difusor",
  "Cámara de mezcla",
  "Cámara de combustión",
  "Cámara de evaporación instantánea",
  "Ventilador",
  "Depósito térmico",
  "Máquina térmica",
  "Calor Q̇",
  "Trabajo Ẇ",
  "Flujo másico ṁ",
  "Curva de proceso",
  "Área bajo la curva",
  "Campana de saturación",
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

test("la galería Termodinámica de la cinta ofrece sus equipos y flechas", async ({ page }) => {
  await emptyDiagram(page);
  const gallery = page
    .getByRole("region", { name: "Cinta de opciones" })
    .getByRole("group", { name: "Térmica y fluidos" })
    .first();
  // Completa en la cinta o, si no cabe (ADR-0037: a 1920 px la galería
  // Estilos le quitó el ancho), compacta con el resto en "Más".
  const more = gallery.getByRole("button", { name: "Más: Térmica y fluidos" });
  const where = (await more.isVisible()) ? page.locator(".gallery-panel") : gallery;
  if (await more.isVisible()) await more.click();
  for (const name of THERMO) {
    await expect(where.getByRole("button", { name, exact: true })).toBeVisible();
  }
  // Con las 11 de fluidos, que van en la misma galería (ADR-0099).
  await expect(where.locator(".symbol-preview svg")).toHaveCount(THERMO.length + 11 + 6 + 11 + 19);
});

test("la frontera del sistema es un rectángulo punteado", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Frontera del sistema", "Térmica y fluidos");
  const outline = blocks(page).locator(".diagram-symbol .diagram-sym-dash");
  await expect(outline).toHaveCount(1);
  const dash = await outline.evaluate((el) => getComputedStyle(el).strokeDasharray);
  expect(dash).not.toBe("none");
});

test("las flechas de calor, trabajo y flujo llevan Q̇, Ẇ y ṁ con su punto", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Calor Q̇", "Térmica y fluidos");
  await expect(blocks(page).locator("line.diagram-line")).toHaveAttribute(
    "marker-end",
    /url\(#diagram-arrow-/,
  );
  await expect(field(page, "text")).toHaveValue("\\dot{Q}");
  await expect(blocks(page).locator(".diagram-label")).toHaveText("Q\u0307");
  await clickRibbonCommand(page, "Trabajo Ẇ", "Térmica y fluidos");
  // Precompuesta (U+1E86): en cursiva se ve mejor que W + punto.
  await expect(blocks(page).locator(".diagram-label").nth(1)).toHaveText("\u1E86");
  await clickRibbonCommand(page, "Flujo másico ṁ", "Térmica y fluidos");
  await expect(blocks(page).locator(".diagram-label").nth(2)).toHaveText("\u1E41");
});

test("el depósito térmico y la máquina llevan T_H y MT adentro", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Depósito térmico", "Térmica y fluidos");
  const label = blocks(page).locator(".diagram-label");
  await expect(label).toHaveText("TH");
  await expect(label.locator("sub")).toHaveText("H");
  // Etiqueta adentro: su centro cae dentro del depósito.
  const box = (await symbol(page, "thermo.reservoir").boundingBox())!;
  const text = (await label.boundingBox())!;
  const cy = text.y + text.height / 2;
  expect(cy).toBeGreaterThan(box.y);
  expect(cy).toBeLessThan(box.y + box.height);

  await clickRibbonCommand(page, "Máquina térmica", "Térmica y fluidos");
  await expect(blocks(page).locator(".diagram-label").nth(1)).toHaveText("MT");
});

test("una turbina tiene entrada, salida y eje de trabajo como puntos de conexión", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Turbina", "Térmica y fluidos");
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(4);
});

test("un ciclo de termodinámica no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Turbina", "Térmica y fluidos");
  await clickRibbonCommand(page, "Depósito térmico", "Térmica y fluidos");
  await clickRibbonCommand(page, "Calor Q̇", "Térmica y fluidos");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[role="region"][aria-label="Cinta de opciones"]')
    .analyze();
  expect(results.violations).toEqual([]);
});

test("tobera, difusor, cámaras y ventilador: equipos de flujo estable con sus conexiones", async ({
  page,
}) => {
  await emptyDiagram(page);
  const ports: Record<string, number> = {
    Tobera: 2,
    Difusor: 2,
    "Cámara de mezcla": 4,
    "Cámara de combustión": 4,
    "Cámara de evaporación instantánea": 4,
    Ventilador: 4,
  };
  for (const name of Object.keys(ports)) await clickRibbonCommand(page, name, "Térmica y fluidos");
  const ids = [
    "thermo.nozzle",
    "thermo.diffuser",
    "thermo.mixingChamber",
    "thermo.combustionChamber",
    "thermo.flashChamber",
    "thermo.fan",
  ];
  for (const id of ids) await expect(symbol(page, id)).toHaveCount(1);
  // La última (el ventilador) queda seleccionada con sus cuatro puntos.
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(4);
  await clickRibbonCommand(page, "Tobera", "Térmica y fluidos");
  await expect(blocks(page).locator(".diagram-connect-handle[data-connect-port]")).toHaveCount(2);
  if (process.env.OUT) {
    await blocks(page).locator("[data-figure]").first().click({ force: true });
    await page.keyboard.press("Escape");
    await blocks(page)
      .first()
      .screenshot({ path: `${process.env.OUT}/thermo.png` });
  }
});
