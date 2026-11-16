import { test, expect } from "@playwright/test";

/**
 * M06 (continuación) — lista de archivos recientes (ver recentFiles.ts).
 *
 * La lista vive en localStorage, independiente de Tauri, pero *abrir* uno
 * de esos archivos sí requiere el filesystem real — fuera de Tauri (este
 * navegador de pruebas) los elementos deben quedar deshabilitados con un
 * motivo visible, igual que el resto de comandos de archivo (ver
 * persistence.spec.ts), nunca ocultos ni silenciosamente rotos.
 *
 * D04: sin documentos abiertos, la lista se muestra en la pantalla de
 * inicio (el panel de navegación ya no aparece vacío); con documentos,
 * sigue en el panel de navegación.
 */

async function seedRecentFiles(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem(
      "engnb-recent-files",
      JSON.stringify([
        { path: "C:\\Users\\test\\Documents\\reporte.engnb", title: "reporte", lastOpened: 1 },
        { path: "C:\\Users\\test\\Documents\\notas.engnb", title: "notas", lastOpened: 2 },
      ]),
    );
  });
  await page.reload();
}

const home = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Inicio" });

test.describe("Archivos recientes (M06, continuación)", () => {
  test("sin recientes, el inicio lo dice en vez de mostrar una lista vacía", async ({ page }) => {
    await page.goto("/");
    await expect(home(page).getByText("Todavía no hay documentos recientes.")).toBeVisible();
    await expect(page.locator(".recent-item")).toHaveCount(0);
  });

  test("con recientes en localStorage, se listan y quedan deshabilitados fuera de Tauri", async ({
    page,
  }) => {
    await seedRecentFiles(page);
    await expect(home(page).getByRole("heading", { name: "Recientes" })).toBeVisible();
    const reporte = page.getByRole("button", { name: "reporte", exact: true });
    const notas = page.getByRole("button", { name: "notas", exact: true });
    await expect(reporte).toBeVisible();
    await expect(notas).toBeVisible();
    await expect(reporte).toBeDisabled();
    await expect(reporte).toHaveAttribute(
      "title",
      "Solo disponible en la aplicación de escritorio",
    );
  });

  test("el más reciente aparece primero", async ({ page }) => {
    await seedRecentFiles(page);
    const items = page.locator(".recent-item");
    await expect(items.first()).toContainText("notas");
  });

  test("quitar una entrada individual la elimina sin afectar las demás", async ({ page }) => {
    await seedRecentFiles(page);
    await page.getByRole("button", { name: 'Quitar "notas" de recientes' }).click();
    await expect(page.getByRole("button", { name: "notas", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "reporte", exact: true })).toBeVisible();
  });

  test("vaciar la lista desde Configuración la deja vacía", async ({ page }) => {
    await seedRecentFiles(page);
    await home(page).getByRole("button", { name: "Configuración", exact: true }).click();
    await home(page).getByRole("button", { name: "Vaciar lista de recientes" }).click();
    await home(page).getByRole("button", { name: "Inicio", exact: true }).click();
    await expect(page.locator(".recent-item")).toHaveCount(0);
    await expect(home(page).getByText("Todavía no hay documentos recientes.")).toBeVisible();
  });

  test("con un documento abierto, los recientes siguen en el panel de navegación", async ({
    page,
  }) => {
    await seedRecentFiles(page);
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const nav = page.getByRole("navigation", { name: "Navegación de documentos" });
    await expect(nav.getByRole("heading", { name: "Recientes" })).toBeVisible();
    await nav.getByRole("button", { name: "Limpiar lista de recientes" }).click();
    await expect(nav.getByRole("heading", { name: "Recientes" })).toHaveCount(0);
  });
});
