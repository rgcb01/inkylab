import { test, expect } from "@playwright/test";

/**
 * M05 — formato de página real, primera porción (ver pageFormat.ts y
 * docs/FILE_FORMAT.md). El lienzo de cada documento se renderiza con el
 * tamaño físico real en mm del formato elegido (no un ancho arbitrario en
 * px), y el margen real como padding. Paginación real (partir contenido
 * que excede una página) queda fuera de esta porción.
 */

async function activePageBox(page: import("@playwright/test").Page) {
  return page.locator(".editor-slot.active").boundingBox();
}

test.describe("Formato de página (M05)", () => {
  test("un documento nuevo usa A4/Normal por defecto", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    await expect(page.getByRole("combobox", { name: "Tamaño de página" })).toHaveValue("a4");
    await expect(page.getByRole("combobox", { name: "Márgenes" })).toHaveValue("normal");
  });

  test("cambiar el tamaño de página a Carta cambia las dimensiones reales del lienzo", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const before = await activePageBox(page);
    await page.getByRole("combobox", { name: "Tamaño de página" }).selectOption("letter");
    const after = await activePageBox(page);
    // Carta (215.9mm) es más ancha que A4 (210mm) y más baja (279.4mm vs
    // 297mm) — ambas dimensiones deben reflejar el cambio real, no solo una.
    expect(after!.width).toBeGreaterThan(before!.width);
    expect(after!.height).toBeLessThan(before!.height);
  });

  test("cambiar los márgenes a 'Ancho' reduce el ancho útil de escritura (más padding)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    const editor = page.locator(".editor-slot.active .tiptap");
    const paddingBefore = await editor.evaluate((el) => getComputedStyle(el).paddingLeft);
    await page.getByRole("combobox", { name: "Márgenes" }).selectOption("wide");
    const paddingAfter = await editor.evaluate((el) => getComputedStyle(el).paddingLeft);
    expect(parseFloat(paddingAfter)).toBeGreaterThan(parseFloat(paddingBefore));
  });

  test("cada documento conserva su propio formato de página independientemente", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    await page.getByRole("combobox", { name: "Tamaño de página" }).selectOption("letter");
    await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
    await expect(page.getByRole("combobox", { name: "Tamaño de página" })).toHaveValue("a4");
  });
});
