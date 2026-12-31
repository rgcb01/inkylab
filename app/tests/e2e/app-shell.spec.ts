import { test, expect } from "@playwright/test";
import { newDocument, waitForShell } from "./ribbonTestUtils";
import { clickRibbonCommand, ribbonCommandLocator } from "./ribbonTestUtils";

/**
 * M03 — workspace de la aplicación real en "/" (ver docs/PROJECT_STATUS.md).
 * No prueba el motor de documentos (eso es M04): prueba que el shell en sí
 * — pestañas, paneles, barra de estado, comandos — funciona de verdad.
 *
 * Nota sobre atajos de teclado: Ctrl+N y Ctrl+W son atajos reservados por
 * el propio navegador (nueva ventana / cerrar pestaña) y Chromium nunca
 * los entrega al JS de la página, ni en Playwright ni en Chrome real —
 * solo funcionarán de verdad dentro del WebView de Tauri empaquetado, que
 * no tiene ese chrome de navegador. Por eso estas pruebas usan los
 * botones reales del ribbon/paleta para crear y cerrar documentos, y
 * verifican el despachador de atajos por separado disparando el evento de
 * teclado programáticamente (sin pasar por el navegador real).
 */

async function newDocViaRibbon(page: import("@playwright/test").Page) {
  await newDocument(page);
}

test.describe("Shell de la aplicación", () => {
  test("estado vacío: sin documentos, comando Cerrar deshabilitado", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("No hay ningún documento abierto.")).toBeVisible();
    // Cerrar está en la vista Archivo (R03), que sin documento no lo ofrece;
    // Guardar (acceso rápido) sí está y sin documento no se puede usar.
    await expect(page.getByRole("button", { name: /^Guardar \(acceso rápido\)/ })).toBeDisabled();
    await expect(page.getByText("Sin documento activo", { exact: true })).toBeVisible();
    await expect(page.getByText("0 documentos abiertos")).toBeVisible();
  });

  test("crear documento lo muestra en pestaña, lienzo y barra de estado", async ({ page }) => {
    await page.goto("/");
    await newDocViaRibbon(page);
    await expect(page.getByRole("button", { name: "Sin título 1", exact: true })).toBeVisible();
    await expect(page.locator(".tiptap")).toBeVisible();
    await expect(page.getByText("1 documento abierto")).toBeVisible();
    await expect(await ribbonCommandLocator(page, "Cerrar documento", "Documento")).toBeEnabled();
  });

  test("renombrar desde el inspector se refleja en pestaña y barra de estado", async ({ page }) => {
    await page.goto("/");
    await newDocViaRibbon(page);
    const titleInput = page.getByLabel("Título", { exact: true });
    await titleInput.fill("Circuito RC");
    await expect(page.getByRole("button", { name: "Circuito RC", exact: true })).toBeVisible();
    await expect(page.locator(".status-bar-item").first()).toHaveText(/Circuito RC/);
  });

  test("cerrar el documento activo vuelve al estado vacío", async ({ page }) => {
    await page.goto("/");
    await newDocViaRibbon(page);
    await clickRibbonCommand(page, "Cerrar documento", "Documento");
    await expect(page.getByText("No hay ningún documento abierto.")).toBeVisible();
    await expect(page.getByText("0 documentos abiertos")).toBeVisible();
  });

  test("varios documentos: cerrar una pestaña no afecta a las demás", async ({ page }) => {
    await page.goto("/");
    await newDocViaRibbon(page);
    await newDocViaRibbon(page);
    await newDocViaRibbon(page);
    await expect(page.getByText("3 documentos abiertos")).toBeVisible();
    // El botón de cerrar es hermano del tab, no descendiente (ver
    // DocumentTabs.svelte — axe nested-interactive), así que se ubica por
    // su aria-label propio en vez de anidado dentro del locator del tab.
    await page.getByRole("button", { name: "Cerrar Sin título 2" }).click();
    await expect(page.getByText("2 documentos abiertos")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sin título 1", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sin título 3", exact: true })).toBeVisible();
  });

  test("Vista: alternar panel de navegación y de inspector, el estado del toggle es correcto", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "Vista" }).click();
    const navToggle = page.getByRole("button", { name: "Panel de navegación" });
    await expect(navToggle).toHaveAttribute("aria-pressed", "true");
    await navToggle.click();
    await expect(navToggle).toHaveAttribute("aria-pressed", "false");
    await navToggle.click();
    await expect(navToggle).toHaveAttribute("aria-pressed", "true");
  });

  test("paleta de comandos lista los comandos reales registrados", async ({ page }) => {
    await page.goto("/");
    // Hay que esperar a que la página hidrate antes de mandar teclas: a
    // diferencia de un click (que Playwright espera automáticamente),
    // page.keyboard.press no espera nada y el listener de Svelte todavía
    // no existiría si se dispara justo después de goto.
    await waitForShell(page);
    // Ctrl+K sí llega al JS de la página (a diferencia de Ctrl+N/Ctrl+W).
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "Paleta de comandos" });
    await expect(dialog.getByRole("option", { name: "Nuevo documento" })).toBeVisible();
    await expect(dialog.getByRole("option", { name: "Cerrar documento" })).toBeVisible();
    await expect(dialog.getByRole("option", { name: "Panel de navegación" })).toBeVisible();
    await expect(dialog.getByRole("option", { name: "Inspector de propiedades" })).toBeVisible();
    await expect(dialog.getByRole("option", { name: "Alternar tema claro/oscuro" })).toBeVisible();
  });

  test("ejecutar 'Nuevo documento' desde la paleta crea un documento real", async ({ page }) => {
    await page.goto("/");
    await waitForShell(page);
    await page.keyboard.press("Control+k");
    await page.getByRole("option", { name: "Nuevo documento" }).click();
    await expect(page.getByRole("button", { name: "Sin título 1", exact: true })).toBeVisible();
  });

  test("con el puntero quieto sobre la lista, Enter ejecuta la coincidencia que queda", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForShell(page);
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "Paleta de comandos" });
    // El puntero se queda sobre una fila de abajo; al filtrar, esa fila
    // desaparece. Antes la fila activa seguía siendo esa y Enter no hacía
    // nada.
    const box = (await dialog.getByRole("option").nth(5).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.type("Nuevo documento");
    await expect(dialog.getByRole("option")).toHaveCount(1);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Sin título 1", exact: true })).toBeVisible();
  });

  test("panel de navegación: el árbol de documentos abiertos permite cambiar el documento activo", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocViaRibbon(page);
    await newDocViaRibbon(page);
    await page.getByRole("button", { name: "Expandir" }).click();
    await page.getByRole("treeitem", { name: "Sin título 1" }).click();
    await expect(page.getByRole("button", { name: "Sin título 1", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("despachador de atajos: Ctrl+N real (disparado programáticamente) crea un documento", async ({
    page,
  }) => {
    // No usa page.keyboard.press: ese pasa por Chromium real, que se queda
    // con Ctrl+N para abrir una ventana nueva y nunca entrega el evento a
    // la página (ver nota de archivo). Disparar el KeyboardEvent desde JS
    // de la propia página sí ejercita nuestro dispatchShortcut real —
    // confirma que la lógica de mapeo de atajos es correcta, aunque no
    // reemplaza probar el atajo físico dentro del WebView empaquetado.
    await page.goto("/");
    await waitForShell(page);
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "n", ctrlKey: true, bubbles: true, cancelable: true }),
      );
    });
    await expect(page.getByRole("button", { name: "Sin título 1", exact: true })).toBeVisible();
  });
});
