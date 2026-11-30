import { test, expect } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * M05 — formato de página real, primera porción (ver pageFormat.ts y
 * docs/FILE_FORMAT.md). El lienzo de cada documento se renderiza con el
 * tamaño físico real en mm del formato elegido (no un ancho arbitrario en
 * px), y el margen real como padding. Paginación real (partir contenido
 * que excede una página) queda fuera de esta porción.
 */

test.describe("Formato de página (M05)", () => {
  test("un documento nuevo usa A4/Normal por defecto", async ({ page }) => {
    await page.goto("/");
    await newDocument(page);
    await expect(page.getByRole("combobox", { name: "Tamaño de página" })).toHaveValue("a4");
    await expect(page.getByRole("combobox", { name: "Márgenes" })).toHaveValue("normal");
  });

  test("cambiar el tamaño de página a Carta cambia las dimensiones reales del lienzo", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    // El layout de paginación llega de forma asíncrona. Esperar las dos
    // dimensiones físicas evita aceptar un estado intermedio del lienzo.
    const sheet = page.locator(".editor-slot.active .page-sheet").first();
    const matchesSize = async (widthMm: number, heightMm: number) => {
      const box = await sheet.boundingBox();
      return (
        box !== null &&
        Math.abs(box.width - (widthMm * 96) / 25.4) < 1 &&
        Math.abs(box.height - (heightMm * 96) / 25.4) < 1
      );
    };
    await expect.poll(() => matchesSize(210, 297)).toBe(true);
    await page.getByRole("combobox", { name: "Tamaño de página" }).selectOption("letter");
    await expect.poll(() => matchesSize(215.9, 279.4)).toBe(true);
  });

  test("cambiar los márgenes a 'Ancho' reduce el ancho útil de escritura (más padding)", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    const editor = page.locator(".editor-slot.active .tiptap");
    const paddingBefore = await editor.evaluate((el) => getComputedStyle(el).paddingLeft);
    await page.getByRole("combobox", { name: "Márgenes" }).selectOption("wide");
    await expect
      .poll(async () => parseFloat(await editor.evaluate((el) => getComputedStyle(el).paddingLeft)))
      .toBeGreaterThan(parseFloat(paddingBefore));
  });

  test("cada documento conserva su propio formato de página independientemente", async ({
    page,
  }) => {
    await page.goto("/");
    await newDocument(page);
    await page.getByRole("combobox", { name: "Tamaño de página" }).selectOption("letter");
    await newDocument(page);
    await expect(page.getByRole("combobox", { name: "Tamaño de página" })).toHaveValue("a4");
  });
});
