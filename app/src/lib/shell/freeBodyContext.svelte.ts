import { activeEditorState } from "./activeEditorState.svelte";

/**
 * Cuerpo libre "actual" (M14, ADR-0015) — mismo mecanismo que
 * `circuitContext.svelte.ts` (ver su cabecera para el porqué de escuchar
 * `mousedown` además de `focusin`, y de usar `composedPath()`): decide si
 * se muestra la pestaña contextual "Cuerpo libre" y sobre qué bloque
 * actúan sus comandos y el Inspector.
 */

export type FreeBodyItemKind = "force" | "couple" | "distributed" | "pin" | "roller" | "fixed";

/** Lo que el Inspector edita: una carga o apoyo seleccionado, o — sin
    nada seleccionado dentro del bloque — el propio cuerpo (su largo). */
export type FreeBodySelection =
  | {
      kind: FreeBodyItemKind;
      name: string;
      /** Magnitud (fuerza) o momento (par); vacío en un apoyo. */
      valueExpr: string;
      positionExpr: string;
      /** Grados: dirección de una fuerza o distribuida, o de la reacción
          de un rodillo. */
      angle: number;
      /** Solo distribuida: intensidad final (vacía = uniforme) y fin. */
      endValueExpr: string;
      endPositionExpr: string;
    }
  | { kind: "body"; lengthExpr: string };

export type FreeBodyField = Partial<{
  name: string;
  valueExpr: string;
  positionExpr: string;
  angle: number;
  endValueExpr: string;
  endPositionExpr: string;
  lengthExpr: string;
}>;

export type FreeBodyHandle = {
  addItem(kind: FreeBodyItemKind): void;
  readonly canDelete: boolean;
  deleteSelected(): void;
  readonly selected: FreeBodySelection;
  setSelectedField(patch: FreeBodyField): void;
};

const handlesByRoot = new WeakMap<Element, FreeBodyHandle>();

let active = $state<FreeBodyHandle | null>(null);

export const freeBodyContext = {
  get active(): FreeBodyHandle | null {
    void activeEditorState.version;
    return active;
  },
};

export function registerFreeBodyHandle(root: Element, handle: FreeBodyHandle): void {
  handlesByRoot.set(root, handle);
}

export function unregisterFreeBodyHandle(root: Element, handle: FreeBodyHandle): void {
  handlesByRoot.delete(root);
  if (active === handle) active = null;
}

let pendingActivationId: string | null = null;

export function markPendingFreeBodyActivation(id: string): void {
  pendingActivationId = id;
}

export function consumePendingFreeBodyActivation(id: string, handle: FreeBodyHandle): void {
  if (pendingActivationId !== id) return;
  pendingActivationId = null;
  active = handle;
}

function elementInPath(event: Event, selector: string): Element | null {
  for (const node of event.composedPath()) {
    if (node instanceof Element && node.matches(selector)) return node;
  }
  return null;
}

function isOutside(event: Event): boolean {
  return (
    !elementInPath(event, ".freebody-block") &&
    !elementInPath(event, ".ribbon") &&
    !elementInPath(event, ".inspector")
  );
}

function isTiptapRootRefocus(event: Event): boolean {
  return event.target instanceof Element && event.target.classList.contains("tiptap");
}

export function trackFreeBodyContext(): () => void {
  const activateIfInside = (e: Event) => {
    const block = elementInPath(e, ".freebody-block");
    if (block) active = handlesByRoot.get(block) ?? null;
  };
  const onFocusIn = (e: FocusEvent) => {
    activateIfInside(e);
    if (isOutside(e) && !isTiptapRootRefocus(e)) active = null;
  };
  const onMouseDown = (e: MouseEvent) => {
    activateIfInside(e);
    if (isOutside(e)) active = null;
  };
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("mousedown", onMouseDown);
  return () => {
    document.removeEventListener("focusin", onFocusIn);
    document.removeEventListener("mousedown", onMouseDown);
  };
}
