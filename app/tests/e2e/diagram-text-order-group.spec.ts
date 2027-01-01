import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Texto con tamaño, negrita y cursiva; orden de las formas (al frente, al
 * fondo); grupos permanentes (ADR-0016 §Texto, orden y grupos).
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const field = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const symbols = (page: Page) => blocks(page).locator(".diagram-symbol-hit");

test.use({ viewport: { width: 1600, height: 900 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
}

async function place(page: Page, name: string, group: string, x: number, y: number) {
  await clickRibbonCommand(page, name, group);
  await field(page, "x").fill(String(x));
  await field(page, "y").fill(String(y));
  await expect(field(page, "y")).toHaveValue(String(y));
}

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

/** Orden de dibujo: el `data-figure` o `data-shape-id` de cada forma, de
    atrás hacia adelante. */
async function paintOrder(page: Page) {
  return blocks(page)
    .locator("[data-figure]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-shape-id")));
}

test("el texto de una figura cambia de tamaño, negrita y cursiva", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await field(page, "text").fill("Caldera");
  const text = blocks(page).locator(".diagram-text");
  await expect(text).toHaveText("Caldera");
  // Lo de siempre: derecho, sin negrita.
  await expect(inspector(page).getByRole("checkbox", { name: "Cursiva" })).not.toBeChecked();
  const normal = await text.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

  await field(page, "text-size").selectOption("large");
  await inspector(page).getByRole("checkbox", { name: "Negrita" }).check();
  await inspector(page).getByRole("checkbox", { name: "Cursiva" }).check();
  const style = await text.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { size: parseFloat(cs.fontSize), weight: cs.fontWeight, italic: cs.fontStyle };
  });
  expect(style.size).toBeCloseTo(normal * 1.4, 5);
  expect(Number(style.weight)).toBeGreaterThanOrEqual(700);
  expect(style.italic).toBe("italic");
  await expect(field(page, "text-size")).toHaveValue("large");
});

test("la etiqueta de un símbolo va en cursiva y se puede poner derecha y grande", async ({
  page,
}) => {
  await emptyDiagram(page);
  await place(page, "Turbina", "Térmica y fluidos", 200, 100);
  await field(page, "text").fill("Turbina");
  const label = blocks(page).locator(".diagram-label");
  await expect(label).toHaveCSS("font-style", "italic");
  await inspector(page).getByRole("checkbox", { name: "Cursiva" }).uncheck();
  await expect(label).toHaveCSS("font-style", "normal");
  await field(page, "text-size").selectOption("huge");
  const fo = blocks(page).locator("foreignObject:has(.diagram-label)");
  // La caja de la etiqueta crece con la letra (no la recorta).
  expect(Number(await fo.getAttribute("height"))).toBeCloseTo(22 * 1.9, 5);
});

test("Traer al frente y Enviar al fondo cambian qué forma tapa a cuál", async ({ page }) => {
  await emptyDiagram(page);
  await place(page, "Bloque G(s)", "Control", 100, 100);
  await place(page, "Bloque G(s)", "Control", 140, 120);
  await place(page, "Bloque G(s)", "Control", 180, 140);
  const [a, b, c] = await paintOrder(page);

  // Su esquina de arriba a la izquierda, que las otras no tapan.
  await symbols(page)
    .nth(0)
    .click({ position: { x: 4, y: 4 } });
  await clickRibbonCommand(page, "Traer al frente", "Orden");
  expect(await paintOrder(page)).toEqual([b, c, a]);
  // `a` sigue seleccionada y el foco volvió al documento.
  await clickRibbonCommand(page, "Enviar atrás", "Orden");
  expect(await paintOrder(page)).toEqual([b, a, c]);
  await clickRibbonCommand(page, "Enviar al fondo", "Orden");
  expect(await paintOrder(page)).toEqual([a, b, c]);
  await clickRibbonCommand(page, "Traer adelante", "Orden");
  expect(await paintOrder(page)).toEqual([b, a, c]);
});

test("Agrupar: un clic selecciona el grupo, se mueve entero y se desagrupa", async ({ page }) => {
  await emptyDiagram(page);
  await place(page, "Bloque G(s)", "Control", 40, 40);
  await place(page, "Bloque G(s)", "Control", 200, 40);
  await place(page, "Bloque G(s)", "Control", 360, 200);
  await page.waitForTimeout(600);

  await symbols(page).nth(0).click();
  await symbols(page)
    .nth(1)
    .click({ modifiers: ["Shift"] });
  await clickRibbonCommand(page, "Agrupar", "Grupos");
  await expect(inspector(page).getByText("Selección: grupo de 2 formas")).toBeVisible();
  await expect(blocks(page).locator(".diagram-group-bounds")).toHaveCount(1);

  // Deseleccionar y volver a hacer clic en una sola: viene el grupo.
  await drag(page, [540, 340], [540, 340]);
  await symbols(page).nth(1).click();
  await expect(inspector(page).getByText("Selección: grupo de 2 formas")).toBeVisible();

  // Arrastrar una mueve las dos; la tercera queda.
  await drag(page, [80, 64], [120, 104]);
  const corners = () =>
    symbols(page).evaluateAll((els) =>
      els.map((el) => [Number(el.getAttribute("x")), Number(el.getAttribute("y"))]),
    );
  expect(await corners()).toEqual([
    [80, 80],
    [240, 80],
    [360, 200],
  ]);

  // Un recuadro que corta el grupo no lo toma.
  await drag(page, [60, 60], [200, 160]);
  await expect(blocks(page).locator(".diagram-group-outline")).toHaveCount(0);

  // Ctrl+Mayús+G desagrupa: un clic vuelve a seleccionar una sola.
  await symbols(page).nth(0).click();
  await page.keyboard.press("Control+Shift+g");
  await drag(page, [540, 340], [540, 340]);
  await symbols(page).nth(0).click();
  await expect(inspector(page).getByText("Selección: Bloque G(s)")).toBeVisible();
});

test("copiar un grupo pega otro grupo, independiente", async ({ page }) => {
  await emptyDiagram(page);
  await place(page, "Bloque G(s)", "Control", 40, 40);
  await place(page, "Bloque G(s)", "Control", 200, 40);
  await page.waitForTimeout(600);
  await drag(page, [10, 10], [400, 200]);
  await page.keyboard.press("Control+g");
  await expect(inspector(page).getByText("Selección: grupo de 2 formas")).toBeVisible();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+v");
  await expect(symbols(page)).toHaveCount(4);
  await expect(inspector(page).getByText("Selección: grupo de 2 formas")).toBeVisible();
  // Un clic en el original (en su esquina, que la copia no tapa)
  // selecciona solo el original.
  await drag(page, [540, 340], [540, 340]);
  await symbols(page)
    .nth(0)
    .click({ position: { x: 4, y: 4 } });
  await expect(blocks(page).locator(".diagram-group-outline")).toHaveCount(2);
  const outlined = await blocks(page)
    .locator(".diagram-group-outline")
    .evaluateAll((els) => els.map((el) => Number(el.getAttribute("y"))));
  expect(outlined).toEqual([36, 36]);
});

test("Agrupar y Desagrupar se habilitan solo cuando tienen sentido", async ({ page }) => {
  await emptyDiagram(page);
  await place(page, "Bloque G(s)", "Control", 40, 40);
  await place(page, "Bloque G(s)", "Control", 200, 40);
  await page.getByRole("tab", { name: "Herramientas de diagrama Diagrama" }).click();
  const ribbon = page.getByRole("region", { name: "Cinta de opciones" });
  const grouping = ribbon.getByRole("button", { name: "Grupos", exact: true });
  // Una sola forma, sin grupo: nada que hacer.
  await expect(grouping).toBeDisabled();
  await symbols(page)
    .nth(0)
    .click({ modifiers: ["Shift"] });
  await grouping.click();
  await expect(page.getByRole("menuitem", { name: "Agrupar", exact: true })).toBeEnabled();
  await expect(page.getByRole("menuitem", { name: "Desagrupar" })).toBeDisabled();
  await page.getByRole("menuitem", { name: "Agrupar", exact: true }).click();
  await grouping.click();
  await expect(page.getByRole("menuitem", { name: "Agrupar", exact: true })).toBeDisabled();
  await expect(page.getByRole("menuitem", { name: "Desagrupar" })).toBeEnabled();
  await page.keyboard.press("Escape");
});

test("estilo de texto y grupos sin violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  await place(page, "Bloque G(s)", "Control", 40, 40);
  await place(page, "Bloque G(s)", "Control", 200, 40);
  await drag(page, [10, 10], [400, 200]);
  await page.keyboard.press("Control+g");
  await field(page, "text-size").selectOption("large");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include(".inspector")
    .analyze();
  expect(results.violations).toEqual([]);
});
