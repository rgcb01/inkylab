import { test, expect } from "@playwright/test";

/**
 * M06 (continuación) — recuperación ante cierre inesperado (ver
 * crashRecovery.ts). Fuera de Tauri (este navegador de pruebas) no hay
 * filesystem real para escribir/leer borradores, así que
 * `recoverUnsavedDocuments()` debe ser un no-op seguro — la verificación
 * real de guardar un borrador, "matar" el proceso y confirmar que se
 * recupera al relanzar se hace aparte, contra el binario nativo (ver
 * docs/PROJECT_STATUS.md).
 */

test.describe("Recuperación ante cierre inesperado (M06, continuación)", () => {
  test("el arranque no lanza errores y no recupera nada fuera de Tauri", async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await page.goto("/");
    await expect(page.getByText("No hay ningún documento abierto.")).toBeVisible();
    await expect(page.getByText("0 documentos abiertos")).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test("un documento nunca guardado deja de dispararse al borrarlo (autoguardado no rompe nada)", async ({
    page,
  }) => {
    await page.clock.install();
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await page.keyboard.type("contenido nunca guardado a mano");

    // Varios ciclos de autoguardado (que, sin filePath, intentarían escribir
    // un borrador de recuperación — un no-op seguro fuera de Tauri).
    await page.clock.fastForward("01:00");

    expect(pageErrors).toEqual([]);
    await expect(page.getByRole("button", { name: "Sin título 1", exact: true })).toBeVisible();
  });
});
