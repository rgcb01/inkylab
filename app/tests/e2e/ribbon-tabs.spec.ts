import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { TABLE_TAB } from "./ribbonTestUtils";

/**
 * Cinta (docs/RIBBON_SPEC.md): pestaña Insertar propia, pestaña
 * contextual "Tabla" (solo con el cursor en una tabla) y cinta contraída
 * que se muestra temporalmente al pulsar una pestaña.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const panel = (page: Page) => page.getByRole("tabpanel");
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

async function newDoc(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
  await expect(editor(page)).toBeFocused();
}

async function insertTable(page: Page) {
  await tab(page, "Insertar").click();
  await panel(page).getByRole("button", { name: "Tabla", exact: true }).click();
  await expect(editor(page).locator("table")).toHaveCount(1);
}

test("Insertar es una pestaña propia y Inicio ya no repite esos comandos", async ({ page }) => {
  await newDoc(page);
  await expect(tab(page, "Inicio")).toHaveAttribute("aria-selected", "true");
  for (const name of ["Ecuación", "Ecuación en bloque", "Cálculo", "Salto de página"])
    await expect(panel(page).getByRole("button", { name, exact: true })).toHaveCount(0);

  await tab(page, "Insertar").click();
  for (const name of ["Ecuación", "Ecuación en bloque", "Tabla", "Cálculo", "Salto de página"])
    await expect(panel(page).getByRole("button", { name, exact: true })).toBeVisible();
  for (const group of ["Ecuaciones", "Tablas", "Cálculo", "Páginas"])
    await expect(
      panel(page).locator(".ribbon-group-label").getByText(group, { exact: true }),
    ).toBeVisible();
});

test("la pestaña Tabla aparece solo con el cursor en una tabla y no roba la pestaña actual", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("Antes");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("tab", { name: TABLE_TAB })).toHaveCount(0);
  await insertTable(page);
  const tableTab = page.getByRole("tab", { name: TABLE_TAB });
  await expect(tableTab).toBeVisible();
  await expect(tableTab).toHaveAttribute("aria-selected", "false");
  await expect(tab(page, "Insertar")).toHaveAttribute("aria-selected", "true");

  // Salir de la tabla: la pestaña desaparece.
  await editor(page).locator("p", { hasText: "Antes" }).click();
  await expect(tableTab).toHaveCount(0);
});

test("si la pestaña Tabla estaba activa y el cursor sale de la tabla, vuelve a Inicio", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("Antes");
  await page.keyboard.press("Enter");
  await insertTable(page);
  await page.getByRole("tab", { name: TABLE_TAB }).click();
  await expect(page.getByRole("tab", { name: TABLE_TAB })).toHaveAttribute("aria-selected", "true");
  await editor(page).locator("p", { hasText: "Antes" }).click();
  await expect(page.getByRole("tab", { name: TABLE_TAB })).toHaveCount(0);
  await expect(tab(page, "Inicio")).toHaveAttribute("aria-selected", "true");
});

test("Herramientas de tabla: insertar y eliminar filas y columnas, eliminar la tabla", async ({
  page,
}) => {
  await newDoc(page);
  await insertTable(page);
  const table = editor(page).locator("table");
  await expect(table.locator("tr")).toHaveCount(3);
  await expect(table.locator("tr").first().locator("th, td")).toHaveCount(3);
  await table.locator("td").first().click();
  await page.getByRole("tab", { name: TABLE_TAB }).click();

  await panel(page).getByRole("button", { name: "Insertar fila debajo", exact: true }).click();
  await expect(table.locator("tr")).toHaveCount(4);
  await panel(page).getByRole("button", { name: "Insertar fila arriba", exact: true }).click();
  await expect(table.locator("tr")).toHaveCount(5);
  await panel(page)
    .getByRole("button", { name: "Insertar columna a la derecha", exact: true })
    .click();
  await panel(page)
    .getByRole("button", { name: "Insertar columna a la izquierda", exact: true })
    .click();
  await expect(table.locator("tr").first().locator("th, td")).toHaveCount(5);

  // Eliminar (menú desplegable, como Word).
  const del = panel(page).getByRole("button", { name: "Eliminar", exact: true });
  await del.click();
  await page.getByRole("menuitem", { name: "Eliminar fila" }).click();
  await expect(table.locator("tr")).toHaveCount(4);
  await del.click();
  await page.getByRole("menuitem", { name: "Eliminar columna" }).click();
  await expect(table.locator("tr").first().locator("th, td")).toHaveCount(4);
  await del.click();
  await page.getByRole("menuitem", { name: "Eliminar tabla" }).click();
  await expect(editor(page).locator("table")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: TABLE_TAB })).toHaveCount(0);
  await expect(tab(page, "Inicio")).toHaveAttribute("aria-selected", "true");
});

test("sin violaciones de axe con la pestaña contextual visible", async ({ page }) => {
  await newDoc(page);
  await insertTable(page);
  await page.getByRole("tab", { name: TABLE_TAB }).click();
  const results = await new AxeBuilder({ page })
    .include(".ribbon")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test.describe("cinta contraída", () => {
  async function collapse(page: Page) {
    await page.getByRole("button", { name: "Contraer cinta" }).click();
    await expect(panel(page)).toHaveCount(0);
  }

  test("pulsar una pestaña la muestra encima del documento sin moverlo; un comando la cierra", async ({
    page,
  }) => {
    await newDoc(page);
    await page.keyboard.type("Hola");
    await collapse(page);
    const before = await editor(page).boundingBox();

    await tab(page, "Insertar").click();
    await expect(panel(page)).toBeVisible();
    await expect(tab(page, "Insertar")).toHaveAttribute("aria-expanded", "true");
    expect((await editor(page).boundingBox())!.y).toBe(before!.y); // superpuesta

    await panel(page).getByRole("button", { name: "Salto de página", exact: true }).click();
    await expect(panel(page)).toHaveCount(0);
    await expect(editor(page).getByRole("separator", { name: "Salto de página" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Expandir cinta" })).toBeVisible();
  });

  test("Escape la cierra y el foco vuelve a la pestaña; un clic fuera también", async ({
    page,
  }) => {
    await newDoc(page);
    await collapse(page);
    await tab(page, "Vista").click();
    await expect(panel(page)).toBeVisible();
    await panel(page).getByRole("button").first().focus();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(tab(page, "Vista")).toBeFocused();

    await tab(page, "Inicio").click();
    await expect(panel(page)).toBeVisible();
    await editor(page).click();
    await expect(panel(page)).toHaveCount(0);

    // Pulsar otra vez la misma pestaña también la cierra.
    await tab(page, "Inicio").click();
    await expect(panel(page)).toBeVisible();
    await tab(page, "Inicio").click();
    await expect(panel(page)).toHaveCount(0);
  });

  test("abrir un desplegable no cierra la cinta temporal; elegir su opción sí", async ({
    page,
  }) => {
    await newDoc(page);
    await insertTable(page);
    await editor(page).locator("td").first().click();
    await collapse(page);
    await page.getByRole("tab", { name: TABLE_TAB }).click();
    await expect(panel(page)).toBeVisible();
    await panel(page).getByRole("button", { name: "Eliminar", exact: true }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expect(panel(page)).toBeVisible();
    await page.getByRole("menuitem", { name: "Eliminar fila" }).click();
    await expect(panel(page)).toHaveCount(0);
    await expect(editor(page).locator("tr")).toHaveCount(2);
  });
});
