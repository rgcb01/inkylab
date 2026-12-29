import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Espacio antes/después del párrafo y «Conservar con el siguiente»
 * (ADR-0057): valores cerrados en pt en Inicio › Formato de párrafo; un
 * párrafo marcado no se queda al pie de una hoja separado del siguiente.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const slot = (page: Page) => page.locator(".editor-slot.active");
const editor = (page: Page) => slot(page).locator(".tiptap");

async function pasteHtml(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

async function paragraphMenu(page: Page, menu: string, item: string) {
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  const panel = page.getByRole("tabpanel");
  const direct = panel.getByRole("button", { name: menu, exact: true });
  if (!(await direct.isVisible())) {
    await panel.getByRole("button", { name: "Formato de párrafo", exact: true }).click();
    await page.getByRole("menuitem", { name: menu, exact: true }).click();
  } else await direct.click();
  await page.getByRole("menuitemcheckbox", { name: item, exact: true }).click();
}

test("espacio antes y después en pt, y Predeterminado lo quita", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await pasteHtml(page, "<p>Intro.</p><p>Segundo párrafo.</p><p>Tercero.</p>");
  const p = editor(page).locator("p").nth(1);
  await p.click();
  await paragraphMenu(page, "Espacio antes", "Espacio antes: 18 pt");
  await expect(p).toHaveAttribute("data-ink-space-before", "18");
  // 18 pt = 24 px a 96 ppp, sin zoom de la hoja.
  const px = (prop: string) =>
    p.evaluate((el, name) => {
      const sheet = el.closest(".editor-slot") as HTMLElement;
      const scale = sheet.getBoundingClientRect().width / sheet.offsetWidth || 1;
      return parseFloat(getComputedStyle(el).getPropertyValue(name)) / (scale || 1);
    }, prop);
  expect(await px("margin-top")).toBeCloseTo(24, 0);
  await paragraphMenu(page, "Espacio después", "Espacio después: 6 pt");
  await expect(p).toHaveAttribute("data-ink-space-after", "6");
  expect(await px("margin-bottom")).toBeCloseTo(8, 0);
  await paragraphMenu(page, "Espacio antes", "Espacio antes: Predeterminado");
  await expect(p).not.toHaveAttribute("data-ink-space-before", /./);
});

test("Conservar con el siguiente: el párrafo pasa de hoja con el que lo sigue", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  // El botón refleja el párrafo del cursor.
  await pasteHtml(page, "<p>Intro.</p><p>Rótulo</p>");
  await editor(page).locator("p").nth(1).click();
  const toggle = page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Conservar con el siguiente", exact: true });
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(editor(page).locator("p").nth(1)).toHaveAttribute("data-ink-keep-next", "");

  const LONG = "La constante de tiempo se mide sobre la curva de carga del capacitor. ".repeat(8);
  const short = (n: number) =>
    Array.from({ length: n }, (_, i) => `<p>Renglón ${i + 1}</p>`).join("");
  const load = async (html: string) => {
    await editor(page).focus();
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Delete");
    await pasteHtml(page, html);
    await page.waitForTimeout(250);
  };
  const breaks = () =>
    editor(page)
      .locator("p", { hasText: /^Rótulo$/ })
      .evaluate((el) => el.classList.contains("page-start-break"));
  // Se busca cuántos renglones dejan al párrafo marcado justo al pie.
  let found = 0;
  for (let n = 20; n <= 44 && !found; n++) {
    await load(`${short(n)}<p data-ink-keep-next>Rótulo</p><p>${LONG}</p>`);
    if (await breaks()) found = n;
  }
  expect(found).toBeGreaterThan(0);
  // Sin la marca, ese mismo párrafo se quedaba al pie (no empezaba hoja).
  await load(`${short(found)}<p>Rótulo</p><p>${LONG}</p>`);
  expect(await breaks()).toBe(false);
});
