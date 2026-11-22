import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, ribbonCommandLocator } from "./ribbonTestUtils";

/**
 * Gráfica de función (M11, primera porción) — DOCUMENT_DESIGN.md §Gráfica
 * de función. El navegador no tiene el núcleo de Rust, así que
 * `evaluate_plot` responde con muestras fijas (o rechaza, para el error de
 * una expresión que no parsea) y se registra cada petición. El muestreo
 * real (`sample_function`) lo prueban las pruebas de
 * `crates/engineering-core/src/plot.rs` y, en la app nativa,
 * `app/scripts/native-plot-check.mjs`.
 */

type PlotReq = { expression: string; variable: string; from: number; to: number; steps: number };
type PlotSample = { x: number; y: number | null; error: string | null };
type MockConfig = { samples: PlotSample[] } | { reject: string };

async function installPlotMock(page: Page, config: MockConfig) {
  await page.addInitScript((cfg: MockConfig) => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    w.__plotRequests = [] as PlotReq[];
    // Mutable (no una nueva `addInitScript`, que solo corre en la próxima
    // navegación): un test cambia el comportamiento a mitad de camino
    // escribiendo aquí directamente, sin recargar la página.
    w.__plotConfig = cfg;
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback(cb: unknown) {
        const id = next++;
        w[`_${id}`] = cb;
        return id;
      },
      unregisterCallback() {},
      async invoke(cmd: string, args: Record<string, unknown>) {
        if (cmd === "file_schema_version") return 7;
        if (cmd === "plugin:event|listen") return next++;
        if (cmd === "plugin:fs|read_dir") return [];
        if (cmd === "evaluate_plot") {
          (w.__plotRequests as PlotReq[]).push(args as unknown as PlotReq);
          const current = w.__plotConfig as MockConfig;
          if ("reject" in current) throw new Error(current.reject);
          return current.samples;
        }
        return null;
      },
    };
  }, config);
}

/** Cambia la respuesta de `evaluate_plot` sin recargar la página. */
const setPlotMock = (page: Page, config: MockConfig) =>
  page.evaluate((cfg) => {
    (window as unknown as { __plotConfig: MockConfig }).__plotConfig = cfg;
  }, config);

const lastRequest = (page: Page) =>
  page.evaluate(() => {
    const all = (window as unknown as { __plotRequests: PlotReq[] }).__plotRequests;
    return all[all.length - 1];
  });
const requestCount = (page: Page) =>
  page.evaluate(() => (window as unknown as { __plotRequests: PlotReq[] }).__plotRequests.length);
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".plot-block");

function insertPlot(page: Page) {
  return clickRibbonCommand(page, "Gráfica", "Contenido científico");
}

test.use({ viewport: { width: 1600, height: 900 } });

test("insertar una gráfica crea su encabezado y pide una muestra al núcleo", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: -10, y: -1, error: null },
      { x: 0, y: 0, error: null },
      { x: 10, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  const ed = editor(page);
  await ed.click();
  await insertPlot(page);

  await expect(blocks(page)).toHaveCount(1);
  await expect(blocks(page).locator(".plot-expression")).toHaveValue("sin(x)");
  await expect(blocks(page).locator(".plot-range-input").first()).toHaveValue("-10");
  await expect(blocks(page).locator(".plot-range-input").last()).toHaveValue("10");
  await expect.poll(async () => (await lastRequest(page))?.expression).toBe("sin(x)");
  const req = await lastRequest(page);
  expect(req.variable).toBe("x");
  expect(req.from).toBe(-10);
  expect(req.to).toBe(10);
  await expect(blocks(page).locator(".plot-canvas polyline.plot-curve")).toHaveCount(1);
  await expect(blocks(page).locator(".plot-error")).toBeHidden();
});

test("cambiar la expresión o el rango vuelve a pedir la muestra con lo nuevo", async ({
  page,
}) => {
  await installPlotMock(page, {
    samples: [
      { x: -10, y: 1, error: null },
      { x: 10, y: 2, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);

  const exprInput = blocks(page).locator(".plot-expression");
  await exprInput.fill("x^2");
  await expect.poll(async () => (await lastRequest(page))?.expression).toBe("x^2");

  const fromInput = blocks(page).locator(".plot-range-input").first();
  await fromInput.fill("0");
  await expect.poll(async () => (await lastRequest(page))?.from).toBe(0);

  const toInput = blocks(page).locator(".plot-range-input").last();
  await toInput.fill("5");
  await expect.poll(async () => (await lastRequest(page))?.to).toBe(5);
});

test("un punto fuera de dominio corta la curva en vez de romperla", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: -1, y: -1, error: null },
      { x: -0.5, y: -2, error: null },
      { x: 0, y: null, error: "división por cero" },
      { x: 0.5, y: 2, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);
  // Dos tramos (antes y después del punto sin definir), no una sola curva
  // que atraviese el hueco ni una curva rota.
  await expect(blocks(page).locator(".plot-canvas polyline.plot-curve")).toHaveCount(2);
});

test("una expresión que no parsea muestra el error del núcleo, sin curva", async ({ page }) => {
  await installPlotMock(page, { reject: "La expresión está vacía" });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect(blocks(page).locator(".plot-error")).toContainText("La expresión está vacía");
  await expect(blocks(page).locator(".plot-canvas polyline")).toHaveCount(0);
});

test("sin violaciones de axe, con la curva trazada o con un error de dominio", async ({
  page,
}) => {
  await installPlotMock(page, {
    samples: [
      { x: -10, y: -1, error: null },
      { x: -5, y: -2, error: null },
      { x: 0, y: null, error: "división por cero" },
      { x: 5, y: 2, error: null },
      { x: 10, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect(blocks(page).locator(".plot-canvas polyline.plot-curve")).toHaveCount(2);
  let results = await new AxeBuilder({ page })
    .include(".plot-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

  await setPlotMock(page, { reject: "La expresión está vacía" });
  const exprInput = blocks(page).locator(".plot-expression");
  await exprInput.fill("");
  await expect(blocks(page).locator(".plot-error")).toBeVisible();
  results = await new AxeBuilder({ page })
    .include(".plot-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("sin documento abierto, el comando de gráfica está deshabilitado", async ({ page }) => {
  await page.goto("/");
  await expect(
    await ribbonCommandLocator(page, "Gráfica", "Contenido científico"),
  ).toBeDisabled();
});
