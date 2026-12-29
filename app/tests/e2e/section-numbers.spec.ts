import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Títulos numerados (ADR-0054): Referencias › «Títulos numerados» numera
 * Título 1, 2 y 3 por capítulo (3.1, 3.1.2) o seguidos sin capítulos
 * (1, 1.1); se citan con una referencia cruzada y salen en el índice.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

const toggle = (page: Page) =>
  page.getByRole("tabpanel").getByRole("button", { name: "Títulos numerados", exact: true });

async function turnOn(page: Page) {
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
}

const numbers = (page: Page) =>
  editor(page)
    .locator("h1, h2, h3")
    .evaluateAll((els) => els.map((el) => getComputedStyle(el, "::before").content));

test("sin capítulos: 1, 1.1, 1.1.1, 2; se apaga y vuelve a nada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(
    page,
    "<p>Intro.</p><h1>Energía</h1><h2>Trabajo</h2><h3>De frontera</h3><h2>Calor</h2>" +
      "<h1>Entropía</h1><p>Texto.</p>",
  );
  await expect(numbers(page)).resolves.toEqual(["none", "none", "none", "none", "none"]);
  await turnOn(page);
  await expect.poll(() => numbers(page)).toEqual(['"1"', '"1.1"', '"1.1.1"', '"1.2"', '"2"']);
  // El texto del título no cambia: el número es de la hoja.
  await expect(editor(page).locator("h1").first()).toHaveText("Energía");
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => numbers(page)).toEqual(["none", "none", "none", "none", "none"]);
  await page.keyboard.press("Control+z");
});

test("por capítulo, con referencia cruzada y en el índice", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(
    page,
    "<p>Intro.</p>" +
      '<div data-chapter-start="" data-chapter-title="Uno"></div><h1>Primera</h1><p>a</p>' +
      '<div data-chapter-start="" data-chapter-title="Dos"></div><h1>Segunda</h1><h2>Detalle</h2>' +
      "<p>Ver </p>",
  );
  await turnOn(page);
  await expect.poll(() => numbers(page)).toEqual(['"1.1"', '"2.1"', '"2.1.1"']);

  // Referencia cruzada a «2.1.1».
  await editor(page).locator("p").last().click();
  await page.keyboard.press("End");
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Referencia cruzada", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Referencia cruzada" });
  const select = dialog.getByLabel("Referirse a");
  const label = (await select.locator("option").allTextContents()).find((t) =>
    t.includes("Sección 2.1.1"),
  );
  expect(label).toBeTruthy();
  await select.selectOption({ label: label! });
  await dialog.getByRole("button", { name: "Insertar", exact: true }).click();
  const xref = editor(page).locator("span.xref");
  await expect
    .poll(() => xref.evaluate((el) => getComputedStyle(el, "::before").content))
    .toBe('"Sección 2.1.1"');

  // Un Título 1 nuevo antes de «Detalle» cambia su número, y la
  // referencia lo sigue.
  await editor(page).locator("h1").nth(1).click();
  // El editor ya tiene el cursor en «Segunda» (no en el último párrafo).
  await expect
    .poll(() =>
      editor(page).evaluate(
        (el) =>
          (
            el as unknown as {
              editor: { state: { selection: { $from: { parent: { textContent: string } } } } };
            }
          ).editor.state.selection.$from.parent.textContent,
      ),
    )
    .toBe("Segunda");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Otra");
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Título 1", exact: true }).click();
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await expect
    .poll(() => xref.evaluate((el) => getComputedStyle(el, "::before").content))
    .toBe('"Sección 2.2.1"');

  // El índice general muestra los números.
  await editor(page).locator("p").first().click();
  await page.keyboard.press("Home");
  await page.getByRole("tabpanel").getByRole("button", { name: "Índices", exact: true }).click();
  await page.getByRole("menuitem", { name: "Contenido", exact: true }).click();
  const index = editor(page).locator(".document-index");
  await expect(index).toContainText("2.2.1");
  await expect(index).toContainText("2.1");
});
