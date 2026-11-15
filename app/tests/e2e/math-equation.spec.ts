import { test, expect } from "@playwright/test";

/**
 * M07 — autoría matemática, primera porción (ver MathInlineExtension.ts y
 * docs/adr/0004-math-input-library.md). Usa el web component real
 * `<math-field>` de MathLive dentro de un NodeView de Tiptap — no un
 * `<input>` de texto simulando LaTeX.
 *
 * El NodeView reemplaza por completo el DOM del nodo mientras está
 * montado (es un `<math-field>` real, nunca el `<span data-latex>`
 * serializado) — por eso estas pruebas no pueden leer el LaTeX
 * serializado inspeccionando el DOM en vivo, solo interactuando con la
 * API real de `MathfieldElement` (`.value`). El round-trip completo de
 * guardar un archivo real con una ecuación y reabrirlo se verifica aparte
 * contra el binario nativo (ver docs/PROJECT_STATUS.md).
 */

test.describe("Ecuaciones en línea (M07)", () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test("insertar una ecuación crea un <math-field> real en el documento", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await page.getByRole("button", { name: "Ecuación", exact: true }).click();
    const mathField = editor.locator("math-field");
    await expect(mathField).toHaveCount(1);
    await expect(mathField).toHaveAttribute("aria-label", "Ecuación");
  });

  test("escribir en el campo de matemáticas marca el documento como sucio", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    await editor.click();
    await page.getByRole("button", { name: "Ecuación", exact: true }).click();

    await page.evaluate(() => {
      const mf = document.querySelector("math-field") as unknown as { value: string };
      mf.value = "\\frac{1}{2}";
      document.querySelector("math-field")!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    await expect(page.locator(".status-bar-item").first()).toContainText("cambios sin guardar");
  });

  test("sin documento abierto, el comando de ecuación está deshabilitado", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Ecuación", exact: true })).toBeDisabled();
  });

  test("cada documento conserva su propia ecuación independientemente", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor1 = page.locator(".editor-slot.active .tiptap");
    await editor1.click();
    await page.getByRole("button", { name: "Ecuación", exact: true }).click();
    await expect(editor1.locator("math-field")).toHaveCount(1);

    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor2 = page.locator(".editor-slot.active .tiptap");
    await expect(editor2.locator("math-field")).toHaveCount(0);
  });
});
