import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Trazo y relleno (ADR-0016 §Trazo y relleno): grosor de línea para
 * figuras, símbolos, líneas y conectores, y color de relleno para las
 * figuras, desde el Inspector (también a varias formas a la vez).
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".diagram-block");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const select = (page: Page, key: string) => inspector(page).locator(`#inspector-diagram-${key}`);
const rect = (page: Page) => blocks(page).locator('rect.diagram-shape[data-figure="rect"]');

test.use({ viewport: { width: 1600, height: 900 } });

async function diagram(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Diagrama", "Contenido científico");
  await rect(page).click();
}

test("una figura toma grosor y relleno; se guardan y se deshacen", async ({ page }) => {
  await diagram(page);
  await expect(select(page, "stroke")).toHaveValue("normal");
  await expect(select(page, "fill")).toHaveValue("paper");
  await select(page, "fill").selectOption("yellow");
  await expect(rect(page)).toHaveClass(/diagram-fill-yellow/);
  const paper = await page.evaluate(() =>
    getComputedStyle(document.querySelector(".tiptap")!).getPropertyValue("--document-page-bg"),
  );
  const fill = await rect(page).evaluate((el) => getComputedStyle(el).fill);
  expect(fill).not.toBe(paper.trim());
  await page.waitForTimeout(600);
  await select(page, "stroke").selectOption("thin");
  await expect(rect(page)).toHaveClass(/diagram-stroke-thin/);
  // Sin relleno: se ve lo de atrás, pero se sigue tomando con el ratón.
  await page.waitForTimeout(600);
  await select(page, "fill").selectOption("none");
  await expect(rect(page)).toHaveClass(/diagram-fill-none/);
  await page.keyboard.press("Escape");
  await rect(page).click({ position: { x: 80, y: 50 } });
  await expect(select(page, "fill")).toHaveValue("none");
  await page.waitForTimeout(600);
  await editor(page).press("ControlOrMeta+z");
  await expect(rect(page)).toHaveClass(/diagram-fill-yellow/);
});

test("una línea y un símbolo toman grosor, pero no relleno", async ({ page }) => {
  await diagram(page);
  await clickRibbonCommand(page, "Línea", "Formas");
  await expect(select(page, "fill")).toHaveCount(0);
  await select(page, "stroke").selectOption("thick");
  const line = blocks(page).locator("line.diagram-line");
  await expect(line).toHaveClass(/diagram-stroke-thick/);
  await clickRibbonCommand(page, "Masa", "Dinámica");
  await expect(select(page, "fill")).toHaveCount(0);
  await select(page, "stroke").selectOption("thick");
  const ink = blocks(page).locator("g.diagram-stroke-thick .diagram-sym-solid");
  await expect(ink).toHaveCount(1);
  expect(await ink.evaluate((el) => getComputedStyle(el).strokeWidth)).toBe("2.75px");
});

test("con varias formas, el grosor va a todas y el relleno a las figuras", async ({ page }) => {
  await diagram(page);
  await clickRibbonCommand(page, "Elipse", "Formas");
  await clickRibbonCommand(page, "Línea", "Formas");
  await editor(page).press("ControlOrMeta+a");
  await expect(select(page, "stroke")).toHaveValue("normal");
  await select(page, "stroke").selectOption("thick");
  await select(page, "fill").selectOption("green");
  await expect(blocks(page).locator(".diagram-stroke-thick")).toHaveCount(3);
  await expect(blocks(page).locator(".diagram-fill-green")).toHaveCount(2);
});

test("trazo y relleno no tienen violaciones de accesibilidad", async ({ page }) => {
  await diagram(page);
  await select(page, "fill").selectOption("blue");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include(".inspector")
    .analyze();
  expect(results.violations).toEqual([]);
});
