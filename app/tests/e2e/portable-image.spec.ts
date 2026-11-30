import { test, expect } from "@playwright/test";
import { clickRibbonCommand, newDocument } from "./ribbonTestUtils";

const png =
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGM0SNnCQApgIkn1qIYRpAEADFUBYJjaxWAAAAAASUVORK5CYII=";

test("insertar imagen local embebida deja el cursor fuera de la imagen", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  const chooserPromise = page.waitForEvent("filechooser");
  await clickRibbonCommand(page, "Insertar imagen local", "Imágenes");
  const chooser = await chooserPromise;
  await chooser.setFiles("tests/fixtures/muestra.png");
  const image = editor.locator("img[data-ink-image]");
  await expect(image).toHaveAttribute("src", `data:image/png;base64,${png}`);
  await expect(image).toHaveAttribute("alt", "muestra.png");
  await expect(image).toHaveAttribute("data-ink-width", "75");
  await expect(editor.locator("figure + p")).toHaveCount(1);
  await expect(editor.locator(".ProseMirror-selectednode")).toHaveCount(0);
  await page.keyboard.type("resultado");
  await expect(image).toHaveCount(1);
  await expect(editor.locator("figure + p")).toHaveText("resultado");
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

test("el inspector permite editar texto alternativo, pie y ancho de una figura", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await editor.evaluate((el, png) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      `<img data-ink-image src="data:image/png;base64,${png}" alt="Muestra">`,
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, png);
  const image = editor.locator("img[data-ink-image]");
  await image.click();
  await page.locator("#inspector-image-alt").fill("Micrografía de silicio");
  await expect(image).toHaveAttribute("alt", "Micrografía de silicio");
  await page.locator("#inspector-image-caption").fill("Figura 1. Muestra experimental.");
  await expect(editor.locator("figcaption")).toHaveText("Figura 1. Muestra experimental.");
  await page.locator("#inspector-image-width").selectOption("50");
  await expect(image).toHaveAttribute("data-ink-width", "50");
  await expect(editor.locator("figcaption")).toHaveText("Figura 1. Muestra experimental.");
});


test("insertar imágenes consecutivas conserva ambas figuras y el texto anterior", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  const editor = page.locator(".editor-slot.active .tiptap");
  await editor.click();
  await page.keyboard.type("Introduccion");
  for (let i = 0; i < 2; i++) {
    const chooserPromise = page.waitForEvent("filechooser");
    await clickRibbonCommand(page, "Insertar imagen local", "Imágenes");
    const chooser = await chooserPromise;
    await chooser.setFiles("tests/fixtures/muestra.png");
    await expect(editor.locator("img[data-ink-image]")).toHaveCount(i + 1);
    await expect(editor.locator(".ProseMirror-selectednode")).toHaveCount(0);
  }
  await page.keyboard.type("Conclusiones");
  await expect(editor.locator("img[data-ink-image]")).toHaveCount(2);
  await expect(editor.locator("p").first()).toHaveText("Introduccion");
  await expect(editor.locator("figure + p").last()).toHaveText("Conclusiones");
});
