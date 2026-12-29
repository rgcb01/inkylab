import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { newDocument } from "./ribbonTestUtils";

/**
 * Recorte de imagen (ADR-0041): Insertar › Imágenes › Recortar pone barras
 * en los lados; arrastrarlas quita parte de la imagen sin cambiar su
 * escala. El Inspector da los cuatro lados en %. Word y LaTeX reciben solo
 * la parte visible.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const fileView = (page: Page) => page.getByRole("dialog", { name: "Archivo" });
const dir = mkdtempSync(join(tmpdir(), "ink-crop-"));

/** PNG de 200 × 100: mitad izquierda roja, mitad derecha azul. */
async function halves(page: Page): Promise<string> {
  return page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 200;
    c.height = 100;
    const g = c.getContext("2d")!;
    g.fillStyle = "#d00000";
    g.fillRect(0, 0, 100, 100);
    g.fillStyle = "#0000d0";
    g.fillRect(100, 0, 100, 100);
    return c.toDataURL("image/png");
  });
}

async function start(page: Page, attrs = "") {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  const src = await halves(page);
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, `<figure data-ink-figure><img data-ink-image data-ink-width="60" ${attrs} src="${src}" alt="Mitades"><figcaption>Dos mitades</figcaption></figure><p>Texto.</p>`);
  await expect(editor(page).locator("img[data-ink-image]")).toHaveCount(1);
}

/** Color en el centro de la parte visible de la imagen, leído de la
    captura de la página. */
async function visibleColors(page: Page) {
  const box = (await editor(page).locator(".ink-image-clip").boundingBox())!;
  const shot = await page.screenshot({ clip: box, scale: "css" });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    const at = (x: number) => {
      const [r, , b] = g.getImageData(Math.round(x * (img.width - 1)), img.height >> 1, 1, 1).data;
      return r > b ? "red" : "blue";
    };
    return { left: at(0.05), right: at(0.95), ratio: img.width / img.height };
  }, shot.toString("base64"));
}

async function openImageMenu(page: Page) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  const panel = page.getByRole("tabpanel");
  await panel.getByRole("button", { name: "Imágenes", exact: true }).click();
}

test("Recortar desde la cinta: la barra derecha quita la mitad azul sin cambiar la escala", async ({
  page,
}) => {
  await start(page);
  const image = editor(page).locator("img[data-ink-image]");
  await image.click();
  const before = (await editor(page).locator(".ink-image-clip").boundingBox())!;
  expect((await visibleColors(page)).right).toBe("blue");

  await openImageMenu(page);
  await page.getByRole("menuitemcheckbox", { name: "Recortar", exact: true }).click();
  const right = editor(page).locator(".ink-image-crop-handle-e");
  await expect(right).toBeVisible();
  await expect(editor(page).locator(".ink-image-handle-se")).toBeHidden();

  // Centrada, el marco se recentra: el borde sigue al puntero con el
  // doble de recorte. Mover la barra un cuarto del ancho a la izquierda
  // quita la mitad derecha.
  const h = (await right.boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 - before.width / 4, h.y + h.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(image).toHaveAttribute("data-ink-crop", /^0 (49|50|51) 0 0$/);
  await expect(image).toHaveAttribute("data-ink-width", /^(29|30|31)$/);

  // Misma escala: misma altura, la mitad del ancho; solo se ve rojo.
  const after = (await editor(page).locator(".ink-image-clip").boundingBox())!;
  expect(after.height).toBeCloseTo(before.height, 0);
  expect(after.width / before.width).toBeCloseTo(0.5, 1);
  const colors = await visibleColors(page);
  expect(colors).toMatchObject({ left: "red", right: "red" });
  expect(colors.ratio).toBeCloseTo(1, 1);

  // Las flechas mueven el borde enfocado; Enter termina el modo.
  const top = editor(page).locator(".ink-image-crop-handle-n");
  await top.focus();
  await page.keyboard.press("Shift+ArrowDown");
  await expect(image).toHaveAttribute("data-ink-crop", /^5 (49|50|51) 0 0$/);
  await page.keyboard.press("Enter");
  await expect(right).toBeHidden();

  // El Inspector muestra los cuatro lados y cambia uno.
  await image.click();
  const leftField = page.getByRole("spinbutton", { name: "Recorte: Izquierda" });
  await expect(page.getByRole("spinbutton", { name: "Recorte: Arriba" })).toHaveValue("5");
  await leftField.fill("10");
  await leftField.press("Enter");
  await expect(image).toHaveAttribute("data-ink-crop", /^5 (49|50|51) 0 10$/);

  // Quitar recorte: la imagen entera, otra vez al ancho de antes.
  await image.click();
  await openImageMenu(page);
  await page.getByRole("menuitem", { name: "Quitar recorte", exact: true }).click();
  await expect(image).not.toHaveAttribute("data-ink-crop");
  await expect(image).toHaveAttribute("data-ink-width", /^(59|60|61)$/);
  const restored = (await editor(page).locator(".ink-image-clip").boundingBox())!;
  expect(restored.width).toBeCloseTo(before.width, -1);
  expect((await visibleColors(page)).right).toBe("blue");

  // Deshacer vuelve a mostrar el recorte.
  await page.keyboard.press("Control+z");
  await expect(image).toHaveAttribute("data-ink-crop", /^5 (49|50|51) 0 10$/);
});

test("sin imagen seleccionada, Recortar y Quitar recorte están apagados", async ({ page }) => {
  await start(page);
  await editor(page).getByText("Texto.").click();
  await openImageMenu(page);
  await expect(
    page.getByRole("menuitemcheckbox", { name: "Recortar", exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole("menuitem", { name: "Quitar recorte", exact: true })).toBeDisabled();
});

async function exportZip(page: Page, label: string): Promise<JSZip> {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await fileView(page).getByRole("button", { name: label, exact: true }).click();
  const d = await download;
  const path = join(dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  return JSZip.loadAsync(readFileSync(path));
}

/** Ancho y alto de un PNG, de su cabecera IHDR. */
function pngSize(bytes: Uint8Array) {
  const v = new DataView(bytes.buffer, bytes.byteOffset);
  return { width: v.getUint32(16), height: v.getUint32(20) };
}

test("a Word y a LaTeX va solo la parte visible", async ({ page }) => {
  await start(page, 'data-ink-crop="0 50 0 0"');
  // En la hoja ya se ve recortada.
  expect(await visibleColors(page)).toMatchObject({ left: "red", right: "red" });

  const docx = await exportZip(page, "Exportar a Word");
  const media = Object.keys(docx.files).filter((f) => f.startsWith("word/media/"));
  expect(media).toHaveLength(1);
  expect(pngSize(await docx.file(media[0])!.async("uint8array"))).toEqual({
    width: 100,
    height: 100,
  });
  // Cuadrada también en la página: el ancho y el alto del dibujo son iguales.
  const xml = await docx.file("word/document.xml")!.async("string");
  const extent = xml.match(/<wp:extent cx="(\d+)" cy="(\d+)"/)!;
  expect(Number(extent[1])).toBe(Number(extent[2]));

  const latex = await exportZip(page, "Exportar a LaTeX");
  expect(pngSize(await latex.file("figuras/figura-1.png")!.async("uint8array"))).toEqual({
    width: 100,
    height: 100,
  });
});
