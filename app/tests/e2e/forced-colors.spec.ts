import { test, expect, type Page, type Locator } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Alto contraste de Windows (forced-colors), docs/ACCESSIBILITY.md §Alto
 * contraste. El sistema quita fondos y sombras: los estados (pestaña
 * activa, comando pulsado, estilo actual, sección actual) deben seguir
 * distinguiéndose. El estado activo debe pintarse con el color de
 * selección del sistema (Highlight) y el inactivo no: comparar solo
 * "distinto" no basta (transparente y Canvas difieren en el valor
 * calculado pero se ven iguales; así pasaban sin la corrección).
 */

test.use({ viewport: { width: 1600, height: 900 } });

const bg = (l: Locator) => l.evaluate((e) => getComputedStyle(e).backgroundColor);
/** Valor calculado de un color del sistema en el tema de contraste actual. */
const systemColor = (page: Page, name: "Highlight" | "CanvasText") =>
  page.evaluate((n) => {
    const el = document.createElement("div");
    el.style.cssText = `forced-color-adjust: none; background: ${n}`;
    document.body.append(el);
    const c = getComputedStyle(el).backgroundColor;
    el.remove();
    return c;
  }, name);
async function expectHighlighted(page: Page, on: Locator, off: Locator) {
  const hl = await systemColor(page, "Highlight");
  expect(await bg(on)).toBe(hl);
  expect(await bg(off)).not.toBe(hl);
}
const panel = (page: Page) => page.getByRole("tabpanel");

for (const scheme of ["dark", "light"] as const) {
  test.describe(`alto contraste ${scheme === "dark" ? "oscuro" : "claro"}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ forcedColors: "active", colorScheme: scheme });
      await page.goto("/");
      await newDocument(page);
    });

    test("la pestaña activa se distingue de las demás", async ({ page }) => {
      const active = page.getByRole("tab", { name: "Inicio", exact: true });
      const other = page.getByRole("tab", { name: "Vista", exact: true });
      await expect(active).toHaveAttribute("aria-selected", "true");
      await expectHighlighted(page, active, other);
    });

    test("un comando pulsado (Negrita) se distingue de uno sin pulsar", async ({ page }) => {
      await page.keyboard.press("Control+b");
      await page.keyboard.type("negrita");
      const bold = panel(page).getByRole("button", { name: "Negrita", exact: true });
      const italic = panel(page).getByRole("button", { name: "Cursiva", exact: true });
      await expect(bold).toHaveAttribute("aria-pressed", "true");
      await expectHighlighted(page, bold, italic);
    });

    test("el estilo actual de la galería se distingue", async ({ page }) => {
      const current = panel(page).getByRole("button", { name: "Párrafo", exact: true });
      const other = panel(page).getByRole("button", { name: "Título 2", exact: true });
      await expect(current).toHaveAttribute("aria-pressed", "true");
      await expectHighlighted(page, current, other);
    });

    test("los filetes entre grupos siguen visibles", async ({ page }) => {
      const sep = panel(page).locator(".ribbon-separator").first();
      expect(await bg(sep)).toBe(await systemColor(page, "CanvasText"));
    });

    test("la sección actual de la vista Archivo se distingue", async ({ page }) => {
      await page.getByRole("button", { name: "Archivo", exact: true }).click();
      const view = page.getByRole("dialog", { name: "Archivo" });
      const current = view.locator('.bs-item[aria-current="page"]');
      const other = view.locator(".bs-item:not([aria-current])").first();
      await expect(current).toHaveCount(1);
      await expectHighlighted(page, current, other);
    });
  });
}
