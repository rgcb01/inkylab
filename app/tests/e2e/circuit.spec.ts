import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument, clickRibbonCommand, ribbonCommandLocator, CIRCUIT_TAB } from "./ribbonTestUtils";

/** Mismo patrón que table-formulas.spec.ts/calculation-sheet.spec.ts: un
    mock de `evaluate_sheet` clave-por-fuente-exacta — prueba el cableado
    del lado cliente (el valor de un componente llega como una definición
    más, junto a los demás bloques del documento), nunca el álgebra real
    de unidades (eso ya está probado en units.rs/sheet.rs). */
type SheetReq = { blocks: { id: string; source: string }[] };
type SolveComponentReq = {
  id: string;
  kind: "resistor" | "source" | "capacitor" | "inductor" | "acSource";
  valueId: string;
  freqValueId?: string;
};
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
            const source = c.components.find((comp) => comp.kind === "source" || comp.kind === "acSource");
            // Fase 0° "de juguete" (igual de simplificado que el resto de
            // este mock): solo para un lazo puramente resistivo con
            // fuente AC, suficiente para probar que la fase viaja por el
            // cableado del lado cliente hasta mostrarse — el álgebra
            // fasorial real (ángulos distintos de 0° con capacitor/
            // inductor) ya está probada en circuit.rs/lib.rs.
            const isAc = source?.kind === "acSource";
            const resistors = c.components.filter((comp) => comp.kind === "resistor");
            const v = source ? (resultOf(source.id)?.value ?? 0) : 0;
            const rTotal = resistors.reduce((sum, r) => sum + (resultOf(r.id)?.value ?? 0), 0);
            const current = rTotal ? v / rTotal : 0;
            return {
              id: c.id,
              current,
              currentDisplay: current,
              currentUnit: "A",
              currentPhaseDeg: isAc ? 0 : null,
              components: resistors.map((r) => {
                const drop = current * (resultOf(r.id)?.value ?? 0);
                return {
                  id: r.id,
                  current,
                  currentDisplay: current,
                  currentUnit: "A",
                  currentPhaseDeg: isAc ? 0 : null,
                  voltageDrop: drop,
                  voltageDropDisplay: drop,
                  voltageDropUnit: "V",
                  voltageDropPhaseDeg: isAc ? 0 : null,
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
/** Nombre/Valor/X/Y de la forma seleccionada viven en el Inspector global
    desde la décima-primera porción (ADR-0014 §Pendiente "integración con
    el inspector") — ya no en una franja propia dentro del bloque. */
const inspector = (page: Page) => page.getByRole("complementary", { name: "Propiedades del documento" });

async function insertCircuit(page: Page) {
  await clickRibbonCommand(page, "Circuito", "Contenido científico");
  // El comando `insertCircuit` encadena `.focus()` (mismo patrón que
  // insertCalculation/insertPlot/insertDiagram): Tiptap aplica ESE foco
  // programático en el siguiente `requestAnimationFrame`, nunca
  // sincrónico. Un usuario real jamás alcanza a interactuar de nuevo en
  // ese margen (milisegundos), pero una prueba SÍ puede — sin esperarlo
  // aquí, ese foco diferido quedaba pendiente y podía disparar en medio
  // de una interacción de prueba completamente distinta más adelante
  // (encontrado con "rotar un componente no le roba el foco al botón
  // Rotar": el foco diferido de ESTA inserción aterrizaba durante el
  // clic a "Rotar", robándoselo — no un defecto de `rotateSelected()`).
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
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
  // Reintenta la lectura del cuadro, nunca una sola consulta (hallazgo
  // real, no nuevo de esta porción — ya flaqueaba para capacitor/inductor
  // bajo carga de los 8 workers de Playwright): el solve asíncrono
  // debounced de un cable anterior reconstruye el SVG entero
  // (`replaceChildren`) más de una vez seguida, así que incluso
  // `waitFor({state:"visible"})` seguido de UNA sola `boundingBox()` puede
  // caer justo en el instante en que ya se destruyó pero todavía no se
  // reconstruyó. Sondea hasta 2s, igual que el resto de la app espera un
  // estado asíncrono (nunca un `waitForTimeout` fijo).
  let box: { x: number; y: number; width: number; height: number } | null = null;
  const deadline = Date.now() + 2000;
  while (!box && Date.now() < deadline) {
    box = await target.boundingBox();
  }
  if (!box) throw new Error(`Terminal no encontrada: ${shapeClass} ${terminal}`);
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
  await expect(inspector(page).getByLabel("X", { exact: true })).toHaveValue("60");
  await expect(inspector(page).getByLabel("Y", { exact: true })).toHaveValue("80");
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("R1");
  await expect(inspector(page).getByLabel("Valor")).toHaveValue("1 kΩ");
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
  const xField = inspector(page).getByLabel("X", { exact: true });
  const yField = inspector(page).getByLabel("Y", { exact: true });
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
  const sourceXField = inspector(page).getByLabel("X", { exact: true });
  const sourceYField = inspector(page).getByLabel("Y", { exact: true });
  await sourceXField.fill("177");
  await sourceYField.fill("83");

  await blocks(page).locator(".circuit-resistor").click();
  const xField = inspector(page).getByLabel("X", { exact: true });
  const yField = inspector(page).getByLabel("Y", { exact: true });
  await page.waitForTimeout(600);

  // R1 (rotación 0°) sigue en (60, 80): su terminal "b" está en
  // (x + 100, y). Arrastrar su ancla a (72, 79) deja esa terminal en
  // (172, 79) — a ~6.4px de la terminal "a" de V1 (177, 83), dentro del
  // radio de enganche (12): debe engancharse EXACTO a (77, 83), nunca
  // al resultado de la grilla ((80, 80), bien distinto).
  const svgBox = (await blocks(page).locator(".circuit-canvas").boundingBox())!;
  const scaleX = svgBox.width / 400;
  const scaleY = svgBox.height / 360;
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
  await inspector(page).getByLabel("X", { exact: true }).fill("177");
  await inspector(page).getByLabel("Y", { exact: true }).fill("83");

  await blocks(page).locator(".circuit-resistor").click();
  const xField = inspector(page).getByLabel("X", { exact: true });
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
  const yField = inspector(page).getByLabel("Y", { exact: true });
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
  await clickRibbonCommand(page, "Cable", "Edición");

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
  await expect(inspector(page).getByLabel("X", { exact: true })).toHaveValue("140");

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

test("arrastrar un componente muestra una guía visual solo mientras está enganchado a otra terminal", async ({
  page,
}) => {
  // ADR-0014 §Pendiente "guía visual al enganchar un cable a un
  // terminal": `snapComponentPosition` enganchaba en silencio dentro de
  // `SNAP_RADIUS` (duodécima porción no incluía esto) — ahora debe
  // mostrarse ANTES de soltar el mouse, mismo criterio pedido para M12.
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();
  await page.waitForTimeout(600);

  const box = (await blocks(page).locator(".circuit-resistor").boundingBox())!;
  const svgBox = (await blocks(page).locator(".circuit-canvas").boundingBox())!;
  const scaleX = svgBox.width / 400;
  const guide = blocks(page).locator(".circuit-snap-guide");

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // Lejos de cualquier terminal ajena: sin guía.
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 20, { steps: 5 });
  await expect(guide).toHaveCount(0);
  // R1 arranca en (60, 80); mover +75 deja su terminal "b" (235, 80) a
  // 5 unidades de la "a" de V1 (240, 80) — dentro de SNAP_RADIUS (12).
  await page.mouse.move(box.x + box.width / 2 + 75 * scaleX, box.y + box.height / 2, { steps: 5 });
  await expect(guide).toHaveCount(1);
  await expect(guide).toHaveAttribute("cx", "240");
  await expect(guide).toHaveAttribute("cy", "80");

  await page.mouse.up();
  await expect(guide).toHaveCount(0);
});

test("pasar el mouse sobre una terminal en modo Cable la resalta distinta de las demás", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Cable", "Edición");
  const resistorId = await blocks(page).locator(".circuit-resistor").getAttribute("data-shape-id");
  const terminalA = blocks(page).locator(`[data-component-id="${resistorId}"][data-terminal="a"]`);
  // Las dos opacidades en una sola lectura, repetida hasta que se
  // cumpla: un redibujado del circuito (p. ej. la resolución diferida)
  // puede reemplazar las terminales entre dos lecturas, y un nodo ya
  // quitado del DOM da una opacidad calculada vacía.
  const opacities = () =>
    page.evaluate((id) => {
      const read = (terminal: string) => {
        const el = document.querySelector(
          `.editor-slot.active [data-component-id="${id}"][data-terminal="${terminal}"]`,
        );
        return el ? getComputedStyle(el).opacity : "";
      };
      return [read("a"), read("b")];
    }, resistorId);
  await expect
    .poll(async () => {
      const [a, b] = await opacities();
      return a !== "" && a === b;
    })
    .toBe(true);
  await terminalA.hover();
  await expect
    .poll(async () => {
      const [a, b] = await opacities();
      return a !== "" && b !== "" && a !== b;
    })
    .toBe(true);
});

test("Cable conecta dos terminales con dos clics, recortado en cada uno", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});

test("Cable: clic en el mismo terminal dos veces no crea nada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-resistor", "b");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(0);
});

test("mover un componente con un cable enganchado mueve el cable con él", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");

  await blocks(page).locator(".circuit-resistor").click();
  await clickRibbonCommand(page, "Rotar", "Edición");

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
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);

  await blocks(page).locator(".circuit-resistor").click();
  // Mismo motivo que el resto de las pruebas de arrastre de este
  // archivo: separar del paso de deshacer anterior (crear el cable),
  // para que UN Ctrl+Z revierta solo el borrado.
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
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
  const valueField = inspector(page).getByLabel("Valor");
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
  await inspector(page).getByLabel("Nombre").fill("R1");
  await inspector(page).getByLabel("Valor").fill("1 kΩ");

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
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await inspector(page).getByLabel("Valor").fill("9 V");

  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await blocks(page).locator(".circuit-resistor").nth(1).click();
  await inspector(page).getByLabel("Nombre").fill("R2");
  await inspector(page).getByLabel("Valor").fill("2 kΩ");

  await clickRibbonCommand(page, "Cable", "Edición");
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
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-source", "a", 0);
  await clickTerminal(page, ".circuit-source", "b", 0);
  await clickTerminal(page, ".circuit-resistor", "a", 0);

  await page.keyboard.press("Enter");
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").nth(1).click();
  await inspector(page).getByLabel("Nombre").fill("R2");
  await inspector(page).getByLabel("Valor").fill("4 kΩ");
  await blocks(page).locator(".circuit-source").nth(1).click({ force: true });
  await inspector(page).getByLabel("Nombre").fill("V2");
  await inspector(page).getByLabel("Valor").fill("8 V");
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await inspector(page).getByLabel("Valor").fill("abc");
  await expect(blocks(page).locator(".circuit-value-error")).toContainText("no definida");

  await clickRibbonCommand(page, "Cable", "Edición");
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
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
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

/** Décima-segunda porción: el campo Frecuencia (único que solo aparece
    para `acSource`, nunca para los demás tipos) necesita su propia
    pasada de axe — mismo componente `PropertyField`/`TextInput` que
    Nombre/Valor, pero nunca antes renderizado con este `label`. */
test("sin violaciones de axe con una fuente AC seleccionada (campo Frecuencia visible)", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar fuente AC", "Insertar");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("sin violaciones de axe con una tierra seleccionada (Inspector sin Nombre/Valor)", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar tierra", "Insertar");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("sin documento abierto, el comando Circuito está deshabilitado", async ({ page }) => {
  await page.goto("/");
  await expect(await ribbonCommandLocator(page, "Circuito", "Contenido científico")).toBeDisabled();
});

test("escribir carácter por carácter en Nombre y Valor no pierde el foco", async ({ page }) => {
  // Regresión de la revisión final de la cuarta porción, cuando estos
  // campos vivían en una franja propia con DOM de vainilla: cada tecla
  // llamaba a commit() -> update() -> render() -> renderFields(), que
  // reconstruía el `<input>` entero y perdía el foco a la primera tecla
  // (las pruebas con `.fill()`, un solo evento, nunca lo notaban). Desde
  // la décima-primera porción estos campos viven en el Inspector global
  // (Svelte parchea el `<input>` existente en cada actualización, nunca
  // lo reconstruye) — se mantiene esta prueba como regresión permanente.
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();

  const nameField = inspector(page).getByLabel("Nombre");
  await nameField.click();
  await page.keyboard.press("End");
  await nameField.pressSequentially("xyz");
  await expect(nameField).toHaveValue("R1xyz");
  await expect(nameField).toBeFocused();

  const valueField = inspector(page).getByLabel("Valor");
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
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await clickRibbonCommand(page, "Rotar", "Edición");
  const rot90 = await read();
  await clickRibbonCommand(page, "Rotar", "Edición");
  const rot180 = await read();
  await clickRibbonCommand(page, "Rotar", "Edición");
  const rot270 = await read();
  await clickRibbonCommand(page, "Rotar", "Edición");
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
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-resistor", "b");
  // Seleccionar la MISMA resistencia (en modo Cable, un clic fuera de un
  // terminal selecciona como siempre) y borrarla con el origen todavía
  // pendiente.
  await blocks(page).locator(".circuit-resistor").click();
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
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
  await expect(await ribbonCommandLocator(page, "Rotar", "Edición")).toBeDisabled();
  await expect(await ribbonCommandLocator(page, "Eliminar componente", "Edición")).toBeDisabled();

  await blocks(page).locator(".circuit-resistor").click();
  await expect(await ribbonCommandLocator(page, "Rotar", "Edición")).toBeEnabled();
  await expect(await ribbonCommandLocator(page, "Eliminar componente", "Edición")).toBeEnabled();
});

test("borrar los dos componentes por defecto con teclado devuelve el foco al propio lienzo, con su propio anillo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);

  // Mismo patrón 100% teclado que el resto de esta sección: enfocar +
  // Enter, nunca un clic de mouse (que ya deja el foco en otro lado y no
  // prueba el `:focus-visible` real del navegador).
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await (await ribbonCommandLocator(page, "Eliminar componente", "Edición")).focus();
  await page.keyboard.press("Enter");
  // Sin R1, el foco cae en V1 (siguiente forma enfocable) — lo selecciona
  // (ver comentario de `deleteSelected` en CircuitExtension.ts).
  await expect(blocks(page).locator(".circuit-source")).toHaveClass(/circuit-selected/);

  await (await ribbonCommandLocator(page, "Eliminar componente", "Edición")).focus();
  await page.keyboard.press("Enter");

  // Sin ninguna forma, el foco cae en el propio `<svg>` (`svg.tabIndex =
  // -1`) — necesita su propio anillo, no solo los de forma/cable/terminal.
  const canvas = blocks(page).locator(".circuit-canvas");
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toBeFocused();
  await expect(canvas).toHaveCSS("outline-style", "solid");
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
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("R1");
  // La propia selección dispara renderShapes() (reconstruye el SVG entero
  // con replaceChildren()): sin restaurar el foco, quedaría en <body>.
  const focusedLabel = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  expect(focusedLabel).toBe("Resistencia R1");
});

test("rotar un componente no le roba el foco a la forma seleccionada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  // La pestaña contextual "Circuito" aparece al enfocar una forma pero
  // nunca se activa sola (RIBBON_SPEC.md §Pestañas contextuales) — se
  // activa aquí, ANTES de enfocar la resistencia, para que el clic de
  // pestaña (navegación ARIA tab, que sí puede tomar el foco) no quede
  // dentro de la acción bajo prueba. Si quedara ahí, el foco observado
  // al final reflejaría ESE clic de pestaña, no lo que hace "Rotar".
  await page.getByRole("tab", { name: CIRCUIT_TAB }).click();
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await clickRibbonCommand(page, "Rotar", "Edición");
  // Los comandos de la cinta no le roban el foco al documento al
  // pulsarlos con el ratón (CollapsibleRibbon.svelte, onContentMouseDown
  // — mismo principio que Office aplicado también al foco de una forma
  // de circuito, no solo al cursor de texto): rotar debe dejar el foco
  // donde estaba, en la resistencia, nunca en el botón "Rotar" ni en
  // ningún otro lugar que una restauración de foco del render pudiera
  // robarle.
  const focusedResistor = await page.evaluate(
    () => document.activeElement?.getAttribute("aria-label") === "Resistencia R1",
  );
  expect(focusedResistor).toBe(true);
});

test("un cable ya creado se puede seleccionar con teclado, igual que una resistencia", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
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
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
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
  await (await ribbonCommandLocator(page, "Eliminar componente", "Edición")).focus();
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
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("R1");
  await clickRibbonCommand(page, "Cable", "Edición");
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
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("V1");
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
  await expect(inspector(page).getByLabel("X", { exact: true })).toHaveCount(0);
});

// Revisión final, quinta porción (hallazgo Importante de la revisión
// fresca): `clearIfOutside` (circuitContext.svelte.ts) solo corre en
// `mousedown` — a propósito, para no desactivar con el `focusin`
// puramente programático que Tiptap dispara al contenteditable principal
// como efecto colateral de CUALQUIER comando. Pero eso significa que un
// Tab de teclado genuino, que tampoco trae `mousedown`, nunca desactivaba
// — la pestaña "Circuito" quedaba pegada aunque el foco real ya estuviera
// en otra parte de la página, nunca en el circuito ni en la cinta.
test("Tab de teclado fuera del circuito (sin mouse) oculta su pestaña contextual", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await expect(page.getByRole("tab", { name: CIRCUIT_TAB })).toHaveCount(1);

  // Un control fuera del circuito Y fuera de la cinta: el mismo `focusin`
  // puramente programático que un Tab real produciría, sin ningún
  // `mousedown` que lo acompañe.
  await page.evaluate(() => {
    const probe = document.createElement("button");
    probe.id = "__focus_probe";
    probe.textContent = "probe";
    document.body.appendChild(probe);
  });
  await page.locator("#__focus_probe").focus();

  await expect(page.getByRole("tab", { name: CIRCUIT_TAB })).toHaveCount(0);
});

/**
 * Punto de unión (M13, quinta porción) — docs/adr/0014-electrical-circuits.md:
 * una terminal referenciada por 2+ cables (rama en paralelo, ya mecánicamente
 * posible desde la segunda porción) dibuja un punto relleno (IEEE 315 / ANSI
 * Y32.2), para distinguir visualmente esa unión real de dos cables que solo
 * se cruzan en pantalla sin compartir terminal.
 */

test("una terminal con dos cables dibuja un punto de unión; con uno solo no dibuja nada", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await clickRibbonCommand(page, "Cable", "Edición");

  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(0);

  await clickTerminal(page, ".circuit-resistor", "a", 1);
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(2);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(1);
});

test("borrar uno de los dos cables de una unión hace desaparecer su punto", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(1);

  await blocks(page).locator(".circuit-wire").first().click({ force: true });
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(0);
});

test("borrar el componente en el otro extremo de un cable de la unión también borra el punto", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(1);

  await blocks(page).locator(".circuit-resistor").nth(1).click({ force: true });
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(0);
});

test("rotar un componente que participa en una unión mueve el punto con él", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await clickRibbonCommand(page, "Cable", "Edición");
  // Dos cables desde la MISMA terminal "b" de R1 (a V1.a y a R2.a): la
  // unión queda en R1.b — R1 nace en (x=60,y=80), así que su terminal "b"
  // horizontal (rotación 0°) es (160,80); tras rotar 90° pasa a (60,180),
  // el mismo par ya probado en "Rotar gira el componente seleccionado
  // 90°...", reusado aquí para que esta prueba sea determinista.
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  const dot = blocks(page).locator(".circuit-junction-dot");
  await expect(dot).toHaveCount(1);
  expect(await dot.getAttribute("cx")).toBe("160");
  expect(await dot.getAttribute("cy")).toBe("80");

  await blocks(page).locator(".circuit-resistor").nth(0).click({ force: true });
  await clickRibbonCommand(page, "Rotar", "Edición");

  expect(await dot.getAttribute("cx")).toBe("60");
  expect(await dot.getAttribute("cy")).toBe("180");
});

/**
 * Capacitor (M13, sexta porción) — docs/adr/0014-electrical-circuits.md:
 * componente pasivo de dos terminales como la resistencia (símbolo de dos
 * placas IEEE 315 / ANSI Y32.2, sin polaridad), seleccionable/nombrable/
 * cableable/rotable igual que los demás. Deliberadamente SIN resolución de
 * lazo: `solve_circuits` (Rust, ya probado en circuit.rs/lib.rs) diagnostica
 * "no soportado" en vez de calcular con su valor en faradios como si fuera
 * una resistencia — esta prueba solo confirma que el CLIENTE manda su
 * `kind` de verdad, nunca el álgebra.
 */

test("Agregar capacitor dibuja un capacitor seleccionable, nombrable y con valor propio", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar capacitor", "Insertar");
  await expect(blocks(page).locator(".circuit-capacitor")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-capacitor")).toHaveClass(/circuit-selected/);

  await inspector(page).getByLabel("Nombre").fill("C1");
  await inspector(page).getByLabel("Valor").fill("10 µF");
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("C1");
  await expect(inspector(page).getByLabel("Valor")).toHaveValue("10 µF");
});

test("un capacitor se cablea y rota igual que una resistencia", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar capacitor", "Insertar");
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-capacitor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);

  await blocks(page).locator(".circuit-capacitor").click({ force: true });
  await clickRibbonCommand(page, "Rotar", "Edición");
  // `terminalsOf` es genérico para cualquier CircuitComponent de dos
  // terminales: `nextComponentPosition()` ubica el primer componente
  // agregado por botón en (60, 180, rotación 0°) — fila aparte de R1/V1
  // (en y=80), para no superponerse. Terminal "b" nace en (160, 180);
  // tras rotar 90°, (60, 280).
  const wire = blocks(page).locator(".circuit-wire");
  expect(await wire.getAttribute("x1")).toBe("60");
  expect(await wire.getAttribute("y1")).toBe("280");
});

test("un capacitor cableado en un lazo manda su kind real al solver, nunca como resistencia", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "C1 := 10 µF": { value: 1e-5, unit: "µF", defines: "C1" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click({ force: true });
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
  await clickRibbonCommand(page, "Agregar capacitor", "Insertar");
  await inspector(page).getByLabel("Nombre").fill("C1");
  await inspector(page).getByLabel("Valor").fill("10 µF");

  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-capacitor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-source", "b");
  await clickTerminal(page, ".circuit-capacitor", "a");

  // Espera a que el viaje completo (evaluate_sheet + solve_circuits,
  // debounce de 150ms) haya ocurrido al menos una vez, en vez de un
  // `waitForTimeout` fijo — mismo criterio que el resto de este archivo.
  await expect(blocks(page).locator(".circuit-result")).toHaveCount(1);

  const requests = await page.evaluate(
    () => (window as unknown as { __solveRequests: SolveReq[] }).__solveRequests,
  );
  const last = requests.at(-1)!;
  const capacitor = last.circuits[0].components.find((c) => c.kind === "capacitor");
  expect(capacitor).toBeTruthy();
  expect(last.circuits[0].components.some((c) => c.kind === "resistor")).toBe(false);
});

/**
 * Inductor (M13, séptima porción) — mismo motivo y mismo alcance que el
 * capacitor: componente pasivo de dos terminales con símbolo de bobina
 * (ANSI/IEEE 315), sin resolución de lazo (diagnóstico "no soportado" ya
 * probado en circuit.rs/lib.rs).
 */

test("Agregar inductor dibuja un inductor seleccionable, nombrable y con valor propio", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar inductor", "Insertar");
  await expect(blocks(page).locator(".circuit-inductor")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-inductor")).toHaveClass(/circuit-selected/);

  await inspector(page).getByLabel("Nombre").fill("L1");
  await inspector(page).getByLabel("Valor").fill("10 mH");
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("L1");
  await expect(inspector(page).getByLabel("Valor")).toHaveValue("10 mH");
});

test("un inductor se cablea y rota igual que una resistencia", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar inductor", "Insertar");
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-inductor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);

  await blocks(page).locator(".circuit-inductor").click({ force: true });
  await clickRibbonCommand(page, "Rotar", "Edición");
  // Mismo motivo que el capacitor: (60, 180) → terminal "b" en (160, 180);
  // tras rotar 90°, (60, 280).
  const wire = blocks(page).locator(".circuit-wire");
  expect(await wire.getAttribute("x1")).toBe("60");
  expect(await wire.getAttribute("y1")).toBe("280");
});

test("un inductor cableado en un lazo manda su kind real al solver, nunca como resistencia", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "L1 := 10 mH": { value: 0.01, unit: "mH", defines: "L1" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click({ force: true });
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
  await clickRibbonCommand(page, "Agregar inductor", "Insertar");
  await inspector(page).getByLabel("Nombre").fill("L1");
  await inspector(page).getByLabel("Valor").fill("10 mH");

  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-inductor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-source", "b");
  await clickTerminal(page, ".circuit-inductor", "a");

  await expect(blocks(page).locator(".circuit-result")).toHaveCount(1);

  const requests = await page.evaluate(
    () => (window as unknown as { __solveRequests: SolveReq[] }).__solveRequests,
  );
  const last = requests.at(-1)!;
  const inductor = last.circuits[0].components.find((c) => c.kind === "inductor");
  expect(inductor).toBeTruthy();
  expect(last.circuits[0].components.some((c) => c.kind === "resistor")).toBe(false);
});

/**
 * Fuente AC (M13, octava porción) — mismo motivo y mismo alcance que el
 * capacitor/inductor: símbolo círculo + onda senoidal (IEEE 315/ANSI Y32.2,
 * idéntico en IEC), sin resolución de lazo (diagnóstico "no soportado" ya
 * probado en circuit.rs/lib.rs — el solver asume una magnitud DC escalar).
 */

test("Agregar fuente AC dibuja una fuente AC seleccionable, nombrable y con valor propio", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar fuente AC", "Insertar");
  await expect(blocks(page).locator(".circuit-ac-source")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-ac-source")).toHaveClass(/circuit-selected/);

  await inspector(page).getByLabel("Nombre").fill("V2");
  await inspector(page).getByLabel("Valor").fill("12 V");
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("V2");
  await expect(inspector(page).getByLabel("Valor")).toHaveValue("12 V");
});

test("una fuente AC se cablea y rota igual que una resistencia", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar fuente AC", "Insertar");
  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-ac-source", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);

  await blocks(page).locator(".circuit-ac-source").click({ force: true });
  await clickRibbonCommand(page, "Rotar", "Edición");
  // Mismo motivo que el capacitor/inductor: (60, 180) → terminal "b" en
  // (160, 180); tras rotar 90°, (60, 280).
  const wire = blocks(page).locator(".circuit-wire");
  expect(await wire.getAttribute("x1")).toBe("60");
  expect(await wire.getAttribute("y1")).toBe("280");
});

test("una fuente AC cableada en un lazo manda su kind real al solver, nunca como fuente DC", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, unit: "kΩ", defines: "R1" },
    "V2 := 12 V": { value: 12, unit: "V", defines: "V2" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-source").click({ force: true });
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
  await clickRibbonCommand(page, "Agregar fuente AC", "Insertar");
  await inspector(page).getByLabel("Nombre").fill("V2");
  await inspector(page).getByLabel("Valor").fill("12 V");

  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-ac-source", "b");
  await clickTerminal(page, ".circuit-resistor", "a");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-ac-source", "a");

  // Dos etiquetas (décima-segunda porción: la fuente AC, igual que la
  // DC, ahora SÍ muestra su propia "I = ..." — antes de esta porción,
  // la fuente AC nunca se resolvía, así que nunca tenía una).
  await expect(blocks(page).locator(".circuit-result")).toHaveCount(2);

  const requests = await page.evaluate(
    () => (window as unknown as { __solveRequests: SolveReq[] }).__solveRequests,
  );
  const last = requests.at(-1)!;
  const acSource = last.circuits[0].components.find((c) => c.kind === "acSource");
  expect(acSource).toBeTruthy();
  expect(last.circuits[0].components.some((c) => c.kind === "source")).toBe(false);
});

/** Décima-segunda porción, ADR-0014 §Pendiente "resolución real de
    capacitor/inductor/fuente AC": el Inspector solo muestra Frecuencia
    para la fuente AC — ni para la fuente DC (misma letra de rotulado,
    pero sin frecuencia propia) ni para una pieza pasiva. */
test("el Inspector muestra el campo Frecuencia solo para la fuente AC", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);

  await blocks(page).locator(".circuit-source").click({ force: true });
  await expect(inspector(page).getByLabel("Frecuencia")).toHaveCount(0);

  await clickRibbonCommand(page, "Agregar fuente AC", "Insertar");
  await expect(inspector(page).getByLabel("Frecuencia")).toHaveCount(1);

  await clickRibbonCommand(page, "Agregar capacitor", "Insertar");
  await expect(inspector(page).getByLabel("Frecuencia")).toHaveCount(0);
});

/** La frecuencia viaja como un valor propio del lazo (`freqValueId`),
    resuelto por `evaluate_sheet` igual que cualquier otra definición —
    nunca mezclada con la amplitud (`valueId`) ni inferida de ella. Mock
    de `solve_circuits` (prueba el cableado del lado cliente, nunca el
    álgebra fasorial real — eso ya está probado en circuit.rs/lib.rs). */
test("una fuente AC manda su frecuencia como un valor propio del lazo, nunca mezclada con la amplitud", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, unit: "kΩ", defines: "R1" },
    "V2 := 12 V": { value: 12, unit: "V", defines: "V2" },
    "V2_f := 60 Hz": { value: 60, unit: "Hz", defines: "V2_f" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-source").click({ force: true });
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
  await clickRibbonCommand(page, "Agregar fuente AC", "Insertar");
  await inspector(page).getByLabel("Nombre").fill("V2");
  await inspector(page).getByLabel("Valor").fill("12 V");
  await inspector(page).getByLabel("Frecuencia").fill("60 Hz");

  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-ac-source", "b");
  await clickTerminal(page, ".circuit-resistor", "a");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-ac-source", "a");

  await expect(blocks(page).locator(".circuit-result")).toHaveCount(2);

  const requests = await page.evaluate(
    () => (window as unknown as { __solveRequests: SolveReq[] }).__solveRequests,
  );
  const last = requests.at(-1)!;
  const acSource = last.circuits[0].components.find((c) => c.kind === "acSource");
  expect(acSource?.freqValueId).toBeTruthy();
  expect(acSource?.freqValueId).not.toBe(acSource?.valueId);
  const freqBlock = last.blocks.find((b) => b.id === acSource?.freqValueId);
  expect(freqBlock?.source).toBe("V2_f := 60 Hz");
});

/** El bloque muestra la fase (notación "∠", décima-segunda porción)
    cuando el lazo tiene fuente AC — nunca para un lazo DC, donde
    `currentPhaseDeg`/`voltageDropPhaseDeg` vienen `null` (ver mock de
    `solve_circuits` arriba, rama `isAc`). */
test("un lazo con fuente AC muestra la fase de la corriente y de la caída, un lazo DC nunca", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, displayValue: 1, unit: "kΩ", defines: "R1" },
    "V2 := 12 V": { value: 12, displayValue: 12, unit: "V", defines: "V2" },
    "V2_f := 60 Hz": { value: 60, unit: "Hz", defines: "V2_f" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-source").click({ force: true });
  await page.waitForTimeout(600);
  await clickRibbonCommand(page, "Eliminar componente", "Edición");
  await clickRibbonCommand(page, "Agregar fuente AC", "Insertar");
  await inspector(page).getByLabel("Nombre").fill("V2");
  await inspector(page).getByLabel("Valor").fill("12 V");
  await inspector(page).getByLabel("Frecuencia").fill("60 Hz");

  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-ac-source", "b");
  await clickTerminal(page, ".circuit-resistor", "a");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-ac-source", "a");

  await expect(blocks(page).locator(".circuit-result", { hasText: "I = " })).toHaveText(
    "I = 0.012 A ∠ 0°",
  );
  await expect(blocks(page).locator(".circuit-result", { hasText: "V = " })).toHaveText(
    "V = 12 V ∠ 0°",
  );
});

/**
 * Tierra/referencia (M13, décima porción, ADR-0014 §Diseño): a diferencia
 * de las demás piezas, tiene UNA sola terminal (símbolo IEEE 315 de tres
 * barras decrecientes) y ni nombre ni valor propio — no es una cantidad
 * física como R/C/L/V, así que nunca entra a `solve_circuits`
 * (documentSheet.ts simplemente no la agrega a `components`; ya probado al
 * nivel del core en circuit.rs::a_wire_to_a_component_outside_the_list_never_changes_the_solution).
 * Su cable, si lo tiene, SÍ viaja en `wires` — marca el nodo sin romper el
 * chequeo de "cada terminal real tiene grado 2" del lazo.
 */

test("Agregar tierra dibuja un símbolo de una sola terminal, sin nombre ni valor", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar tierra", "Insertar");
  await expect(blocks(page).locator(".circuit-ground")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-ground")).toHaveClass(/circuit-selected/);

  // Solo X/Y — nunca "Nombre"/"Valor" (ground no tiene ninguno de los dos).
  await expect(inspector(page).getByLabel("Nombre")).toHaveCount(0);
  await expect(inspector(page).getByLabel("Valor")).toHaveCount(0);

  // En modo "Cable" existe UNA sola terminal clickeable para la tierra
  // (terminal "a"), nunca una "b" fantasma.
  await clickRibbonCommand(page, "Cable", "Edición");
  const groundId = await blocks(page).locator(".circuit-ground").getAttribute("data-shape-id");
  await expect(
    blocks(page).locator(`[data-component-id="${groundId}"][data-terminal="a"]`),
  ).toHaveCount(1);
  await expect(
    blocks(page).locator(`[data-component-id="${groundId}"][data-terminal="b"]`),
  ).toHaveCount(0);
});

test("una tierra cableada a un lazo válido no cambia la corriente ni se manda al solver, solo su cable", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, unit: "kΩ", defines: "R1" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page); // R1 := 1 kΩ, V1 := 5 V por defecto

  await clickRibbonCommand(page, "Agregar tierra", "Insertar");
  await clickRibbonCommand(page, "Cable", "Edición");
  // La tierra se cablea PRIMERO (mismo nodo que va a unir R1-b/V1-a) y el
  // lazo R1-V1 se cierra con el ÚLTIMO clic — nunca al revés: un clic de
  // más DESPUÉS de cerrar un lazo válido corre contra el solve asíncrono
  // debounced (150ms) de esa misma acción, que reconstruye el SVG entero
  // (`replaceChildren`) y puede dejar `clickTerminal` sin blanco un
  // instante (hallazgo real de esta porción, no del producto: ninguna
  // otra prueba de este archivo clickea una terminal DESPUÉS de cerrar el
  // lazo).
  await clickTerminal(page, ".circuit-ground", "a");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-source", "b");
  await clickTerminal(page, ".circuit-resistor", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(3);

  // I = 5V / 1kΩ = 5 mA, exactamente igual que sin la tierra (porción 2) —
  // dos resultados (fuente + resistencia), nunca uno para la tierra.
  await expect(blocks(page).locator(".circuit-result", { hasText: "I = " })).toHaveText("I = 0.005 A");
  await expect(blocks(page).locator(".circuit-result", { hasText: "V = " })).toHaveText("V = 5 V");
  await expect(blocks(page).locator(".circuit-result")).toHaveCount(2);

  const requests = await page.evaluate(
    () => (window as unknown as { __solveRequests: SolveReq[] }).__solveRequests,
  );
  const last = requests.at(-1)!;
  // I = 5V / 1kΩ = 5 mA, exactamente igual que sin la tierra (porción 2).
  expect(last.circuits[0]).toBeTruthy();
  expect(
    last.circuits[0].components.some((c) => (c.kind as string) === "ground"),
  ).toBe(false);
  expect(last.circuits[0].components).toHaveLength(2);
  expect(last.circuits[0].wires).toHaveLength(3);
});

test("un cuarto componente agregado por botón (segunda fila de la grilla) queda completo dentro del lienzo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  // `nextComponentPosition()` reparte los extras en columnas de 3; el
  // CUARTO extra (R1/V1 por defecto no cuentan) es el primero de la
  // segunda fila (`row = 1`) — el que reveló el recorte contra el borde
  // inferior del viewBox (ver hallazgo del code review de esta porción).
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  // R1 (el resistor por defecto) + los 4 extras agregados arriba.
  const resistors = blocks(page).locator(".circuit-resistor");
  await expect(resistors).toHaveCount(5);

  const canvasBox = (await blocks(page).locator(".circuit-canvas").boundingBox())!;
  const fourthBox = (await resistors.last().boundingBox())!;
  expect(fourthBox.y + fourthBox.height).toBeLessThanOrEqual(canvasBox.y + canvasBox.height + 1);
});

test("agregar un componente le asigna el siguiente nombre libre por tipo, sin colisión (fuente DC y AC comparten V)", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  // R1 y V1 ya existen por defecto (`defaultComponents()`).
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("R2");
  await clickRibbonCommand(page, "Agregar fuente AC", "Insertar");
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("V2");
  await clickRibbonCommand(page, "Agregar capacitor", "Insertar");
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("C1");
  await clickRibbonCommand(page, "Agregar inductor", "Insertar");
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("L1");
});

test("renombrar a mano con un número salteado no se repite: el próximo agregado sigue después del mayor existente", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).locator(".circuit-resistor").click();
  await inspector(page).getByLabel("Nombre").fill("R5");
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await expect(inspector(page).getByLabel("Nombre")).toHaveValue("R6");
});

/**
 * Análisis nodal (M13, décima-quinta porción, ADR-0014): con ramas en
 * paralelo `solve_circuits` ya no da "no soportado" — devuelve una
 * corriente POR componente y ninguna corriente de lazo (`current: null`).
 * El álgebra real (MNA) está probada en circuit/nodal.rs y en el
 * despachador de lib.rs; esta prueba solo cubre el cableado del lado
 * cliente: que la fuente muestre la corriente que ella entrega (no una de
 * lazo inexistente), que cada pasivo muestre su caída Y su propia
 * corriente, y que la región en vivo lo anuncie por componente.
 */
test("un resultado nodal (ramas en paralelo) muestra la corriente de cada componente, no una del lazo", async ({
  page,
}) => {
  await installCircuitSheetMock(page, {
    "R1 := 1 kΩ": { value: 1000, displayValue: 1, unit: "kΩ", defines: "R1" },
    "R2 := 2 kΩ": { value: 2000, displayValue: 2, unit: "kΩ", defines: "R2" },
    "V1 := 5 V": { value: 5, unit: "V", defines: "V1" },
  });
  // Reemplaza solo `solve_circuits` por la forma exacta de un resultado
  // nodal de Rust (5 V sobre 1 kΩ ‖ 2 kΩ).
  await page.addInitScript(() => {
    type Internals = { invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown> };
    const w = window as unknown as { __TAURI_INTERNALS__: Internals; __nodalRequests: number };
    const base = w.__TAURI_INTERNALS__.invoke.bind(w.__TAURI_INTERNALS__);
    w.__nodalRequests = 0;
    w.__TAURI_INTERNALS__.invoke = async (cmd, args) => {
      if (cmd !== "solve_circuits") return base(cmd, args);
      w.__nodalRequests += 1;
      const req = args as {
        circuits: { id: string; components: { id: string; name: string }[] }[];
      };
      const byName: Record<string, [number, number, string, number | null]> = {
        V1: [0.0075, 7.5, "mA", null],
        R1: [0.005, 5, "mA", 5],
        R2: [0.0025, 2.5, "mA", 5],
      };
      return req.circuits.map((c) => ({
        id: c.id,
        current: null,
        currentDisplay: null,
        currentUnit: null,
        currentPhaseDeg: null,
        components: c.components.map((comp) => {
          const [current, shown, unit, drop] = byName[comp.name] ?? [0, 0, "A", null];
          return {
            id: comp.id,
            current,
            currentDisplay: shown,
            currentUnit: unit,
            currentPhaseDeg: null,
            voltageDrop: drop,
            voltageDropDisplay: drop,
            voltageDropUnit: drop === null ? null : "V",
            voltageDropPhaseDeg: null,
          };
        }),
        error: null,
      }));
    };
  });
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await clickRibbonCommand(page, "Agregar resistencia", "Insertar");
  await inspector(page).getByLabel("Valor").fill("2 kΩ");

  await clickRibbonCommand(page, "Cable", "Edición");
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 0);
  await clickTerminal(page, ".circuit-source", "b");
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-resistor", "a", 0);
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-resistor", "b", 1);

  const results = blocks(page).locator(".circuit-result");
  await expect(results.filter({ hasText: "I = 7.5 mA" })).toHaveText("I = 7.5 mA");
  await expect(results.filter({ hasText: "I = 5 mA" })).toHaveText("V = 5 V · I = 5 mA");
  await expect(results.filter({ hasText: "I = 2.5 mA" })).toHaveText("V = 5 V · I = 2.5 mA");
  await expect(blocks(page).locator(".circuit-diagnostic")).toHaveCount(0);
  await expect(blocks(page).locator(".circuit-live-region")).toHaveText(
    /R1: I = 5 mA, V = 5 V.*R2: I = 2.5 mA, V = 5 V/,
  );
  await expect(blocks(page).locator(".circuit-live-region")).toContainText("V1: I = 7.5 mA");
});
