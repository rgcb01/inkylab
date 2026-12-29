import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { chooseRibbonOption, newDocument } from "./ribbonTestUtils";

/**
 * Marca de agua (ADR-0050) y números de renglón (ADR-0051): opciones del
 * documento entero, en Disposición › Configurar página y en el Inspector.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const slot = (page: Page) => page.locator(".editor-slot.active");
const editor = (page: Page) => slot(page).locator(".tiptap");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

const LONG = Array.from(
  { length: 70 },
  (_, i) =>
    `<p>Párrafo ${i + 1}: la energía interna de un sistema cerrado cambia con el calor que entra y con el trabajo que hace sobre sus alrededores, según la primera ley.</p>`,
).join("");

test("BORRADOR en cada hoja, detrás del texto y en diagonal; propia desde el Inspector", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, LONG);
  await expect(slot(page)).toHaveAttribute("data-pages", /^[2-9]$/);
  const pages = Number(await slot(page).getAttribute("data-pages"));
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Marca de agua", "BORRADOR");
  const marks = slot(page).locator(".page-watermark");
  await expect(marks).toHaveCount(pages);
  await expect(marks.first()).toHaveText("BORRADOR");
  const transform = await marks.first().evaluate((el) => el.style.transform);
  expect(transform).toMatch(/rotate\(-5[0-9]deg\)/);
  // Dentro de la hoja (detrás del texto, que va encima).
  const inside = await marks.first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    const s = el.closest(".page-sheet")!.getBoundingClientRect();
    return r.left >= s.left && r.right <= s.right && r.top >= s.top && r.bottom <= s.bottom;
  });
  expect(inside).toBe(true);
  // Propia, desde el Inspector.
  const field = inspector(page).locator("#inspector-watermark");
  await field.fill("Versión 2");
  await expect(marks.first()).toHaveText("Versión 2");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Marca de agua", "Sin marca de agua");
  await expect(marks).toHaveCount(0);
});

test("números de renglón: reinician en cada hoja o siguen; uno por renglón", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, LONG);
  await expect(slot(page)).toHaveAttribute("data-pages", /^[2-9]$/);
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(
    page,
    "Configurar página",
    "Números de renglón",
    "Reiniciar en cada página",
  );
  const first = slot(page).locator(".page-sheet").nth(0).locator(".page-line-numbers span");
  const second = slot(page).locator(".page-sheet").nth(1).locator(".page-line-numbers span");
  await expect(first.first()).toHaveText("1");
  await expect(second.first()).toHaveText("1");
  // Tantos números como renglones del primer párrafo (2 o más) y a la
  // altura de cada uno.
  const lines = await editor(page)
    .locator("p")
    .first()
    .evaluate((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    });
  expect(lines).toBeGreaterThan(1);
  const firstP = await editor(page).locator("p").first().boundingBox();
  const n1 = await first.first().boundingBox();
  expect(Math.abs(n1!.y + n1!.height / 2 - (firstP!.y + 0))).toBeLessThan(20);
  expect(n1!.x + n1!.width).toBeLessThan(firstP!.x);
  const onFirst = await first.count();
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Números de renglón", "Continuos");
  await expect(second.first()).toHaveText(String(onFirst + 1));
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Números de renglón", "Ninguno");
  await expect(slot(page).locator(".page-line-numbers")).toHaveCount(0);
});

test("la sección Página del Inspector con marca y números pasa axe", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, "<p>Uno.</p>");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Marca de agua", "CONFIDENCIAL");
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Números de renglón", "Continuos");
  await expect(inspector(page).locator("#inspector-line-numbers")).toHaveValue("continuous");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include("aside")
    .analyze();
  expect(results.violations).toEqual([]);
});
