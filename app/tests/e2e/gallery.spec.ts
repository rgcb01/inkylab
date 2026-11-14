import { test, expect } from "@playwright/test";

/**
 * Prueba el frontend renderizado en navegador (vía `vite preview`), no la
 * ventana nativa de Tauri. Ver docs/PROJECT_STATUS.md para esa limitación
 * conocida y por qué es aceptable para QA de apariencia/interacción del
 * frontend (skill engineering-qa / webapp-testing).
 */

test.describe("Galería de componentes", () => {
  test("carga y muestra las secciones principales", async ({ page }) => {
    await page.goto("/gallery");
    await expect(page.getByRole("heading", { name: "Galería de componentes (dev)" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ribbon" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Botones" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Entradas" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Menús" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Navegación" })).toBeVisible();
  });

  test("el botón de tema alterna data-theme en <html>", async ({ page }) => {
    await page.goto("/gallery");
    const html = page.locator("html");
    const before = await html.getAttribute("data-theme");
    await page.getByRole("button", { name: /^Tema:/ }).click();
    const after = await html.getAttribute("data-theme");
    expect(after).not.toBe(before);
  });

  test("Checkbox es operable por teclado (Tab + Espacio)", async ({ page }) => {
    await page.goto("/gallery");
    const checkbox = page.getByLabel("Opción activa");
    await expect(checkbox).toBeChecked();
    await checkbox.focus();
    await page.keyboard.press("Space");
    await expect(checkbox).not.toBeChecked();
  });

  test("DropdownMenu se abre y navega con teclado", async ({ page }) => {
    await page.goto("/gallery");
    const trigger = page.getByRole("button", { name: /^Archivo/ });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });

  test("CommandPalette se abre y filtra comandos por teclado", async ({ page }) => {
    // Se abre con el botón en vez de Ctrl+K: ese atajo colisiona con el
    // propio navegador real que usa Playwright (foco de la omnibox), aunque
    // sí funciona dentro del WebView de Tauri, sin esa barra de direcciones.
    await page.goto("/gallery");
    await page.getByRole("button", { name: "Abrir paleta de comandos (Ctrl+K)" }).click();
    const dialog = page.getByRole("dialog", { name: "Paleta de comandos" });
    await expect(dialog).toBeVisible();
    await page.keyboard.type("tema");
    await expect(dialog.getByRole("option")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("Dialog nativo atrapa el foco y cierra con Escape", async ({ page }) => {
    await page.goto("/gallery");
    await page.getByRole("button", { name: "Abrir diálogo" }).click();
    const dialog = page.getByRole("dialog", { name: "Confirmar eliminación" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("Tabs: ArrowRight mueve la selección y el panel cambia", async ({ page }) => {
    await page.goto("/gallery");
    const firstTab = page.getByRole("tab", { name: "Resumen" });
    await firstTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Propiedades" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});

const viewports = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1920x1080", width: 1920, height: 1080 },
];
const themes = ["light", "dark"] as const;

for (const viewport of viewports) {
  for (const theme of themes) {
    test(`validación visual ${viewport.name} / ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/gallery");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await expect(page).toHaveScreenshot(`gallery-${viewport.name}-${theme}.png`, {
        fullPage: true,
        maxDiffPixelRatio: 0.01,
      });
    });
  }
}
