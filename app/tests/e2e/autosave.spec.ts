import { test, expect } from "@playwright/test";

/**
 * M06 (continuación) — autoguardado real (ver autosave.ts).
 *
 * Fuera de Tauri (este navegador de pruebas) `saveDocument` es un no-op
 * seguro (`isPersistenceAvailable()` es false), así que esta prueba no
 * puede verificar una escritura real en disco — eso se hace aparte contra
 * la app nativa empaquetada (ver docs/PROJECT_STATUS.md). Lo que sí verifica
 * aquí: que el temporizador de autoguardado corre de verdad (con el reloj
 * simulado de Playwright) sin romper nada — un documento sin ruta de
 * archivo (nunca guardado) sigue marcado como "sin guardar" después de
 * varios ciclos, porque el autoguardado deliberadamente no inventa una
 * ruta nueva para él.
 */

test.describe("Autoguardado (M06, continuación)", () => {
  test("un documento nunca guardado sigue 'sin guardar' tras varios ciclos de autoguardado", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await page.keyboard.type("contenido sin guardar");
    await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");

    // Avanza bastante más que varios intervalos de autoguardado (15s) sin
    // que haya pasado nada raro: sigue sin guardar, porque nunca se guardó
    // a mano (no tiene filePath) y el autoguardado no le inventa uno.
    await page.clock.fastForward("01:00");
    await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");
  });
});
