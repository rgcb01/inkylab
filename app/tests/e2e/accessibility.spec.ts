import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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
}
