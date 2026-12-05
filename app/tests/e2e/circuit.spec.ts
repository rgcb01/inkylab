import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, ribbonCommandLocator } from "./ribbonTestUtils";

/** Mismo patrón que table-formulas.spec.ts/calculation-sheet.spec.ts: un
    mock de `evaluate_sheet` clave-por-fuente-exacta — prueba el cableado
    del lado cliente (el valor de un componente llega como una definición
    más, junto a los demás bloques del documento), nunca el álgebra real
    de unidades (eso ya está probado en units.rs/sheet.rs). */
type SheetReq = { blocks: { id: string; source: string }[] };
type SolveComponentReq = { id: string; kind: "resistor" | "source"; valueId: string };
type SolveWireReq = { from: { componentId: string; terminal: "a" | "b" }; to: { componentId: string; terminal: "a" | "b" } };
type SolveCircuitReq = { id: string; components: SolveComponentReq[]; wires: SolveWireReq[] };
type SolveReq = { blocks: { id: string; source: string }[]; circuits: SolveCircuitReq[] };
type MockResult = {
  value?: number;
  /** Número a mostrar en `unit` (p. ej. 1 para "1 kΩ") — por defecto
      igual a `value` si no se da (mismo número, sin reducir a otra
      unidad), nunca lo calcula de verdad (eso es trabajo de units.rs). */
  displayValue?: number;
  unit?: string;
  error?: string;
  defines?: string | null;
};

async function installCircuitSheetMock(page: Page, results: Record<string, MockResult>) {
  await page.addInitScript((results: Record<string, MockResult>) => {
    const w = window as unknown as Record<string, unknown>;
    let next = 1;
    w.isTauri = true;
    w.__sheetRequests = [] as SheetReq[];
    w.__solveRequests = [] as SolveReq[];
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
          const req = args as unknown as SheetReq;
          (w.__sheetRequests as SheetReq[]).push(req);
          return req.blocks.map((b) => {
            const r = results[b.source] ?? { error: `sin respuesta para ${b.source}` };
            return {
              id: b.id,
              defines: r.defines ?? null,
              uses: [],
              value: r.value ?? null,
              displayValue: r.displayValue ?? r.value ?? null,
              unit: r.unit ?? "",
              dimension: "1",
              error: r.error ?? null,
            };
          });
        }
        // Mock de `solve_circuits`: prueba el CABLEADO del lado cliente
        // (manda la topología y los ids de valor correctos, y pinta lo
        // que este mock devuelva), nunca el álgebra real de Ohm (eso ya
        // está probado en circuit.rs/lib.rs del core — ver Tarea 1/2 del
        // plan de esta porción). Ley de Ohm "de juguete" aquí: calcula
        // con los mismos `results` ya usados para `evaluate_sheet`, y
        // trata "menos cables que componentes" como circuito abierto —
        // suficiente para los escenarios de prueba de este archivo, que
        // siempre cablean un lazo completo o lo dejan a medias a propósito.
        if (cmd === "solve_circuits") {
          const req = args as unknown as SolveReq;
          (w.__solveRequests as SolveReq[]).push(req);
          const blockById = new Map(req.blocks.map((b) => [b.id, b]));
          return req.circuits.map((c) => {
            // Resultado crudo (con su posible `error`) de un componente,
            // no solo su número — un valor inválido (sin bloque, o con
            // `error`) nunca debe colarse como 0 silencioso (mismo
            // criterio que `InvalidComponent` en el núcleo real).
            const resultOf = (componentId: string) => {
              const comp = c.components.find((x) => x.id === componentId);
              const block = comp && blockById.get(comp.valueId);
              return block ? results[block.source] : undefined;
            };
            const invalid = c.components.find((x) => {
              const r = resultOf(x.id);
              return !r || r.error || r.value === undefined;
            });
            if (c.wires.length < c.components.length) {
              return {
                id: c.id,
                current: null,
                currentDisplay: null,
                currentUnit: null,
                components: [],
                error: "circuito abierto (mock)",
              };
            }
            if (invalid) {
              return {
                id: c.id,
                current: null,
                currentDisplay: null,
                currentUnit: null,
                components: [],
                error: `componente inválido (mock): ${invalid.id}`,
              };
            }
            const source = c.components.find((comp) => comp.kind === "source");
            const resistors = c.components.filter((comp) => comp.kind === "resistor");
            const v = source ? (resultOf(source.id)?.value ?? 0) : 0;
            const rTotal = resistors.reduce((sum, r) => sum + (resultOf(r.id)?.value ?? 0), 0);
            const current = rTotal ? v / rTotal : 0;
            return {
              id: c.id,
              current,
              currentDisplay: current,
              currentUnit: "A",
              components: resistors.map((r) => {
                const drop = current * (resultOf(r.id)?.value ?? 0);
                return {
                  id: r.id,
                  current,
                  currentDisplay: current,
                  currentUnit: "A",
                  voltageDrop: drop,
                  voltageDropDisplay: drop,
                  voltageDropUnit: "V",
                };
              }),
              error: null,
            };
          });
        }
        return null;
      },
    };
  }, results);
}

const lastRequest = (page: Page) =>
  page.evaluate(() => (window as unknown as { __sheetRequests: SheetReq[] }).__sheetRequests.at(-1));

async function addCalc(page: Page, source: string) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Cálculo", exact: true }).click();
  const input = page.locator(".calculation-block").last().locator("input");
  await input.click();
  await input.pressSequentially(source);
}

/**
 * Circuito eléctrico (M13, primera porción) — docs/adr/0014-electrical-circuits.md:
 * resistencia y fuente de tensión DC seleccionables, con terminales
 * fijos, cable que conecta terminales por referencia (nunca coordenadas
 * propias en sus extremos), rotación en pasos de 90° y un valor real con
 * unidad evaluado por el motor de expresiones ya existente — sin
 * resolución de circuito todavía.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const blocks = (page: Page) => editor(page).locator(".circuit-block");

function insertCircuit(page: Page) {
  return clickRibbonCommand(page, "Circuito", "Contenido científico");
}

/** Clic en un terminal de un componente por su CLASE (`.circuit-resistor`
    o `.circuit-source`) — resuelve el id real leyendo `data-shape-id` del
    símbolo ya renderizado, así la prueba nunca necesita conocer el id
    generado de antemano. Solo existe un elemento `[data-terminal]` por
    terminal mientras el modo "Cable" está activo (ver CircuitExtension.ts). */
async function clickTerminal(page: Page, shapeClass: string, terminal: "a" | "b", index = 0) {
  const componentId = await blocks(page).locator(shapeClass).nth(index).getAttribute("data-shape-id");
  const target = blocks(page).locator(
    `[data-component-id="${componentId}"][data-terminal="${terminal}"]`,
  );
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test.use({ viewport: { width: 1600, height: 900 } });

test("insertar un circuito crea una resistencia y una fuente visibles, sin nada seleccionado", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-source")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-selected")).toHaveCount(0);
});

test("hacer clic en un componente lo selecciona y muestra sus campos exactos", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();
  await expect(blocks(page).locator(".circuit-resistor")).toHaveClass(/circuit-selected/);
  await expect(blocks(page).getByLabel("X", { exact: true })).toHaveValue("60");
  await expect(blocks(page).getByLabel("Y", { exact: true })).toHaveValue("80");
  await expect(blocks(page).getByLabel("Nombre")).toHaveValue("R1");
  await expect(blocks(page).getByLabel("Valor")).toHaveValue("1 kΩ");
});

test("hacer clic en el lienzo vacío deselecciona el componente", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();
  await expect(blocks(page).locator(".circuit-selected")).toHaveCount(1);
  await blocks(page).locator(".circuit-canvas").click({ position: { x: 5, y: 5 } });
  await expect(blocks(page).locator(".circuit-selected")).toHaveCount(0);
});

test("arrastrar un componente lo mueve y queda como UN solo paso de deshacer", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });
  await blocks(page).locator(".circuit-resistor").click();
  const originalX = await xField.inputValue();
  const originalY = await yField.inputValue();
  // Esperar a que el arrastre caiga en su propio grupo de deshacer,
  // separado de la inserción (newGroupDelay de prosemirror-history) —
  // mismo patrón que diagram.spec.ts.
  await page.waitForTimeout(600);

  const box = (await blocks(page).locator(".circuit-resistor").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 53, box.y + box.height / 2 + 27, { steps: 5 });
  await page.mouse.up();

  await expect(xField).not.toHaveValue(originalX);
  await expect(yField).not.toHaveValue(originalY);

  await page.keyboard.press("Control+z");
  await expect(xField).toHaveValue(originalX);
  await expect(yField).toHaveValue(originalY);
});

test("arrastrar un componente lo engancha a la terminal de otro componente cercano, no a la grilla", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);

  // Mover V1 a una posición FUERA de la grilla (177, 83) con los campos
  // X/Y (que nunca pasan por `snap()`, solo el arrastre lo hace) — así,
  // si R1 termina exactamente ahí, solo puede ser por engancharse a la
  // terminal de V1, nunca por coincidir con la grilla (que redondea
  // siempre a múltiplos de 20).
  await blocks(page).locator(".circuit-source").click({ force: true });
  const sourceXField = blocks(page).getByLabel("X", { exact: true });
  const sourceYField = blocks(page).getByLabel("Y", { exact: true });
  await sourceXField.fill("177");
  await sourceYField.fill("83");

  await blocks(page).locator(".circuit-resistor").click();
  const xField = blocks(page).getByLabel("X", { exact: true });
  const yField = blocks(page).getByLabel("Y", { exact: true });
  await page.waitForTimeout(600);

  // R1 (rotación 0°) sigue en (60, 80): su terminal "b" está en
  // (x + 100, y). Arrastrar su ancla a (72, 79) deja esa terminal en
  // (172, 79) — a ~6.4px de la terminal "a" de V1 (177, 83), dentro del
  // radio de enganche (12): debe engancharse EXACTO a (77, 83), nunca
  // al resultado de la grilla ((80, 80), bien distinto).
  const svgBox = (await blocks(page).locator(".circuit-canvas").boundingBox())!;
  const scaleX = svgBox.width / 400;
  const scaleY = svgBox.height / 240;
  const box = (await blocks(page).locator(".circuit-resistor").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 12 * scaleX,
    box.y + box.height / 2 + -1 * scaleY,
    { steps: 5 },
  );
  await page.mouse.up();

  await expect(xField).toHaveValue("77");
  await expect(yField).toHaveValue("83");
});

test("el enganche a otro componente no deja residuo de coma flotante en la posición final", async ({
  page,
}) => {
  // Revisión final de esta porción: la fórmula original (`x + (terminal
  // ajena − terminal propia)`) podía no cancelar exacto en punto
  // flotante cuando `x` ya tenía decimales — confirmado en Node que
  // 68.3 bajo esa fórmula da 76.99999999999999, no 77. El resultado
  // correcto nunca debe depender de la X de arranque: se calcula
  // directo desde la terminal ajena, nunca sumando y restando sobre un
  // número ya fraccionario.
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);

  await blocks(page).locator(".circuit-source").click({ force: true });
  await blocks(page).getByLabel("X", { exact: true }).fill("177");
  await blocks(page).getByLabel("Y", { exact: true }).fill("83");

  await blocks(page).locator(".circuit-resistor").click();
  const xField = blocks(page).getByLabel("X", { exact: true });
  await xField.fill("68.3");
  // Quitarle el foco al campo ANTES de arrastrar, sin pasarlo a OTRO
  // campo del propio componente (un `Tab` normal caería en Y, y
  // `renderFields()` nunca pisa el valor mostrado de un campo que
  // todavía tiene el foco — a propósito, para no interrumpir al usuario
  // mientras escribe — así que el campo Y se quedaría mostrando su
  // valor viejo aunque el dato ya esté bien actualizado). Un campo
  // numérico que sigue enfocado, además, impide que el próximo
  // `mousedown` sobre el lienzo dispare el arrastre: confirmado aparte
  // que no es un defecto del producto, es una peculiaridad de
  // Playwright con `fill()` + arrastre sintético inmediato — el resto
  // de las pruebas de este archivo nunca lo nota porque siempre hay un
  // clic a OTRO elemento (no un campo propio) de por medio.
  await xField.evaluate((el) => (el as HTMLElement).blur());
  const yField = blocks(page).getByLabel("Y", { exact: true });
  await page.waitForTimeout(600);

  // Arrastre mínimo (unos pocos píxeles reales): alcanza para que R1.b
  // (168.3, 80) quede dentro del radio de enganche (12) de la terminal
  // "a" de V1 (177, 83) sin alejarse de la X fraccionaria de arranque.
  const box = (await blocks(page).locator(".circuit-resistor").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 2, box.y + box.height / 2, { steps: 2 });
  await page.mouse.up();

  await expect(xField).toHaveValue("77");
  await expect(yField).toHaveValue("83");
});

test("dos componentes enganchados entre sí siguen siendo clicables para cablearlos", async ({
  page,
}) => {
  // Revisión final de esta porción: la terminal "b" de R1 y la "a" de
  // V1 pueden quedar exactamente en el mismo punto (enganche de esta
  // porción) — sin separar sus manijas al pintarlas, la que se dibuja
  // después tapaba del todo a la primera y esa terminal quedaba
  // imposible de clickear para cablearla, justo lo contrario de lo que
  // el enganche quiere facilitar.
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();

  await blocks(page).locator(".circuit-resistor").click({ force: true });
  await page.waitForTimeout(600);
  const box = (await blocks(page).locator(".circuit-resistor").boundingBox())!;
  const svgBox = (await blocks(page).locator(".circuit-canvas").boundingBox())!;
  const scaleX = svgBox.width / 400;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // R1 arranca en (60, 80); su terminal "b" (160, 80) debe terminar
  // exacto sobre la "a" de V1 (240, 80): mover el ancla +80 en X.
  await page.mouse.move(box.x + box.width / 2 + 80 * scaleX, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(blocks(page).getByLabel("X", { exact: true })).toHaveValue("140");

  const resistorId = await blocks(page).locator(".circuit-resistor").getAttribute("data-shape-id");
  const sourceId = await blocks(page).locator(".circuit-source").getAttribute("data-shape-id");
  async function clickHandle(componentId: string, terminal: "a" | "b") {
    const target = blocks(page).locator(
      `[data-component-id="${componentId}"][data-terminal="${terminal}"]`,
    );
    const b = (await target.boundingBox())!;
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  }
  await clickHandle(resistorId!, "b");
  await clickHandle(sourceId!, "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});

test("Cable conecta dos terminales con dos clics, recortado en cada uno", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});

test("Cable: clic en el mismo terminal dos veces no crea nada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-resistor", "b");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(0);
});

test("mover un componente con un cable enganchado mueve el cable con él", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  const wire = blocks(page).locator(".circuit-wire");
  const beforeX1 = await wire.getAttribute("x1");
  const beforeY1 = await wire.getAttribute("y1");
  const beforeX2 = await wire.getAttribute("x2");
  const beforeY2 = await wire.getAttribute("y2");

  await blocks(page).locator(".circuit-resistor").click();
  await page.waitForTimeout(600);
  const box = (await blocks(page).locator(".circuit-resistor").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 20, { steps: 5 });
  await page.mouse.up();

  const afterX1 = await wire.getAttribute("x1");
  const afterY1 = await wire.getAttribute("y1");
  const afterX2 = await wire.getAttribute("x2");
  const afterY2 = await wire.getAttribute("y2");
  // El lado de la resistencia (x1/y1, el primer terminal conectado) debe
  // cambiar; el lado de la fuente (x2/y2) no se tocó.
  expect(afterX1 === beforeX1 && afterY1 === beforeY1).toBe(false);
  expect(afterX2).toBe(beforeX2);
  expect(afterY2).toBe(beforeY2);
});

test("Rotar gira el componente seleccionado 90° y mueve el cable al lado nuevo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");

  await blocks(page).locator(".circuit-resistor").click();
  await blocks(page).getByRole("button", { name: "Rotar" }).click();

  // Tras rotar 90°, el terminal "b" de la resistencia (x=60,y=80,
  // horizontal) pasa a (60, 180) — vertical hacia abajo, sin residuo de
  // coma flotante.
  const wire = blocks(page).locator(".circuit-wire");
  expect(await wire.getAttribute("x1")).toBe("60");
  expect(await wire.getAttribute("y1")).toBe("180");
});

test("borrar un componente borra también su cable, en un solo paso de deshacer", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);

  await blocks(page).locator(".circuit-resistor").click();
  // Mismo motivo que el resto de las pruebas de arrastre de este
  // archivo: separar del paso de deshacer anterior (crear el cable),
  // para que UN Ctrl+Z revierta solo el borrado.
  await page.waitForTimeout(600);
  await blocks(page).getByRole("button", { name: "Eliminar componente" }).click();
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(0);
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(0);

  await page.keyboard.press("Control+z");
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});

test("el valor de un componente del circuito se puede usar en un cálculo normal del documento", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, displayValue: 1, unit: "kΩ", defines: "R1" },
    "V1 := 5 V": { value: 5, displayValue: 5, unit: "V", defines: "V1" },
    "R1 * 2": { value: 2000, displayValue: 2, unit: "kΩ" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page); // R1 := 1 kΩ, V1 := 5 V por defecto
  await page.keyboard.press("Enter");
  await addCalc(page, "R1 * 2");

  const result = page.locator(".calculation-block").last().locator(".calculation-result");
  await expect(result).toContainText("2");
  await expect(result).toContainText("kΩ");

  // El valor de R1 también se muestra junto al símbolo en el esquemático.
  await expect(blocks(page).locator(".circuit-value", { hasText: "R1" })).toContainText("1 kΩ");
});

test("un valor con unidad incompatible para el componente muestra el error del núcleo, sin romper nada", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := abc": { error: "no definida" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();
  const valueField = blocks(page).getByLabel("Valor");
  await valueField.fill("abc");

  await expect(blocks(page).locator(".circuit-value-error")).toContainText("no definida");
  // El resto del circuito sigue ahí, sin romperse.
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-source")).toHaveCount(1);
});

test("dos componentes con el mismo nombre se mandan los dos a evaluar (diagnóstico real de sheet.rs)", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { error: "nombre repetido" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  // `force: true`: un `<line>` de la fuente es geométricamente de 1.5px
  // de alto — la comprobación de "accionabilidad" de Playwright antes de
  // clickear puede no confirmarlo como objetivo válido pese a que SÍ
  // recibe el clic de verdad (confirmado aparte); mismo motivo que otros
  // elementos SVG delgados de este proyecto necesitan `force` en pruebas,
  // no un defecto del producto.
  await blocks(page).locator(".circuit-source line").first().click({ force: true });
  await blocks(page).getByLabel("Nombre").fill("R1");
  await blocks(page).getByLabel("Valor").fill("1 kΩ");

  await expect
    .poll(async () => {
      const req = await lastRequest(page);
      return req?.blocks.filter((b) => b.source === "R1 := 1 kΩ").length;
    })
    .toBe(2);
});

/**
 * Resolución de circuito serie — ley de Ohm (M13, segunda porción, ver
 * docs/adr/0014-electrical-circuits.md §Pendiente de la primera porción y
 * docs/superpowers/plans/2026-12-01-circuit-series-ohm.md). El álgebra
 * real (10 casos) vive en crates/engineering-core/src/circuit.rs; aquí
 * solo se prueba que el cliente manda la topología correcta y pinta lo
 * que el núcleo (mockeado) devuelve.
 */

test("un lazo serie cerrado muestra la corriente total y la caída de cada resistencia", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, displayValue: 1, unit: "kΩ", defines: "R1" },
    "V1 := 5 V": { value: 5, displayValue: 5, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-source", "b");
  await clickTerminal(page, ".circuit-resistor", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(2);

  await expect(blocks(page).locator(".circuit-result", { hasText: "I = " })).toHaveText("I = 0.005 A");
  await expect(blocks(page).locator(".circuit-result", { hasText: "V = " })).toHaveText("V = 5 V");
  await expect(blocks(page).locator(".circuit-diagnostic")).toHaveCount(0);
});

test("un lazo abierto (un solo cable) muestra el diagnóstico, no un número", async ({ page }) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, unit: "kΩ", defines: "R1" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);

  await expect(blocks(page).locator(".circuit-diagnostic")).toContainText("circuito abierto");
  await expect(blocks(page).locator(".circuit-result")).toHaveCount(0);
});

test("un circuito recién insertado sin cables no se manda a resolver ni muestra diagnóstico", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, unit: "kΩ", defines: "R1" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  // Margen sobre el debounce de 150ms del plugin de resolución, para
  // confirmar que de verdad nunca llega a invocar el comando.
  await page.waitForTimeout(400);
  await expect(blocks(page).locator(".circuit-diagnostic")).toHaveCount(0);
  await expect(blocks(page).locator(".circuit-result")).toHaveCount(0);
  const requests = await page.evaluate(() => (window as unknown as { __solveRequests: unknown[] }).__solveRequests);
  expect(requests).toEqual([]);
});

test("agregar una segunda resistencia y cerrar el lazo refleja R_total en la corriente", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, unit: "kΩ", defines: "R1" },
    "R2 := 2 kΩ": { value: 2000, unit: "kΩ", defines: "R2" },
    "V1 := 9 V": { value: 9, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-source").click({ force: true });
  await blocks(page).getByLabel("Valor").fill("9 V");

  await blocks(page).getByRole("button", { name: "Agregar resistencia" }).click();
  await blocks(page).locator(".circuit-resistor").nth(1).click();
  await blocks(page).getByLabel("Nombre").fill("R2");
  await blocks(page).getByLabel("Valor").fill("2 kΩ");

  await blocks(page).getByRole("button", { name: "Cable" }).click();
  // Cierra el lazo: R1.b–R2.a, R2.b–V1.a, V1.b–R1.a.
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  await clickTerminal(page, ".circuit-resistor", "b", 1);
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-source", "b");
  await clickTerminal(page, ".circuit-resistor", "a", 0);
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(3);

  // I = 9V / (1kΩ + 2kΩ) = 0.003 A; caída de R1 = 3V, de R2 = 6V — las
  // DOS, no solo la corriente total (Review Focus, punto 3 del plan).
  await expect(blocks(page).locator(".circuit-result", { hasText: "I = " }).first()).toHaveText("I = 0.003 A");
  await expect(blocks(page).locator(".circuit-result", { hasText: "V = " }).nth(0)).toHaveText("V = 3 V");
  await expect(blocks(page).locator(".circuit-result", { hasText: "V = " }).nth(1)).toHaveText("V = 6 V");
});

test("dos bloques de circuito independientes resuelven cada uno su propia corriente", async ({
  page,
}) => {
  // Revisión final (Review Focus del plan, punto 2): un documento con DOS
  // bloques `circuit`, cada uno con su propia malla y sus propios
  // valores — ninguno debe filtrarse al resultado del otro. Nombres
  // DISTINTOS entre bloques (R2/V2 en el segundo) a propósito: dos
  // definiciones públicas con el mismo nombre en el mismo alcance son
  // "nombre duplicado" para el núcleo (ya probado aparte, más arriba en
  // este archivo), un confundido real que no tiene que ver con lo que
  // esta prueba quiere confirmar.
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, unit: "kΩ", defines: "R1" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
    "R2 := 4 kΩ": { value: 4000, unit: "kΩ", defines: "R2" },
    "V2 := 8 V": { value: 8, unit: "V", defines: "V2" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-source", "a", 0);
  await clickTerminal(page, ".circuit-source", "b", 0);
  await clickTerminal(page, ".circuit-resistor", "a", 0);

  await page.keyboard.press("Enter");
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").nth(1).click();
  await blocks(page).getByLabel("Nombre").fill("R2");
  await blocks(page).getByLabel("Valor").fill("4 kΩ");
  await blocks(page).locator(".circuit-source").nth(1).click({ force: true });
  await blocks(page).getByLabel("Nombre").fill("V2");
  await blocks(page).getByLabel("Valor").fill("8 V");
  await blocks(page).getByRole("button", { name: "Cable" }).nth(1).click();
  await clickTerminal(page, ".circuit-resistor", "b", 1);
  await clickTerminal(page, ".circuit-source", "a", 1);
  await clickTerminal(page, ".circuit-source", "b", 1);
  await clickTerminal(page, ".circuit-resistor", "a", 1);

  // Bloque 1: I = 5V/1kΩ = 0.005 A. Bloque 2: I = 8V/4kΩ = 0.002 A.
  await expect(
    blocks(page).nth(0).locator(".circuit-result", { hasText: "I = " }),
  ).toHaveText("I = 0.005 A");
  await expect(
    blocks(page).nth(1).locator(".circuit-result", { hasText: "I = " }),
  ).toHaveText("I = 0.002 A");
});

test("un componente con valor inválido en un lazo cerrado muestra el diagnóstico, nunca un número", async ({
  page,
}) => {
  // El valor inválido se escribe ANTES de cerrar el lazo a propósito: en
  // la posición por defecto (R1 y V1 en fila, horizontales) el cable que
  // cierra el lazo vuelve en línea recta por DEBAJO de los dos
  // componentes, colineal con sus propios trazos — intentar reseleccionar
  // uno de los dos con un clic después de cerrar el lazo es frágil (el
  // clic puede resolver al cable, no al componente; nada que ver con lo
  // que esta prueba quiere confirmar). El resultado que importa es el
  // mismo: un componente inválido nunca deja ver un número, solo el
  // diagnóstico.
  await installCircuitSheetMock(page, {
    "R1 := abc": { error: "no definida" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();
  await blocks(page).getByLabel("Valor").fill("abc");
  await expect(blocks(page).locator(".circuit-value-error")).toContainText("no definida");

  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-source", "b");
  await clickTerminal(page, ".circuit-resistor", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(2);

  await expect(blocks(page).locator(".circuit-diagnostic")).toBeVisible();
  await expect(blocks(page).locator(".circuit-result")).toHaveCount(0);
});

test("borrar el cable que cierra el lazo vuelve a mostrar el diagnóstico, sin corriente obsoleta", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, unit: "kΩ", defines: "R1" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-source", "b");
  await clickTerminal(page, ".circuit-resistor", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(2);
  await expect(blocks(page).locator(".circuit-result", { hasText: "I = " })).toBeVisible();

  // El modo "Cable" sigue activo (nunca se desactivó), pero clickear el
  // TRAZO de un cable (no un terminal) lo selecciona como cualquier otra
  // forma — "Eliminar componente" borra ESE cable y nada más.
  await blocks(page).locator(".circuit-wire").first().click({ force: true });
  await page.waitForTimeout(600); // separar del paso de deshacer anterior
  await blocks(page).getByRole("button", { name: "Eliminar componente" }).click();
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);

  await expect(blocks(page).locator(".circuit-diagnostic")).toBeVisible();
  await expect(blocks(page).locator(".circuit-result")).toHaveCount(0);
});

test("sin violaciones de axe con un circuito insertado y un componente seleccionado", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("sin documento abierto, el comando Circuito está deshabilitado", async ({ page }) => {
  await page.goto("/");
  await expect(await ribbonCommandLocator(page, "Circuito", "Contenido científico")).toBeDisabled();
});

test("escribir carácter por carácter en Nombre y Valor no pierde el foco", async ({ page }) => {
  // Regresión de la revisión final: cada tecla llama a commit(), que
  // dispara update() -> render() -> renderFields(); reconstruir el campo
  // en cada tecla (antes de este fix) le hacía perder el foco a la
  // primera, y las pruebas con `.fill()` (un solo evento) nunca lo
  // notaban.
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();

  const nameField = blocks(page).getByLabel("Nombre");
  await nameField.click();
  await page.keyboard.press("End");
  await nameField.pressSequentially("xyz");
  await expect(nameField).toHaveValue("R1xyz");
  await expect(nameField).toBeFocused();

  const valueField = blocks(page).getByLabel("Valor");
  await valueField.click();
  await page.keyboard.press("End");
  await valueField.pressSequentially("0");
  await expect(valueField).toHaveValue("1 kΩ0");
  await expect(valueField).toBeFocused();
});

test("rotar 180°/270° invierte la polaridad de la fuente, no solo 90°", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  const wire = blocks(page).locator(".circuit-wire");
  const read = async () => ({ x2: await wire.getAttribute("x2"), y2: await wire.getAttribute("y2") });

  // Una sola selección inicial: rotar no deselecciona (la selección
  // sigue siendo la misma forma mientras no se la deselecciona a
  // propósito), así que cuatro clics seguidos en "Rotar" recorren las
  // cuatro orientaciones sin volver a seleccionar entre uno y otro —
  // reseleccionar la fuente clickeándola de nuevo es frágil una vez que
  // la polaridad se invierte (el trazo largo "+" puede terminar justo
  // donde empieza el cable, que queda encima).
  await blocks(page).locator(".circuit-source line").first().click({ force: true });
  const rot0 = await read();
  await blocks(page).getByRole("button", { name: "Rotar" }).click();
  const rot90 = await read();
  await blocks(page).getByRole("button", { name: "Rotar" }).click();
  const rot180 = await read();
  await blocks(page).getByRole("button", { name: "Rotar" }).click();
  const rot270 = await read();
  await blocks(page).getByRole("button", { name: "Rotar" }).click();
  const rot360 = await read();

  // El terminal "a" (al que sigue el cable) es el punto de anclaje
  // (x, y) tal cual en 0°/90° — sin voltear, las dos rotaciones
  // comparten ese mismo punto, así que rot90 == rot0 es lo esperado,
  // no un bug. El cambio real ocurre al cruzar a 180°/270°: ahí "a"
  // pasa a ser el OTRO extremo — sin el fix de esta revisión, 180°
  // habría quedado idéntico a 0° (ninguna inversión de polaridad).
  expect(rot180).not.toEqual(rot0);
  expect(rot270).not.toEqual(rot90);
  // Una vuelta completa (360°) recupera exactamente el punto original
  // — sin residuo de ningún tipo.
  expect(rot360).toEqual(rot0);
});

test("borrar el origen pendiente de un cable nunca confirma un cable colgante", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  // Seleccionar la MISMA resistencia (en modo Cable, un clic fuera de un
  // terminal selecciona como siempre) y borrarla con el origen todavía
  // pendiente.
  await blocks(page).locator(".circuit-resistor").click();
  await blocks(page).getByRole("button", { name: "Eliminar componente" }).click();
  await clickTerminal(page, ".circuit-source", "a");

  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(0);
  // Deshacer/rehacer no debería tampoco resucitar un cable colgante; si
  // `handleTerminalClick` hubiera confirmado uno igual, esto lo expondría.
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+Shift+z");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(0);
});

test("Rotar y Eliminar componente están deshabilitados sin ninguna selección", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await expect(blocks(page).getByRole("button", { name: "Rotar" })).toBeDisabled();
  await expect(blocks(page).getByRole("button", { name: "Eliminar componente" })).toBeDisabled();

  await blocks(page).locator(".circuit-resistor").click();
  await expect(blocks(page).getByRole("button", { name: "Rotar" })).toBeEnabled();
  await expect(blocks(page).getByRole("button", { name: "Eliminar componente" })).toBeEnabled();
});

// M13, cuarta porción (ADR-0014): accesibilidad por teclado del
// esquemático — seleccionar una forma/cable y conectar un cable sin mouse.

test("enfocar una forma con teclado la selecciona, igual que un clic, y el foco sobrevive al render que eso dispara", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await expect(blocks(page).locator(".circuit-resistor")).toHaveClass(/circuit-selected/);
  await expect(blocks(page).getByLabel("Nombre")).toHaveValue("R1");
  // La propia selección dispara renderShapes() (reconstruye el SVG entero
  // con replaceChildren()): sin restaurar el foco, quedaría en <body>.
  const focusedLabel = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  expect(focusedLabel).toBe("Resistencia R1");
});

test("rotar un componente no le roba el foco al botón Rotar", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await blocks(page).getByRole("button", { name: "Rotar" }).click();
  const focusedIsRotate = await page.evaluate(() => document.activeElement?.textContent === "Rotar");
  expect(focusedIsRotate).toBe(true);
});

test("un cable ya creado se puede seleccionar con teclado, igual que una resistencia", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
  await blocks(page)
    .getByRole("button", { name: "Conexión de Resistencia R1 (b) a Fuente V1 (a)" })
    .focus();
  await expect(blocks(page).locator(".circuit-wire")).toHaveClass(/circuit-selected/);
});

// Revisión final, cuarta porción (hallazgo Importante de la revisión
// fresca): sin la terminal en el label, los DOS cables de un lazo
// cerrado entre los mismos dos componentes (o dos componentes sin
// nombre del mismo tipo) terminaban con el mismo aria-label — invisible
// para un lector de pantalla y ambiguo para `getByRole(..., {name})`.

test("los dos cables de un lazo cerrado entre los mismos dos componentes tienen aria-label distinto", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  // El segundo cable empieza también por la resistencia (su terminal "a"
  // restante) — mismo orden componente-a-componente que el primero
  // (resistencia → fuente), que es justo el caso que colisionaba: sin la
  // terminal en el label, ambos cables se llamaban igual.
  await clickTerminal(page, ".circuit-resistor", "a");
  await clickTerminal(page, ".circuit-source", "b");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(2);
  const labels = await blocks(page)
    .locator(".circuit-wire")
    .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  expect(new Set(labels).size).toBe(2);
});

test("una resistencia agregada sin nombre tiene un aria-label distinto de las demás (índice ordinal)", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  // Dos SIN nombre (además de R1, que ya trae nombre): antes de este fix
  // ambas se llamaban igual ("Resistencia" a secas), la colisión real que
  // encontró la revisión fresca (una sola resistencia sin nombre junto a
  // R1 ya tenía labels distintos por casualidad — "Resistencia R1" vs
  // "Resistencia" — y no la habría cubierto).
  await blocks(page).getByRole("button", { name: "Agregar resistencia" }).click();
  await blocks(page).getByRole("button", { name: "Agregar resistencia" }).click();
  const labels = await blocks(page)
    .locator(".circuit-shape-hitarea")
    .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  const resistorLabels = labels.filter((l) => l?.startsWith("Resistencia"));
  expect(resistorLabels).toHaveLength(3);
  expect(new Set(resistorLabels).size).toBe(3);
});

test("borrar el componente que tiene el foco de teclado no lanza un error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await blocks(page).getByRole("button", { name: "Eliminar componente" }).click();
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(0);
  expect(errors).toEqual([]);
});

// Revisión final, cuarta porción (hallazgo Importante de la revisión
// fresca): "no lanza un error" no alcanza — un usuario 100% teclado que
// borra con Enter (en vez de clic, que ya deja el foco en el propio
// botón "Eliminar componente") perdía su posición: el botón se
// deshabilita al quedar sin selección y el navegador lo devuelve a
// <body>, sin ningún control usable con el foco.
test("borrar el componente enfocado con teclado (Enter) deja el foco en un control usable, no en <body>", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await blocks(page).getByRole("button", { name: "Eliminar componente" }).focus();
  await page.keyboard.press("Enter");
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(0);
  const activeIsBody = await page.evaluate(() => document.activeElement === document.body);
  expect(activeIsBody).toBe(false);
});

test("Enter sobre dos terminales enfocadas con teclado crea el cable, igual que dos clics", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  const resistorId = await blocks(page).locator(".circuit-resistor").getAttribute("data-shape-id");
  const sourceId = await blocks(page).locator(".circuit-source").getAttribute("data-shape-id");
  await blocks(page).locator(`[data-component-id="${resistorId}"][data-terminal="b"]`).focus();
  await page.keyboard.press("Enter");
  await blocks(page).locator(`[data-component-id="${sourceId}"][data-terminal="a"]`).focus();
  // Nombre de tecla de Playwright para la barra espaciadora es "Space";
  // en el DOM, `event.key` de ese mismo evento es " " (así se compara en
  // el handler de producción, según el spec de UI Events).
  await page.keyboard.press("Space");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});

test("Enter dos veces sobre la misma terminal (teclado) cancela, no crea un cable consigo mismo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  const resistorId = await blocks(page).locator(".circuit-resistor").getAttribute("data-shape-id");
  const terminal = blocks(page).locator(`[data-component-id="${resistorId}"][data-terminal="b"]`);
  await terminal.focus();
  await page.keyboard.press("Enter");
  await terminal.focus();
  await page.keyboard.press("Enter");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(0);
});

test("flujo completo: seleccionar, armar el modo Cable y conectar dos terminales sin usar el mouse", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await expect(blocks(page).getByLabel("Nombre")).toHaveValue("R1");
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  const resistorId = await blocks(page).locator(".circuit-resistor").getAttribute("data-shape-id");
  const sourceId = await blocks(page).locator(".circuit-source").getAttribute("data-shape-id");
  await blocks(page).locator(`[data-component-id="${resistorId}"][data-terminal="b"]`).focus();
  await page.keyboard.press("Enter");
  await blocks(page).locator(`[data-component-id="${sourceId}"][data-terminal="a"]`).focus();
  await page.keyboard.press("Enter");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});

test("sin violaciones de axe con una forma seleccionada por teclado (no por clic)", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

// M13, cuarta porción, revisión final (ADR-0014 §Pendiente): el foco de
// teclado dejado por una tabulación anterior NO debe pisar lo que el
// mouse acaba de seleccionar — regresión real encontrada por la revisión
// de contexto fresco (C1): `renderShapes()` restauraba el foco viejo
// (R1) después de que el propio mousedown ya hubiera elegido otra forma
// o deseleccionado, porque el foco del DOM todavía no se había movido en
// el momento en que `renderShapes()` lo capturaba.

test("clic con mouse en otra forma después de enfocarla por teclado cambia la selección de verdad", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  // `force: true`: mismo motivo que el resto de este archivo (p. ej. línea
  // ~545) — un componente horizontal (rotación 0°) da una `<line>`/grupo
  // geométricamente de altura casi nula, así que el chequeo de
  // "visible" de Playwright nunca lo da por bueno sin forzar el clic.
  await blocks(page).locator(".circuit-source").click({ force: true });
  await expect(blocks(page).locator(".circuit-source")).toHaveClass(/circuit-selected/);
  await expect(blocks(page).locator(".circuit-resistor")).not.toHaveClass(/circuit-selected/);
  await expect(blocks(page).getByLabel("Nombre")).toHaveValue("V1");
});

test("clic con mouse en el lienzo vacío después de enfocar una forma por teclado la deselecciona", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await blocks(page).locator(".circuit-canvas").click({ position: { x: 5, y: 5 } });
  await expect(blocks(page).locator(".circuit-selected")).toHaveCount(0);
  await expect(blocks(page).locator(".circuit-no-selection")).toBeVisible();
});
