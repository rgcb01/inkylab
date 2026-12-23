import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Pegado (ADR-0016 §Pegado): lo que se suelta enganchado a un punto de
 * otra forma queda pegado ahí y la sigue. El apoyo a la viga; el extremo
 * de una línea al borne de un bloque.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);
const marks = (page: Page) => blocks(page).locator(".diagram-glue-mark");
const gluedHint = (page: Page) => inspector(page).getByText(/^Pegado a /);

test.use({ viewport: { width: 1600, height: 900 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
}

async function place(page: Page, values: Record<string, number>) {
  for (const [key, value] of Object.entries(values)) {
    await field(page, key).fill(String(value));
    await expect(field(page, key)).toHaveValue(String(value));
  }
}

async function values(page: Page, keys: string[]) {
  const out: number[] = [];
  for (const k of keys) out.push(Number(await field(page, k).inputValue()));
  return out;
}

/** Arrastra con el mouse de un punto a otro del diagrama (unidades del
    diagrama). */
async function drag(page: Page, from: [number, number], to: [number, number]) {
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  const at = ([x, y]: [number, number]) =>
    [svg.x + (x * svg.width) / 560, svg.y + (y * svg.height) / 360] as const;
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at(to), { steps: 8 });
  await page.mouse.up();
}

/** Una viga en (100, 100) de 200 × 12 y un apoyo articulado (40 × 36,
    punto de conexión arriba al centro) soltado con ese punto cerca del
    extremo de abajo a la derecha de la viga (300, 112): queda pegado ahí,
    en (280, 112). */
async function pinGluedToBeam(page: Page) {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Viga", "Estática");
  await place(page, { x: 100, y: 100 });
  await clickRibbonCommand(page, "Apoyo articulado", "Estática");
  await place(page, { x: 380, y: 220 });
  // Del centro del apoyo (400, 238), corrido para que su punto (400, 220)
  // quede a unas unidades de (300, 112).
  await drag(page, [400, 238], [303, 133]);
  await expect(field(page, "x")).toHaveValue("280");
  await expect(field(page, "y")).toHaveValue("112");
}

test("un apoyo soltado en el extremo de la viga queda pegado y la sigue", async ({ page }) => {
  await pinGluedToBeam(page);
  await expect(gluedHint(page)).toHaveText(/Pegado a Viga/);
  await expect(marks(page)).toHaveCount(1);

  // Correr la viga 40 a la derecha y 20 abajo (Inspector): el apoyo va con ella.
  await symbol(page, "statics.beam").click();
  await place(page, { x: 140, y: 120 });
  await symbol(page, "statics.pin").click();
  expect(await values(page, ["x", "y"])).toEqual([320, 132]);

  // Arrastrar la viga con el mouse, igual.
  await drag(page, [200, 126], [200, 186]);
  await symbol(page, "statics.pin").click();
  expect(await values(page, ["x", "y"])).toEqual([320, 192]);

  // Más ancha: el apoyo sigue al extremo.
  await symbol(page, "statics.beam").click();
  await place(page, { width: 240 });
  await symbol(page, "statics.pin").click();
  expect(await values(page, ["x", "y"])).toEqual([360, 192]);
});

test("deshacer un movimiento de la viga devuelve también el apoyo, en un paso", async ({
  page,
}) => {
  await pinGluedToBeam(page);
  // Pasos de deshacer separados (el historial junta lo hecho en 500 ms).
  await page.waitForTimeout(600);
  await drag(page, [200, 106], [200, 166]);
  await symbol(page, "statics.pin").click();
  expect(await values(page, ["x", "y"])).toEqual([280, 172]);
  await page.waitForTimeout(600);
  await page.keyboard.press("Control+z");
  await symbol(page, "statics.pin").click();
  expect(await values(page, ["x", "y"])).toEqual([280, 112]);
  await expect(gluedHint(page)).toHaveCount(1);
});

test("arrastrar el apoyo lejos lo despega", async ({ page }) => {
  await pinGluedToBeam(page);
  await drag(page, [300, 130], [420, 250]);
  await expect(gluedHint(page)).toHaveCount(0);
  await expect(marks(page)).toHaveCount(0);
  const before = await values(page, ["x", "y"]);
  await symbol(page, "statics.beam").click();
  await place(page, { x: 60 });
  await symbol(page, "statics.pin").click();
  expect(await values(page, ["x", "y"])).toEqual(before);
});

test("Despegar suelta el apoyo sin moverlo", async ({ page }) => {
  await pinGluedToBeam(page);
  await clickRibbonCommand(page, "Despegar", "Grupos");
  await expect(gluedHint(page)).toHaveCount(0);
  expect(await values(page, ["x", "y"])).toEqual([280, 112]);
  await symbol(page, "statics.beam").click();
  await place(page, { x: 60 });
  await symbol(page, "statics.pin").click();
  expect(await values(page, ["x", "y"])).toEqual([280, 112]);
});

test("girar el apoyo pegado lo deja pegado por el mismo punto", async ({ page }) => {
  await pinGluedToBeam(page);
  await clickRibbonCommand(page, "Girar 90°", "Edición");
  await expect(gluedHint(page)).toHaveCount(1);
  // Girado, mide 36 × 40 y su punto de conexión queda a la derecha al
  // centro: para caer en (300, 112) la caja va en (264, 92).
  expect(await values(page, ["x", "y", "width", "height"])).toEqual([264, 92, 36, 40]);
});

test("el extremo de una línea pegado al de la viga se estira con ella", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Viga", "Estática");
  await place(page, { x: 100, y: 100 });
  await clickRibbonCommand(page, "Línea", "Formas");
  await place(page, { x1: 400, y1: 260, x2: 440, y2: 200 });
  // El extremo 2 hasta cerca del extremo derecho de la viga (300, 106).
  await drag(page, [440, 200], [303, 107]);
  expect(await values(page, ["x1", "y1", "x2", "y2"])).toEqual([400, 260, 300, 106]);
  await expect(gluedHint(page)).toHaveText(/Pegado a Viga/);

  await symbol(page, "statics.beam").click();
  await place(page, { y: 60 });
  // Un clic en el medio de la línea, de (400, 260) a (300, 66).
  const svg = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.click(svg.x + (350 * svg.width) / 560, svg.y + (163 * svg.height) / 360);
  await expect(field(page, "x1")).toBeVisible();
  // El extremo pegado sube con la viga; el otro no se mueve.
  expect(await values(page, ["x1", "y1", "x2", "y2"])).toEqual([400, 260, 300, 66]);
});

test("copiar la viga con su apoyo pega la copia del apoyo a la copia de la viga", async ({
  page,
}) => {
  await pinGluedToBeam(page);
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+v");
  await expect(symbol(page, "statics.pin")).toHaveCount(2);
  // La copia de la viga (corrida 20, 20) hacia abajo otros 40: solo su apoyo la sigue.
  await page.keyboard.press("Escape");
  await symbol(page, "statics.beam").nth(1).click();
  await place(page, { y: 160 });
  await symbol(page, "statics.pin").nth(0).click();
  expect(await values(page, ["x", "y"])).toEqual([280, 112]);
  await symbol(page, "statics.pin").nth(1).click();
  expect(await values(page, ["x", "y"])).toEqual([300, 172]);
  await expect(gluedHint(page)).toHaveCount(1);
});

test("el aviso de pegado no tiene violaciones de accesibilidad", async ({ page }) => {
  await pinGluedToBeam(page);
  const results = await new AxeBuilder({ page })
    .include('[role="complementary"]')
    .include(".editor-slot.active")
    .analyze();
  expect(results.violations).toEqual([]);
});
