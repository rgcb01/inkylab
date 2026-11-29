import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, ribbonCommandLocator } from "./ribbonTestUtils";

/**
 * Gráfica de función (M11) — DOCUMENT_DESIGN.md §Gráfica de función. El
 * navegador no tiene el núcleo de Rust, así que `evaluate_plots` (el
 * comando por lotes: todos los cálculos y todas las gráficas del documento
 * juntos, ADR-0010 segunda porción) responde con muestras fijas por id de
 * gráfica, y se registra cada petición. El muestreo real (`sample_function`,
 * `resolve_plot_context`) lo prueban las pruebas de
 * `crates/engineering-core/src/{plot,sheet}.rs` y, en la app nativa,
 * `app/scripts/native-plot-check.mjs`.
 */

type PlotReq = {
  id: string;
  kind: string;
  expression: string;
  variable: string;
  from: number;
  to: number;
  points: string;
  scope: number;
  page: number;
};
type PlotSample = {
  x: number;
  y: number | null;
  error: string | null;
  label?: string | null;
};
/** `samples`: una gráfica con curva; `error`: el núcleo respondió pero esa
    gráfica no se pudo evaluar (p. ej. no parsea, o una referencia que no
    resuelve) — sigue siendo una respuesta normal de `evaluate_plots`.
    `reject`: el propio `invoke` falla (IPC), para probar ese otro camino. */
type MockConfig = { samples: PlotSample[] } | { error: string } | { reject: string };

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
        if (cmd === "evaluate_plots") {
          const plots = (args.plots as PlotReq[]) ?? [];
          // En estas pruebas siempre hay a lo sumo una gráfica en el lote.
          if (plots[0]) (w.__plotRequests as PlotReq[]).push(plots[0]);
          const current = w.__plotConfig as MockConfig;
          if ("reject" in current) throw new Error(current.reject);
          if ("error" in current) {
            return plots.map((p) => ({ id: p.id, samples: [], error: current.error }));
          }
          return plots.map((p) => ({ id: p.id, samples: current.samples, error: null }));
        }
        return null;
      },
    };
  }, config);
}

/** Cambia la respuesta de `evaluate_plots` sin recargar la página. */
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

test("cambiar la expresión o el rango vuelve a pedir la muestra con lo nuevo", async ({ page }) => {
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
  await installPlotMock(page, { error: "La expresión está vacía" });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect(blocks(page).locator(".plot-error")).toContainText("La expresión está vacía");
  await expect(blocks(page).locator(".plot-canvas polyline")).toHaveCount(0);
});

test("una petición que falla por completo (IPC) también muestra un error, sin curva", async ({
  page,
}) => {
  await installPlotMock(page, { reject: "fallo de comunicación" });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect(blocks(page).locator(".plot-error")).toContainText("fallo de comunicación");
  await expect(blocks(page).locator(".plot-canvas polyline")).toHaveCount(0);
});

test("sin violaciones de axe, con la curva trazada o con un error de dominio", async ({ page }) => {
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

  await setPlotMock(page, { error: "La expresión está vacía" });
  const exprInput = blocks(page).locator(".plot-expression");
  await exprInput.fill("");
  await expect(blocks(page).locator(".plot-error")).toBeVisible();
  results = await new AxeBuilder({ page })
    .include(".plot-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("una gráfica manda también los cálculos del documento (ADR-0010, para poder referenciarlos)", async ({
  page,
}) => {
  // `evaluate_plots` necesita ver TODOS los cálculos del documento para
  // poder resolver una referencia como "R * x" — este test no comprueba la
  // resolución en sí (eso es sheet.rs y la verificación nativa), solo que
  // el frontend efectivamente los manda junto con la gráfica, en el mismo
  // lote (ver `collectDocumentSheet` y `plotPlugin`).
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    w.__plotBlocksSeen = [] as { id: string; source: string }[];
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
        if (cmd === "evaluate_sheet") {
          const req = args as unknown as { blocks: { id: string }[] };
          return req.blocks.map((b) => ({
            id: b.id,
            defines: null,
            uses: [],
            value: null,
            displayValue: null,
            unit: "",
            dimension: "",
            error: null,
          }));
        }
        if (cmd === "evaluate_plots") {
          const req = args as unknown as {
            blocks: { id: string; source: string }[];
            plots: { id: string }[];
          };
          w.__plotBlocksSeen = req.blocks;
          return req.plots.map((p) => ({
            id: p.id,
            samples: [{ x: 0, y: 0, error: null }],
            error: null,
          }));
        }
        return null;
      },
    };
  });
  await page.goto("/");
  await newDocument(page);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Cálculo", exact: true }).click();
  const calcInput = editor(page).locator(".calculation-block").last().locator("input");
  await calcInput.click();
  await calcInput.fill("R := 4.7");
  await insertPlot(page);
  await blocks(page).locator(".plot-expression").fill("R * x");

  await expect
    .poll(async () =>
      page.evaluate(() =>
        (window as unknown as { __plotBlocksSeen: { source: string }[] }).__plotBlocksSeen.some(
          (b) => b.source === "R := 4.7",
        ),
      ),
    )
    .toBe(true);
});

// ── Dataset de puntos propios (tercera porción, ADR-0010) ────────────────

test("cambiar el tipo a Datos muestra el campo de puntos y oculta función/rango", async ({
  page,
}) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);

  await expect(blocks(page).locator(".plot-function-fields")).toBeVisible();
  await expect(blocks(page).locator(".plot-dataset-fields")).toBeHidden();

  await blocks(page).locator(".plot-kind").selectOption("dataset");
  await expect(blocks(page).locator(".plot-function-fields")).toBeHidden();
  await expect(blocks(page).locator(".plot-dataset-fields")).toBeVisible();
  await expect.poll(async () => (await lastRequest(page))?.kind).toBe("dataset");
});

test("cambiar el tipo a Barras reusa el campo de puntos y oculta Unir puntos", async ({ page }) => {
  await installPlotMock(page, { samples: [] });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("bars");
  await expect(blocks(page).locator(".plot-dataset-fields")).toBeVisible();
  await expect(blocks(page).locator(".plot-points")).toBeVisible();
  await expect(blocks(page).locator(".plot-connect-label")).toBeHidden();
  await expect.poll(async () => (await lastRequest(page))?.kind).toBe("bars");
});

test("un conjunto de barras se dibuja con línea base en 0, con sus etiquetas", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 10, error: null, label: "Enero" },
      { x: 1, y: -5, error: null, label: "Febrero" },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("bars");
  await expect(blocks(page).locator("rect.plot-bar")).toHaveCount(2);
  const labels = await blocks(page).locator("text.plot-tick").allTextContents();
  expect(labels).toContain("Enero");
  expect(labels).toContain("Febrero");
});

test("un conjunto de una sola barra no rompe el layout", async ({ page }) => {
  await installPlotMock(page, { samples: [{ x: 0, y: 7, error: null, label: "Único" }] });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("bars");
  await expect(blocks(page).locator("rect.plot-bar")).toHaveCount(1);
});

test("un dataset manda sus puntos y se dibuja como marcadores, no como una curva", async ({
  page,
}) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
      { x: 2, y: 4, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("dataset");
  await blocks(page).locator(".plot-points").fill("0,0\n1,1\n2,4");
  await expect.poll(async () => (await lastRequest(page))?.points).toBe("0,0\n1,1\n2,4");

  await expect(blocks(page).locator(".plot-canvas circle.plot-point")).toHaveCount(3);
  await expect(blocks(page).locator(".plot-canvas polyline.plot-curve")).toHaveCount(0);
});

test("unir puntos de un dataset agrega la curva que los conecta, sin quitar los marcadores", async ({
  page,
}) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
      { x: 2, y: 4, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("dataset");
  await blocks(page).locator(".plot-points").fill("0,0\n1,1\n2,4");
  await expect(blocks(page).locator(".plot-canvas circle.plot-point")).toHaveCount(3);

  await blocks(page).locator(".plot-connect").check();
  await expect(blocks(page).locator(".plot-canvas polyline.plot-curve")).toHaveCount(1);
  await expect(blocks(page).locator(".plot-canvas circle.plot-point")).toHaveCount(3);
});

test("un dataset vacío o mal formado muestra el error del núcleo, sin marcadores", async ({
  page,
}) => {
  await installPlotMock(page, { error: "El conjunto de datos está vacío" });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("dataset");
  await blocks(page).locator(".plot-points").fill("");
  await expect(blocks(page).locator(".plot-error")).toContainText(
    "El conjunto de datos está vacío",
  );
  await expect(blocks(page).locator(".plot-canvas circle.plot-point")).toHaveCount(0);
});

test("sin violaciones de axe con un dataset trazado y con sus puntos unidos", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
      { x: 2, y: 4, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("dataset");
  await blocks(page).locator(".plot-points").fill("0,0\n1,1\n2,4");
  await blocks(page).locator(".plot-connect").check();
  await expect(blocks(page).locator(".plot-canvas polyline.plot-curve")).toHaveCount(1);

  const results = await new AxeBuilder({ page })
    .include(".plot-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("un color personalizado se pinta en la curva", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);
  await blocks(page).locator(".plot-color").fill("#ff0000");
  await expect(blocks(page).locator("polyline.plot-curve")).toHaveAttribute(
    "style",
    /stroke:\s*#ff0000/,
  );
});

test("deshacer un cambio de color lo revierte en un solo paso", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);
  await page.waitForTimeout(600);
  await blocks(page).locator(".plot-color").fill("#00ff00");
  await expect(blocks(page).locator("polyline.plot-curve")).toHaveAttribute(
    "style",
    /stroke:\s*#00ff00/,
  );
  await page.keyboard.press("ControlOrMeta+z");
  await expect(blocks(page).locator("polyline.plot-curve")).not.toHaveAttribute(
    "style",
    /stroke:\s*#00ff00/,
  );
});

test("un color personalizado no aparece cuando la gráfica muestra un error", async ({ page }) => {
  await installPlotMock(page, { error: "mensaje de error real" });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect(blocks(page).locator(".plot-error")).toContainText("mensaje de error real");
  await blocks(page).locator(".plot-color").fill("#ff0000");
  await expect(blocks(page).locator(".plot-error")).toBeVisible();
  await expect(blocks(page).locator("polyline.plot-curve")).toHaveCount(0);
});

test("un título agrega una franja arriba del viewBox y se dibuja como texto", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);
  const svg = blocks(page).locator(".plot-canvas");
  const before = (await svg.getAttribute("viewBox"))!.split(" ").map(Number);
  await blocks(page).locator(".plot-title").fill("Velocidad vs tiempo");
  await expect
    .poll(async () => (await svg.getAttribute("viewBox"))!.split(" ").map(Number)[3])
    .toBeGreaterThan(before[3]);
  await expect(blocks(page).locator("text.plot-title-text")).toHaveText("Velocidad vs tiempo");
});

test("borrar el título quita la franja de nuevo", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);
  const svg = blocks(page).locator(".plot-canvas");
  const original = (await svg.getAttribute("viewBox"))!;
  await blocks(page).locator(".plot-title").fill("Título temporal");
  await blocks(page).locator(".plot-title").fill("");
  await expect(svg).toHaveAttribute("viewBox", original);
});

test("las etiquetas de los ejes se dibujan cuando no están vacías", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);
  await blocks(page).locator(".plot-x-label").fill("tiempo (s)");
  await blocks(page).locator(".plot-y-label").fill("velocidad (m/s)");
  const labels = blocks(page).locator("text.plot-axis-label");
  await expect(labels).toHaveCount(2);
  await expect(labels.nth(0)).toHaveText("tiempo (s)");
  await expect(labels.nth(1)).toHaveText("velocidad (m/s)");
});

test("el título y el color sobreviven a cambiar entre función y dataset", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);
  await blocks(page).locator(".plot-title").fill("Mi gráfica");
  await blocks(page).locator(".plot-color").fill("#00ff00");
  await blocks(page).locator(".plot-kind").selectOption("dataset");
  await expect(blocks(page).locator("text.plot-title-text")).toHaveText("Mi gráfica");
  await expect(blocks(page).locator("circle.plot-point").first()).toHaveAttribute(
    "style",
    /fill:\s*#00ff00/,
  );
});

test("sin violaciones de axe con título, etiquetas y color personalizados", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);
  await blocks(page).locator(".plot-title").fill("Mi gráfica");
  await blocks(page).locator(".plot-x-label").fill("x");
  await blocks(page).locator(".plot-y-label").fill("y");
  await blocks(page).locator(".plot-color").fill("#ff00ff");
  const results = await new AxeBuilder({ page })
    .include(".plot-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("el swatch de color sin personalizar muestra el color real de la curva por defecto", async ({
  page,
}) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect.poll(async () => requestCount(page)).toBeGreaterThan(0);
  // --document-accent (tokens.css), el mismo color que .plot-curve usa por
  // CSS cuando `color` está vacío — el swatch no debe mentir sobre el
  // aspecto real de la curva sin personalizar.
  await expect(blocks(page).locator(".plot-color")).toHaveValue("#315d70");
});

test("las etiquetas de los ejes muestran un placeholder cuando están vacías", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 0, error: null },
      { x: 1, y: 1, error: null },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await expect(blocks(page).locator(".plot-x-label")).toHaveAttribute("placeholder", /.+/);
  await expect(blocks(page).locator(".plot-y-label")).toHaveAttribute("placeholder", /.+/);
});

test("un conjunto de solo valores negativos sigue mostrando la línea base en 0", async ({
  page,
}) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: -3, error: null, label: "A" },
      { x: 1, y: -8, error: null, label: "B" },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("bars");
  await expect(blocks(page).locator("rect.plot-bar")).toHaveCount(2);
  // Con las dos barras negativas, su línea base (0) es el borde SUPERIOR
  // de cada una (crecen hacia abajo desde ahí) — las dos deben compartir
  // la misma coordenada "y". Comparar solo entre sí no prueba nada (ver
  // Revisión final: con cualquier rango que deje 0 arriba del todo —
  // incluso uno roto que lo sacara del rango por completo — las dos
  // barras negativas seguirían compartiendo la misma "y", porque 0 es
  // mayor que cualquier valor negativo sin importar la escala). La
  // prueba real es que esa "y" compartida coincida EXACTAMENTE con el
  // borde SUPERIOR del marco (`area.top`): con 0 como único valor no
  // negativo, `barYRange` debe ubicarlo justo ahí, sin margen de más.
  const tops = await blocks(page)
    .locator("rect.plot-bar")
    .evaluateAll((els) => els.map((el) => Number(el.getAttribute("y"))));
  expect(Math.abs(tops[0] - tops[1])).toBeLessThan(0.01);
  const borderY = Number(await blocks(page).locator("rect.plot-border").getAttribute("y"));
  expect(Math.abs(tops[0] - borderY)).toBeLessThan(0.01);
});

test("el texto de barras sobrevive a cambiar a Función y volver a Barras", async ({ page }) => {
  await installPlotMock(page, { samples: [] });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("bars");
  await blocks(page).locator(".plot-points").fill("Enero, 10\nFebrero, 15");
  await blocks(page).locator(".plot-kind").selectOption("function");
  await blocks(page).locator(".plot-kind").selectOption("bars");
  await expect(blocks(page).locator(".plot-points")).toHaveValue("Enero, 10\nFebrero, 15");
});

test("sin violaciones de axe con un gráfico de barras trazado", async ({ page }) => {
  await installPlotMock(page, {
    samples: [
      { x: 0, y: 10, error: null, label: "Enero" },
      { x: 1, y: 15, error: null, label: "Febrero" },
    ],
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertPlot(page);
  await blocks(page).locator(".plot-kind").selectOption("bars");
  const results = await new AxeBuilder({ page })
    .include(".plot-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("sin documento abierto, el comando de gráfica está deshabilitado", async ({ page }) => {
  await page.goto("/");
  await expect(await ribbonCommandLocator(page, "Gráfica", "Contenido científico")).toBeDisabled();
});
