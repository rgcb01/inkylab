import { test, expect, type Page } from "@playwright/test";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

test.use({ viewport: { width: 1600, height: 900 } });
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
