import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import JSZip from "jszip";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { newDocument, TABLE_TAB } from "./ribbonTestUtils";

/**
 * Fórmulas en tablas (ADR-0096). El cálculo es del núcleo de Rust
 * (`table_formula.rs`, probado con `cargo test`); aquí el comando
 * `evaluate_table_formulas` está simulado y se prueba lo de la interfaz:
 * qué tabla se le manda, cómo se muestra lo que devuelve, el Inspector,
 * deshacer y la exportación a Word como campo.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const formula = (page: Page) => editor(page).locator(".table-formula");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });

const TABLE =
  "<table><tr><th><p>Material</p></th><th><p>Masa (kg)</p></th></tr>" +
  "<tr><td><p>Acero</p></td><td><p>0.1</p></td></tr>" +
  "<tr><td><p>Cobre</p></td><td><p>0.2</p></td></tr>" +
  "<tr><td><p>Total</p></td><td><p></p></td></tr></table><p>Después.</p>";

async function insertFormula(page: Page) {
  await page.getByRole("tab", { name: TABLE_TAB, exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Fórmula", exact: true }).click();
}

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

/** Núcleo simulado: respuestas fijas por fórmula y decimales. */
async function mockCore(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.isTauri = true;
    w.__tableRequests = [];
    let next = 1;
    const answers: Record<
      string,
      { shown: string | null; error: string | null; wordCode: string | null }
    > = {
      "=SUMA(ARRIBA)|": { shown: "0.3", error: null, wordCode: "=SUM(ABOVE)" },
      "=SUMA(ARRIBA)|2": { shown: "0.30", error: null, wordCode: '=SUM(ABOVE) \\# "0.00"' },
      "=FOO(1)|": { shown: null, error: "No hay una función «FOO»", wordCode: null },
    };
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string, args: Record<string, unknown>) {
        if (cmd === "file_schema_version") return 48;
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "plugin:fs|read_dir") return [];
        if (cmd === "evaluate_table_formulas") {
          (w.__tableRequests as unknown[]).push(args.tables);
          const tables = args.tables as {
            formulas: { id: string; source: string; decimals: number | null }[];
          }[];
          return tables.flatMap((t) =>
            t.formulas.map((f) => ({
              id: f.id,
              ...(answers[`${f.source}|${f.decimals ?? ""}`] ?? {
                shown: null,
                error: "?",
                wordCode: null,
              }),
            })),
          );
        }
        return null;
      },
    };
  });
}

const lastRequest = (page: Page) =>
  page.evaluate(() => {
    const r = (window as unknown as { __tableRequests: unknown[] }).__tableRequests;
    return r[r.length - 1];
  });

test("Fórmula en la celda: manda la tabla al núcleo, muestra el resultado y se edita en el Inspector", async ({
  page,
}) => {
  await mockCore(page);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(page, TABLE);
  await editor(page).locator("td").last().click();
  await insertFormula(page);

  // En la última fila: =SUMA(ARRIBA), y el Inspector listo para cambiarla.
  const field = inspector(page).locator("#inspector-table-formula");
  await expect(field).toHaveValue("=SUMA(ARRIBA)");
  await expect(field).toBeFocused();
  await expect(formula(page)).toHaveText("0.3");
  await expect(formula(page)).toHaveAttribute("aria-label", "Fórmula =SUMA(ARRIBA): 0.3");
  await expect(inspector(page).locator("#inspector-table-formula-result")).toHaveText("0.3");
  // Lo que se mandó: la cuadrícula entera y dónde está la fórmula.
  const request = (await lastRequest(page)) as {
    cells: { key: number; text?: string; formula?: number }[][];
    formulas: { row: number; col: number; source: string; decimals: number | null }[];
  }[];
  expect(request).toHaveLength(1);
  expect(request[0].cells.map((row) => row.map((c) => c.text ?? `#${c.formula}`))).toEqual([
    ["Material", "Masa (kg)"],
    ["Acero", "0.1"],
    ["Cobre", "0.2"],
    ["Total", "#0"],
  ]);
  expect(request[0].formulas).toEqual([
    { id: "0", row: 3, col: 1, source: "=SUMA(ARRIBA)", decimals: null },
  ]);

  // Decimales fijos: los pide al núcleo.
  await inspector(page).locator("#inspector-table-formula-decimals").selectOption("2");
  await expect(formula(page)).toHaveText("0.30");
  // Una fórmula que no se entiende: «¡Error!» y el porqué.
  await inspector(page).locator("#inspector-table-formula-decimals").selectOption("");
  await field.fill("=FOO(1)");
  await expect(formula(page)).toHaveText("¡Error!");
  await expect(formula(page)).toHaveClass(/table-formula-error/);
  await expect(inspector(page).locator("#inspector-table-formula-result")).toHaveText(
    "No hay una función «FOO»",
  );
  await field.fill("=SUMA(ARRIBA)");
  await expect(formula(page)).toHaveText("0.3");

  // Editar una celda vuelve a calcular.
  const before = await page.evaluate(
    () => (window as unknown as { __tableRequests: unknown[] }).__tableRequests.length,
  );
  await editor(page).getByText("0.2", { exact: true }).click();
  // El cursor ya está en la celda: la fórmula dejó de estar seleccionada.
  await expect(field).toHaveCount(0);
  await page.keyboard.press("End");
  await page.keyboard.type("5");
  await expect(editor(page).getByText("0.25", { exact: true })).toBeVisible();
  await expect
    .poll(async () => {
      const r = (await lastRequest(page)) as { cells: { text?: string }[][] }[];
      return r[0].cells[2][1].text;
    })
    .toBe("0.25");
  expect(
    await page.evaluate(
      () => (window as unknown as { __tableRequests: unknown[] }).__tableRequests.length,
    ),
  ).toBeGreaterThan(before);

  // Axe sobre la tabla y el Inspector con la fórmula seleccionada.
  await formula(page).click();
  await expect(field).toHaveValue("=SUMA(ARRIBA)");
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include('[aria-label="Propiedades del documento"]')
    .analyze();
  expect(results.violations).toEqual([]);
});

test("el resultado no es un paso de deshacer: Ctrl+Z quita la fórmula de una vez", async ({
  page,
}) => {
  await mockCore(page);
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await paste(page, TABLE);
  // Pasado el tiempo en que deshacer junta pasos (500 ms), pegar e
  // insertar son dos pasos.
  await page.waitForTimeout(700);
  await editor(page).locator("td").last().click();
  await insertFormula(page);
  await expect(formula(page)).toHaveText("0.3");
  await editor(page).focus();
  await page.keyboard.press("Control+z");
  await expect(formula(page)).toHaveCount(0);
  // Fuera de una tabla no hay pestaña de tabla (ni su comando).
  await editor(page).getByText("Después.").click();
  await expect(page.getByRole("tab", { name: TABLE_TAB, exact: true })).toHaveCount(0);
});

test("sin el núcleo: se ve el último resultado guardado y a Word sale como campo", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  // Como queda en un archivo guardado por la app de escritorio.
  await paste(
    page,
    TABLE.replace(
      "<td><p></p></td></tr></table>",
      `<td><p><span data-table-formula="=SUMA(ARRIBA)" data-formula-decimals="2" data-formula-result="0.30" data-formula-word='=SUM(ABOVE) \\# "0.00"'>0.30</span></p></td></tr></table>`,
    ),
  );
  await expect(formula(page)).toHaveText("0.30");
  await formula(page).click();
  await expect(inspector(page).locator("#inspector-table-formula-decimals")).toHaveValue("2");
  await expect(
    inspector(page).getByText("Se calcula en la aplicación de escritorio", { exact: false }),
  ).toBeVisible();

  // Exportar a Word: un campo con su código y su resultado.
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar a Word", exact: true }).click();
  const path = join(mkdtempSync(join(tmpdir(), "formula-")), "f.docx");
  await (await download).saveAs(path);
  const xml = await (
    await JSZip.loadAsync(readFileSync(path))
  )
    .file("word/document.xml")!
    .async("string");
  expect(xml).toContain('<w:fldSimple w:instr="=SUM(ABOVE) \\# &quot;0.00&quot;">');
  expect(xml).toMatch(/<w:fldSimple[^>]*>\s*<w:r>(?:<w:rPr>.*?<\/w:rPr>)?<w:t[^>]*>0\.30<\/w:t>/);
});
