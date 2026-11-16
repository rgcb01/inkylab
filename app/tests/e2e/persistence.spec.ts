import { test, expect } from "@playwright/test";

/**
 * M06 — persistencia local real (ver persistence.ts y docs/FILE_FORMAT.md).
 *
 * `Guardar`/`Guardar como`/`Abrir` usan los plugins `fs`/`dialog` de Tauri,
 * que solo existen dentro del WebView empaquetado (`window.isTauri()`). En
 * un navegador plano (como este, vía `vite preview`) no hay filesystem real
 * que automatizar, así que esta prueba verifica el comportamiento de
 * fallback: los comandos deben quedar deshabilitados con un motivo visible
 * en vez de fallar en silencio o lanzar un error. La verificación del save
 * y open reales en disco se hace aparte, contra la app nativa empaquetada
 * (ver docs/PROJECT_STATUS.md, sección M06).
 */

test.describe("Persistencia local (M06) — comportamiento fuera de Tauri", () => {
  // Ancho generoso para que "Archivo" no colapse en el menú de overflow del
  // ribbon (ver CollapsibleRibbon.svelte) y los botones reales sean
  // localizables por accesibilidad directamente.
  test.use({ viewport: { width: 1600, height: 900 } });

  test("Guardar y Guardar como quedan deshabilitados sin documento abierto", async ({ page }) => {
    await page.goto("/");
    const save = page.getByRole("button", { name: "Guardar", exact: true });
    const saveAs = page.getByRole("button", { name: "Guardar como", exact: true });
    await expect(save).toBeDisabled();
    await expect(saveAs).toBeDisabled();
  });

  test("Guardar queda deshabilitado con motivo 'solo escritorio' aun con un documento abierto", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const save = page.getByRole("button", { name: "Guardar", exact: true });
    await expect(save).toBeDisabled();
    await expect(save).toHaveAttribute("title", "Solo disponible en la aplicación de escritorio");
  });

  test("Abrir queda deshabilitado con el mismo motivo, haya o no documentos", async ({ page }) => {
    await page.goto("/");
    // D04: la pantalla de inicio tiene además una sección "Abrir" (navegación,
    // siempre habilitada); aquí se prueba el comando del ribbon.
    const open = page
      .getByRole("button", { name: "Abrir", exact: true })
      .and(page.locator(".ribbon-button"));
    await expect(open).toBeDisabled();
    await expect(open).toHaveAttribute("title", "Solo disponible en la aplicación de escritorio");
  });
});
