import { test, expect, type Page, type Locator } from "@playwright/test";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

test.use({
  viewport: { width: 1600, height: 900 },
  permissions: ["clipboard-read", "clipboard-write"],
});
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

async function setup(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Tabla", "Insertar");
}

async function paste(page: Page, text: string) {
  await editor(page).evaluate((el, value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, text);
}

test("pegar TSV distribuye los datos por celdas y se deshace en una operación", async ({
  page,
}) => {
  await setup(page);
  const cells = editor(page).locator("table td");
  await cells.first().click();
  await paste(page, "1,25\t2.50\r\n3,00\t4.75\r\n");
  await expect(cells).toHaveText(["1,25", "2.50", "", "3,00", "4.75", ""]);
  await page.keyboard.press("Control+z");
  await expect(cells).toHaveText(["", "", "", "", "", ""]);
});

test("pegar TSV no reemplaza un cálculo ni modifica parcialmente el rango", async ({ page }) => {
  await setup(page);
  const cells = editor(page).locator("table td");
  await cells.nth(1).click();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Cálculo", exact: true }).click();
  const expression = cells.nth(1).locator(".calculation-expression");
  await expression.fill("2 + 2");
  await cells.first().click();
  await paste(page, "Dato\tOtro");
  await expect(page.getByRole("alert").filter({ hasText: "No se pegó el rango" })).toBeVisible();
  await expect(cells.first()).toHaveText("");
  await expect(expression).toHaveValue("2 + 2");
});

test("un rango fuera de los límites no se pega parcialmente", async ({ page }) => {
  await setup(page);
  const cells = editor(page).locator("table td");
  await cells.last().click();
  await paste(page, "A\tB");
  await expect(page.getByRole("alert").filter({ hasText: "No se pegó el rango" })).toBeVisible();
  await expect(cells).toHaveText(["", "", "", "", "", ""]);
});

async function selectRange(page: Page, from: Locator, to: Locator) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error("No se pudo seleccionar el rango");
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 });
  await page.mouse.up();
}

test("copiar un rango rectangular produce TSV y conserva HTML de tabla", async ({ page }) => {
  await setup(page);
  const cells = editor(page).locator("table td");
  await cells.first().click();
  await paste(page, "1,25\t2.50\r\n3,00\t4.75");
  await selectRange(page, cells.nth(0), cells.nth(4));
  await expect(editor(page).locator(".selectedCell")).toHaveCount(4);
  await page.keyboard.press("Control+c");
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("1,25\t2.50\n3,00\t4.75");
  const html = await page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const item = items.find((entry) => entry.types.includes("text/html"));
    return item ? (await item.getType("text/html")).text() : "";
  });
  expect(html).toContain("<table");
  expect(html).toContain("1,25");
  await expect(cells).toHaveText(["1,25", "2.50", "", "3,00", "4.75", ""]);
});

test("copiar texto fuera de tabla conserva el comportamiento previo", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).locator("p").first().fill("Texto del informe");
  await editor(page).locator("p").first().click({ clickCount: 3 });
  await page.keyboard.press("Control+c");
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("Texto del informe");
});
