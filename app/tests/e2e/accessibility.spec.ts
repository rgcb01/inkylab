import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { clickRibbonCommand } from "./ribbonTestUtils";

/**
 * Pruebas automatizadas de accesibilidad con axe-core sobre la galería de
 * componentes (ver skill accessibility y docs/TESTING.md). Esto complementa,
 * no reemplaza, la revisión manual de navegación por teclado hecha en
 * gallery.spec.ts.
 */

for (const theme of ["light", "dark"] as const) {
  test(`galería sin violaciones de accesibilidad detectables (axe) — ${theme}`, async ({
    page,
  }) => {
    await page.goto("/gallery");
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);

    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();

    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });

  // La pestaña "Propiedades" no está montada por defecto (activeTab="home"),
  // así que un análisis de axe sobre la carga inicial nunca la escanea. Un
  // campo sin nombre accesible dentro de ella (bug real encontrado en M03,
  // ver PropertyField + NumericInput/ColorPicker/TextInput) pasaría
  // desapercibido sin esta prueba dedicada.
  test(`pestaña Propiedades de la galería sin violaciones de accesibilidad (axe) — ${theme}`, async ({
    page,
  }) => {
    await page.goto("/gallery");
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    await page.getByRole("tab", { name: "Propiedades" }).click();

    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
}

test.describe("Shell de la aplicación (M03)", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`sin documento abierto, sin violaciones de accesibilidad (axe) — ${theme}`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });

    test(`con un documento abierto (inspector visible), sin violaciones de accesibilidad (axe) — ${theme}`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });

    // La sección "Recientes" del panel de navegación (M06, continuación)
    // solo aparece con entradas reales en localStorage — un análisis sin
    // sembrarlas nunca la escanearía.
    test(`panel de navegación con "Recientes" visible, sin violaciones de accesibilidad (axe) — ${theme}`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate(() => {
        localStorage.setItem(
          "engnb-recent-files",
          JSON.stringify([{ path: "C:\\x.engnb", title: "x", lastOpened: 1 }]),
        );
      });
      await page.reload();
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });

    // El <math-field> de MathLive (M07) es un web component de terceros —
    // ningún otro análisis lo escanea, así que una regresión de
    // accesibilidad ahí pasaría desapercibida sin esta prueba dedicada.
    test(`documento con una ecuación insertada, sin violaciones de accesibilidad (axe) — ${theme}`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
      await page.locator(".editor-slot.active .tiptap").click();
      await clickRibbonCommand(page, "Ecuación", "Insertar");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });

    // La ecuación en bloque (M07, continuación) es un <math-field> con
    // clase/estilos distintos de la inline — se escanea aparte.
    test(`documento con una ecuación en bloque insertada, sin violaciones de accesibilidad (axe) — ${theme}`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
      await page.locator(".editor-slot.active .tiptap").click();
      await clickRibbonCommand(page, "Ecuación en bloque", "Insertar");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });

    // Una tabla real (M04, continuación) tiene su propia semántica (th/td,
    // scope) — se escanea aparte.
    test(`documento con una tabla insertada, sin violaciones de accesibilidad (axe) — ${theme}`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
      await page.locator(".editor-slot.active .tiptap").click();
      await clickRibbonCommand(page, "Tabla", "Insertar");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });

    // Una celda combinada (colspan/rowspan real, M04 continuación) tiene su
    // propia semántica de tabla — se escanea aparte.
    test(`documento con una tabla con una celda combinada, sin violaciones de accesibilidad (axe) — ${theme}`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
      const editor = page.locator(".editor-slot.active .tiptap");
      await editor.click();
      await clickRibbonCommand(page, "Tabla", "Insertar");

      const cells = editor.locator("table td");
      const fromBox = await cells.nth(0).boundingBox();
      const toBox = await cells.nth(1).boundingBox();
      if (fromBox && toBox) {
        await page.mouse.move(fromBox.x + fromBox.width / 2, fromBox.y + fromBox.height / 2);
        await page.mouse.down();
        await page.mouse.move(toBox.x + toBox.width / 2, toBox.y + toBox.height / 2, { steps: 5 });
        await page.mouse.up();
      }
      await clickRibbonCommand(page, "Combinar celdas", "Celdas");

      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });

    // Un bloque de cálculo real (M08, primera porción) tiene su propio
    // input + indicador de resultado (role="status") — se escanea aparte.
    test(`documento con un bloque de cálculo insertado, sin violaciones de accesibilidad (axe) — ${theme}`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
      await page.locator(".editor-slot.active .tiptap").click();
      await clickRibbonCommand(page, "Cálculo", "Insertar");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });

    // Confirmación de cierre con cambios sin guardar (auditoría, crítico
    // 2): un <dialog> modal que no existe en ningún otro escaneo.
    test(`confirmación de cierre de documento sin violaciones de accesibilidad (axe) — ${theme}`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
      await page.locator(".editor-slot.active .tiptap").click();
      await page.keyboard.type("cambios");
      await clickRibbonCommand(page, "Cerrar documento", "Documento");
      await expect(page.getByRole("dialog", { name: "¿Guardar los cambios?" })).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });
  }
});
