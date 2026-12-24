import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Numeración de figuras, tablas y ecuaciones y referencias cruzadas
 * (ADR-0017): el número se calcula del orden del documento y por
 * capítulo; una referencia muestra siempre el número vigente.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const caption = (page: Page) => inspector(page).locator("#inspector-number-caption");
const EQ = ".math-node-block";
const after = (page: Page, selector: string, n = 0) =>
  editor(page)
    .locator(selector)
    .nth(n)
    .evaluate((el) => getComputedStyle(el, "::after").content);
const before = (page: Page, selector: string, n = 0) =>
  editor(page)
    .locator(selector)
    .nth(n)
    .evaluate((el) => getComputedStyle(el, "::before").content);
const xrefs = (page: Page) => editor(page).locator("span.xref");

/** Botón de la pestaña Insertar (el Inspector también tiene "Diagrama"). */
async function insert(page: Page, name: string) {
  // Referencias cruzadas e índices viven en Referencias (ADR-0020).
  const tab = ["Referencia cruzada", "Índices"].includes(name) ? "Referencias" : "Insertar";
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name, exact: true }).click();
}

async function toEnd(page: Page) {
  // El último párrafo: un clic en un diagrama lo seleccionaría y lo
  // siguiente que se inserte lo reemplazaría.
  await editor(page).locator(":scope > p").last().click();
  await page.keyboard.press("Control+End");
}

async function addDiagram(page: Page, text: string) {
  await toEnd(page);
  await insert(page, "Diagrama");
  await caption(page).fill(text);
  await page.waitForTimeout(600);
}

async function addEquation(page: Page) {
  await toEnd(page);
  await insert(page, "Ecuación en bloque");
  await inspector(page).getByLabel("Numerar ecuación").check();
  await page.waitForTimeout(600);
}

async function addChapter(page: Page) {
  await toEnd(page);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Capítulo nuevo", exact: true })
    .click();
  await page.waitForTimeout(600);
}

async function addCrossRef(page: Page, option: RegExp) {
  await toEnd(page);
  await page.keyboard.type("ver ");
  await insert(page, "Referencia cruzada");
  const dialog = page.getByRole("dialog", { name: "Referencia cruzada" });
  const select = dialog.getByLabel("Referirse a");
  const label = (await select.locator("option").allTextContents()).find((t) => option.test(t));
  await select.selectOption({ label: label! });
  await dialog.getByRole("button", { name: "Insertar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.waitForTimeout(600);
}

test("una figura con pie se numera sola; sin pie no lleva número", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insert(page, "Diagrama");
  const block = editor(page).locator(".diagram-block");
  await expect(block).not.toHaveClass(/numbered-figure/);
  await expect(inspector(page).getByText("Numeración", { exact: true })).toBeVisible();
  await caption(page).fill("Ciclo de Carnot en P-v");
  await expect(block).toHaveClass(/numbered-figure/);
  expect(await after(page, ".diagram-block")).toBe('"Figura 1. Ciclo de Carnot en P-v"');
  await expect(inspector(page).getByText("Numerada como Figura 1.")).toBeVisible();
  await caption(page).fill("");
  await expect(block).not.toHaveClass(/numbered-figure/);
});

test("tablas, figuras y ecuaciones cuentan por separado y por capítulo", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await addDiagram(page, "Antes del primer capítulo");
  expect(await after(page, ".diagram-block")).toContain("Figura 1.");

  await addChapter(page);
  await addDiagram(page, "Diagrama de cuerpo libre");
  await addEquation(page);
  await toEnd(page);
  await insert(page, "Tabla");
  await caption(page).fill("Propiedades del agua");
  await addEquation(page);
  await addChapter(page);
  await addDiagram(page, "Ciclo Rankine");

  // Lo que está antes del primer capítulo se numera sin capítulo.
  expect(await after(page, ".diagram-block", 0)).toBe('"Figura 1. Antes del primer capítulo"');
  expect(await after(page, ".diagram-block", 1)).toBe('"Figura 1.1. Diagrama de cuerpo libre"');
  expect(await after(page, ".diagram-block", 2)).toBe('"Figura 2.1. Ciclo Rankine"');
  expect(await after(page, EQ, 0)).toBe('"(1.1)"');
  expect(await after(page, EQ, 1)).toBe('"(1.2)"');
  expect(await before(page, ".tableWrapper")).toBe('"Tabla 1.1. Propiedades del agua"');
});

test("la referencia cruzada sigue a su destino y avisa si desaparece", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  // Sin nada numerado no hay a qué referirse.
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Referencia cruzada" }),
  ).toBeDisabled();

  await addDiagram(page, "Primera");
  await addDiagram(page, "Segunda");
  await addCrossRef(page, /Figura 2: Segunda/);
  await expect(xrefs(page)).toHaveCount(1);
  await expect(xrefs(page)).toHaveClass(/xref-ok/);
  expect(await before(page, "span.xref")).toBe('"Figura 2"');

  // Quitar el pie de la primera renumera: la referencia dice "Figura 1".
  await selectDiagram(page, 0);
  await expect(caption(page)).toHaveValue("Primera");
  await caption(page).fill("");
  await page.waitForTimeout(600);
  expect(await before(page, "span.xref")).toBe('"Figura 1"');

  // Deshacer devuelve el número anterior.
  await toEnd(page);
  await page.keyboard.press("Control+z");
  await expect.poll(() => before(page, "span.xref")).toBe('"Figura 2"');

  // Borrar la figura citada deja la referencia rota, a la vista.
  const deleted = await deleteBlock(page, 1);
  expect(deleted).toBe(true);
  await expect(xrefs(page)).toHaveClass(/xref-broken/);
  expect(await before(page, "span.xref")).toBe('"¿referencia?"');
});

/** Selecciona el diagrama `n` como nodo: clic en una esquina vacía del lienzo. */
async function selectDiagram(page: Page, n: number) {
  const box = await editor(page)
    .locator(".diagram-block")
    .nth(n)
    .locator("svg")
    .first()
    .boundingBox();
  await page.mouse.click(box!.x + box!.width - 12, box!.y + box!.height - 12);
}

/** Selecciona el diagrama `n` y lo borra. */
async function deleteBlock(page: Page, n: number) {
  await selectDiagram(page, n);
  await page.keyboard.press("Delete");
  return (await editor(page).locator(".diagram-block").count()) === 1;
}

test("la numeración de una ecuación se apaga desde el Inspector", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await addEquation(page);
  const eq = editor(page).locator(EQ);
  await expect(eq).toHaveClass(/numbered-equation/);
  expect(await after(page, EQ)).toBe('"(1)"');
  await inspector(page).getByLabel("Numerar ecuación").uncheck();
  await expect(eq).not.toHaveClass(/numbered-equation/);
});

test("Numeración y el diálogo de referencia pasan axe", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await addDiagram(page, "Ciclo");
  const results = await new AxeBuilder({ page }).include(".inspector").analyze();
  expect(results.violations).toEqual([]);
  await toEnd(page);
  await insert(page, "Referencia cruzada");
  const dialog = await new AxeBuilder({ page }).include("dialog").analyze();
  expect(dialog.violations).toEqual([]);
});
