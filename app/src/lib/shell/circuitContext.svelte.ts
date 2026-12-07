import { activeEditorState } from "./activeEditorState.svelte";

/**
 * Circuito "actual" (docs/RIBBON_SPEC.md §Pestañas contextuales, mismo
 * criterio que mathContext.svelte.ts): decide si se muestra la pestaña
 * contextual "Circuito" y sobre qué instancia actúan sus comandos cuando
 * hay más de un circuito en el documento.
 *
 * A diferencia de una ecuación (un solo `<math-field>` que SÍ recibe foco
 * real del navegador), el lienzo del circuito llama `event.preventDefault()`
 * en varios de sus `mousedown` (para implementar arrastre y el modo
 * "Cable" a mano) — eso suprime el foco-al-clic por defecto del navegador,
 * así que un `focusin` global por sí solo se perdería la mayoría de los
 * clics de mouse. `trackCircuitContext` escucha también `mousedown`, que sí
 * llega a `document` sin importar `preventDefault` (eso solo suprime la
 * acción por defecto del evento, nunca su despacho/burbujeo).
 */

export type CircuitComponentKind =
  | "resistor"
  | "source"
  | "capacitor"
  | "inductor"
  | "acSource"
  | "ground";

/** Forma seleccionada dentro del circuito, expuesta al Inspector global
    (décima-primera porción, ADR-0014 §Pendiente "integración con el
    inspector"): un componente (con sus campos editables) o un cable (sin
    campos, solo informativo) — nunca ambos a la vez, igual que
    `selectedShape()` dentro de la extensión. */
export type CircuitSelection =
  | {
      kind: CircuitComponentKind;
      x: number;
      y: number;
      name: string;
      valueExpr: string;
      /** Frecuencia (Hz) — solo significativa para `kind === "acSource"`
          (décima-segunda porción, ADR-0014 §Pendiente); siempre presente
          en el tipo, igual que `valueExpr` en todas las demás piezas,
          para no forzar un caso especial acá ni en `CircuitHandle`. */
      freqExpr: string;
    }
  | { kind: "wire" };

export type CircuitHandle = {
  addComponent(kind: CircuitComponentKind): void;
  readonly wireMode: boolean;
  toggleWireMode(): void;
  readonly canRotate: boolean;
  rotateSelected(): void;
  readonly canDelete: boolean;
  deleteSelected(): void;
  readonly selected: CircuitSelection | null;
  setSelectedField(
    patch: Partial<{ x: number; y: number; name: string; valueExpr: string; freqExpr: string }>,
  ): void;
};

const handlesByRoot = new WeakMap<Element, CircuitHandle>();

let active = $state<CircuitHandle | null>(null);

export const circuitContext = {
  get active(): CircuitHandle | null {
    void activeEditorState.version;
    return active;
  },
};

export function registerCircuitHandle(root: Element, handle: CircuitHandle): void {
  handlesByRoot.set(root, handle);
}

/** `handle` se pasa para confirmar identidad: si este bloque ya no es el
    actual (el usuario pasó a otro circuito antes de que este se destruya),
    destruirlo no debe robarle la pestaña al que sí está activo. */
export function unregisterCircuitHandle(root: Element, handle: CircuitHandle): void {
  handlesByRoot.delete(root);
  if (active === handle) active = null;
}

/** Un circuito recién insertado (comando `insertCircuit`) es el actual
    desde ya, igual que una ecuación nueva — sin esto, "Agregar
    resistencia" no tendría dónde aparecer hasta el primer clic manual
    dentro del lienzo recién creado. */
let pendingActivationId: string | null = null;

export function markPendingCircuitActivation(id: string): void {
  pendingActivationId = id;
}

export function consumePendingCircuitActivation(id: string, handle: CircuitHandle): void {
  if (pendingActivationId !== id) return;
  pendingActivationId = null;
  active = handle;
}

/** Busca un ancestro por selector en el *camino* congelado del evento
    (`composedPath()`), nunca con `target.closest()` en vivo: un `mousedown`
    sobre una forma dispara (en el mismo despacho síncrono, antes de que el
    evento termine de subir) `renderShapes()` vía el propio listener del
    `svg`, que hace `svg.replaceChildren()` y desconecta el nodo que fue el
    target original. `closest()` sobre un nodo ya huérfano no encuentra
    ningún ancestro (su `parentNode` es `null`), así que el bloque parecía
    "fuera" aunque el clic cayó justo dentro — `composedPath()` se calcula
    al despachar el evento y no cambia aunque el DOM se mute durante su
    propio manejo. */
function elementInPath(event: Event, selector: string): Element | null {
  for (const node of event.composedPath()) {
    if (node instanceof Element && node.matches(selector)) return node;
  }
  return null;
}

function activateIfInside(event: Event): void {
  const block = elementInPath(event, ".circuit-block");
  if (block) active = handlesByRoot.get(block) ?? null;
}

function isOutsideCircuitUi(event: Event): boolean {
  // `.inspector` (décima-primera porción, ADR-0014 §Pendiente
  // "integración con el inspector"): Nombre/Valor/X/Y de la forma
  // seleccionada viven ahora en el Inspector global, un `<aside>` fuera
  // de `.circuit-block` por diseño (misma raíz para toda selección del
  // documento) — sin esta excepción, clickear/enfocar esos campos
  // desactivaba el circuito actual (mismo motivo que ya exceptúa
  // `.ribbon`: un control real del circuito que vive fuera del bloque).
  return (
    !elementInPath(event, ".circuit-block") &&
    !elementInPath(event, ".ribbon") &&
    !elementInPath(event, ".inspector")
  );
}

/** Un clic real del usuario (en prosa, en otro bloque, en el lienzo
    vacío) SIEMPRE dispara `mousedown` además de `focusin` — ahí siempre
    corresponde desactivar. */
function clearIfOutside(event: Event): void {
  if (isOutsideCircuitUi(event)) active = null;
}

/** Revisión final, quinta porción (hallazgo Importante de la revisión
    fresca): un `focusin` fuera del bloque y de la cinta SÍ debe desactivar
    cuando es un Tab de teclado genuino — sin esto, un usuario 100%
    teclado que se iba del circuito con Tab dejaba la pestaña "Circuito"
    pegada para siempre (nada vuelve a disparar `mousedown`). Pero Tiptap
    restaura el foco al contenteditable PRINCIPAL (`view.dom`, la raíz
    `.tiptap`) como efecto colateral de CUALQUIER comando
    (`chain().focus()...run()`, incluido el propio `insertCircuit`) — ese
    `focusin` apunta exactamente a esa raíz, nunca a un descendiente
    concreto, así que es el único caso ambiguo: un Tab real deja el foco en
    un elemento enfocable específico (otra forma, un control de la cinta,
    cualquier otra cosa), nunca en la raíz del contenteditable en sí. */
function isTiptapRootRefocus(event: Event): boolean {
  return event.target instanceof Element && event.target.classList.contains("tiptap");
}

export function trackCircuitContext(): () => void {
  const onFocusIn = (e: FocusEvent) => {
    activateIfInside(e);
    if (isOutsideCircuitUi(e) && !isTiptapRootRefocus(e)) active = null;
  };
  const onMouseDown = (e: MouseEvent) => {
    activateIfInside(e);
    clearIfOutside(e);
  };
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("mousedown", onMouseDown);
  return () => {
    document.removeEventListener("focusin", onFocusIn);
    document.removeEventListener("mousedown", onMouseDown);
  };
}
