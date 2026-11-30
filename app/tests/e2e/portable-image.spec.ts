import { test, expect } from "@playwright/test";
import { clickRibbonCommand, newDocument } from "./ribbonTestUtils";

const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf2kAAAAASUVORK5CYII=";

test("insertar imagen local embebida deja el cursor fuera de la imagen", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  const chooserPromise = page.waitForEvent("filechooser");
  await clickRibbonCommand(page, "Insertar imagen local", "Imágenes");
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: "muestra.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  const image = editor.locator("img[data-ink-image]");
  await expect(image).toHaveAttribute("src", `data:image/png;base64,${png}`);
  await expect(image).toHaveAttribute("alt", "muestra.png");
  await expect(image).toHaveAttribute("data-ink-width", "75");
  await page.keyboard.type("resultado");
  await expect(image).toHaveCount(1);
  await expect(editor).toContainText("resultado");
});

test("una imagen HTML remota no se incorpora al documento", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await editor.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      '<img data-ink-image src="https://example.invalid/a.png" alt="Figura">',
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  await expect(editor.locator("img")).toHaveCount(0);
  await expect(editor).toContainText("Figura");
});
