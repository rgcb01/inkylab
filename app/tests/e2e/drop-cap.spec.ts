import { test, expect, type Page } from "@playwright/test";
import { chooseRibbonOption, newDocument } from "./ribbonTestUtils";

/** Letra capitular (ADR-0052): Insertar › Texto › Letra capitular. */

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

const TEXT =
  "<h1>Primera ley</h1><p>El calor que entra a un sistema cerrado se reparte entre el cambio de su energía interna y el trabajo que hace sobre sus alrededores, como dice la primera ley.</p>";

test("en 3 renglones: la primera letra ocupa tres renglones; se quita y se deshace", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, TEXT);
  const p = editor(page).locator("p").first();
  await p.click();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await chooseRibbonOption(page, "Libro", "Letra capitular", "En 3 renglones");
  await expect(p).toHaveAttribute("data-drop-cap", "3");
  const style = await p.evaluate((el) => {
    const s = getComputedStyle(el, "::first-letter");
    return { initial: s.getPropertyValue("initial-letter"), size: parseFloat(s.fontSize) };
  });
  expect(style.initial).toMatch(/^3/);
  // El texto no cambia.
  await expect(p).toHaveText(/^El calor que entra/);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await chooseRibbonOption(page, "Libro", "Letra capitular", "Ninguna");
  await expect(p).not.toHaveAttribute("data-drop-cap");
  await editor(page).focus();
  await page.keyboard.press("Control+z");
  await expect(p).toHaveAttribute("data-drop-cap", "3");
});

test("en un título no está disponible", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, TEXT);
  await editor(page).locator("h1").click();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  // Todas sus opciones necesitan un párrafo: el menú entero se desactiva.
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Letra capitular" }),
  ).toBeDisabled();
  // En el párrafo vuelve.
  await editor(page).locator("p").first().click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Letra capitular" }),
  ).toBeEnabled();
});
