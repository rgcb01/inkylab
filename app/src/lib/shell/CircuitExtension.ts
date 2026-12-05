import { Node, mergeAttributes, type Editor, type NodeViewRendererProps } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { insertBlockAtom } from "./insertBlockAtom";
import { m, i18n } from "../i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";
import {
  circuitComponentId,
  collectDocumentSheet,
  type CircuitRequest,
  type SheetBlock,
} from "./documentSheet";
import { calculationResults, formatResult, formatValue } from "./calculationResults.svelte";
import { circuitSolutions, type CircuitSolution, type FormattedQuantity } from "./circuitSolutions.svelte";

/**
 * Bloque de circuito eléctrico (M13, primera porción — ver
 * docs/adr/0014-electrical-circuits.md): componentes semánticos
 * (resistencia, fuente de tensión DC) con terminales FIJOS (a
 * diferencia de las formas libres de `DiagramExtension.ts`, M12), cable
 * que conecta dos terminales por referencia, y un valor real con unidad
 * que se evalúa como una variable más del documento (`collectDocumentSheet`
 * en `documentSheet.ts`, sin motor de expresiones nuevo). Módulo
 * independiente de `DiagramExtension.ts` a propósito (ADR-0014 §Por qué):
 * el modelo de conectividad (terminales fijos por tipo) es incompatible
 * con el de un conector libre centro-a-centro.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    circuit: {
      insertCircuit: () => ReturnType;
    };
  }
}

export type Rotation = 0 | 90 | 180 | 270;

export type ResistorShape = {
  id: string;
  kind: "resistor";
  x: number;
  y: number;
  rotation: Rotation;
  name: string;
  valueExpr: string;
};

export type SourceShape = {
  id: string;
  kind: "source";
  x: number;
  y: number;
  rotation: Rotation;
  name: string;
  valueExpr: string;
};

export type Terminal = "a" | "b";

/** Cable (segunda porción, ADR-0014 §Diseño): referencia dos terminales
    por `{componentId, terminal}`, nunca coordenadas propias en sus
    extremos — se recalculan en cada render desde la geometría actual del
    componente referenciado (mismo principio que `ConnectorShape` de
    M12). */
export type WireShape = {
  id: string;
  kind: "wire";
  from: { componentId: string; terminal: Terminal };
  to: { componentId: string; terminal: Terminal };
};

export type CircuitComponent = ResistorShape | SourceShape;
export type CircuitShape = CircuitComponent | WireShape;

const VIEW_W = 400;
const VIEW_H = 240;
/** Tamaño del cuerpo de un componente de dos terminales (unidades del
    diagrama): sus terminales están en `(x, y)` y, según la rotación, a
    esta distancia de ahí en línea recta — ver `terminalsOf`. */
const SYMBOL_WIDTH = 100;
const GRID_SIZE = 20;
const snap = (v: number) => Math.round(v / GRID_SIZE) * GRID_SIZE;
/** Radio de enganche a la terminal de otro componente (tercera porción,
    ADR-0014 §Pendiente) — mismo valor que `SNAP_RADIUS` en
    DiagramExtension.ts (M12), por el mismo motivo: alinear con algo que
    ya está en el esquemático es casi siempre más útil que la grilla. */
const SNAP_RADIUS = 12;

/** Formas por defecto al insertar: una resistencia y una fuente ya
    visibles, igual criterio que un diagrama trae un rectángulo y una
    gráfica trae `sin(x)`. */
function defaultComponents(): CircuitComponent[] {
  return [
    { id: newId(), kind: "resistor", x: 60, y: 80, rotation: 0, name: "R1", valueExpr: "1 kΩ" },
    { id: newId(), kind: "source", x: 240, y: 80, rotation: 0, name: "V1", valueExpr: "5 V" },
  ];
}

/** Lee `components` del HTML: JSON inválido o ausente es un circuito
    vacío, nunca un error (mismo criterio que `parseShapes` en
    DiagramExtension.ts). */
function parseComponents(raw: string | null): CircuitShape[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CircuitShape[]) : [];
  } catch {
    return [];
  }
}

const svgNS = "http://www.w3.org/2000/svg";

/** Selección por id del BLOQUE (no de la instancia de `NodeView`), mismo
    motivo que `selectionByDiagram` en DiagramExtension.ts: sobrevive a
    que ProseMirror reconstruya la vista (p. ej. al deshacer). */
const selectionByCircuit = new Map<string, string | null>();

/** Punto del cliente al espacio del `viewBox` del SVG — duplicado a
    propósito de `clientToSvg` en DiagramExtension.ts: son módulos
    independientes (ADR-0014 §Por qué), y es una utilidad pura de 10
    líneas sin estado que compartir. */
function clientToSvg(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const point = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: point.x, y: point.y };
}

/** Los dos terminales FIJOS de un componente de dos terminales, en
    coordenadas absolutas del lienzo, según su posición y rotación
    (ADR-0014 §Diseño). 180°/270° reusan el cálculo de 0°/90°: un
    terminal no tiene un orden con signo, solo importa el PAR de puntos.
    Vectores unitarios exactos por múltiplo de 90° (nunca `Math.cos`/
    `Math.sin` crudos) para no guardar un residuo de coma flotante —
    mismo cuidado que ADR-0011 §Quinta porción. */
export function terminalsOf(shape: CircuitComponent): { a: { x: number; y: number }; b: { x: number; y: number } } {
  const horizontal = shape.rotation === 0 || shape.rotation === 180;
  const p1 = { x: shape.x, y: shape.y };
  const p2 = horizontal
    ? { x: shape.x + SYMBOL_WIDTH, y: shape.y }
    : { x: shape.x, y: shape.y + SYMBOL_WIDTH };
  // Un segmento de dos puntos tiene simetría de 180°: rotar 90° dos veces
  // vuelve a los MISMOS dos puntos absolutos, nunca a una tercera
  // orientación — por eso 180°/270° reusan el par de 0°/90° (sin
  // residuo de coma flotante, revisión final). Pero SÍ hace falta
  // intercambiar qué punto es "a" y cuál "b": para una resistencia
  // (simétrica) no cambia nada visible, pero para la fuente DC la placa
  // larga (+) siempre se dibuja junto a "a" — sin este intercambio, la
  // polaridad quedaría fija sin importar cuánto se rotara (encontrado en
  // revisión final: Rotar parecía no hacer nada cada segunda pulsación).
  const flipped = shape.rotation === 180 || shape.rotation === 270;
  return flipped ? { a: p2, b: p1 } : { a: p1, b: p2 };
}

/** Desplazamiento de cada terminal propia respecto al ancla `(x, y)` de
    un componente con esta rotación — siempre `(0, 0)` o
    `(±SYMBOL_WIDTH, 0)`/`(0, ±SYMBOL_WIDTH)`, nunca depende del propio
    `x`/`y` (solo de la rotación). Reusa la misma regla de
    intercambio a/b que `terminalsOf` para 180°/270°. */
function terminalOffset(rotation: Rotation, terminal: Terminal): { x: number; y: number } {
  const horizontal = rotation === 0 || rotation === 180;
  const flipped = rotation === 180 || rotation === 270;
  const own = horizontal ? { x: SYMBOL_WIDTH, y: 0 } : { x: 0, y: SYMBOL_WIDTH };
  const isOwn = flipped ? terminal === "a" : terminal === "b";
  return isOwn ? own : { x: 0, y: 0 };
}

/** Posición de arrastre ajustada (tercera porción, ADR-0014 §Pendiente):
    si alguna de las DOS terminales que tendría `original` en `(x, y)`
    cae a menos de `SNAP_RADIUS` de una terminal de OTRO componente del
    mismo circuito (nunca un cable, que no tiene terminales propias),
    engancha exacto ahí — gana sobre la grilla dentro de su radio, mismo
    criterio que `snapAnchor` en DiagramExtension.ts (M12). El resultado
    se calcula SIEMPRE como la terminal ajena menos el desplazamiento
    propio (nunca `x + (terminal_ajena - terminal_propia)`, que para una
    `x` con decimales puede no cancelar exacto en punto flotante —
    encontrado en la revisión final de esta porción: un componente
    arrastrado con una posición no entera podía quedar guardado como
    `76.99999999999999` en vez de `77`). Sin ninguna terminal cerca, cae
    a la grilla como antes. */
export function snapComponentPosition(
  original: CircuitComponent,
  x: number,
  y: number,
  shapes: CircuitShape[],
): { x: number; y: number } {
  const mine = terminalsOf({ ...original, x, y });
  let best: { target: { x: number; y: number }; offset: { x: number; y: number } } | undefined;
  let bestDist = SNAP_RADIUS;
  for (const other of shapes) {
    if (other.kind === "wire" || other.id === original.id) continue;
    const target = terminalsOf(other);
    for (const t of [target.a, target.b]) {
      for (const terminal of ["a", "b"] as const) {
        const m = terminal === "a" ? mine.a : mine.b;
        const d = Math.hypot(t.x - m.x, t.y - m.y);
        if (d < bestDist) {
          bestDist = d;
          best = { target: t, offset: terminalOffset(original.rotation, terminal) };
        }
      }
    }
  }
  if (best) return { x: best.target.x - best.offset.x, y: best.target.y - best.offset.y };
  return { x: snap(x), y: snap(y) };
}

/** Mismo formato que `formatResult` (valor redondeado + unidad), pero para
    un resultado ya formateado por `solve_circuits` (Rust) en vez de un
    `CalcResult` del cálculo vivo. */
function formatQuantity(q: FormattedQuantity): string {
  return q.unit ? `${formatValue(q.displayValue)} ${q.unit}` : formatValue(q.displayValue);
}

/** Espera tras el último cambio antes de resolver — mismo valor y mismo
    motivo que `DEBOUNCE_MS` en CalculationExtension.ts/PlotExtension.ts
    (módulos independientes, no comparten la constante). */
const SOLVE_DEBOUNCE_MS = 150;

type ComponentSolutionDto = {
  id: string;
  current: number;
  currentDisplay: number;
  currentUnit: string;
  voltageDrop: number | null;
  voltageDropDisplay: number | null;
  voltageDropUnit: string | null;
};
type CircuitResultDto = {
  id: string;
  current: number | null;
  currentDisplay: number | null;
  currentUnit: string | null;
  components: ComponentSolutionDto[];
  error: string | null;
};

function toSolution(dto: CircuitResultDto): CircuitSolution {
  return {
    id: dto.id,
    current:
      dto.current !== null && dto.currentDisplay !== null && dto.currentUnit !== null
        ? { value: dto.current, displayValue: dto.currentDisplay, unit: dto.currentUnit }
        : undefined,
    components: dto.components.map((c) => ({
      id: c.id,
      current: { value: c.current, displayValue: c.currentDisplay, unit: c.currentUnit },
      voltageDrop:
        c.voltageDrop !== null && c.voltageDropDisplay !== null && c.voltageDropUnit !== null
          ? { value: c.voltageDrop, displayValue: c.voltageDropDisplay, unit: c.voltageDropUnit }
          : undefined,
    })),
    error: dto.error,
  };
}

/** Resuelve (ley de Ohm, caso serie — ADR-0014 §Pendiente) los circuitos
    del lote cuyos cables ya existen: un circuito sin cables todavía no es
    un "intento" de lazo, así que nunca se manda a resolver ni muestra
    diagnóstico (CLAUDE.md: nada de avisos prematuros). */
async function evaluateCircuits(
  blocks: SheetBlock[],
  circuits: CircuitRequest[],
): Promise<CircuitResultDto[]> {
  if (!(typeof window !== "undefined" && isTauri())) {
    return circuits.map((c) => ({
      id: c.id,
      current: null,
      currentDisplay: null,
      currentUnit: null,
      components: [],
      error: m.math.evaluationDesktopOnly,
    }));
  }
  try {
    return await invoke<CircuitResultDto[]>("solve_circuits", { blocks, circuits, locale: i18n.locale });
  } catch (e) {
    const error = String(e);
    return circuits.map((c) => ({
      id: c.id,
      current: null,
      currentDisplay: null,
      currentUnit: null,
      components: [],
      error,
    }));
  }
}

/** Resuelve todos los circuitos del documento cuando cambian sus valores,
    su topología (cables) o el idioma — mismo patrón que `plotPlugin` en
    PlotExtension.ts, guardando en `circuitSolutions` en vez de
    `plotResults`. */
function circuitSolvePlugin(editor: Editor) {
  return new Plugin({
    key: new PluginKey("circuitSolve"),
    view(view) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let lastSent = "";
      let seq = 0;
      const schedule = (delay = SOLVE_DEBOUNCE_MS, force = false) => {
        if (view.isDestroyed) return;
        const { calc, circuits } = collectDocumentSheet(view.state.doc, () => ({}));
        // Solo los circuitos con al menos un cable son un intento real de
        // lazo; el resto se limpia del store (si tenía un resultado
        // anterior y perdió su último cable, no debe quedarse mostrando
        // un diagnóstico/corriente ya obsoletos).
        const wired = circuits.filter((c) => c.wires.length > 0);
        const signature = JSON.stringify({ calc, wired, locale: i18n.locale });
        if (!force && signature === lastSent) return;
        lastSent = signature;
        const mine = ++seq;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          timer = undefined;
          if (view.isDestroyed || mine !== seq) return;
          const pending = wired.length ? evaluateCircuits(calc, wired) : Promise.resolve([]);
          void pending.then((results) => {
            if (mine !== seq || view.isDestroyed) return;
            circuitSolutions.set(editor, results.map(toSolution));
          });
        }, delay);
      };
      schedule(0);
      const offLocale = i18n.onChange(() => schedule(0, true));
      return {
        update(v, prev) {
          if (v.state.doc !== prev.doc) schedule();
        },
        destroy() {
          seq++;
          if (timer) clearTimeout(timer);
          offLocale();
        },
      };
    },
  });
}

function createCircuitNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;
    let shapes = parseComponents(node.attrs.components);
    const getSelected = () => selectionByCircuit.get(node.attrs.id) ?? null;
    const setSelected = (id: string | null) => selectionByCircuit.set(node.attrs.id, id);

    // Modo "Cable" (segunda porción, ADR-0014): ninguno de los dos es un
    // atributo del nodo — efímeros, como `dragging` más abajo. Mismo
    // patrón que `connectMode`/`pendingConnectFrom` de DiagramExtension.ts.
    let wireMode = false;
    let pendingWireFrom: { componentId: string; terminal: Terminal } | null = null;

    const dom = document.createElement("div");
    dom.className = "circuit-block";

    const toolbar = document.createElement("div");
    toolbar.className = "circuit-toolbar";

    const addResistorButton = document.createElement("button");
    addResistorButton.type = "button";
    addResistorButton.className = "circuit-tool-button";
    addResistorButton.textContent = m.circuit.addResistor;

    const addSourceButton = document.createElement("button");
    addSourceButton.type = "button";
    addSourceButton.className = "circuit-tool-button";
    addSourceButton.textContent = m.circuit.addSource;

    const addWireButton = document.createElement("button");
    addWireButton.type = "button";
    addWireButton.className = "circuit-tool-button";
    addWireButton.textContent = m.circuit.addWire;
    addWireButton.setAttribute("aria-pressed", "false");

    const rotateButton = document.createElement("button");
    rotateButton.type = "button";
    rotateButton.className = "circuit-tool-button";
    rotateButton.textContent = m.circuit.rotate;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "circuit-tool-button";
    deleteButton.textContent = m.circuit.delete;

    toolbar.append(addResistorButton, addSourceButton, addWireButton, rotateButton, deleteButton);

    const fields = document.createElement("div");
    fields.className = "circuit-fields";

    const svg = document.createElementNS(svgNS, "svg") as SVGSVGElement;
    svg.setAttribute("class", "circuit-canvas");
    svg.setAttribute("viewBox", `0 0 ${VIEW_W} ${VIEW_H}`);
    // Cuarta porción, ADR-0014 §Pendiente: `role="img"` (usado hasta la
    // porción anterior) prohíbe descendientes enfocables — axe lo marca
    // como "nested-interactive" apenas una forma/cable/terminal se vuelve
    // tabulable. `role="group"` es el correcto para un contenedor con
    // controles reales adentro (cada forma/cable/terminal ya lleva su
    // propio `role="button"`). El texto puramente decorativo (valores,
    // diagnóstico, los trazos visuales del resistor/fuente) se marca
    // `aria-hidden="true"` elemento por elemento más abajo — sigue sin
    // llegar a un lector de pantalla por esa vía, igual que antes.
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", m.circuit.name);

    // Región viva para lectores de pantalla (segunda porción, ADR-0014,
    // revisión final): el texto puramente decorativo (diagnóstico,
    // corriente/caída calculadas) se marca `aria-hidden="true"` (ver
    // arriba) y por eso nunca llega solo por estar en el SVG. Visualmente
    // oculta, nunca vacía sin motivo: se actualiza en cada render con el
    // mismo texto que ve quien sí ve
    // el esquemático.
    const liveRegion = document.createElement("div");
    liveRegion.className = "circuit-live-region";
    liveRegion.setAttribute("role", "status");
    liveRegion.setAttribute("aria-live", "polite");

    dom.append(toolbar, fields, svg, liveRegion);

    const commit = (next: CircuitShape[]) => {
      shapes = next;
      const pos = getPos();
      if (typeof pos !== "number") return;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          components: JSON.stringify(next),
        }),
      );
    };

    const selectedShape = () => shapes.find((s) => s.id === getSelected()) ?? null;

    function textField(label: string, value: string, onChange: (value: string) => void): HTMLElement {
      const wrap = document.createElement("label");
      wrap.className = "circuit-field";
      const span = document.createElement("span");
      span.className = "circuit-field-label";
      span.textContent = label;
      const input = document.createElement("input");
      input.type = "text";
      input.className = "circuit-field-input";
      input.setAttribute("aria-label", label);
      input.value = value;
      input.addEventListener("input", () => onChange(input.value));
      wrap.append(span, input);
      return wrap;
    }

    function numberField(label: string, value: number, onChange: (value: number) => void): HTMLElement {
      const wrap = document.createElement("label");
      wrap.className = "circuit-field";
      const span = document.createElement("span");
      span.className = "circuit-field-label";
      span.textContent = label;
      const input = document.createElement("input");
      input.type = "number";
      input.className = "circuit-field-input";
      input.setAttribute("aria-label", label);
      input.value = String(value);
      input.addEventListener("input", () => {
        const v = Number(input.value);
        if (Number.isFinite(v)) onChange(v);
      });
      wrap.append(span, input);
      return wrap;
    }

    /** Qué selección tiene armados los campos ahora mismo — `undefined`
        antes del primer render (nunca coincide con nada, así que el
        primer `renderFields()` siempre construye). Evita reconstruir el
        DOM de los campos en cada tecla: `replace()` llama a `commit()`,
        que dispara `update()` → `render()` → `renderFields()` por cada
        evento `input` — reconstruir siempre (`fields.replaceChildren()`
        incondicional) destruye el `<input>` que el usuario está
        escribiendo y le hace perder el foco a la primera tecla
        (encontrado en la revisión final de esta porción: con
        `locator.fill()`, que pone el valor entero de una vez, las
        pruebas nunca lo notaron). */
    let fieldsForSelection: string | null | undefined;

    function renderFields() {
      const shape = selectedShape();
      // Nunca un botón que no hace nada (CLAUDE.md: "nada de funcionalidad
      // decorativa o botones falsos") — mismo criterio que
      // `deleteButton.disabled` en DiagramExtension.ts, extendido aquí a
      // "Rotar" (que además no aplica a un cable, sin rotación propia).
      deleteButton.disabled = !shape;
      rotateButton.disabled = !shape || shape.kind === "wire";
      const key = !shape ? null : shape.id;
      if (key === fieldsForSelection) {
        // Misma selección que ya tiene sus campos armados: solo refrescar
        // los que NO tienen el foco (p. ej. X/Y tras un arrastre), para
        // que escribir en Nombre/Valor nunca se interrumpa a sí mismo.
        if (shape && shape.kind !== "wire") {
          const inputs = fields.querySelectorAll<HTMLInputElement>(".circuit-field-input");
          const [xInput, yInput, nameInput, valueInput] = inputs;
          if (document.activeElement !== xInput) xInput.value = String(shape.x);
          if (document.activeElement !== yInput) yInput.value = String(shape.y);
          if (document.activeElement !== nameInput) nameInput.value = shape.name;
          if (document.activeElement !== valueInput) valueInput.value = shape.valueExpr;
        }
        return;
      }
      fieldsForSelection = key;
      fields.replaceChildren();
      if (!shape) {
        const hint = document.createElement("span");
        hint.className = "circuit-no-selection";
        hint.textContent = m.circuit.noSelection;
        fields.append(hint);
        return;
      }
      if (shape.kind === "wire") {
        const info = document.createElement("span");
        info.className = "circuit-no-selection";
        info.textContent = m.circuit.wireSelected;
        fields.append(info);
        return;
      }
      const replace = (patch: Partial<CircuitComponent>) =>
        commit(shapes.map((s) => (s.id === shape.id ? ({ ...s, ...patch } as CircuitShape) : s)));
      fields.append(
        numberField(m.circuit.x, shape.x, (x) => replace({ x })),
        numberField(m.circuit.y, shape.y, (y) => replace({ y })),
        textField(m.circuit.fieldName, shape.name, (name) => replace({ name })),
        textField(m.circuit.fieldValue, shape.valueExpr, (valueExpr) => replace({ valueExpr })),
      );
    }

    /** Camino en zigzag de una resistencia (ANSI, ya decidido en
        docs/SCIENTIFIC_VISUAL_LANGUAGE.md): 6 picos entre los dos
        tercios centrales del cuerpo, tramos rectos en los extremos para
        que el terminal quede libre de picos. */
    function resistorPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      // Perpendicular unitario.
      const px = -uy;
      const py = ux;
      const zigLen = len * 0.6;
      const leadLen = (len - zigLen) / 2;
      const amp = 10;
      const peaks = 6;
      const start = { x: a.x + ux * leadLen, y: a.y + uy * leadLen };
      let d = `M ${a.x} ${a.y} L ${start.x} ${start.y}`;
      for (let i = 1; i <= peaks; i++) {
        const t = leadLen + (zigLen * i) / (peaks + 1);
        const sign = i % 2 === 1 ? 1 : -1;
        const px2 = a.x + ux * t + px * amp * sign;
        const py2 = a.y + uy * t + py * amp * sign;
        d += ` L ${px2} ${py2}`;
      }
      const end = { x: a.x + ux * (leadLen + zigLen), y: a.y + uy * (leadLen + zigLen) };
      d += ` L ${end.x} ${end.y} L ${b.x} ${b.y}`;
      return d;
    }

    /** Etiqueta con el nombre y el valor evaluado de un componente
        (tercera porción, ADR-0014 §Diseño): el valor es una variable
        real del documento (`name := valueExpr`, inyectada por
        `collectDocumentSheet` — ver documentSheet.ts), evaluada por el
        mismo `evaluate_sheet` que cualquier bloque de cálculo. Sin
        resultado todavía (primera evaluación en vuelo) no dibuja nada;
        con un error, lo muestra en vez del valor — nunca rompe el
        render del esquemático (mismo criterio que un bloque de cálculo
        normal con un error). */
    function renderValueLabel(
      shape: CircuitComponent,
      a: { x: number; y: number },
      b: { x: number; y: number },
    ) {
      if (!shape.name) return;
      const r = calculationResults.get(editor, circuitComponentId(node.attrs.id, shape.id));
      if (!r) return;
      const text = document.createElementNS(svgNS, "text");
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const vertical = shape.rotation === 90 || shape.rotation === 270;
      text.setAttribute("x", String(mid.x + (vertical ? 10 : 0)));
      text.setAttribute("y", String(mid.y - (vertical ? 0 : 14)));
      text.setAttribute("class", r.error ? "circuit-value circuit-value-error" : "circuit-value");
      text.setAttribute("aria-hidden", "true");
      text.textContent = r.error ?? `${shape.name} = ${formatResult(r)}`;
      svg.appendChild(text);

      // Resultado de la resolución del lazo (segunda porción, ADR-0014
      // §Pendiente): corriente total bajo la fuente, caída de tensión
      // bajo cada resistencia — una segunda línea, nunca reemplaza la
      // etiqueta de valor de arriba (esa sigue siendo la DEFINICIÓN del
      // componente, esta es un RESULTADO calculado a partir de ella).
      const solution = circuitSolutions.get(editor, node.attrs.id);
      if (!solution || solution.error) return;
      const extra =
        shape.kind === "source"
          ? solution.current && `I = ${formatQuantity(solution.current)}`
          : (() => {
              const drop = solution.components.find((c) => c.id === shape.id)?.voltageDrop;
              return drop && `V = ${formatQuantity(drop)}`;
            })();
      if (!extra) return;
      const extraText = document.createElementNS(svgNS, "text");
      extraText.setAttribute("x", text.getAttribute("x")!);
      extraText.setAttribute("y", String(Number(text.getAttribute("y")) + (vertical ? 14 : 16)));
      extraText.setAttribute("class", "circuit-result");
      extraText.setAttribute("aria-hidden", "true");
      extraText.textContent = extra;
      svg.appendChild(extraText);
    }

    /** Nombre accesible de una forma (cuarta porción, ADR-0014
        §Pendiente: accesibilidad por teclado) — usado como `aria-label`
        de su blanco de foco/clic y, para una terminal, como parte del
        label de ESA terminal (ver Tarea 2). El de un cable nunca es el
        literal "Cable" a secas: colisionaría con el nombre accesible del
        botón "Cable" (el interruptor de modo) ya existente. Resuelve sus
        extremos contra `shapes` igual que `terminalPoint` — nunca una
        referencia a un id que ya no exista. */
    function shapeAriaLabel(shape: CircuitComponent | WireShape): string {
      if (shape.kind !== "wire") {
        // Índice ordinal (revisión final, cuarta porción): posición de
        // ESTE componente entre los de su mismo tipo, 1-based — solo se
        // usa cuando no tiene nombre propio (ver i18n/es.ts).
        const index = shapes.filter((s): s is CircuitComponent => s.kind === shape.kind).indexOf(shape) + 1;
        return shape.kind === "resistor"
          ? m.circuit.resistorLabel(shape.name, index)
          : m.circuit.sourceLabel(shape.name, index);
      }
      const owner = (ref: { componentId: string }) =>
        shapes.find((s): s is CircuitComponent => s.id === ref.componentId && s.kind !== "wire");
      const from = owner(shape.from);
      const to = owner(shape.to);
      return m.circuit.wireAriaLabel(
        from ? shapeAriaLabel(from) : "?",
        shape.from.terminal,
        to ? shapeAriaLabel(to) : "?",
        shape.to.terminal,
      );
    }

    function renderShapes() {
      // Foco antes de reconstruir (cuarta porción): `replaceChildren()`
      // destruye cualquier elemento enfocado — sin esto, tabular hasta
      // una forma la seleccionaría y en el mismo instante le robaría el
      // foco a <body>. Se deriva de `document.activeElement`, nunca de un
      // estado nuevo fuera del DOM: válido sea cual sea el motivo del
      // render (selección propia, u otra cosa ajena al foco). Acotado a
      // ESTE `svg` (revisión final, hallazgo Importante de la revisión
      // fresca): dos circuitos distintos pueden tener componentes con el
      // mismo id (copiar y pegar un bloque entero duplica su JSON
      // `components` tal cual — `uniqueIdPlugin` solo regenera el id del
      // BLOQUE, nunca los de sus formas) — sin acotar, el render de OTRO
      // circuito (disparado por una evaluación que no tiene nada que ver
      // con el foco actual) podía encontrar ese mismo id en su propio
      // `svg` y robarle el foco al circuito donde de verdad estaba.
      const activeBefore = svg.contains(document.activeElement) ? document.activeElement : null;
      const focusedShapeId =
        activeBefore?.closest?.("[data-shape-id][tabindex]")?.getAttribute("data-shape-id") ?? null;
      const focusedTerminalEl = activeBefore?.closest?.("[data-terminal]") ?? null;
      const focusedTerminalKey = focusedTerminalEl
        ? {
            componentId: focusedTerminalEl.getAttribute("data-component-id"),
            terminal: focusedTerminalEl.getAttribute("data-terminal"),
          }
        : null;

      svg.replaceChildren();
      const currentSelection = getSelected();

      // Diagnóstico de la resolución del lazo (segunda porción, ADR-0014
      // §Pendiente): un único texto fijo, siempre que haya un error —
      // nunca junto a un componente en particular, porque el problema es
      // de la TOPOLOGÍA del circuito entero, no de uno solo.
      const solution = circuitSolutions.get(editor, node.attrs.id);
      if (solution?.error) {
        const text = document.createElementNS(svgNS, "text");
        text.setAttribute("x", "10");
        text.setAttribute("y", "16");
        text.setAttribute("class", "circuit-diagnostic");
        text.setAttribute("aria-hidden", "true");
        text.textContent = solution.error;
        svg.appendChild(text);
        liveRegion.textContent = solution.error;
      } else if (solution?.current) {
        const drops = solution.components
          .filter((c): c is typeof c & { voltageDrop: FormattedQuantity } => !!c.voltageDrop)
          .map((c) => {
            const owner = shapes.find(
              (s): s is CircuitComponent => s.id === c.id && s.kind !== "wire",
            );
            const label = owner?.name || c.id;
            return `${label}: V = ${formatQuantity(c.voltageDrop)}`;
          })
          .join("; ");
        liveRegion.textContent = `I = ${formatQuantity(solution.current)}${drops ? `; ${drops}` : ""}`;
      } else {
        liveRegion.textContent = "";
      }

      for (const shape of shapes) {
        if (shape.kind === "wire") continue;
        const selected = shape.id === currentSelection;
        const { a, b } = terminalsOf(shape);
        const extraClass = selected ? " circuit-selected" : "";

        // Área de clic invisible más ancha que el trazo real, mismo
        // motivo que `diagram-shape-hitarea` en DiagramExtension.ts.
        const hit = document.createElementNS(svgNS, "line");
        hit.setAttribute("x1", String(a.x));
        hit.setAttribute("y1", String(a.y));
        hit.setAttribute("x2", String(b.x));
        hit.setAttribute("y2", String(b.y));
        hit.setAttribute("class", "circuit-shape-hitarea");
        hit.setAttribute("data-shape-id", shape.id);
        hit.tabIndex = 0;
        hit.setAttribute("role", "button");
        hit.setAttribute("aria-label", shapeAriaLabel(shape));
        svg.appendChild(hit);

        if (shape.kind === "resistor") {
          const el = document.createElementNS(svgNS, "path");
          el.setAttribute("d", resistorPath(a, b));
          el.setAttribute("class", `circuit-resistor${extraClass}`);
          el.setAttribute("data-shape-id", shape.id);
          el.setAttribute("fill", "none");
          el.setAttribute("aria-hidden", "true");
          svg.appendChild(el);
        } else {
          // Fuente de tensión DC: dos trazos paralelos de distinto largo
          // (+ más largo, − más corto), perpendiculares a la línea entre
          // terminales, en su punto medio.
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          const px = -uy;
          const py = ux;
          const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          const gap = 6;
          const longHalf = 14;
          const shortHalf = 7;
          const p1 = { x: mid.x - ux * gap, y: mid.y - uy * gap };
          const p2 = { x: mid.x + ux * gap, y: mid.y + uy * gap };
          const group = document.createElementNS(svgNS, "g");
          group.setAttribute("class", `circuit-source${extraClass}`);
          group.setAttribute("data-shape-id", shape.id);
          group.setAttribute("aria-hidden", "true");
          const lead1 = document.createElementNS(svgNS, "line");
          lead1.setAttribute("x1", String(a.x));
          lead1.setAttribute("y1", String(a.y));
          lead1.setAttribute("x2", String(p1.x));
          lead1.setAttribute("y2", String(p1.y));
          const plate1 = document.createElementNS(svgNS, "line");
          plate1.setAttribute("x1", String(p1.x - px * longHalf));
          plate1.setAttribute("y1", String(p1.y - py * longHalf));
          plate1.setAttribute("x2", String(p1.x + px * longHalf));
          plate1.setAttribute("y2", String(p1.y + py * longHalf));
          const plate2 = document.createElementNS(svgNS, "line");
          plate2.setAttribute("x1", String(p2.x - px * shortHalf));
          plate2.setAttribute("y1", String(p2.y - py * shortHalf));
          plate2.setAttribute("x2", String(p2.x + px * shortHalf));
          plate2.setAttribute("y2", String(p2.y + py * shortHalf));
          const lead2 = document.createElementNS(svgNS, "line");
          lead2.setAttribute("x1", String(p2.x));
          lead2.setAttribute("y1", String(p2.y));
          lead2.setAttribute("x2", String(b.x));
          lead2.setAttribute("y2", String(b.y));
          group.append(lead1, plate1, plate2, lead2);
          svg.appendChild(group);
        }

        renderValueLabel(shape, a, b);
      }

      // Cables (segunda porción, ADR-0014 §Diseño): cada uno resuelve sus
      // dos puntos EN CADA RENDER desde la geometría actual del
      // componente referenciado — nunca guarda una coordenada propia.
      // Defensivo: si el componente referenciado ya no existe, no dibuja
      // nada (mismo criterio que un conector de M12 sin forma válida).
      for (const shape of shapes) {
        if (shape.kind !== "wire") continue;
        const from = terminalPoint(shape.from);
        const to = terminalPoint(shape.to);
        if (!from || !to) continue;
        const selected = shape.id === currentSelection;
        const el = document.createElementNS(svgNS, "line");
        el.setAttribute("x1", String(from.x));
        el.setAttribute("y1", String(from.y));
        el.setAttribute("x2", String(to.x));
        el.setAttribute("y2", String(to.y));
        el.setAttribute("class", selected ? "circuit-wire circuit-selected" : "circuit-wire");
        el.setAttribute("data-shape-id", shape.id);
        el.tabIndex = 0;
        el.setAttribute("role", "button");
        el.setAttribute("aria-label", shapeAriaLabel(shape));
        svg.appendChild(el);
      }

      // Terminales (segunda porción): manijas de enganche visibles SOLO
      // con el modo "Cable" activo, en un pase final (mismo motivo que
      // las manijas de M12 — por encima de todo para que el clic nunca
      // quede tapado). Fuera de ese modo no hace falta que existan en el
      // DOM: un clic en un componente selecciona/arrastra como siempre.
      if (wireMode) {
        // Dos terminales enganchadas entre sí (tercera porción) caen
        // EXACTO en el mismo punto: sin este resguardo, la manija
        // dibujada después taparía del todo a la primera y esa terminal
        // quedaría imposible de clickear para cablearla — justo lo
        // contrario de lo que el enganche quiere facilitar (revisión
        // final de esta porción). Nunca cambia dónde resuelve el cable
        // (`terminalPoint`/`terminalsOf`, geometría real): es solo la
        // posición de la manija, para que las dos sigan siendo blanco de
        // clic por separado.
        const drawnAt: { x: number; y: number }[] = [];
        for (const shape of shapes) {
          if (shape.kind === "wire") continue;
          const { a, b } = terminalsOf(shape);
          for (const [terminal, point] of [
            ["a", a],
            ["b", b],
          ] as const) {
            const overlap = drawnAt.some((p) => Math.hypot(p.x - point.x, p.y - point.y) < 1);
            // 10 unidades de separación: el radio PINTADO de una manija es
            // 5 (el `r` del círculo) más la mitad de su `stroke-width`
            // (1.5), ~5.75 — un nudge de solo 4 (revisión final: primer
            // intento) deja el centro de cada una todavía DENTRO del
            // círculo de la otra, así que un clic en cualquiera de los
            // dos centros resolvía siempre a la misma (la de encima,
            // según orden de pintado) y la de abajo seguía sin poder
            // cablearse. 10 excede el doble del radio pintado: ninguna
            // tapa a la otra ni siquiera parcialmente.
            const cx = overlap ? point.x + 10 : point.x;
            const cy = overlap ? point.y + 10 : point.y;
            drawnAt.push({ x: cx, y: cy });
            const isPending =
              pendingWireFrom?.componentId === shape.id && pendingWireFrom.terminal === terminal;
            const el = document.createElementNS(svgNS, "circle");
            el.setAttribute("cx", String(cx));
            el.setAttribute("cy", String(cy));
            el.setAttribute("r", "5");
            el.setAttribute(
              "class",
              isPending ? "circuit-terminal circuit-terminal-pending" : "circuit-terminal",
            );
            el.setAttribute("data-component-id", shape.id);
            el.setAttribute("data-terminal", terminal);
            el.tabIndex = 0;
            el.setAttribute("role", "button");
            el.setAttribute("aria-label", m.circuit.terminalLabel(shapeAriaLabel(shape), terminal));
            svg.appendChild(el);
          }
        }
      }

      // Restaurar el foco (cuarta porción) — SIEMPRE al final, sea cual
      // sea el motivo de este render: si lo que estaba enfocado era una
      // forma o una terminal, su nuevo elemento (recién reconstruido)
      // recupera el foco. Si el foco estaba en otro lado (p. ej. un botón
      // de la barra), no hay nada que matchear aquí y se lo deja intacto.
      if (focusedTerminalKey) {
        svg
          .querySelector<SVGElement>(
            `[data-component-id="${focusedTerminalKey.componentId}"][data-terminal="${focusedTerminalKey.terminal}"]`,
          )
          ?.focus();
      } else if (focusedShapeId) {
        svg.querySelector<SVGElement>(`[data-shape-id="${focusedShapeId}"][tabindex]`)?.focus();
      }
    }

    /** Punto absoluto de un extremo de cable (`{componentId, terminal}`),
        resuelto contra la geometría ACTUAL del componente referenciado —
        `undefined` si ese componente ya no existe (borrado). */
    function terminalPoint(ref: {
      componentId: string;
      terminal: Terminal;
    }): { x: number; y: number } | undefined {
      const component = shapes.find(
        (s): s is CircuitComponent => s.id === ref.componentId && s.kind !== "wire",
      );
      if (!component) return undefined;
      const { a, b } = terminalsOf(component);
      return ref.terminal === "a" ? a : b;
    }

    const render = () => {
      renderShapes();
      renderFields();
    };
    render();
    // Redibuja cuando llega una evaluación nueva del documento (incluida
    // la de los valores de este mismo circuito) — mismo patrón que
    // CalculationExtension.ts/mathNodeView.ts.
    const unsubscribeResults = calculationResults.subscribe(editor, renderShapes);
    // Redibuja también cuando llega una resolución nueva del circuito
    // (corriente del lazo, caída de cada resistencia, o un diagnóstico) —
    // segunda porción, ADR-0014 §Pendiente.
    const unsubscribeSolutions = circuitSolutions.subscribe(editor, renderShapes);

    let dragging:
      | {
          id: string;
          start: { x: number; y: number };
          original: CircuitComponent;
        }
      | undefined;

    function draggedShape(original: CircuitComponent, dx: number, dy: number): CircuitComponent {
      const snapped = snapComponentPosition(original, original.x + dx, original.y + dy, shapes);
      return { ...original, x: snapped.x, y: snapped.y };
    }

    /** Vista previa LOCAL del arrastre (sin tocar el documento todavía):
        reemplaza `shapes` un instante para reusar `renderShapes()` tal
        cual, y lo restaura enseguida — recién al soltar el mouse
        (`onMouseUp`) se confirma con `commit`, mismo principio que
        DiagramExtension.ts (un solo paso de deshacer por arrastre). */
    function previewDrag(moved: CircuitComponent) {
      const original = shapes;
      shapes = shapes.map((s) => (s.id === moved.id ? moved : s));
      renderShapes();
      shapes = original;
    }

    const onMouseMove = (event: MouseEvent) => {
      if (!dragging) return;
      const point = clientToSvg(svg, event.clientX, event.clientY);
      const dx = point.x - dragging.start.x;
      const dy = point.y - dragging.start.y;
      const moved = dx === 0 && dy === 0 ? dragging.original : draggedShape(dragging.original, dx, dy);
      previewDrag(moved);
    };

    const onMouseUp = (event: MouseEvent) => {
      if (!dragging) return;
      const point = clientToSvg(svg, event.clientX, event.clientY);
      const dx = point.x - dragging.start.x;
      const dy = point.y - dragging.start.y;
      const moved = dx === 0 && dy === 0 ? dragging.original : draggedShape(dragging.original, dx, dy);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      dragging = undefined;
      commit(shapes.map((s) => (s.id === moved.id ? moved : s)));
      renderFields();
    };

    /** Segundo clic del modo "Cable" sobre un terminal DISTINTO del
        pendiente crea el `WireShape`; sobre el MISMO cancela el origen
        sin crear nada (mismo criterio que M12 con una forma consigo
        misma). Nunca sale del modo "Cable" solo — el usuario decide
        cuándo terminar, igual que "Conectar" en DiagramExtension.ts. */
    function handleTerminalClick(componentId: string, terminal: Terminal) {
      if (!pendingWireFrom) {
        pendingWireFrom = { componentId, terminal };
        renderShapes();
        return;
      }
      const isSame =
        pendingWireFrom.componentId === componentId && pendingWireFrom.terminal === terminal;
      // Segunda línea de defensa (además de limpiar `pendingWireFrom` al
      // borrar su componente, arriba): nunca confirmar un cable cuyo
      // origen ya no exista, sin importar por qué camino haya quedado
      // obsoleto.
      const originStillExists = shapes.some((s) => s.id === pendingWireFrom!.componentId);
      if (!isSame && originStillExists) {
        commit([
          ...shapes,
          { id: newId(), kind: "wire", from: pendingWireFrom, to: { componentId, terminal } },
        ]);
      }
      pendingWireFrom = null;
      render();
    }

    svg.addEventListener("mousedown", (event) => {
      // Revisión final, cuarta porción (hallazgo Crítico de la revisión
      // fresca): un clic de mouse SIEMPRE tiene prioridad sobre un foco de
      // teclado que haya quedado de antes. El cambio de foco por defecto
      // de un mousedown corre DESPUÉS de este listener — sin este blur,
      // `renderShapes()` (llamada más abajo por `setSelected`) todavía
      // capturaba ese foco viejo como si siguiera vigente y lo restauraba
      // al final, lo que disparaba `focusin` de nuevo y revertía la
      // selección que el mouse acababa de elegir (o impedía deseleccionar
      // al clicar una zona vacía: el `focusin` de la restauración volvía
      // a seleccionar la forma vieja).
      if (svg.contains(document.activeElement)) {
        (document.activeElement as HTMLElement).blur();
      }
      const terminalTarget = (event.target as Element).closest("[data-terminal]");
      if (wireMode && terminalTarget) {
        event.preventDefault();
        handleTerminalClick(
          terminalTarget.getAttribute("data-component-id")!,
          terminalTarget.getAttribute("data-terminal") as Terminal,
        );
        return;
      }
      const target = (event.target as Element).closest("[data-shape-id]");
      const id = target?.getAttribute("data-shape-id") ?? null;
      setSelected(id);
      renderFields();
      renderShapes();
      if (!id) return;
      const shape = shapes.find((s) => s.id === id);
      if (!shape || shape.kind === "wire") return;
      event.preventDefault();
      dragging = {
        id,
        start: clientToSvg(svg, event.clientX, event.clientY),
        original: { ...shape },
      };
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    });

    // Cuarta porción, ADR-0014 §Pendiente: tabular hasta una forma la
    // selecciona, igual que un mousedown sin arrastre — nunca inicia un
    // arrastre (no hay gesto de teclado equivalente a mover el mouse). La
    // guarda `id === getSelected()` es lo que evita una recursión
    // infinita: `renderShapes()` vuelve a enfocar este mismo elemento al
    // reconstruirlo (ver más arriba), lo que dispara este mismo
    // `focusin` de nuevo — la segunda vuelta ya no tiene nada que hacer.
    svg.addEventListener("focusin", (event) => {
      const target = (event.target as Element).closest("[data-shape-id][tabindex]");
      const id = target?.getAttribute("data-shape-id") ?? null;
      if (!id || id === getSelected()) return;
      setSelected(id);
      renderFields();
      renderShapes();
    });

    // Cuarta porción: Enter/Espacio sobre una terminal enfocada equivale
    // a su clic — misma función que ya usa el mouse, cero lógica nueva.
    svg.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const terminalTarget = (event.target as Element).closest("[data-terminal]");
      if (!terminalTarget) return;
      event.preventDefault();
      handleTerminalClick(
        terminalTarget.getAttribute("data-component-id")!,
        terminalTarget.getAttribute("data-terminal") as Terminal,
      );
    });

    addWireButton.addEventListener("click", () => {
      wireMode = !wireMode;
      pendingWireFrom = null;
      addWireButton.setAttribute("aria-pressed", String(wireMode));
      addWireButton.classList.toggle("circuit-tool-button-active", wireMode);
      renderShapes();
    });

    rotateButton.addEventListener("click", () => {
      const shape = selectedShape();
      if (!shape || shape.kind === "wire") return;
      const next: Rotation = ((shape.rotation + 90) % 360) as Rotation;
      commit(shapes.map((s) => (s.id === shape.id ? { ...s, rotation: next } : s)));
      render();
    });

    deleteButton.addEventListener("click", () => {
      const selected = getSelected();
      if (!selected) return;
      // Cascada (mismo criterio que M12 §Cuarta porción con conectores):
      // borrar un componente borra también cualquier cable que lo
      // referencie, en la MISMA transacción — nunca una referencia a un
      // id que ya no existe.
      const remaining = shapes.filter(
        (s) =>
          s.id !== selected &&
          !(s.kind === "wire" && (s.from.componentId === selected || s.to.componentId === selected)),
      );
      commit(remaining);
      setSelected(null);
      // Si el componente borrado era el origen pendiente de un cable (modo
      // "Cable" activo, un terminal ya marcado), ese origen deja de
      // existir — sin esto, el próximo clic en OTRO terminal confirmaría
      // un WireShape apuntando a un id ya borrado (encontrado en revisión
      // final; mismo motivo que DiagramExtension.ts limpia
      // pendingConnectFrom al borrar su forma de origen).
      if (pendingWireFrom?.componentId === selected) pendingWireFrom = null;
      render();
      // Revisión final, cuarta porción (hallazgo Importante de la
      // revisión fresca): sin esto, un usuario 100% teclado que borra con
      // Enter (en vez de clic, que deja el foco en el propio botón)
      // perdía su posición — "Eliminar componente" se deshabilita al
      // quedar sin selección y el navegador devuelve el foco a <body>.
      // Prioriza la siguiente forma enfocable (más útil: seguir editando
      // el esquemático), y si ya no queda ninguna, el primer botón de la
      // barra (siempre habilitado).
      (svg.querySelector<SVGElement>("[tabindex]") ?? addResistorButton).focus();
    });

    addResistorButton.addEventListener("click", () => {
      const offset = shapes.length * 20;
      const id = newId();
      commit([
        ...shapes,
        { id, kind: "resistor", x: 60 + offset, y: 60 + offset, rotation: 0, name: "", valueExpr: "" },
      ]);
      setSelected(id);
      render();
    });
    addSourceButton.addEventListener("click", () => {
      const offset = shapes.length * 20;
      const id = newId();
      commit([
        ...shapes,
        { id, kind: "source", x: 60 + offset, y: 60 + offset, rotation: 0, name: "", valueExpr: "" },
      ]);
      setSelected(id);
      render();
    });

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        shapes = parseComponents(node.attrs.components);
        const selected = getSelected();
        if (selected && !shapes.some((s) => s.id === selected)) setSelected(null);
        if (pendingWireFrom && !shapes.some((s) => s.id === pendingWireFrom!.componentId)) {
          pendingWireFrom = null;
        }
        render();
        return true;
      },
      destroy() {
        unsubscribeResults();
        unsubscribeSolutions();
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      },
      stopEvent: () => true,
    };
  };
}

export const Circuit = Node.create({
  name: "circuit",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: idAttribute("circuit-id"),
      components: {
        default: "[]",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-components") ?? "[]",
        renderHTML: (attributes: { components: string }) => ({ "data-components": attributes.components }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-circuit]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-circuit": "" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      insertCircuit: () => (props) =>
        insertBlockAtom(this.name, {
          components: JSON.stringify(defaultComponents()),
          id: newId(),
        })(props),
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name), circuitSolvePlugin(this.editor)];
  },

  addNodeView() {
    return createCircuitNodeView();
  },
});
