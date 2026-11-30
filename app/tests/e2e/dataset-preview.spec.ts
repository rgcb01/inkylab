import { test, expect, type Page } from "@playwright/test";
import { newDocument, clickRibbonCommand } from "./ribbonTestUtils";

test.use({ viewport: { width: 1600, height: 900 } });
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

async function setup(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    w.__datasetCalls = [];
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string, args: unknown) {
        if (cmd === "file_schema_version") return 14;
        if (cmd === "evaluate_sheet" || cmd === "evaluate_plots") return [];
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "validate_dataset") {
          (w.__datasetCalls as unknown[]).push(args);
          return {
            status: "valid",
            cells: [
              [
                { kind: "number", valueSi: 0.0025, dimension: "A" },
                { kind: "missing" },
                { kind: "missing" },
              ],
              [{ kind: "missing" }, { kind: "missing" }, { kind: "missing" }],
            ],
          };
        }
        return null;
      },
    };
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Tabla", "Insertar");
  const cells = editor(page).locator("table th, table td");
  await cells.first().click();
  await editor(page).evaluate((el) => {
    const data = new DataTransfer();
    data.setData("text/plain", "Corriente\tNota\tExtra\n2,5\t\t");
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  });
  await page.getByRole("button", { name: "Dataset científico", exact: true }).click();
  return cells;
}

test("configura encabezados y columnas y valida una copia literal sin editar la tabla", async ({
  page,
}) => {
  const cells = await setup(page);
  await page.getByLabel("Primera fila como encabezado").check();
  await page.locator("#dataset-kind-0").selectOption("number");
  await page.locator("#dataset-unit-0").fill("mA");
  await page.locator("#dataset-decimal-0").selectOption("comma");
  await page.getByRole("button", { name: "Validar datos" }).click();
  await expect(page.getByText("0.0025 A | — | —", { exact: true })).toBeVisible();
  const calls = await page.evaluate(
    () => (window as unknown as Record<string, unknown>).__datasetCalls,
  );
  expect(calls).toEqual([
    {
      columns: [
        {
          id: "column-1",
          label: "Corriente",
          kind: { type: "number", unit: "mA", decimal: "comma" },
        },
        { id: "column-2", label: "Nota", kind: { type: "text" } },
        { id: "column-3", label: "Extra", kind: { type: "text" } },
      ],
      rows: [
        ["2,5", "", ""],
        ["", "", ""],
      ],
    },
  ]);
  await expect(cells).toHaveText(["Corriente", "Nota", "Extra", "2,5", "", "", "", "", ""]);
  await cells.nth(3).click();
  await page.keyboard.press("End");
  await page.keyboard.type("0");
  await expect(page.getByText("0.0025 A | — | —", { exact: true })).toHaveCount(0);
  await expect(page.locator("#dataset-kind-0")).toHaveValue("text");
});
