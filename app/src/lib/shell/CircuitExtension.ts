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
import { activeEditorState } from "./activeEditorState.svelte";
import {
  registerCircuitHandle,
  unregisterCircuitHandle,
  markPendingCircuitActivation,
  consumePendingCircuitActivation,
  type CircuitHandle,
  type CircuitComponentKind,
} from "./circuitContext.svelte";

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
  freqExpr: string;
};

export type SourceShape = {
  id: string;
  kind: "source";
  x: number;
  y: number;
  rotation: Rotation;
  name: string;
  valueExpr: string;
  freqExpr: string;
};

/** Capacitor (M13, sexta porción, ADR-0014 §Diseño): mismo modelo de dos
    terminales fijas que una resistencia — pasivo, sin polaridad fija en
    el símbolo (dos placas de igual largo, a diferencia de la fuente DC).
    Deliberadamente sin resolución en `solve_circuits` todavía: un lazo
    con capacitor es un diagnóstico explícito, nunca un número de Ohm
    silenciosamente incorrecto (ADR-0014 §Pendiente, scientific-computing). */
export type CapacitorShape = {
  id: string;
  kind: "capacitor";
  x: number;
  y: number;
  rotation: Rotation;
  name: string;
  valueExpr: string;
  freqExpr: string;
};

/** Inductor (M13, séptima porción, ADR-0014 §Diseño): mismo modelo de dos
    terminales fijas que resistencia/capacitor — pasivo, símbolo de bobina
    (ANSI, mismo sistema que el zigzag de la resistencia). Igual que el
    capacitor, deliberadamente sin resolución en `solve_circuits`: un lazo
    con inductor es un diagnóstico explícito, nunca un número de Ohm
    silenciosamente incorrecto. */
export type InductorShape = {
  id: string;
  kind: "inductor";
  x: number;
  y: number;
  rotation: Rotation;
  name: string;
  valueExpr: string;
  freqExpr: string;
};

/** Fuente de tensión AC (M13, octava porción, ADR-0014 §Diseño): mismo
    modelo de dos terminales fijas que la fuente DC — símbolo círculo +
    onda senoidal (IEEE 315 / ANSI Y32.2, idéntico al IEC para esta
    forma en particular). `valueExpr` es la amplitud (igual que la fuente
    DC); `freqExpr` (décima-segunda porción, ADR-0014 §Pendiente) es un
    segundo valor propio — la frecuencia, en Hz — sin el cual
    `solve_series_ac` (Rust) no tiene con qué construir la reactancia de
    un capacitor/inductor en el lazo. Ambos se evalúan como definiciones
    independientes del documento (`documentSheet.ts`), nunca una
    convención implícita dentro de un solo campo de texto. */
export type AcSourceShape = {
  id: string;
  kind: "acSource";
  x: number;
  y: number;
  rotation: Rotation;
  name: string;
  valueExpr: string;
  freqExpr: string;
};

/** Tierra/referencia (M13, décima porción, ADR-0014 §Diseño): UNA sola
    terminal (en `(x, y)`, símbolo IEEE 315 de tres barras decrecientes
    dibujado hacia donde apunte `rotation`) — a diferencia de toda otra
    pieza, no es una cantidad física, nunca lleva nombre ni valor propio y
    por eso nunca entra a `solve_circuits` (ver documentSheet.ts: su `kind`
    deliberadamente no está en la lista de kinds que arma `components`).
    Mantiene `name`/`valueExpr` igual que las demás para no forzar un caso
    especial en `addComponent` ni en el tipo `CircuitComponent` en general:
    siempre vacíos, nunca mostrados ni evaluados (ver `PropertiesInspector.svelte`,
    `renderValueLabel`, y el propio filtro de documentSheet.ts, que ya
    salta un `name` vacío por otro motivo). */
export type GroundShape = {
  id: string;
  kind: "ground";
  x: number;
  y: number;
  rotation: Rotation;
  name: string;
  valueExpr: string;
  freqExpr: string;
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

export type CircuitComponent =
  | ResistorShape
  | SourceShape
  | CapacitorShape
  | InductorShape
  | AcSourceShape
  | GroundShape;
export type CircuitShape = CircuitComponent | WireShape;

const VIEW_W = 400;
// 240 alcanzaba justo para la fila de los 2 componentes por defecto (y=80)
// más la primera fila de extras (y=180, ver nextComponentPosition): un
// cuarto extra cae en la SEGUNDA fila (y=240), exactamente en el borde
// inferior — se recortaba a la mitad (hallazgo real de code review, nunca
// visto en los scripts de verificación porque ninguno agregó más de 3
// extras). 360 deja margen para varias filas más.
const VIEW_H = 360;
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
/** Largo del tramo (tierra → barras) del símbolo de tierra, unidades del
    diagrama — nunca una terminal (ver `terminalsOf`), solo dónde dibujar
    las barras y hasta dónde llega su área de clic (décima porción). */
const GROUND_STEM_LENGTH = 20;

/** Cuántas terminales REALES (clickeables/cableables, no un duplicado
    geométrico) tiene un componente — 1 para tierra, 2 para todo lo demás.
    Decide si el modo "Cable" (`render()`) ofrece una segunda terminal "b"
    propia o no (décima porción, ADR-0014 §Diseño). */
function terminalCount(kind: CircuitComponentKind): 1 | 2 {
  return kind === "ground" ? 1 : 2;
}

/** Letra de rotulado por tipo (convención SPICE): fuente DC y fuente AC
    comparten "V" — ambas son fuentes de tensión, distinguidas por su
    `kind` real, nunca por el nombre. Tierra nunca se nombra (décima
    porción) y no tiene entrada aquí. */
const COMPONENT_LETTER: Record<Exclude<CircuitComponentKind, "ground">, string> = {
  resistor: "R",
  capacitor: "C",
  inductor: "L",
  source: "V",
  acSource: "V",
};

/** Siguiente nombre libre para un componente nuevo de `kind` (décima-
    primera porción, ADR-0014 §Pendiente "rotulado automático"): sin
    colisión con cualquier nombre YA en uso con esa letra, puesto a mano
    o automático — nunca reutiliza un número salteado (p. ej. si R1 se
    renombró a mano a "R5", el próximo es "R6", no "R2"). */
function nextComponentName(existing: CircuitComponent[], kind: CircuitComponentKind): string {
  const letter = COMPONENT_LETTER[kind as Exclude<CircuitComponentKind, "ground">];
  let max = 0;
  for (const c of existing) {
    const match = /^([A-Za-z])(\d+)$/.exec(c.name);
    if (match && match[1] === letter) max = Math.max(max, Number(match[2]));
  }
  return `${letter}${max + 1}`;
}

/** Extremo VISUAL (no una terminal) del símbolo de tierra: desde su única
    terminal real en `(x, y)`, a `GROUND_STEM_LENGTH` de distancia hacia
    donde apunte `rotation` — mismo mapeo de dirección por rotación que el
    resto del esquemático (0°/90°/180°/270°), reusado aquí solo para
    orientar el dibujo, nunca la conectividad. */
function groundSymbolEnd(shape: GroundShape): { x: number; y: number } {
  const dir =
    shape.rotation === 0
      ? { x: 0, y: 1 }
      : shape.rotation === 90
        ? { x: 1, y: 0 }
        : shape.rotation === 180
          ? { x: 0, y: -1 }
          : { x: -1, y: 0 };
  return { x: shape.x + dir.x * GROUND_STEM_LENGTH, y: shape.y + dir.y * GROUND_STEM_LENGTH };
}

/** Formas por defecto al insertar: una resistencia y una fuente ya
    visibles, igual criterio que un diagrama trae un rectángulo y una
    gráfica trae `sin(x)`. */
function defaultComponents(): CircuitComponent[] {
  return [
    { id: newId(), kind: "resistor", x: 60, y: 80, rotation: 0, name: "R1", valueExpr: "1 kΩ", freqExpr: "" },
    { id: newId(), kind: "source", x: 240, y: 80, rotation: 0, name: "V1", valueExpr: "5 V", freqExpr: "" },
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
  // Tierra (décima porción): UNA sola terminal real, en `(x, y)` — "b" es
  // un duplicado exacto de "a", nunca un segundo punto real (ver
  // `GROUND_STEM_LENGTH`/`groundSymbolEnd` para el otro extremo VISUAL del
  // símbolo, que no es una terminal). Cualquier código genérico que
  // itere ["a","b"] sobre dos componentes distintos sigue funcionando
  // (compara el mismo punto dos veces, nunca uno equivocado); lo que SÍ
  // necesita conocer `terminalCount` es cualquier UI que ofrezca "b" como
  // blanco de clic/foco propio (ver el modo "Cable" en `render()`).
  if (shape.kind === "ground") {
    const p = { x: shape.x, y: shape.y };
    return { a: p, b: p };
  }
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
    a la grilla como antes.

    `snappedAt` (ADR-0014 §Pendiente "guía visual al enganchar un cable a
    un terminal"): el punto absoluto exacto al que enganchó, para que la
    UI pueda resaltarlo DURANTE el arrastre — `undefined` cuando cayó a
    la grilla, nunca cambia qué `{x, y}` devuelve esta función (la misma
    única fuente de verdad de siempre). */
export function snapComponentPosition(
  original: CircuitComponent,
  x: number,
  y: number,
  shapes: CircuitShape[],
): { x: number; y: number; snappedAt?: { x: number; y: number } } {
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
  if (best) {
    return { x: best.target.x - best.offset.x, y: best.target.y - best.offset.y, snappedAt: best.target };
  }
  return { x: snap(x), y: snap(y) };
}

/** Mismo formato que `formatResult` (valor redondeado + unidad), pero para
    un resultado ya formateado por `solve_circuits` (Rust) en vez de un
    `CalcResult` del cálculo vivo. Con `phaseDeg` (lazo con fuente AC,
    décima-segunda porción): agrega el ángulo de fase con la notación
    estándar de ingeniería ("∠"), nunca una segunda línea ni una unidad
    de ángulo distinta — el signo ya indica atraso/adelanto. */
function formatQuantity(q: FormattedQuantity): string {
  const magnitude = q.unit ? `${formatValue(q.displayValue)} ${q.unit}` : formatValue(q.displayValue);
  return q.phaseDeg === undefined ? magnitude : `${magnitude} ∠ ${formatValue(q.phaseDeg)}°`;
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
  /** `null` para un lazo DC (`solve_series`); un número (posiblemente 0,
      nunca ausente) para uno con fuente AC (`solve_series_ac`, décima-
      segunda porción). */
  currentPhaseDeg: number | null;
  voltageDrop: number | null;
  voltageDropDisplay: number | null;
  voltageDropUnit: string | null;
  voltageDropPhaseDeg: number | null;
};
type CircuitResultDto = {
  id: string;
  current: number | null;
  currentDisplay: number | null;
  currentUnit: string | null;
  currentPhaseDeg: number | null;
  components: ComponentSolutionDto[];
  error: string | null;
};

function toSolution(dto: CircuitResultDto): CircuitSolution {
  return {
    id: dto.id,
    current:
      dto.current !== null && dto.currentDisplay !== null && dto.currentUnit !== null
        ? {
            value: dto.current,
            displayValue: dto.currentDisplay,
            unit: dto.currentUnit,
            phaseDeg: dto.currentPhaseDeg ?? undefined,
          }
        : undefined,
    components: dto.components.map((c) => ({
      id: c.id,
      current: {
        value: c.current,
        displayValue: c.currentDisplay,
        unit: c.currentUnit,
        phaseDeg: c.currentPhaseDeg ?? undefined,
      },
      voltageDrop:
        c.voltageDrop !== null && c.voltageDropDisplay !== null && c.voltageDropUnit !== null
          ? {
              value: c.voltageDrop,
              displayValue: c.voltageDropDisplay,
              unit: c.voltageDropUnit,
              phaseDeg: c.voltageDropPhaseDeg ?? undefined,
            }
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
      currentPhaseDeg: null,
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
      currentPhaseDeg: null,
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
    /** Punto absoluto al que `snapComponentPosition` enganchó DURANTE el
        arrastre en curso de un componente completo (ADR-0014 §Pendiente
        "guía visual al enganchar un cable a un terminal") — `null` fuera
        de un enganche real, declarado aquí (nunca junto a `dragging` más
        abajo) para que `renderShapes` pueda leerlo desde el primer
        `render()` de este bloque sin caer en su zona muerta temporal. */
    let snapGuide: { x: number; y: number } | null = null;

    const dom = document.createElement("div");
    dom.className = "circuit-block";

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
    // Blanco de foco de reserva (revisión de la pestaña contextual real,
    // ADR-0014): nunca parte del orden normal de Tab (-1), solo destino
    // programático de `.focus()` cuando no queda ninguna forma enfocable
    // tras borrar, o cuando se deselecciona clicando el lienzo vacío — así
    // el foco se queda DENTRO del bloque (y el circuito sigue siendo "el
    // actual" para circuitContext) en vez de perderse en `<body>`.
    svg.tabIndex = -1;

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

    dom.append(svg, liveRegion);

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

    /** Único punto de edición de Nombre/Valor/X/Y de la forma seleccionada
        (décima-primera porción, ADR-0014 §Pendiente "integración con el
        inspector"): antes vivía en una franja propia dentro de este
        bloque, ahora en el Inspector global (`PropertiesInspector.svelte`,
        vía `circuitContext.active.selected`/`setSelectedField`), igual
        criterio que tabla/imagen/cálculo, que nunca tuvieron una franja
        propia. Sin efecto sobre un cable (nunca tiene estos campos). */
    function setSelectedField(
      patch: Partial<{ x: number; y: number; name: string; valueExpr: string; freqExpr: string }>,
    ) {
      const shape = selectedShape();
      if (!shape || shape.kind === "wire") return;
      commit(shapes.map((s) => (s.id === shape.id ? ({ ...s, ...patch } as CircuitShape) : s)));
    }

    /** Símbolo de dos placas paralelas perpendiculares a la línea entre
        terminales, en su punto medio (ANSI/IEEE 315) — compartido por la
        fuente DC y el capacitor (sexta porción): solo cambia el largo de
        cada placa (`plate1Half`/`plate2Half`), igual para capacitor,
        distinto para fuente (marca su polaridad). */
    function twoPlateSymbol(
      a: { x: number; y: number },
      b: { x: number; y: number },
      className: string,
      shapeId: string,
      plate1Half: number,
      plate2Half: number,
    ): SVGGElement {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const px = -uy;
      const py = ux;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const gap = 6;
      const p1 = { x: mid.x - ux * gap, y: mid.y - uy * gap };
      const p2 = { x: mid.x + ux * gap, y: mid.y + uy * gap };
      const group = document.createElementNS(svgNS, "g");
      group.setAttribute("class", className);
      group.setAttribute("data-shape-id", shapeId);
      group.setAttribute("aria-hidden", "true");
      const lead1 = document.createElementNS(svgNS, "line");
      lead1.setAttribute("x1", String(a.x));
      lead1.setAttribute("y1", String(a.y));
      lead1.setAttribute("x2", String(p1.x));
      lead1.setAttribute("y2", String(p1.y));
      const plate1 = document.createElementNS(svgNS, "line");
      plate1.setAttribute("x1", String(p1.x - px * plate1Half));
      plate1.setAttribute("y1", String(p1.y - py * plate1Half));
      plate1.setAttribute("x2", String(p1.x + px * plate1Half));
      plate1.setAttribute("y2", String(p1.y + py * plate1Half));
      const plate2 = document.createElementNS(svgNS, "line");
      plate2.setAttribute("x1", String(p2.x - px * plate2Half));
      plate2.setAttribute("y1", String(p2.y - py * plate2Half));
      plate2.setAttribute("x2", String(p2.x + px * plate2Half));
      plate2.setAttribute("y2", String(p2.y + py * plate2Half));
      const lead2 = document.createElementNS(svgNS, "line");
      lead2.setAttribute("x1", String(p2.x));
      lead2.setAttribute("y1", String(p2.y));
      lead2.setAttribute("x2", String(b.x));
      lead2.setAttribute("y2", String(b.y));
      group.append(lead1, plate1, plate2, lead2);
      return group;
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

    /** Camino de bobina de un inductor (ANSI/IEEE 315, séptima porción):
        4 semicírculos consecutivos del mismo radio entre los dos tercios
        centrales del cuerpo, tramos rectos en los extremos — mismas
        proporciones que `resistorPath` (60% del cuerpo, terminales
        libres de curvas). Cada arco va de un extremo exacto al
        siguiente con radio = mitad de ese tramo, así que el flag
        "large-arc" no importa (ambas mitades del círculo son
        semicírculos de 180°): el flag "sweep" fijo en 1 es lo único que
        decide el lado, y al ser el mismo en los 4 arcos da la silueta
        de una bobina real, nunca un zigzag con curvas. */
    function inductorPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const coilLen = len * 0.6;
      const leadLen = (len - coilLen) / 2;
      const loops = 4;
      const loopWidth = coilLen / loops;
      const r = loopWidth / 2;
      const start = { x: a.x + ux * leadLen, y: a.y + uy * leadLen };
      let d = `M ${a.x} ${a.y} L ${start.x} ${start.y}`;
      for (let i = 1; i <= loops; i++) {
        const t = leadLen + loopWidth * i;
        const p = { x: a.x + ux * t, y: a.y + uy * t };
        d += ` A ${r} ${r} 0 1 1 ${p.x} ${p.y}`;
      }
      d += ` L ${b.x} ${b.y}`;
      return d;
    }

    /** Símbolo de fuente AC (octava porción, ANSI/IEC — las dos
        coinciden en esta forma): dos tramos rectos desde cada terminal
        hasta un círculo centrado en el punto medio, con una onda
        senoidal (dos medias curvas opuestas, construidas con dos curvas
        Bézier cúbicas) dibujada adentro — nunca una ilustración aparte,
        siempre resuelta desde los mismos `a`/`b` reales que cualquier
        otro componente de dos terminales. */
    function acSourceSymbol(
      a: { x: number; y: number },
      b: { x: number; y: number },
      className: string,
      shapeId: string,
    ): SVGGElement {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const px = -uy;
      const py = ux;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const radius = 14;
      const p1 = { x: mid.x - ux * radius, y: mid.y - uy * radius };
      const p2 = { x: mid.x + ux * radius, y: mid.y + uy * radius };
      const group = document.createElementNS(svgNS, "g");
      group.setAttribute("class", className);
      group.setAttribute("data-shape-id", shapeId);
      group.setAttribute("aria-hidden", "true");
      const lead1 = document.createElementNS(svgNS, "line");
      lead1.setAttribute("x1", String(a.x));
      lead1.setAttribute("y1", String(a.y));
      lead1.setAttribute("x2", String(p1.x));
      lead1.setAttribute("y2", String(p1.y));
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", String(mid.x));
      circle.setAttribute("cy", String(mid.y));
      circle.setAttribute("r", String(radius));
      circle.setAttribute("fill", "none");
      const wStart = { x: mid.x - ux * radius * 0.6, y: mid.y - uy * radius * 0.6 };
      const wEnd = { x: mid.x + ux * radius * 0.6, y: mid.y + uy * radius * 0.6 };
      const amp = radius * 0.5;
      const c1 = { x: wStart.x + ux * radius * 0.3 + px * amp, y: wStart.y + uy * radius * 0.3 + py * amp };
      const c2 = { x: mid.x - ux * radius * 0.3 + px * amp, y: mid.y - uy * radius * 0.3 + py * amp };
      const c3 = { x: mid.x + ux * radius * 0.3 - px * amp, y: mid.y + uy * radius * 0.3 - py * amp };
      const c4 = { x: wEnd.x - ux * radius * 0.3 - px * amp, y: wEnd.y - uy * radius * 0.3 - py * amp };
      const wave = document.createElementNS(svgNS, "path");
      wave.setAttribute(
        "d",
        `M ${wStart.x} ${wStart.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${mid.x} ${mid.y} ` +
          `C ${c3.x} ${c3.y} ${c4.x} ${c4.y} ${wEnd.x} ${wEnd.y}`,
      );
      wave.setAttribute("fill", "none");
      const lead2 = document.createElementNS(svgNS, "line");
      lead2.setAttribute("x1", String(p2.x));
      lead2.setAttribute("y1", String(p2.y));
      lead2.setAttribute("x2", String(b.x));
      lead2.setAttribute("y2", String(b.y));
      group.append(lead1, circle, wave, lead2);
      return group;
    }

    /** Símbolo de tierra/referencia (décima porción, IEEE 315/ANSI Y32.2):
        un tramo desde la única terminal real (`point`) hasta `end`
        (`groundSymbolEnd`), seguido de tres barras perpendiculares de
        largo decreciente — la convención estándar de tierra, a diferencia
        de cualquier otro símbolo de este archivo, que son todos de dos
        terminales. */
    function groundSymbol(
      point: { x: number; y: number },
      end: { x: number; y: number },
      className: string,
      shapeId: string,
    ): SVGGElement {
      const dx = end.x - point.x;
      const dy = end.y - point.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const px = -uy;
      const py = ux;
      const group = document.createElementNS(svgNS, "g");
      group.setAttribute("class", className);
      group.setAttribute("data-shape-id", shapeId);
      group.setAttribute("aria-hidden", "true");
      const stem = document.createElementNS(svgNS, "line");
      stem.setAttribute("x1", String(point.x));
      stem.setAttribute("y1", String(point.y));
      stem.setAttribute("x2", String(end.x));
      stem.setAttribute("y2", String(end.y));
      group.append(stem);
      const bars = [
        { offset: 0, half: 10 },
        { offset: 5, half: 6 },
        { offset: 10, half: 3 },
      ];
      for (const { offset, half } of bars) {
        const c = { x: end.x + ux * offset, y: end.y + uy * offset };
        const bar = document.createElementNS(svgNS, "line");
        bar.setAttribute("x1", String(c.x - px * half));
        bar.setAttribute("y1", String(c.y - py * half));
        bar.setAttribute("x2", String(c.x + px * half));
        bar.setAttribute("y2", String(c.y + py * half));
        group.append(bar);
      }
      return group;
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
      //
      // Décima-quinta porción (análisis nodal, ADR-0014): con ramas en
      // paralelo o varias fuentes no hay una "corriente del lazo"
      // (`solution.current` ausente) — cada fuente muestra la que ella
      // entrega y cada pieza pasiva su propia corriente junto a su caída.
      const solution = circuitSolutions.get(editor, node.attrs.id);
      if (!solution || solution.error) return;
      const own = solution.components.find((c) => c.id === shape.id);
      const extra =
        shape.kind === "source" || shape.kind === "acSource"
          ? (() => {
              const current = solution.current ?? own?.current;
              return current && `I = ${formatQuantity(current)}`;
            })()
          : (() => {
              const drop = own?.voltageDrop;
              if (!drop) return undefined;
              return solution.current
                ? `V = ${formatQuantity(drop)}`
                : `V = ${formatQuantity(drop)} · I = ${formatQuantity(own.current)}`;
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
          : shape.kind === "source"
            ? m.circuit.sourceLabel(shape.name, index)
            : shape.kind === "capacitor"
              ? m.circuit.capacitorLabel(shape.name, index)
              : shape.kind === "inductor"
                ? m.circuit.inductorLabel(shape.name, index)
                : shape.kind === "acSource"
                  ? m.circuit.acSourceLabel(shape.name, index)
                  // Tierra (décima porción): nunca tiene nombre propio.
                  : m.circuit.groundLabel(index);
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
      } else if (solution && solution.components.length > 0) {
        // Resultado nodal (décima-quinta porción): una corriente por
        // componente, nunca una sola del lazo.
        liveRegion.textContent = solution.components
          .map((c) => {
            const owner = shapes.find(
              (s): s is CircuitComponent => s.id === c.id && s.kind !== "wire",
            );
            const label = owner?.name || c.id;
            const drop = c.voltageDrop ? `, V = ${formatQuantity(c.voltageDrop)}` : "";
            return `${label}: I = ${formatQuantity(c.current)}${drop}`;
          })
          .join("; ");
      } else {
        liveRegion.textContent = "";
      }

      for (const shape of shapes) {
        if (shape.kind === "wire") continue;
        const selected = shape.id === currentSelection;
        const { a, b } = terminalsOf(shape);
        const extraClass = selected ? " circuit-selected" : "";
        // Tierra (décima porción): "b" es un duplicado de "a" (sin
        // segunda terminal real, ver `terminalsOf`) — el área de clic debe
        // cubrir el símbolo DIBUJADO (tramo + barras), nunca un segmento
        // de longitud cero.
        const hitEnd = shape.kind === "ground" ? groundSymbolEnd(shape) : b;

        // Área de clic invisible más ancha que el trazo real, mismo
        // motivo que `diagram-shape-hitarea` en DiagramExtension.ts.
        const hit = document.createElementNS(svgNS, "line");
        hit.setAttribute("x1", String(a.x));
        hit.setAttribute("y1", String(a.y));
        hit.setAttribute("x2", String(hitEnd.x));
        hit.setAttribute("y2", String(hitEnd.y));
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
        } else if (shape.kind === "source") {
          // Fuente de tensión DC: placas de distinto largo (+ más larga,
          // − más corta) — la única de las dos formas de dos placas con
          // polaridad fija (ver `terminalsOf`: la placa larga siempre
          // junto a "a").
          svg.appendChild(
            twoPlateSymbol(a, b, `circuit-source${extraClass}`, shape.id, 14, 7),
          );
        } else if (shape.kind === "capacitor") {
          // Capacitor (sexta porción): dos placas de IGUAL largo — mismo
          // símbolo que la fuente DC sin la asimetría que marca
          // polaridad (IEEE 315 / ANSI Y32.2: el capacitor no polarizado
          // no distingue terminales).
          svg.appendChild(
            twoPlateSymbol(a, b, `circuit-capacitor${extraClass}`, shape.id, 10, 10),
          );
        } else if (shape.kind === "inductor") {
          // Inductor (séptima porción): bobina (ANSI, mismo sistema que
          // el zigzag de la resistencia).
          const el = document.createElementNS(svgNS, "path");
          el.setAttribute("d", inductorPath(a, b));
          el.setAttribute("class", `circuit-inductor${extraClass}`);
          el.setAttribute("data-shape-id", shape.id);
          el.setAttribute("fill", "none");
          el.setAttribute("aria-hidden", "true");
          svg.appendChild(el);
        } else if (shape.kind === "acSource") {
          // Fuente AC (octava porción): círculo + onda senoidal — mismo
          // símbolo en IEEE 315/ANSI Y32.2 y en IEC, a diferencia del
          // inductor (la única forma de esta porción donde ambos
          // estándares coinciden).
          svg.appendChild(acSourceSymbol(a, b, `circuit-ac-source${extraClass}`, shape.id));
        } else {
          // Tierra (décima porción): única pieza de UNA terminal — "b" es
          // el duplicado de `terminalsOf`, nunca el otro extremo real del
          // símbolo (ver `groundSymbolEnd`/`hitEnd` más arriba).
          svg.appendChild(
            groundSymbol(a, groundSymbolEnd(shape), `circuit-ground${extraClass}`, shape.id),
          );
        }

        renderValueLabel(shape, a, b);
      }

      // Puntos de unión (quinta porción, ADR-0014 §Diseño): dos o más
      // cables que comparten una terminal son una rama en paralelo ya
      // mecánicamente posible hoy, pero sin este punto el trazo no
      // distingue eso de dos cables que solo se cruzan en pantalla — la
      // convención IEEE 315 / ANSI Y32.2 resuelve esa ambigüedad con un
      // punto relleno donde se juntan 3+ conductores. Se dibuja ANTES de
      // los cables para que el trazo quede por encima, igual que un
      // esquemático real. Puramente derivado: cuenta referencias
      // `{componentId, terminal}` entre los `from`/`to` de cada cable, sin
      // guardar nada nuevo en el modelo.
      const terminalRefCounts = new Map<string, number>();
      for (const shape of shapes) {
        if (shape.kind !== "wire") continue;
        for (const ref of [shape.from, shape.to]) {
          if (!terminalPoint(ref)) continue;
          const key = `${ref.componentId}:${ref.terminal}`;
          terminalRefCounts.set(key, (terminalRefCounts.get(key) ?? 0) + 1);
        }
      }
      for (const [key, count] of terminalRefCounts) {
        if (count < 2) continue;
        const sep = key.lastIndexOf(":");
        const componentId = key.slice(0, sep);
        const terminal = key.slice(sep + 1) as Terminal;
        const point = terminalPoint({ componentId, terminal });
        if (!point) continue;
        const dot = document.createElementNS(svgNS, "circle");
        dot.setAttribute("cx", String(point.x));
        dot.setAttribute("cy", String(point.y));
        dot.setAttribute("r", "3");
        dot.setAttribute("class", "circuit-junction-dot");
        dot.setAttribute("aria-hidden", "true");
        svg.appendChild(dot);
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
          // Tierra (décima porción): UNA sola terminal real — nunca
          // ofrece una "b" para cablear ni para el orden de Tab (sería un
          // blanco fantasma en el mismo punto, ver `terminalCount`).
          const terminalEntries: readonly [Terminal, { x: number; y: number }][] =
            terminalCount(shape.kind) === 1 ? [["a", a]] : [["a", a], ["b", b]];
          for (const [terminal, point] of terminalEntries) {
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

      // Guía visual de enganche (ADR-0014 §Pendiente "guía visual al
      // enganchar un cable a un terminal"): mientras `snapGuide` esté
      // activo (ver `onMouseMove`), un anillo EXACTO en el punto al que
      // `snapComponentPosition` enganchó — nunca cambia qué pasa al
      // soltar el mouse, solo lo hace visible ANTES de soltar. Ajena al
      // modo "Cable": se dibuja durante el arrastre de un componente
      // completo, que puede pasar con ese modo activo o no. Puramente
      // decorativa (`aria-hidden`, `pointer-events: none` en la hoja de
      // estilos) — nunca compite con el hit-testing real de abajo.
      if (snapGuide) {
        const el = document.createElementNS(svgNS, "circle");
        el.setAttribute("cx", String(snapGuide.x));
        el.setAttribute("cy", String(snapGuide.y));
        el.setAttribute("r", "8");
        el.setAttribute("class", "circuit-snap-guide");
        el.setAttribute("aria-hidden", "true");
        svg.appendChild(el);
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
      // La pestaña contextual "Circuito" (ribbonLayout.ts) y el Inspector
      // global (`circuitContext.active.{wireMode,canRotate,canDelete,
      // selected}`) leen este estado a través de comandos/`$derived` cuyo
      // `isEnabled`/`checked`/valor Svelte solo reevalúa cuando
      // `activeEditorState.version` cambia — igual mecanismo genérico que
      // ya usa `format.bold` para la selección de texto, reusado aquí para
      // estado que nunca pasa por una transacción de ProseMirror (modo
      // "Cable", selección dentro del lienzo).
      activeEditorState.bumpVersion();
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

    /** `snappedAt` viaja junto al componente movido (nunca una segunda
        llamada a `snapComponentPosition` desde `onMouseMove`/`onMouseUp`
        para no recalcular el mismo enganche dos veces) — ver `snapGuide`
        arriba. */
    function draggedShape(
      original: CircuitComponent,
      dx: number,
      dy: number,
    ): { shape: CircuitComponent; snappedAt?: { x: number; y: number } } {
      const snapped = snapComponentPosition(original, original.x + dx, original.y + dy, shapes);
      return { shape: { ...original, x: snapped.x, y: snapped.y }, snappedAt: snapped.snappedAt };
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
      if (dx === 0 && dy === 0) {
        snapGuide = null;
        previewDrag(dragging.original);
        return;
      }
      const { shape: moved, snappedAt } = draggedShape(dragging.original, dx, dy);
      snapGuide = snappedAt ?? null;
      previewDrag(moved);
    };

    const onMouseUp = (event: MouseEvent) => {
      if (!dragging) return;
      const point = clientToSvg(svg, event.clientX, event.clientY);
      const dx = point.x - dragging.start.x;
      const dy = point.y - dragging.start.y;
      const moved = dx === 0 && dy === 0 ? dragging.original : draggedShape(dragging.original, dx, dy).shape;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      dragging = undefined;
      snapGuide = null;
      commit(shapes.map((s) => (s.id === moved.id ? moved : s)));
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
      // `render()` (no solo `renderShapes()`) — una selección por mouse
      // nunca pasa por `commit()`, así que es la única llamada que bumpea
      // `activeEditorState.version` para este clic; sin eso, el Inspector
      // global (décima-primera porción) seguiría mostrando la selección
      // VIEJA hasta el próximo cambio real de datos.
      render();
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
      // Mismo motivo que en el `mousedown` de arriba: bumpea
      // `activeEditorState.version` para que el Inspector global vea esta
      // selección hecha por teclado (Tab), no solo la de mouse.
      render();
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

    function toggleWireMode() {
      wireMode = !wireMode;
      pendingWireFrom = null;
      renderShapes();
      activeEditorState.bumpVersion();
    }

    function rotateSelected() {
      const shape = selectedShape();
      if (!shape || shape.kind === "wire") return;
      const next: Rotation = ((shape.rotation + 90) % 360) as Rotation;
      commit(shapes.map((s) => (s.id === shape.id ? { ...s, rotation: next } : s)));
      render();
    }

    function deleteSelected() {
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
      // Enter perdía su posición — "Eliminar componente" se deshabilita al
      // quedar sin selección y el navegador devuelve el foco a <body>.
      // Prioriza la siguiente forma enfocable (más útil: seguir editando
      // el esquemático), y si ya no queda ninguna, el propio lienzo
      // (revisión de la pestaña contextual real: ya no hay un botón
      // propio del bloque al que caer — `svg.tabIndex = -1` lo deja como
      // blanco de foco programático válido, sin entrar al orden de Tab).
      (svg.querySelector<SVGElement>("[tabindex]") ?? svg).focus();
    }

    /** Dónde cae un componente nuevo agregado por botón (revisión visual
        real, sexta a octava porción: el viejo desplazamiento diagonal
        `shapes.length * 20` dejaba el tercer/cuarto componente agregado
        literalmente ENCIMA de los anteriores — invisible en los tests,
        que nunca miran una captura real, pero evidente apenas se agregan
        3+ tipos distintos). Los dos componentes por defecto ya ocupan la
        fila `y=80`; cualquier agregado va a una fila aparte (`y=180`), en
        columnas de 120 unidades (100 de ancho de símbolo + 20 de margen)
        — nunca se superpone entre sí ni con los dos por defecto. Cuenta
        solo componentes (nunca cables, que no ocupan posición propia). */
    function nextComponentPosition(): { x: number; y: number } {
      const extraIndex = Math.max(
        0,
        shapes.filter((s) => s.kind !== "wire").length - 2,
      );
      const col = extraIndex % 3;
      const row = Math.floor(extraIndex / 3);
      return { x: 60 + col * 120, y: 180 + row * 60 };
    }

    function addComponent(kind: CircuitComponentKind) {
      const { x, y } = nextComponentPosition();
      const id = newId();
      const existing = shapes.filter((s): s is CircuitComponent => s.kind !== "wire");
      const name = kind === "ground" ? "" : nextComponentName(existing, kind);
      commit([...shapes, { id, kind, x, y, rotation: 0, name, valueExpr: "", freqExpr: "" }]);
      setSelected(id);
      render();
      // Hallazgo real (no del refactor de ribbon): si un borrado previo
      // dejó el foco del navegador en OTRA forma dentro de este mismo
      // `svg`, `renderShapes()` restaura ese foco viejo por id al
      // reconstruir el DOM (abajo) — eso dispara el `focusin` del propio
      // `svg`, que selecciona lo que tenga el foco cuando no coincide con
      // `getSelected()`, revirtiendo esta misma selección que acabamos de
      // fijar. Mover el foco real a la forma recién agregada evita que la
      // próxima restauración tenga algo distinto que restaurar.
      svg.querySelector<SVGElement>(`[data-shape-id="${id}"][tabindex]`)?.focus();
    }

    // Puente hacia la pestaña contextual "Circuito" del ribbon
    // (ribbonLayout.ts/appCommands.ts vía circuitContext.svelte.ts) — ver
    // la cabecera de ese módulo para por qué el lienzo necesita su propio
    // registro en vez del `focusin` global que le basta a una ecuación.
    const handle: CircuitHandle = {
      addComponent,
      get wireMode() {
        return wireMode;
      },
      toggleWireMode,
      get canRotate() {
        const shape = selectedShape();
        return !!shape && shape.kind !== "wire";
      },
      rotateSelected,
      get canDelete() {
        return !!getSelected();
      },
      deleteSelected,
      get selected() {
        const shape = selectedShape();
        if (!shape) return null;
        if (shape.kind === "wire") return { kind: "wire" as const };
        return {
          kind: shape.kind,
          x: shape.x,
          y: shape.y,
          name: shape.name,
          valueExpr: shape.valueExpr,
          freqExpr: shape.freqExpr,
        };
      },
      setSelectedField,
    };
    registerCircuitHandle(dom, handle);
    consumePendingCircuitActivation(node.attrs.id, handle);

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
        unregisterCircuitHandle(dom, handle);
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
      insertCircuit: () => (props) => {
        // Un circuito recién insertado es el actual desde ya (igual
        // criterio que una ecuación nueva en mathContext.svelte.ts): sin
        // esto, "Agregar resistencia" no tendría dónde aparecer hasta el
        // primer clic manual dentro del lienzo recién creado.
        const id = newId();
        markPendingCircuitActivation(id);
        return insertBlockAtom(this.name, {
          components: JSON.stringify(defaultComponents()),
          id,
        })(props);
      },
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name), circuitSolvePlugin(this.editor)];
  },

  addNodeView() {
    return createCircuitNodeView();
  },
});
