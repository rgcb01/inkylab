import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Plantillas de diagramas de libro (ADR-0016 §Plantillas): dibujos
 * típicos ya armados, desde el menú Plantilla de la pestaña Diagrama.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const viewBox = (page: Page) => blocks(page).locator(".diagram-canvas");
const symbol = (page: Page, id: string) =>
  blocks(page).locator(`.diagram-symbol-hit[data-figure="${id}"]`);

test.use({ viewport: { width: 1600, height: 900 } });

async function emptyDiagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await blocks(page).locator("rect.diagram-shape").first().click();
  await clickRibbonCommand(page, "Eliminar forma", "Edición");
}

test("el circuito RC llega con sus tres piezas unidas por conectores", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Circuito RC en serie", "Plantilla");
  await expect(symbol(page, "electrical.voltageSource")).toHaveCount(1);
  await expect(symbol(page, "electrical.resistor")).toHaveCount(1);
  await expect(symbol(page, "electrical.capacitor")).toHaveCount(1);
  await expect(blocks(page).locator(".diagram-connector")).toHaveCount(3);
  // Queda seleccionada entera, lista para moverla.
  await expect(blocks(page).locator(".diagram-group-outline")).toHaveCount(3);
});

test("en la viga, los apoyos llegan pegados a ella", async ({ page }) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Viga simplemente apoyada", "Plantilla");
  await page.keyboard.press("Escape");
  await symbol(page, "statics.roller").click();
  await expect(inspector(page).getByText(/Viga/)).toBeVisible();
});

test("una segunda plantilla va debajo, agranda el lienzo y se deshace en un paso", async ({
  page,
}) => {
  await emptyDiagram(page);
  await clickRibbonCommand(page, "Diagrama T-s con campana", "Plantilla");
  await expect(viewBox(page)).toHaveAttribute("viewBox", "0 0 560 360");
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Bloque en plano inclinado", "Plantilla");
  await expect(symbol(page, "dynamics.incline")).toHaveCount(1);
  // Debajo de la campana: el lienzo crece para que entre.
  const height = Number((await viewBox(page).getAttribute("viewBox"))!.split(" ")[3]);
  expect(height).toBeGreaterThan(600);
  const incline = (await symbol(page, "dynamics.incline").boundingBox())!;
  const dome = (await symbol(page, "graphs.dome").boundingBox())!;
  expect(incline.y).toBeGreaterThan(dome.y + dome.height);
  await page.waitForTimeout(600);
  await editor(page).press("ControlOrMeta+z");
  await expect(symbol(page, "dynamics.incline")).toHaveCount(0);
  await expect(symbol(page, "graphs.dome")).toHaveCount(1);
  await expect(viewBox(page)).toHaveAttribute("viewBox", "0 0 560 360");
});

test("el menú Plantilla no tiene violaciones de accesibilidad", async ({ page }) => {
  await emptyDiagram(page);
  await page.getByRole("button", { name: "Plantilla", exact: true }).click();
  await expect(
    page.getByRole("menuitem", { name: "Diagrama P-v (trabajo de frontera)" }),
  ).toBeVisible();
  const results = await new AxeBuilder({ page }).include('[role="menu"]').analyze();
  expect(results.violations).toEqual([]);
});
