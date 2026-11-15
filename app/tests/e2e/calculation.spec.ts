import { test, expect } from "@playwright/test";

/**
 * M08 (primera porción real) — bloque de cálculo real, evaluado por el
 * core de Rust (`evaluate_expression`, ver
 * crates/engineering-core/src/expression.rs). Fuera de Tauri (este entorno
 * de prueba, `vite preview`) no hay comando IPC real — el nodo se inserta
 * y se puede escribir en él, pero la evaluación muestra el motivo visible
 * de no disponibilidad, igual que el resto de comandos exclusivos de la
 * app de escritorio (ver persistence.spec.ts). La corrección real de la
 * evaluación aritmética está cubierta por los 14 tests de
 * `cargo test -p engineering-core` y por la verificación nativa descrita
 * en docs/PROJECT_STATUS.md.
 */

async function clickInsertCalculation(page: import("@playwright/test").Page) {
  let btn = page.getByRole("button", { name: "Cálculo", exact: true });
  if (!(await btn.isVisible({ timeout: 500 }).catch(() => false))) {
    await page.getByRole("button", { name: "Insertar", exact: true }).click();
    btn = page.getByRole("menuitem", { name: "Cálculo", exact: true });
  }
  await btn.click();
}

test.describe("Bloque de cálculo (M08, primera porción)", () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test("insertar un cálculo crea un bloque real con campo de expresión", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickInsertCalculation(page);

    const block = editor.locator(".calculation-block");
    await expect(block).toHaveCount(1);
    await expect(block.locator(".calculation-expression")).toHaveValue("");
  });

  test("escribir una expresión marca el documento como sucio", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickInsertCalculation(page);

    const input = editor.locator(".calculation-expression");
    await input.click();
    await input.fill("(10 - 2 * 3) / 2");
    await expect(input).toHaveValue("(10 - 2 * 3) / 2");
    await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");
  });

  test("fuera de la app de escritorio, el resultado muestra el motivo de no disponibilidad", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await clickInsertCalculation(page);

    const result = editor.locator(".calculation-result");
    await expect(result).toContainText("Evaluación solo disponible en la aplicación de escritorio");
  });

  test("cada documento mantiene su propio bloque de cálculo de forma aislada", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const firstEditor = page.locator(".editor-slot.active .tiptap");
    await firstEditor.click();
    await clickInsertCalculation(page);
    await firstEditor.locator(".calculation-expression").fill("1 + 1");

    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const secondEditor = page.locator(".editor-slot.active .tiptap");
    await expect(secondEditor.locator(".calculation-block")).toHaveCount(0);
  });

  // Bug real encontrado en esta porción (ver insertBlockAtom.ts): insertar
  // un cálculo deja la selección como un NodeSelection sobre el nodo; sin
  // este test, un segundo cálculo insertado justo después (sin tocar nada
  // en el medio) reemplazaba al primero en vez de agregarse.
  test("insertar dos cálculos seguidos agrega el segundo, no reemplaza el primero", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();

    await clickInsertCalculation(page);
    await clickInsertCalculation(page);

    await expect(editor.locator(".calculation-block")).toHaveCount(2);
  });

  test("sin documento abierto, el comando de cálculo está deshabilitado", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Cálculo", exact: true })).toBeDisabled();
  });
});
