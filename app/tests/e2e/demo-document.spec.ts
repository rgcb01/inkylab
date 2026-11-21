import { test, expect, type Page } from "@playwright/test";
import { waitForShell } from "./ribbonTestUtils";

/**
 * Documento de demostración (demoDocument.ts): lo que abre Nuevo documento
 * por defecto, como prueba de carga de todo lo que el documento sabe hacer.
 * Configuración › Documentos nuevos lo cambia a en blanco; Documento en
 * blanco siempre crea uno vacío.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const slot = (page: Page) => page.locator(".editor-slot.active");
const editor = (page: Page) => slot(page).locator(".tiptap");

async function openNew(page: Page) {
  await page.goto("/");
  await waitForShell(page);
  await page.keyboard.press("Control+n");
  await expect(editor(page)).toBeVisible();
}

test("Nuevo documento abre la demostración con todo lo que el documento sabe hacer", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));
  const started = Date.now();
  await openNew(page);
  const e = editor(page);
  await expect(e.locator("h1")).toHaveText("Documento de demostración");
  await expect(e.locator("h2")).toHaveCount(6);
  expect(await e.locator("h3").count()).toBeGreaterThanOrEqual(7);
  for (const tag of ["strong", "em", "u", "s", "blockquote", "ol", "hr"])
    await expect(e.locator(tag).first()).toBeVisible();
  await expect(e.locator("ul ul li")).toHaveCount(2);
  await expect(e.locator("math-field.math-inline-field")).toHaveCount(6);
  await expect(e.locator("math-field.math-block-field")).toHaveCount(9);
  await expect(e.locator(".calculation-block")).toHaveCount(23);
  await expect(e.locator("table")).toHaveCount(2);
  await expect(e.locator(".page-break")).toHaveCount(1);
  await expect(e.locator(".page-start-marker")).toHaveText("Página nueva · Horizontal");

  // Capítulos y alcances (ADR-0007/0008): dos capítulos, una global.
  await expect(e.locator(".chapter-start-marker")).toHaveCount(2);
  const chapterTitles = await e
    .locator(".chapter-title-input")
    .evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));
  expect(chapterTitles).toEqual(["Ensayo A", "Ensayo B"]);
  await expect(e.locator(".calculation-global-badge:not([hidden])")).toHaveCount(1);
  const nav = page.getByRole("navigation", { name: "Navegación de documentos" });
  await expect(nav.getByText("Ensayo A", { exact: true })).toBeVisible();
  await expect(nav.getByText("Ensayo B", { exact: true })).toBeVisible();
  // Las ecuaciones conservan su LaTeX (fracciones, potencias, matrices…).
  const latex = await e
    .locator("math-field")
    .evaluateAll((els) => els.map((el) => (el as unknown as { value: string }).value));
  for (const piece of ["\\frac", "^{2}", "\\sqrt", "\\int", "\\sum", "pmatrix", "cases", "\\lim"])
    expect(
      latex.some((l) => l.includes(piece)),
      piece,
    ).toBe(true);

  // Varias hojas; la última horizontal; encabezado y pie en cada una.
  await expect.poll(() => slot(page).locator(".page-sheet").count()).toBeGreaterThanOrEqual(5);
  const sheets = await slot(page)
    .locator(".page-sheet")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-sheet-width")));
  expect(sheets.at(-1)).toBe("297");
  expect(sheets[0]).toBe("210");
  const n = sheets.length;
  await expect(slot(page).locator(".page-footer").first()).toContainText(`Página 1 de ${n}`);
  await expect(slot(page).locator(".page-header").first()).toContainText(
    "Documento de demostración",
  );
  await expect(page.getByTestId("page-indicator")).toHaveText(`Página 1 de ${n}`);
  // El esquema lista los títulos y el documento empieza sin cambios.
  const outline = page.getByRole("navigation", { name: "Navegación de documentos" });
  await expect(outline.getByText("Tablas", { exact: true })).toBeVisible();
  await expect(page.locator(".status-bar-item").first()).not.toContainText("cambios sin guardar");
  // Carga razonable incluso con 15 ecuaciones y 5+ hojas.
  expect(Date.now() - started).toBeLessThan(8000);
  // Fuera de la app de escritorio el arranque avisa de que no hay núcleo
  // nativo (file_schema_version); cualquier otro error falla la prueba.
  expect(errors.filter((m) => !m.includes("file_schema_version"))).toEqual([]);
});

test("Configuración › Documentos nuevos › En blanco: Ctrl+N crea uno vacío", async ({ page }) => {
  await page.goto("/");
  const home = page.getByRole("region", { name: "Inicio" });
  await home.getByRole("button", { name: "Configuración", exact: true }).click();
  await expect(home.getByLabel("Con el documento de demostración")).toBeChecked();
  await home.getByLabel("En blanco").check();
  await page.keyboard.press("Control+n");
  await expect(editor(page)).toBeVisible();
  await expect(editor(page).locator("h1")).toHaveCount(0);
  await expect(page.locator(".editor-slot.active .page-sheet")).toHaveCount(1);
  // Se recuerda.
  await page.reload();
  await waitForShell(page);
  await page.keyboard.press("Control+n");
  await expect(editor(page).locator("h1")).toHaveCount(0);
});

test("Documento en blanco siempre empieza vacío aunque Nuevo abra la demostración", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("region", { name: "Inicio" })
    .getByRole("button", { name: /Documento en blanco/ })
    .click();
  await expect(editor(page)).toBeVisible();
  await expect(editor(page).locator("h1")).toHaveCount(0);
});

test("la demostración sale en el idioma de la interfaz", async ({ page }) => {
  await page.goto("/");
  const home = page.getByRole("region", { name: "Inicio" });
  await home.getByRole("button", { name: "Configuración", exact: true }).click();
  await home.getByLabel("English").check();
  await page.keyboard.press("Control+n");
  await expect(editor(page).locator("h1")).toHaveText("Demo document");
  await expect(editor(page).locator(".page-start-marker")).toHaveText("New page · Landscape");
  await expect(slot(page).locator(".page-footer").first()).toContainText(/Page 1 of \d+/);
});
