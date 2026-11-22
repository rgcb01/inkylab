import { test, expect, type Page } from "@playwright/test";
import { newDocument, TABLE_TAB } from "./ribbonTestUtils";

/**
 * M10 (primera porción) — fórmulas en celdas de tabla: una celda admite un
 * bloque de cálculo igual que fuera de la tabla (el esquema de
 * `@tiptap/extension-table` ya permite cualquier bloque dentro de una celda
 * y `CalculationExtension.ts` recorre todo el documento con
 * `doc.descendants`, celdas incluidas), así que una fórmula dentro de una
 * tabla referencia y es referenciada por variables del resto del documento
 * sin cableado extra. El algoritmo de resolución (nombres, grafo,
 * "no definida") ya está probado en `sheet.rs` y, con el núcleo real, en
 * `app/scripts/native-table-formulas-check.mjs`; aquí se prueba el cableado
 * del lado cliente: que el bloque dentro de la celda se recoge, se manda y
 * se muestra igual que cualquier otro, en el orden del documento.
 */

type Req = { blocks: { id: string; source: string }[] };

const RESULTS: Record<string, { value?: number; error?: string; defines?: string }> = {
  "R := 4.7": { value: 4.7, defines: "R" },
  "V := R * 2": { value: 9.4, defines: "V" },
  "FueraDeLaTabla := R * 3": { value: 14.1, defines: "FueraDeLaTabla" },
};

async function installSheetMock(page: Page) {
  await page.addInitScript((results: typeof RESULTS) => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    w.__sheetRequests = [] as Req[];
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string, args: Record<string, unknown>) {
        if (cmd === "file_schema_version") return 6;
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "plugin:fs|read_dir") return [];
        if (cmd === "evaluate_sheet") {
          const req = args as unknown as Req;
          (w.__sheetRequests as Req[]).push(req);
          return req.blocks.map((b) => {
            const r = results[b.source] ?? { error: `sin respuesta para ${b.source}` };
            return {
              id: b.id,
              defines: r.defines ?? null,
              uses: [],
              value: r.value ?? null,
              displayValue: r.value ?? null,
              unit: "",
              dimension: "1",
              error: r.error ?? null,
            };
          });
        }
        return null;
      },
    };
  }, RESULTS);
}

const lastRequest = (page: Page) =>
  page.evaluate(() => {
    const all = (window as unknown as { __sheetRequests: Req[] }).__sheetRequests;
    return all[all.length - 1];
  });
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".calculation-block");

async function addCalc(page: Page, source: string) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Cálculo", exact: true }).click();
  const input = blocks(page).last().locator("input");
  await input.click();
  await input.pressSequentially(source);
}

test.use({ viewport: { width: 1600, height: 900 } });

test("un cálculo dentro de una celda se evalúa y se muestra igual que fuera de la tabla", async ({
  page,
}) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  const ed = editor(page);
  await ed.click();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Tabla", exact: true }).click();

  // R en la primera celda de datos, V (usa R) en la vecina de la misma fila.
  await ed.locator("table td").nth(0).click();
  await addCalc(page, "R := 4.7");
  await ed.locator("table td").nth(1).click();
  await addCalc(page, "V := R * 2");

  // Fuera de la tabla, otro cálculo usa la R definida dentro de ella.
  await ed.locator("> p").last().click();
  await addCalc(page, "FueraDeLaTabla := R * 3");

  await expect(ed.locator("table td .calculation-block")).toHaveCount(2);
  await expect(ed.locator("table td").nth(0).locator(".calculation-result")).toHaveText("4.7");
  await expect(ed.locator("table td").nth(1).locator(".calculation-result")).toHaveText("9.4");
  await expect(blocks(page).last().locator(".calculation-result")).toHaveText("14.1");

  // Orden del documento: la tabla viene antes del párrafo final.
  const req = await lastRequest(page);
  expect(req.blocks.map((b) => b.source)).toEqual([
    "R := 4.7",
    "V := R * 2",
    "FueraDeLaTabla := R * 3",
  ]);
});

test("borrar la columna donde vive el definidor lo saca de la hoja sin romper el resto", async ({
  page,
}) => {
  await installSheetMock(page);
  await page.goto("/");
  await newDocument(page);
  const ed = editor(page);
  await ed.click();
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Tabla", exact: true }).click();

  await ed.locator("table td").nth(0).click();
  await addCalc(page, "R := 4.7");
  await ed.locator("table td").nth(1).click();
  await addCalc(page, "V := R * 2");
  await expect.poll(async () => (await lastRequest(page))?.blocks.length).toBe(2);

  // Eliminar la columna de R (la primera, donde se hizo clic): "Eliminar"
  // es un menú desplegable (como Word), y se llega a la pestaña contextual
  // con un clic en una celda cualquiera primero (su nombre accesible es
  // TABLE_TAB — rótulo + etiqueta, no solo "Tabla").
  await ed.locator("table td").first().click();
  await page.getByRole("tab", { name: TABLE_TAB }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Eliminar", exact: true }).click();
  await page.getByRole("menuitem", { name: "Eliminar columna" }).click();

  // Se fue el bloque de R (su columna); el de V (otra columna) sigue ahí.
  await expect(ed.locator("table td .calculation-block")).toHaveCount(1);
  await expect
    .poll(async () => (await lastRequest(page))?.blocks.map((b) => b.source))
    .toEqual(["V := R * 2"]);
  // El resto del documento sigue funcionando (no truena nada): se puede
  // seguir agregando cálculos después de borrar la columna.
  await ed.locator("> p").last().click();
  await addCalc(page, "FueraDeLaTabla := R * 3");
  await expect(blocks(page)).toHaveCount(2);
});
