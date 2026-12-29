import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Cantidad con unidad (ADR-0046): número y unidad bien escritos, sin
 * partirse al final del renglón. Solo tipografía: el valor no cambia.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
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

async function quantityCommand(page: Page) {
  await page.getByRole("tab", { name: "Matemáticas", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Cantidad con unidad", exact: true })
    .click();
}

test("seleccionar «9.81 m/s^2» y convertirla: espacio fino, volado y sin partirse", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, "<p>La gravedad vale 9.81 m/s^2 al nivel del mar.</p>");
  // Selecciona «9.81 m/s^2».
  await editor(page).evaluate((root) => {
    const text = root.querySelector("p")!.firstChild as Text;
    const start = text.data.indexOf("9.81");
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, start + "9.81 m/s^2".length);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);
  });
  await quantityCommand(page);
  const q = editor(page).locator(".quantity");
  await expect(q).toHaveText("9.81\u202fm/s2");
  await expect(q.locator("sup")).toHaveText("2");
  await expect(q).toHaveCSS("white-space", "nowrap");
  await expect(editor(page).locator("p")).toHaveText(
    "La gravedad vale 9.81\u202fm/s2 al nivel del mar.",
  );
  // El Inspector muestra valor y unidad tal como se escribieron.
  await expect(inspector(page).locator("#inspector-quantity-value")).toHaveValue("9.81");
  await expect(inspector(page).locator("#inspector-quantity-unit")).toHaveValue("m/s^2");
});

test("insertar vacía, escribir valor y unidad; notación científica y producto", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, "<p>Calor específico: </p>");
  await editor(page).locator("p").click();
  await page.keyboard.press("End");
  await quantityCommand(page);
  const value = inspector(page).locator("#inspector-quantity-value");
  await expect(value).toBeFocused();
  await value.fill("-1.2e-3");
  await value.press("Tab");
  const unit = inspector(page).locator("#inspector-quantity-unit");
  await unit.fill("kJ/(kg*K)");
  await unit.press("Tab");
  const q = editor(page).locator(".quantity");
  await expect(q).toHaveText("\u22121.2\u202f×\u202f10\u22123\u202fkJ/(kg·K)");
  await expect(q.locator("sup")).toHaveText("\u22123");
  // Grados sin espacio.
  await unit.fill("°");
  await value.fill("30");
  await value.press("Tab");
  await expect(q).toHaveText("30°");
});

test("una cantidad al final del renglón pasa entera al siguiente", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const filler = "Texto de relleno para llegar al final del renglón ".repeat(3);
  await paste(
    page,
    `<p>${filler}<span data-quantity-value="101.325" data-quantity-unit="kPa">101.325 kPa</span> y sigue.</p>`,
  );
  const tops = await editor(page)
    .locator(".quantity")
    .evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].map((r) => Math.round(r.top));
    });
  expect(new Set(tops).size).toBe(1);
});

test("sin violaciones de axe con una cantidad seleccionada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(
    page,
    `<p>P = <span data-quantity-value="101.325" data-quantity-unit="kPa">101.325 kPa</span></p>`,
  );
  await editor(page).locator(".quantity").click();
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include("aside")
    .analyze();
  expect(results.violations).toEqual([]);
});
