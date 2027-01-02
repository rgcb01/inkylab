import type { LineTrace } from "./diagramCurves";
import type { FigureWrap } from "./figureWrap";
import type { LibraryFigure } from "./diagramLibrary.svelte";
import type { FigureStyle } from "./figureStyles.svelte";
import { activeEditorState } from "./activeEditorState.svelte";

/**
 * Diagrama "actual" — mismo criterio y mismo motivo que
 * circuitContext.svelte.ts (su cabecera explica por qué `mousedown` además
 * de `focusin`).
 */

/** Forma seleccionada, para el Inspector: sus valores editables (un
    conector no tiene ninguno propio). */
export type DiagramSelection = { style: TextStyleValue } & (
  | {
      kind: "rect";
      id: string;
      /** Figura o símbolo de biblioteca (`statics.pin`). */
      figure: string;
      /** Es un símbolo de biblioteca: el texto es su etiqueta (afuera). */
      symbol: boolean;
      /** Ángulo total de un símbolo, en grados (ADR-0016 §Giro libre). */
      angle: number;
      x: number;
      y: number;
      width: number;
      height: number;
      text: string;
      /** Nombres de las formas a las que está pegada (ADR-0016 §Pegado). */
      gluedTo: string[];
    }
  | {
      kind: "line";
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      text: string;
      gluedTo: string[];
      /** Curvatura (0: recta). */
      bend: number;
      /** Recta, curva, arco, polilínea o curva libre (ADR-0038). */
      trace: LineTrace;
      /** Cuántos vértices de en medio tiene. */
      points: number;
      /** Hasta qué y se sombrea debajo; `null`: sin sombra. */
      shadeTo: number | null;
      /** Es la que guarda un área de ciclo. */
      cycle: boolean;
      arrowStart: boolean;
      arrowEnd: boolean;
      dashed: boolean;
    }
  | {
      /** Varias formas a la vez (recuadro o Mayús+clic). */
      kind: "multiple";
      count: number;
      /** Todas son un mismo grupo (Agrupar). */
      grouped: boolean;
    }
  | {
      kind: "connector";
      id: string;
      text: string;
      /** Codos a 90° (si no, recto). */
      orthogonal: boolean;
      arrowStart: boolean;
      arrowEnd: boolean;
      dashed: boolean;
    }
);

/** Tamaños de letra del Inspector, de menor a mayor. */
export const TEXT_SIZES = ["small", "normal", "large", "huge"] as const;

/** Estilo efectivo del texto de la selección (ADR-0016 §Texto, orden y
    grupos). */
export type TextStyleValue = {
  size: (typeof TEXT_SIZES)[number];
  bold: boolean;
  italic: boolean;
  /** Grosor del trazo (ADR-0016 §Trazo y relleno). */
  stroke: (typeof STROKE_WEIGHTS)[number];
  /** Relleno de una figura; `null` si no tiene (líneas, símbolos). */
  fill: (typeof FILL_COLORS)[number] | null;
};

/** Una capa del lienzo, para el Inspector y la cinta (ADR-0035). */
export type DiagramLayerInfo = {
  id: string;
  /** Nombre visible (el de siempre si no tiene uno propio). */
  name: string;
  hidden: boolean;
  locked: boolean;
  /** Formas que tiene. */
  count: number;
};

export const STROKE_WEIGHTS = ["thin", "normal", "thick"] as const;
/** "paper" es el de siempre (el color de la hoja). */
export const FILL_COLORS = [
  "paper",
  "none",
  "gray",
  "blue",
  "green",
  "yellow",
  "red",
  "hatch",
] as const;

export type DiagramField = Partial<{
  stroke: TextStyleValue["stroke"];
  fill: NonNullable<TextStyleValue["fill"]>;
  textSize: TextStyleValue["size"];
  bold: boolean;
  italic: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  arrowStart: boolean;
  arrowEnd: boolean;
  dashed: boolean;
  orthogonal: boolean;
  bend: number;
  trace: LineTrace;
  angle: number;
  shade: boolean;
  shadeTo: number;
  cycle: boolean;
}>;

/** Modos de "Alinear" de la pestaña Diagrama, en el orden del menú. */
export const DIAGRAM_ALIGN_MODES = ["left", "center", "right", "top", "middle", "bottom"] as const;

/** Formas de la galería "Formas" de la pestaña Diagrama, en su orden. */
export const DIAGRAM_FIGURES = [
  "rect",
  "rounded",
  "ellipse",
  "diamond",
  "parallelogram",
  "text",
  "line",
] as const;
export type DiagramFigure = (typeof DIAGRAM_FIGURES)[number];

export type DiagramHandle = {
  /** Agrega un ítem de galería (figura, línea o símbolo de biblioteca) en
      el primer hueco libre (clic o teclado). */
  addFigure(item: string): void;
  /** Empieza a arrastrar un ítem desde la cinta: al soltarlo sobre el
      lienzo queda ahí; fuera del lienzo no se agrega nada. */
  beginFigureDrag(item: string, event: MouseEvent): void;
  /** Hay un símbolo seleccionado (se puede girar o voltear). */
  readonly canTransform: boolean;
  /** Las líneas seleccionadas cierran un ciclo (ADR-0016 §Área de un ciclo). */
  readonly canShadeCycle: boolean;
  shadeCycle(): void;
  /** La selección como figura de Mis figuras (ADR-0034), o `null` sin
      nada dibujado seleccionado. */
  captureFigure(): Omit<LibraryFigure, "id" | "name"> | null;
  /** Agrega una plantilla de libro (ADR-0016 §Plantillas). */
  insertTemplate(id: string): void;
  /** Hay un símbolo o una figura seleccionada (se puede girar). */
  readonly canRotate: boolean;
  rotateSelected(): void;
  flipSelected(): void;
  readonly connectMode: boolean;
  toggleConnectMode(): void;
  /** Molécula (ADR-0112): cada clic o arrastre dibuja un enlace. */
  readonly bondMode: boolean;
  toggleBondMode(): void;
  /** Prende el modo Molécula (al elegir una herramienta de Química). */
  startMolecule(): void;
  readonly canDelete: boolean;
  deleteSelected(): void;
  /** Hay figuras, símbolos o líneas seleccionados (se pueden duplicar). */
  readonly canDuplicate: boolean;
  duplicateSelected(): void;
  /** Dos o más formas seleccionadas. */
  readonly canAlign: boolean;
  alignSelected(mode: "left" | "center" | "right" | "top" | "middle" | "bottom"): void;
  /** Tres o más formas seleccionadas. */
  readonly canDistribute: boolean;
  distributeSelected(axis: "horizontal" | "vertical"): void;
  readonly canReorder: boolean;
  reorderSelected(mode: "front" | "forward" | "backward" | "back"): void;
  /** Dos o más formas que no son ya un mismo grupo. */
  readonly canGroup: boolean;
  groupSelected(): void;
  /** Alguna forma seleccionada está en un grupo. */
  readonly canUngroup: boolean;
  ungroupSelected(): void;
  /** Hay alguna forma pegada en la selección / despegarla (ADR-0016 §Pegado). */
  readonly canUnglue: boolean;
  unglueSelected(): void;
  /** Guarda el diagrama como imagen SVG o PNG (`baseName`: nombre de
      archivo sugerido, sin extensión). */
  exportImage(format: "svg" | "png", baseName: string): Promise<void>;
  /** Tamaño del lienzo (ADR-0016 §Tamaño del lienzo), en unidades. */
  readonly canvas: { width: number; height: number };
  /** Cambia el tamaño del lienzo (a la grilla, sin recortar lo dibujado). */
  setCanvasSize(width: number, height: number): void;
  /** Texto alrededor del diagrama (ADR-0040). */
  readonly wrap: FigureWrap;
  setWrap(wrap: FigureWrap): void;
  /** Hay algo dibujado / ajustar el lienzo alrededor del dibujo. */
  readonly canFitCanvas: boolean;
  fitCanvas(): void;
  /** Estilo de la forma seleccionada (la primera), o `null` (ADR-0037). */
  captureStyle(): FigureStyle | null;
  /** Aplica un estilo a lo seleccionado, en un paso de deshacer. */
  applyStyle(style: FigureStyle): void;
  /** Capas del lienzo (ADR-0035), de abajo hacia arriba. */
  readonly layers: DiagramLayerInfo[];
  /** Capa a la que van las formas nuevas. */
  readonly activeLayer: string;
  setActiveLayer(id: string): void;
  addLayer(): void;
  renameLayer(id: string, name: string): void;
  setLayerHidden(id: string, hidden: boolean): void;
  setLayerLocked(id: string, locked: boolean): void;
  /** +1: un lugar más arriba (tapa más); −1: más abajo. */
  moveLayer(id: string, step: 1 | -1): void;
  /** Borra la capa con lo que tiene; nunca la única. */
  deleteLayer(id: string): void;
  /** La capa de lo seleccionado si es una sola, o `null`. */
  readonly selectionLayer: string | null;
  moveSelectionToLayer(id: string): void;
  readonly selected: DiagramSelection | null;
  setSelectedField(patch: DiagramField): void;
};

const handlesByRoot = new WeakMap<Element, DiagramHandle>();

let active = $state<DiagramHandle | null>(null);

export const diagramContext = {
  get active(): DiagramHandle | null {
    void activeEditorState.version;
    return active;
  },
};

export function registerDiagramHandle(root: Element, handle: DiagramHandle): void {
  handlesByRoot.set(root, handle);
}

export function unregisterDiagramHandle(root: Element, handle: DiagramHandle): void {
  handlesByRoot.delete(root);
  if (active === handle) active = null;
}

let pendingActivationId: string | null = null;
let pendingMolecule = false;

/** `molecule` (Insertar › Molécula, ADR-0114): el diagrama nuevo empieza
    en el modo Molécula. */
export function markPendingDiagramActivation(id: string, molecule = false): void {
  pendingActivationId = id;
  pendingMolecule = molecule;
}

/** Activa el diagrama recién insertado; devuelve si pidió el modo
    Molécula. */
export function consumePendingDiagramActivation(id: string, handle: DiagramHandle): boolean {
  if (pendingActivationId !== id) return false;
  pendingActivationId = null;
  active = handle;
  const molecule = pendingMolecule;
  pendingMolecule = false;
  return molecule;
}

/** Ver circuitContext.svelte.ts para por qué `focusin` solo activa y
    nunca desactiva (solo `mousedown`, que un `focus()` programático de
    Tiptap nunca dispara, lo hace), y para por qué esto usa
    `composedPath()` en vez de `target.closest()` en vivo: un `mousedown`
    sobre una forma dispara, en el mismo despacho, un re-render síncrono
    que desconecta el nodo que fue el target original. */
function elementInPath(event: Event, selector: string): Element | null {
  for (const node of event.composedPath()) {
    if (node instanceof Element && node.matches(selector)) return node;
  }
  return null;
}

function activateIfInside(event: Event): void {
  const block = elementInPath(event, ".diagram-block");
  if (block) active = handlesByRoot.get(block) ?? null;
}

function isOutsideDiagramUi(event: Event): boolean {
  // El Inspector edita la forma seleccionada: usarlo no sale del diagrama
  // (mismo motivo que en circuitContext.svelte.ts).
  return (
    !elementInPath(event, ".diagram-block") &&
    !elementInPath(event, ".ribbon") &&
    !elementInPath(event, ".inspector") &&
    // Un diálogo modal (Guardar en Mis figuras, Buscar figura) se abre
    // encima y devuelve el foco al cerrarse: tampoco sale (ADR-0034).
    !elementInPath(event, "dialog[open]")
  );
}

function clearIfOutside(event: Event): void {
  if (isOutsideDiagramUi(event)) active = null;
}

/** Ver circuitContext.svelte.ts: mismo motivo exacto — un `focusin` fuera
    del bloque y de la cinta SÍ desactiva, salvo que apunte a la raíz
    `.tiptap` (el refoco programático de Tiptap, nunca un Tab real). */
function isTiptapRootRefocus(event: Event): boolean {
  return event.target instanceof Element && event.target.classList.contains("tiptap");
}

export function trackDiagramContext(): () => void {
  const onFocusIn = (e: FocusEvent) => {
    activateIfInside(e);
    if (isOutsideDiagramUi(e) && !isTiptapRootRefocus(e)) active = null;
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
