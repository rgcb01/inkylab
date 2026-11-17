import { test, expect } from "@playwright/test";
import { newDocument, ribbonCommandLocator } from "./ribbonTestUtils";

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
    // Sin documento: Guardar de la barra de acceso rápido deshabilitado; la
    // vista Archivo ni siquiera ofrece Guardar / Guardar como.
    await expect(page.getByRole("button", { name: /^Guardar \(acceso rápido\)/ })).toBeDisabled();
    await page.getByRole("button", { name: "Archivo", exact: true }).click();
    await expect(page.getByRole("button", { name: "Guardar como", exact: true })).toHaveCount(0);
  });

  test("Guardar queda deshabilitado con motivo 'solo escritorio' aun con un documento abierto", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    const save = await ribbonCommandLocator(page, "Guardar", "Guardado");
    await expect(save).toBeDisabled();
    await expect(save).toHaveAttribute("title", "Solo disponible en la aplicación de escritorio");
  });

  test("Abrir queda deshabilitado con el mismo motivo, haya o no documentos", async ({ page }) => {
    await page.goto("/");
    // El comando Abrir vive en la sección Abrir de Inicio / vista Archivo
    // ("Examinar…"), con su motivo al lado (R03: ya no está en la cinta).
    await page.getByRole("button", { name: "Abrir", exact: true }).click();
    await expect(page.getByRole("button", { name: "Examinar…" })).toBeDisabled();
    await expect(page.getByText("Solo disponible en la aplicación de escritorio.")).toBeVisible();
  });
});
