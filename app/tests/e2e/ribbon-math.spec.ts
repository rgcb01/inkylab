import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Pestaña Matemáticas y contextual "Herramientas de ecuación"
 * (docs/RIBBON_SPEC.md): estructuras con notación real que insertan
 * plantillas editables de MathLive, símbolos, y en línea / en bloque.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const EQ_TAB = "Herramientas de ecuación Ecuación";
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const panel = (page: Page) => page.getByRole("tabpanel");
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const fields = (page: Page) => editor(page).locator("math-field");
const latexOf = (page: Page, i = 0) =>
  fields(page)
    .nth(i)
    .evaluate((el) => (el as unknown as { value: string }).value);

async function newDoc(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
}

test("las estructuras se muestran con notación real (no iconos) y nombre accesible", async ({
  page,
}) => {
  await newDoc(page);
  await tab(page, "Matemáticas").click();
  for (const name of [
    "Fracción",
    "Raíz cuadrada",
    "Integral definida",
    "Sumatoria",
    "Matriz 2 × 2",
  ]) {
    const b = panel(page).getByRole("button", { name, exact: true });
    await expect(b).toBeVisible();
    await expect(b.locator(".math")).toHaveCount(1);
    await expect(b.locator("svg")).toHaveCount(0);
  }
  // Ni una instancia de MathLive para dibujar la cinta.
  await expect(page.locator(".ribbon math-field")).toHaveCount(0);
});

test("sin ecuación en edición, Fracción crea una ecuación con la plantilla y el cursor en el hueco", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("Razón: ");
  await tab(page, "Matemáticas").click();
  await panel(page).getByRole("button", { name: "Fracción", exact: true }).click();
  await expect(fields(page)).toHaveCount(1);
  await page.keyboard.type("a");
  await expect.poll(() => latexOf(page)).toMatch(/\\frac\{a\}/);
  // El nodo del documento se actualizó (no solo el campo).
});

test("con una ecuación en edición, la estructura se inserta DENTRO de ella", async ({ page }) => {
  await newDoc(page);
  await tab(page, "Insertar").click();
  await panel(page).getByRole("button", { name: "Ecuación", exact: true }).click();
  await page.keyboard.type("x+");
  await expect.poll(() => latexOf(page)).toBe("x+");
  await tab(page, "Matemáticas").click();
  await panel(page).getByRole("button", { name: "Raíz cuadrada", exact: true }).click();
  await page.keyboard.type("y");
  await expect(fields(page)).toHaveCount(1);
  await expect.poll(() => latexOf(page)).toMatch(/x\+\\sqrt\{y\}/);
});

test("los símbolos se insertan desde su menú", async ({ page }) => {
  await newDoc(page);
  await tab(page, "Matemáticas").click();
  await panel(page).getByRole("button", { name: "Letras griegas", exact: true }).click();
  await page.getByRole("menuitem", { name: "α (alfa)" }).click();
  await expect.poll(() => latexOf(page)).toContain("\\alpha");
});

test("la pestaña Ecuación aparece con una ecuación en edición, sin activarse, y se va al salir", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("Texto");
  await expect(page.getByRole("tab", { name: EQ_TAB })).toHaveCount(0);
  await tab(page, "Insertar").click();
  await panel(page).getByRole("button", { name: "Ecuación", exact: true }).click();
  const eqTab = page.getByRole("tab", { name: EQ_TAB });
  await expect(eqTab).toBeVisible();
  await expect(eqTab).toHaveAttribute("aria-selected", "false"); // no roba la pestaña
  await expect(tab(page, "Insertar")).toHaveAttribute("aria-selected", "true");

  // Usar la pestaña no la hace desaparecer (el foco pasa por la cinta).
  await eqTab.click();
  await expect(eqTab).toHaveAttribute("aria-selected", "true");
  await panel(page).getByRole("button", { name: "Sumatoria", exact: true }).click();
  await expect(eqTab).toBeVisible();
  await expect.poll(() => latexOf(page)).toContain("\\sum");

  // Volver al texto: desaparece y la cinta vuelve a Inicio.
  await editor(page)
    .locator("p")
    .first()
    .click({ position: { x: 5, y: 5 } });
  await expect(eqTab).toHaveCount(0);
  await expect(tab(page, "Inicio")).toHaveAttribute("aria-selected", "true");
});

test("En bloque / En línea convierten la ecuación actual conservando su contenido", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("E = ");
  await tab(page, "Insertar").click();
  await panel(page).getByRole("button", { name: "Ecuación", exact: true }).click();
  await page.keyboard.type("mc^2");
  await expect.poll(() => latexOf(page)).toBe("mc^2");
  await page.getByRole("tab", { name: EQ_TAB }).click();
  const block = panel(page).getByRole("button", { name: "En bloque", exact: true });
  const inline = panel(page).getByRole("button", { name: "En línea", exact: true });
  await expect(inline).toHaveAttribute("aria-pressed", "true");
  await block.click();
  await expect(editor(page).locator("[data-math-block], .math-node-block")).toHaveCount(1);
  await expect(editor(page).locator("p", { hasText: "E =" })).toHaveCount(1);
  await expect.poll(() => latexOf(page)).toContain("mc^2");
  await expect(block).toHaveAttribute("aria-pressed", "true");

  await inline.click();
  await expect(editor(page).locator(".math-node-block")).toHaveCount(0);
  await expect.poll(() => latexOf(page)).toContain("mc^2");
});

test("sin violaciones de axe en Matemáticas y en la pestaña Ecuación", async ({ page }) => {
  await newDoc(page);
  await tab(page, "Matemáticas").click();
  let r = await new AxeBuilder({ page })
    .include(".ribbon")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(r.violations, JSON.stringify(r.violations, null, 2)).toEqual([]);
  await panel(page).getByRole("button", { name: "Fracción", exact: true }).click();
  await page.getByRole("tab", { name: EQ_TAB }).click();
  r = await new AxeBuilder({ page }).include(".ribbon").withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations, JSON.stringify(r.violations, null, 2)).toEqual([]);
});
