import { mathElement, splitMath } from "./diagramMath";
import { validWrap, wrapAttribute, type FigureWrap } from "./figureWrap";
import {
  avoidingRoute,
  axisToward,
  orthogonalRoute,
  parallelAxes,
  routeHitsBoxes,
  insideBox,
  STUB,
  type Box,
  type Point,
} from "./diagramRouting";
import { Extension, Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import { NodeSelection, Plugin } from "@tiptap/pm/state";
import { insertBlockAtom } from "./insertBlockAtom";
import { diagramSvg, saveImage, svgToPng, type ImageFormat } from "./diagramExport";
import {
  alignToOthers,
  equalGaps,
  equalSizes,
  snapEdge,
  spaceEvenly,
  type Box as GuideBox,
  type Gap,
  type Guide,
} from "./diagramGuides";

/** El corrimiento más chico de dos (alineación o espaciado, ADR-0078). */
const nearer = (a?: number, b?: number) =>
  a === undefined ? b : b === undefined ? a : Math.abs(b) < Math.abs(a) ? b : a;
import { DIAGRAM_TEMPLATES } from "./diagramTemplates";
import { diagramLibrary, type LibraryFigure } from "./diagramLibrary.svelte";
import { figureStyles, styleOfShape, withStyle, type FigureStyle } from "./figureStyles.svelte";
import {
  BASE_LAYER,
  MAX_LAYERS,
  MAX_LAYER_NAME,
  drawOrder,
  isEditable,
  layerOf,
  movedLayer,
  parseLayers,
  serializeLayers,
  stampLayers,
  topEditableLayer,
  type DiagramLayer,
} from "./diagramLayers";
import {
  bendToward,
  curveMid,
  hasPoints,
  isStraight,
  lineBox,
  polylineMid,
  shiftedPoints,
  traceOf,
  validPoints,
  vertices,
  withTrace,
  curveNormal,
  curvePath,
  cyclePath,
} from "./diagramCurves";
import {
  detectGlue,
  gluePoints,
  remapGlue,
  resolveGlue,
  settleGlue,
  type Glue,
  type GlueShape,
  type Point as GluePoint,
} from "./diagramGlue";
import { notices, describeError } from "./notices.svelte";
import { m } from "../i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";
import { closeHistory } from "@tiptap/pm/history";
import {
  atomAt,
  atomLabel,
  bondAt,
  bondBetween,
  bondEnd,
  bondStrokes,
  isBond,
  labelBoxFor,
  nextBondAngle,
  nextOrder,
  ringAtoms,
  ringBonds,
  snapAngle,
  stereoShape,
  withoutAtom,
  chainAtoms,
  markSpot,
  marksOf,
  mechGeometry,
  mechPoint,
  type AtomMark,
  type MechEnd,
  type BondOrder,
  type RingKind,
  type Pt,
  type Stereo,
} from "./moleculeBonds";
import { ELEMENT_KEYS, moleculeTool } from "./moleculeTool.svelte";
import { ribbonRequest } from "./ribbonRequest.svelte";
import { activeEditorState } from "./activeEditorState.svelte";
import {
  linePreset,
  type LinePreset,
  parseLabel,
  placedPoint,
  sideDirection,
  angleOf,
  rotateAround,
  splitAngle,
  tiltedBounds,
  placedPorts,
  primitiveElements,
  symbolDef,
  symbolIcon,
  symbolTransform,
  type Rotation,
} from "./diagramSymbols";
import {
  registerDiagramHandle,
  unregisterDiagramHandle,
  markPendingDiagramActivation,
  consumePendingDiagramActivation,
  type DiagramField,
  type DiagramHandle,
  type DiagramSelection,
  type TextStyleValue,
} from "./diagramContext.svelte";

/**
 * Bloque de diagrama vectorial (M12 — ADR-0011): formas geométricas simples
 * (rectángulo, línea), seleccionables, que se mueven arrastrando (con vista
 * previa local, sin IPC) y se editan con entrada numérica exacta. Sin
 * conectores, restricciones ni cotas con unidad todavía — ADR-0011 decide
 * que esa lógica, cuando exista, va a `engineering-core` (Rust); mientras
 * un diagrama sea solo geometría suelta no hay álgebra que mover ahí, así
 * que la primera porción fue, a propósito, 100 % TypeScript/SVG, igual
 * criterio que la primera porción de tablas (M10) no tocó Rust hasta que
 * hizo falta de verdad.
 *
 * Un arrastre no genera una transacción por cada `mousemove`: se previsualiza
 * localmente (`current`, fuera del documento) y se confirma una sola vez al
 * soltar el mouse (`commit`) — un solo paso de deshacer por arrastre, mismo
 * principio que el debounce del cálculo vivo llevado a su extremo natural
 * (ver ADR-0011 §Por qué).
 *
 * **Segunda porción** (snapping a grilla, ADR-0011 §Enmienda): arrastrar
 * una forma ajusta su posición al punto de grilla más cercano — pero,
 * a diferencia de lo que anticipaba ADR-0011 originalmente, esto NO pasó a
 * `engineering-core`: redondear a un múltiplo de grilla es aritmética
 * trivial (no álgebra de negocio con unidades ni restricciones), y
 * calcularlo en Rust habría exigido un viaje de ida y vuelta por IPC en
 * CADA `mousemove` del arrastre para que la vista previa realmente
 * "enganche" en vivo — justo lo que ADR-0011 ya había descartado por
 * rendimiento. La entrada numérica exacta de los campos sigue sin
 * snapping (es, a propósito, la vía para un valor que no cae en la
 * grilla).
 *
 * **Tercera porción** (snapping a otras formas, mismo criterio que la
 * segunda): arrastrar también engancha a una esquina/extremo de OTRA
 * forma del mismo diagrama cuando cae a menos de `SNAP_RADIUS` — y gana
 * sobre la grilla dentro de ese radio, porque alinear con algo que ya
 * está dibujado suele ser lo que de verdad se buscaba. Sigue siendo pura
 * aritmética de distancias entre coordenadas sueltas (sin unidad), así
 * que sigue en TypeScript por el mismo motivo de la Enmienda.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    diagram: {
      insertDiagram: () => ReturnType;
      /** Un diagrama vacío en el modo Molécula (ADR-0114). */
      insertMolecule: () => ReturnType;
    };
  }
}

/** Figura de una forma de caja (séptima porción, paleta de formas): todas
    comparten la geometría de un rectángulo (x, y, ancho, alto), así que
    mover, redimensionar, enganchar, escribir texto y el Inspector valen
    igual para cualquiera; solo cambia cómo se dibuja y dónde la recorta
    un conector. */
export type Figure = "rect" | "rounded" | "ellipse" | "diamond" | "parallelogram" | "text";

export const FIGURES: readonly Figure[] = [
  "rect",
  "rounded",
  "ellipse",
  "diamond",
  "parallelogram",
  "text",
];

/** Tamaño con el que entra cada figura nueva (unidades del diagrama,
    múltiplos de la grilla). */
const FIGURE_SIZE: Record<Figure, { width: number; height: number }> = {
  rect: { width: 120, height: 80 },
  rounded: { width: 120, height: 80 },
  ellipse: { width: 120, height: 80 },
  diamond: { width: 120, height: 80 },
  parallelogram: { width: 140, height: 80 },
  text: { width: 120, height: 40 },
};
const LINE_SIZE = { width: 140, height: 100 };

/** Vértices de las figuras poligonales, relativos a la caja. */
function figurePolygon(
  figure: Figure,
  box: { x: number; y: number; width: number; height: number },
): { x: number; y: number }[] | null {
  const { x, y, width: w, height: h } = box;
  if (figure === "diamond")
    return [
      { x: x + w / 2, y },
      { x: x + w, y: y + h / 2 },
      { x: x + w / 2, y: y + h },
      { x, y: y + h / 2 },
    ];
  if (figure === "parallelogram") {
    const skew = Math.min(w * 0.2, h * 0.5);
    return [
      { x: x + skew, y },
      { x: x + w, y },
      { x: x + w - skew, y: y + h },
      { x, y: y + h },
    ];
  }
  return null;
}

/** Punto donde el rayo desde el centro de la caja hacia `(dx, dy)` sale
    del contorno de la figura: recorte real para elipse y polígonos, no
    el de la caja que los contiene. */
export function figureOutlinePoint(
  figure: Figure,
  box: { x: number; y: number; width: number; height: number },
  dx: number,
  dy: number,
): { x: number; y: number } {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const a = box.width / 2;
  const b = box.height / 2;
  let scale: number;
  if (figure === "ellipse") {
    scale = 1 / Math.hypot(dx / a, dy / b);
  } else {
    const polygon = figurePolygon(figure, box);
    if (polygon) {
      // Menor t > 0 con centro + t·(dx,dy) sobre algún lado del polígono.
      scale = Infinity;
      for (let i = 0; i < polygon.length; i++) {
        const p = polygon[i];
        const q = polygon[(i + 1) % polygon.length];
        const ex = q.x - p.x;
        const ey = q.y - p.y;
        const den = dx * ey - dy * ex;
        if (den === 0) continue;
        const t = ((p.x - cx) * ey - (p.y - cy) * ex) / den;
        const u = ((p.x - cx) * dy - (p.y - cy) * dx) / den;
        if (t > 0 && u >= 0 && u <= 1) scale = Math.min(scale, t);
      }
      if (!Number.isFinite(scale)) scale = 0;
    } else {
      scale = Math.min(
        dx === 0 ? Infinity : Math.abs(a / dx),
        dy === 0 ? Infinity : Math.abs(b / dy),
      );
    }
  }
  return { x: cx + dx * scale, y: cy + dy * scale };
}

export type RectShape = {
  id: string;
  kind: "rect";
  /** Carga o par de electrones de un átomo (ADR-0114): un texto suelto
      junto a él (+, −, ··). */
  mark?: AtomMark;
  /** Una figura (`Figure`) o un símbolo de biblioteca (`statics.pin`,
      ver diagramSymbols.ts). Ausente en diagramas anteriores: "rect". */
  figure?: string;
  /** Giro del símbolo en pasos de 90° y volteo horizontal (solo
      símbolos; la caja guardada ya tiene ancho y alto girados). */
  rotation?: Rotation;
  flip?: boolean;
  /** Giro libre (ADR-0016 §Giro libre): grados de más sobre `rotation`,
      entre −45 y 45, sobre el centro de la caja (solo símbolos). */
  tilt?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Texto dentro del rectángulo, centrado y con ajuste de línea (los
      saltos de línea escritos se respetan). Ausente en diagramas
      anteriores: equivale a vacío. */
  text?: string;
} & TextStyle &
  Grouping;

/** Estilo del texto de una forma (ADR-0016 §Texto, orden y grupos). Todo
    opcional: sin él, como antes (texto de figura derecho, etiqueta en
    cursiva como una variable). */
export type TextStyle = {
  textSize?: TextSize;
  bold?: boolean;
  /** Sin el campo: cursiva en etiquetas, derecho en figuras. */
  italic?: boolean;
  /** Trazo y relleno (ADR-0016 §Trazo y relleno). Sin el campo: trazo
      normal y el color de la hoja. El relleno solo en figuras. */
  stroke?: "thin" | "normal" | "thick";
  fill?: "paper" | "none" | "gray" | "blue" | "green" | "yellow" | "red" | "hatch";
};

/** Clases del trazo y del relleno de una forma. */
function paintClasses(shape: TextStyle): string {
  return (
    (shape.stroke && shape.stroke !== "normal" ? ` diagram-stroke-${shape.stroke}` : "") +
    (shape.fill && shape.fill !== "paper" ? ` diagram-fill-${shape.fill}` : "")
  );
}

export type TextSize = "small" | "normal" | "large" | "huge";

/** Factor del tamaño de letra sobre el de siempre. */
export const TEXT_SCALE: Record<TextSize, number> = {
  small: 0.8,
  normal: 1,
  large: 1.4,
  huge: 1.9,
};

/** Pertenencia a un grupo permanente (Agrupar): las formas con el mismo
    `group` se seleccionan, mueven, copian y borran juntas. */
type Grouping = {
  group?: string;
  /** Capa del lienzo (ADR-0035); sin el campo, la de más abajo. */
  layer?: string;
  /** Pegado a otra forma (ADR-0016 §Pegado): la sigue cuando se mueve. */
  glue?: Glue[];
};

export type LineShape = {
  id: string;
  kind: "line";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Puntas de flecha, línea punteada y etiqueta (una fuerza "F_1", una
      cota "L"). Todo opcional: una línea anterior queda igual. */
  arrowStart?: boolean;
  arrowEnd?: boolean;
  dashed?: boolean;
  text?: string;
  /** Curva (ADR-0016 §Curvas y gráficas): cuánto se corre el punto del
      medio a un costado de la recta. Sin el campo, una recta; con él, se
      ve la manija para doblarla. */
  bend?: number;
  /** Arco de círculo en vez de Bézier (ADR-0038); ver `CurveLike.arc`. */
  arc?: boolean;
  /** Vértices de en medio: polilínea o curva libre (ADR-0038). */
  points?: { x: number; y: number }[];
  /** Con `points`, una curva suave por todos ellos. */
  smooth?: boolean;
  /** Zona sombreada (ADR-0016 §Zonas sombreadas): el área entre la línea
      o curva y la horizontal y = `shadeTo` (el eje de una gráfica), como
      el trabajo bajo un proceso en un diagrama P-v. */
  shadeTo?: number;
  /** Área de un ciclo (ADR-0016 §Área de un ciclo): las otras líneas o
      curvas que, con esta, cierran una figura; se sombrea lo encerrado
      mientras sigan cerrándola. */
  cycle?: string[];
  /** Enlace de una molécula dibujada enlace por enlace (ADR-0112):
      sencillo, doble o triple. Sus extremos son los átomos. */
  bond?: BondOrder;
  /** Cuña (hacia el lector) o cuña punteada (hacia atrás), angosta en
      el extremo 1 (ADR-0113). */
  stereo?: Stereo;
  /** Flecha de mecanismo (ADR-0114): sus extremos siguen a un enlace, a
      un átomo o a un par; los puntos guardados se rehacen de ellos. */
  mech?: { from: MechEnd; to: MechEnd };
} & TextStyle &
  Grouping;

/** Un conector (M12, cuarta porción, ADR-0011 §Cuarta porción): a
    diferencia de `RectShape`/`LineShape`, no tiene coordenadas propias —
    referencia dos formas existentes por id, y sus puntos visibles se
    calculan en cada render (ver `connectorEndpoints`), nunca se guardan.
    Por eso no es arrastrable y no participa como origen de `snapAnchor`. */
export type ConnectorShape = {
  id: string;
  kind: "connector";
  fromId: string;
  toId: string;
  /** Punto de conexión del símbolo en cada extremo (índice en sus
      `ports`); sin él, el conector se recorta en el contorno. */
  fromPort?: number;
  toPort?: number;
  /** Trazado: recto (lo que tenían todos antes) o con codos a 90°. Los
      conectores nuevos son ortogonales; sin el campo, rectos. */
  route?: "straight" | "orthogonal";
  /** Punta al final (sin el campo: sí, como antes) y al inicio. */
  arrowEnd?: boolean;
  arrowStart?: boolean;
  dashed?: boolean;
  text?: string;
  /** Coordenada del tramo del medio, fijada a mano arrastrándolo (x si el
      conector sale y entra en horizontal, y si en vertical). Sin ella, el
      tramo va a mitad de camino y el trazado esquiva las otras formas. */
  mid?: number;
  /** Capa del lienzo (ADR-0035). */
  layer?: string;
} & TextStyle;

/** Estilo efectivo del texto de una forma, para el Inspector. */
function styleOf(shape: DiagramShape): TextStyleValue {
  const label = shape.kind !== "rect" || !!symbolDef(shape.figure);
  return {
    size: shape.textSize ?? "normal",
    bold: !!shape.bold,
    italic: shape.italic ?? label,
    stroke: shape.stroke ?? "normal",
    fill: label ? null : (shape.fill ?? "paper"),
  };
}

const textScale = (shape: TextStyle) => TEXT_SCALE[shape.textSize ?? "normal"] ?? 1;

/** Aplica el estilo de texto de una forma a su caja de texto: `base` es
    el tamaño de siempre y `italicByDefault`, si va en cursiva sin decir
    nada (las etiquetas, que son variables). */
function applyTextStyle(el: HTMLElement, style: TextStyle, base: number, italicByDefault: boolean) {
  if (style.textSize && style.textSize !== "normal") {
    el.style.fontSize = `${base * textScale(style)}px`;
  }
  if (style.bold) el.style.fontWeight = "bold";
  const italic = style.italic ?? italicByDefault;
  if (italic !== italicByDefault) el.style.fontStyle = italic ? "italic" : "normal";
}

/** La figura de caja con que se dibuja una forma: un símbolo de
    biblioteca o una figura desconocida se trata como rectángulo para el
    contorno (recorte de conectores). */
function boxFigure(shape: RectShape): Figure {
  return (FIGURES as readonly string[]).includes(shape.figure ?? "")
    ? (shape.figure as Figure)
    : "rect";
}

export type DiagramShape = RectShape | LineShape | ConnectorShape;

/** Tamaño del lienzo de un diagrama, en unidades (1 unidad = 1 px a
    tamaño natural). Cada diagrama tiene el suyo (ADR-0016 §Tamaño del
    lienzo); sin los atributos, el de siempre. */
export const DEFAULT_CANVAS = { width: 560, height: 360 };
/** Límites del tamaño del lienzo: más chico no sirve; más grande que esto
    ya no cabe en ninguna hoja ni a la mitad de escala. */
export const CANVAS_MIN = { width: 160, height: 100 };
export const CANVAS_MAX = { width: 2000, height: 3000 };

/** Ancho y alto del lienzo: en la grilla, dentro de los límites y nunca
    menos que `atLeast` (lo dibujado, que no se recorta). */
export function canvasSize(
  width: number,
  height: number,
  atLeast: { width: number; height: number } = { width: 0, height: 0 },
): { width: number; height: number } {
  const fit = (v: number, min: number, max: number, content: number) => {
    const n = Number.isFinite(v) ? v : min;
    const lower = Math.max(min, Math.ceil(content / GRID_SIZE) * GRID_SIZE);
    return Math.min(Math.max(Math.round(n / GRID_SIZE) * GRID_SIZE, lower), Math.max(max, lower));
  };
  return {
    width: fit(width, CANVAS_MIN.width, CANVAS_MAX.width, atLeast.width),
    height: fit(height, CANVAS_MIN.height, CANVAS_MAX.height, atLeast.height),
  };
}

/** Hasta dónde llega lo dibujado (borde derecho y de abajo). */
export function drawingExtent(shapes: readonly DiagramShape[]): { width: number; height: number } {
  let width = 0;
  let height = 0;
  for (const s of shapes) {
    if (s.kind === "rect") {
      const b = tiltedBounds(s);
      width = Math.max(width, b.x + b.width);
      height = Math.max(height, b.y + b.height);
    } else if (s.kind === "line") {
      const b = withShade(s, lineBox(s));
      width = Math.max(width, b.x + b.width);
      height = Math.max(height, b.y + b.height);
    }
  }
  return { width, height };
}
/** Caja de lo dibujado (con giros, curvas y sombreados), desde su
    esquina de arriba a la izquierda. */
function drawingBox(shapes: readonly DiagramShape[]) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const s of shapes) {
    if (s.kind === "connector") continue;
    const b = s.kind === "rect" ? tiltedBounds(s) : withShade(s, lineBox(s));
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.width);
    y1 = Math.max(y1, b.y + b.height);
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null;
}

/** Prefijo del ítem de galería de una figura de Mis figuras (ADR-0034). */
export const LIBRARY_ITEM = "lib:";

/** Tamaño de la grilla (unidades del diagrama): el rectángulo por defecto
    (40, 40, 160×100) cae justo en ella a propósito, para que el primer
    diagrama ya se vea alineado. */
const GRID_SIZE = 20;

/** Primer hueco libre (recorrido por filas, de izquierda a derecha y de
    arriba abajo, sobre la grilla) donde una forma nueva de `width`×`height`
    no toca ninguna forma existente, con un margen de una celda. Así una
    forma agregada desde la cinta aparece al lado de la anterior —como se
    arma un diagrama de flujo— en vez de encimada sobre ella. Si el lienzo
    está lleno, cae en escalera sobre la esquina superior izquierda. */
export function freeSlot(
  existing: readonly DiagramShape[],
  width: number,
  height: number,
  canvas: { width: number; height: number } = DEFAULT_CANVAS,
): { x: number; y: number } {
  const margin = GRID_SIZE;
  const boxes = existing.flatMap((shape) => {
    if (shape.kind === "rect")
      return [{ x0: shape.x, y0: shape.y, x1: shape.x + shape.width, y1: shape.y + shape.height }];
    if (shape.kind === "line") {
      const b = lineBox(shape);
      return [
        {
          x0: b.x,
          y0: b.y,
          x1: b.x + b.width,
          y1: b.y + b.height,
        },
      ];
    }
    return [];
  });
  const start = 2 * GRID_SIZE;
  for (let y = start; y + height <= canvas.height - GRID_SIZE; y += GRID_SIZE) {
    for (let x = start; x + width <= canvas.width - GRID_SIZE; x += GRID_SIZE) {
      const clear = boxes.every(
        (b) =>
          x + width + margin <= b.x0 ||
          b.x1 + margin <= x ||
          y + height + margin <= b.y0 ||
          b.y1 + margin <= y,
      );
      if (clear) return { x, y };
    }
  }
  const step = (existing.length % 8) * GRID_SIZE;
  return { x: start + step, y: start + step };
}
const snap = (v: number) => Math.round(v / GRID_SIZE) * GRID_SIZE;
/** Radio (unidades del diagrama) dentro del cual arrastrar engancha a una
    esquina/extremo de OTRA forma en vez de a la grilla (tercera porción). */
const SNAP_RADIUS = 12;
/** Ángulos notables (quinta porción) cada 45°, y la tolerancia (en
    grados) dentro de la cual arrastrar el extremo de una línea se fija
    a uno exacto en vez de quedar en el ángulo crudo del cursor. */
const ANGLE_SNAP_STEP_DEG = 45;
const ANGLE_SNAP_TOLERANCE_DEG = 6;

/** Manija de redimensionar un rectángulo (sexta porción, ADR-0011): 4
    esquinas (cambian ancho y alto juntos) + 4 puntos medios de borde
    (cambian solo uno de los dos). */
type ResizeHandle = "nw" | "ne" | "sw" | "se" | "n" | "s" | "e" | "w";
/** Ancho/alto nunca bajan de esto al redimensionar — mismo motivo que el
    guard de línea de longitud cero de la quinta porción: un rectángulo
    de tamaño 0 es invisible y sin área de clic, un fantasma del que solo
    se puede salir deshaciendo de inmediato. */
const MIN_RECT_SIZE = 1;

/** Formas por defecto al insertar: un rectángulo visible de entrada, igual
    criterio que un cálculo o una gráfica no empiezan completamente vacíos. */
/** Las flechas de mecanismo con sus puntos rehechos desde sus extremos
    (ADR-0114); la curva que les dio el usuario se queda. Una flecha cuyo
    enlace o par ya no está se queda donde estaba. */
function withMechanisms(list: DiagramShape[]): DiagramShape[] {
  if (!list.some((s) => s.kind === "line" && s.mech)) return list;
  return list.map((s) => {
    if (s.kind !== "line" || !s.mech) return s;
    const g = mechGeometry(list, s.mech.from, s.mech.to, s.bend);
    if (!g) return s;
    if (g.x1 === s.x1 && g.y1 === s.y1 && g.x2 === s.x2 && g.y2 === s.y2 && g.bend === s.bend)
      return s;
    return { ...s, ...g };
  });
}

function defaultShapes(): DiagramShape[] {
  return [{ id: newId(), kind: "rect", x: 40, y: 40, width: 160, height: 100 }];
}

/** Lee `shapes` del HTML: JSON inválido o ausente es un diagrama vacío,
    nunca un error (igual criterio que `normalizeHeaderFooter`, M05). */
function parseShapes(raw: string | null): DiagramShape[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Vértices de en medio que no son puntos (un archivo dañado o
    // editado a mano): la línea queda recta, no con un trazo roto.
    return (parsed as DiagramShape[]).map((shape) => {
      if (shape?.kind !== "line" || shape.points === undefined || validPoints(shape.points)) {
        return shape;
      }
      const { points: _points, smooth: _smooth, ...rest } = shape;
      return rest;
    });
  } catch {
    return [];
  }
}

const svgNS = "http://www.w3.org/2000/svg";

/** Distancia de la manija de girar al borde de arriba del símbolo. */
const ROTATE_HANDLE_GAP = 24;

/** Transformación SVG que inclina algo con un símbolo (`tilt`). */
function tiltTransform(shape: RectShape): string {
  return `rotate(${shape.tilt ?? 0} ${shape.x + shape.width / 2} ${shape.y + shape.height / 2})`;
}

/** Ancho y alto del marco natural (sin girar) de un símbolo colocado. */
function naturalSizeOf(shape: RectShape): { w: number; h: number } {
  const quarter = (shape.rotation ?? 0) % 180 !== 0;
  return quarter ? { w: shape.height, h: shape.width } : { w: shape.width, h: shape.height };
}

type LabelBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  align: "start" | "center" | "end";
};
const LABEL_W = 120;
const LABEL_H = 22;

/** Llena `el` con el texto de una etiqueta en notación de libro
    (subíndices, superíndices, griegas; ver `parseLabel`). Nodos de texto,
    nunca HTML: el texto del usuario no se interpreta. */
function fillLabel(box: HTMLElement, text: string) {
  // Todo en una sola línea de texto: si cada pedazo fuera un elemento de
  // la caja flexible, se perderían los espacios de las orillas y el
  // subíndice no bajaría.
  const el = document.createElement("span");
  box.replaceChildren(el);
  // `$…$`: fórmula en LaTeX (ADR-0033); lo demás, la notación simple.
  for (const part of splitMath(text)) {
    if (part.math) {
      const math = mathElement(part.text);
      el.append(math ?? document.createTextNode(`$${part.text}$`));
      continue;
    }
    for (const run of parseLabel(part.text)) {
      if (run.kind === "normal") {
        el.append(document.createTextNode(run.text));
      } else {
        const sub = document.createElement(run.kind);
        sub.textContent = run.text;
        el.append(sub);
      }
    }
  }
}

/** Miniatura de una figura que sigue al puntero mientras se la arrastra
    desde la galería "Formas" de la cinta (trazo en `currentColor`). */
/** Miniatura de una figura de Mis figuras que sigue al puntero mientras
    se arrastra desde la cinta: su SVG como imagen (no se ejecuta nada). */
function libraryIcon(figure: LibraryFigure): HTMLImageElement {
  const img = document.createElement("img");
  img.alt = "";
  img.src = libraryThumbnailUrl(figure.thumbnail);
  const scale = Math.min(1, 64 / Math.max(figure.width, figure.height, 1));
  img.width = Math.max(8, Math.round(figure.width * scale));
  img.height = Math.max(8, Math.round(figure.height * scale));
  return img;
}

/** La miniatura como dirección `data:` para un `<img>`. */
export function libraryThumbnailUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function paletteIcon(figure: Figure | "line"): SVGSVGElement {
  const icon = document.createElementNS(svgNS, "svg") as SVGSVGElement;
  icon.setAttribute("viewBox", "0 0 32 24");
  icon.setAttribute("width", "32");
  icon.setAttribute("height", "24");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "1.5");
  const box = { x: 3, y: 4, width: 26, height: 16 };
  let el: SVGElement;
  if (figure === "line") {
    el = document.createElementNS(svgNS, "line");
    el.setAttribute("x1", "4");
    el.setAttribute("y1", "20");
    el.setAttribute("x2", "28");
    el.setAttribute("y2", "4");
  } else if (figure === "ellipse") {
    el = document.createElementNS(svgNS, "ellipse");
    el.setAttribute("cx", "16");
    el.setAttribute("cy", "12");
    el.setAttribute("rx", "13");
    el.setAttribute("ry", "8");
  } else if (figure === "text") {
    el = document.createElementNS(svgNS, "text");
    el.setAttribute("x", "16");
    el.setAttribute("y", "17");
    el.setAttribute("text-anchor", "middle");
    el.setAttribute("font-size", "14");
    el.setAttribute("font-family", "serif");
    el.setAttribute("fill", "currentColor");
    el.setAttribute("stroke", "none");
    el.textContent = "T";
  } else {
    const polygon = figurePolygon(figure, box);
    if (polygon) {
      el = document.createElementNS(svgNS, "polygon");
      el.setAttribute("points", polygon.map((p) => `${p.x},${p.y}`).join(" "));
    } else {
      el = document.createElementNS(svgNS, "rect");
      el.setAttribute("x", String(box.x));
      el.setAttribute("y", String(box.y));
      el.setAttribute("width", String(box.width));
      el.setAttribute("height", String(box.height));
      if (figure === "rounded") {
        el.setAttribute("rx", "5");
        el.setAttribute("ry", "5");
      }
    }
  }
  icon.appendChild(el);
  return icon;
}

/** Qué forma está seleccionada en cada diagrama, por id del BLOQUE (no de
    la instancia de `NodeView`): la selección es estado de interfaz, nunca
    un atributo del nodo (no debe generar su propio paso de deshacer), pero
    debe sobrevivir a que ProseMirror reconstruya el `NodeView` — como pasa,
    por ejemplo, al deshacer un arrastre — para no perder el resaltado de
    algo que seguía ahí. */
const selectionByDiagram = new Map<string, string | null>();

/** Selección de varias formas a la vez (recuadro, o Mayús/Ctrl+clic), por
    id de bloque, con el mismo criterio que `selectionByDiagram`. Con dos o
    más formas aquí, la selección simple queda vacía (no hay manijas ni
    puntos de conexión: se mueven, alinean, copian o borran juntas). */
const groupByDiagram = new Map<string, string[]>();

/** Portapapeles de formas: interno de la aplicación (no el del sistema,
    que no sabe de formas), compartido entre diagramas para poder copiar
    de uno y pegar en otro. Guarda copias, no referencias. */
let shapeClipboard: DiagramShape[] = [];

/** Teclado de cada diagrama (por id de bloque): lo consulta
    `DiagramKeys` cuando el bloque es la selección del documento. */
const keyHandlers = new Map<string, (event: KeyboardEvent) => boolean>();

/** La forma trasladada `dx`, `dy` (sin ajuste a grilla). */
function translatedShape<T extends RectShape | LineShape>(shape: T, dx: number, dy: number): T {
  if (shape.kind === "rect") return { ...shape, x: shape.x + dx, y: shape.y + dy };
  return {
    ...shape,
    ...(shape.shadeTo !== undefined ? { shadeTo: shape.shadeTo + dy } : {}),
    ...shiftedPoints(shape, dx, dy),
    x1: shape.x1 + dx,
    y1: shape.y1 + dy,
    x2: shape.x2 + dx,
    y2: shape.y2 + dy,
  };
}

/** Borde del lienzo que se arrastra: derecho, de abajo o la esquina. */
type CanvasEdge = "e" | "s" | "se";

/** La caja que encierra varias cajas. */
function unionBox(boxes: { x: number; y: number; width: number; height: number }[]) {
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.width));
  const y1 = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** Caja que ocupa una forma (una línea, la de sus dos extremos). */
function shapeBounds(shape: RectShape | LineShape) {
  if (shape.kind === "rect") return tiltedBounds(shape);
  return withShade(shape, lineBounds(shape));
}

function lineBounds(shape: LineShape) {
  return lineBox(shape);
}

/** La caja de una línea, agrandada hasta su zona sombreada. */
function withShade(shape: LineShape, b: { x: number; y: number; width: number; height: number }) {
  if (shape.shadeTo === undefined) return b;
  const top = Math.min(b.y, shape.shadeTo);
  const bottom = Math.max(b.y + b.height, shape.shadeTo);
  return { x: b.x, y: top, width: b.width, height: bottom - top };
}

/** Trayecto de la zona sombreada: la línea o curva y, de vuelta, por la
    horizontal y = `shadeTo`. */
function shadePath(shape: LineShape): string {
  const edge = curvePath(shape);
  return `${edge} L ${shape.x2} ${shape.shadeTo} L ${shape.x1} ${shape.shadeTo} Z`;
}

export type OrderMode = "front" | "forward" | "backward" | "back";

/** Cambia el orden de dibujo (lo de más adelante tapa lo de atrás) de las
    formas `ids`, conservando el orden entre ellas: al frente, al fondo, o
    un lugar hacia adelante o hacia atrás (saltando las también
    seleccionadas). Los conectores no cuentan: siempre van debajo. */
export function reorderedShapes(
  all: readonly DiagramShape[],
  ids: ReadonlySet<string>,
  mode: OrderMode,
): DiagramShape[] {
  const connectors = all.filter((s) => s.kind === "connector");
  const others = all.filter((s) => s.kind !== "connector");
  const picked = others.filter((s) => ids.has(s.id));
  const rest = others.filter((s) => !ids.has(s.id));
  let next: DiagramShape[];
  if (mode === "front") next = [...rest, ...picked];
  else if (mode === "back") next = [...picked, ...rest];
  else {
    next = [...others];
    if (mode === "forward") {
      for (let i = next.length - 2; i >= 0; i--) {
        if (ids.has(next[i].id) && !ids.has(next[i + 1].id)) {
          [next[i], next[i + 1]] = [next[i + 1], next[i]];
        }
      }
    } else {
      for (let i = 1; i < next.length; i++) {
        if (ids.has(next[i].id) && !ids.has(next[i - 1].id)) {
          [next[i], next[i - 1]] = [next[i - 1], next[i]];
        }
      }
    }
  }
  return [...next, ...connectors];
}

export type AlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";

/** Alinea las formas por el borde o el centro de la caja que las
    contiene a todas (como Word y draw.io). */
export function alignedShapes<T extends RectShape | LineShape>(items: T[], mode: AlignMode): T[] {
  const boxes = items.map(shapeBounds);
  const left = Math.min(...boxes.map((b) => b.x));
  const top = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  return items.map((shape, i) => {
    const b = boxes[i];
    const dx =
      mode === "left"
        ? left - b.x
        : mode === "right"
          ? right - (b.x + b.width)
          : mode === "center"
            ? (left + right) / 2 - (b.x + b.width / 2)
            : 0;
    const dy =
      mode === "top"
        ? top - b.y
        : mode === "bottom"
          ? bottom - (b.y + b.height)
          : mode === "middle"
            ? (top + bottom) / 2 - (b.y + b.height / 2)
            : 0;
    return translatedShape(shape, dx, dy);
  });
}

/** Reparte las formas con el mismo espacio entre una y otra: las de los
    extremos quedan donde están (en el orden de sus centros). */
export function distributedShapes<T extends RectShape | LineShape>(
  items: T[],
  axis: "horizontal" | "vertical",
): T[] {
  const h = axis === "horizontal";
  const entries = items.map((shape) => {
    const b = shapeBounds(shape);
    return { shape, start: h ? b.x : b.y, size: h ? b.width : b.height };
  });
  const order = [...entries].sort((a, b) => a.start + a.size / 2 - (b.start + b.size / 2));
  const first = order[0];
  const last = order[order.length - 1];
  const span = last.start + last.size - first.start;
  const gap = (span - order.reduce((sum, e) => sum + e.size, 0)) / (order.length - 1);
  const moved = new Map<T, T>();
  let cursor = first.start;
  for (const e of order) {
    const d = cursor - e.start;
    moved.set(e.shape, translatedShape(e.shape, h ? d : 0, h ? 0 : d));
    cursor += e.size + gap;
  }
  return items.map((shape) => moved.get(shape)!);
}

/** Punto del cliente (coordenadas de pantalla) al espacio del `viewBox` del
    SVG, independiente de a qué tamaño esté renderizado — necesario porque
    el arrastre ocurre en píxeles de pantalla pero las formas se guardan en
    unidades del diagrama. */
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

/** Nombre de una forma para leerlo en el Inspector: "Viga", o
    "Rectángulo «Caldera»" si tiene texto. */
function shapeName(shape: RectShape | LineShape): string {
  const base =
    shape.kind === "line"
      ? m.diagram.kinds.line
      : (m.diagram.figures[shape.figure ?? "rect"] ??
        m.diagram.symbols[shape.figure ?? ""] ??
        m.diagram.kinds.rect);
  const text = shape.text?.trim();
  return text ? `${base} «${text}»` : base;
}

/** Puntos de conexión de un símbolo ubicado; ninguno si es una figura. */
function portsOf(shape: GlueShape & { kind: "rect" }): GluePoint[] {
  const rect = shape as unknown as RectShape;
  const def = symbolDef(rect.figure);
  return def ? placedPorts(def, rect) : [];
}

/** Las formas en vista previa mientras se arrastran las de `moving`: las
    que se arrastran sin su madre se despegan (solo en la vista previa) y
    las pegadas a ellas las siguen. */
function previewGlued(preview: DiagramShape[], moving: ReadonlySet<string>): DiagramShape[] {
  const loose = preview.map((s) => {
    if (s.kind === "connector" || !s.glue || !moving.has(s.id)) return s;
    if (s.glue.every((g) => moving.has(g.to))) return s;
    const { glue: _glue, ...rest } = s;
    return rest as DiagramShape;
  });
  return resolveGlue(loose as GlueShape[], portsOf) as DiagramShape[];
}

function createDiagramNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;
    let shapes = parseShapes(node.attrs.shapes);
    /** Capas del lienzo (ADR-0035), de abajo hacia arriba. */
    let layers = parseLayers(node.attrs.layers);
    /** Capa a la que van las formas nuevas: no se guarda (como en
        draw.io, es de la sesión); al abrir, la de más arriba. */
    let activeLayer = topEditableLayer(layers) ?? layers[layers.length - 1].id;
    /** Se puede seleccionar y cambiar (su capa no está oculta ni bloqueada). */
    const editableShape = (s: DiagramShape) => isEditable(s, layers);
    /** Tamaño del lienzo guardado en el nodo (ADR-0016 §Tamaño del lienzo). */
    const storedCanvas = () =>
      canvasSize(
        Number(node.attrs.width ?? DEFAULT_CANVAS.width),
        Number(node.attrs.height ?? DEFAULT_CANVAS.height),
      );
    let canvas = storedCanvas();
    /** El bloque está seleccionado en el documento: se ven las manijas del lienzo. */
    let blockSelected = false;
    const getSelected = () => selectionByDiagram.get(node.attrs.id) ?? null;
    const getGroup = () => groupByDiagram.get(node.attrs.id) ?? [];
    /** Selecciona UNA forma (o ninguna): deshace cualquier grupo. */
    const setSelected = (id: string | null) => {
      groupByDiagram.delete(node.attrs.id);
      selectionByDiagram.set(node.attrs.id, id);
    };
    /** Las formas seleccionadas: el grupo, o la única forma. */
    const selectedIds = (): string[] => {
      const group = getGroup();
      if (group.length) return group;
      const one = getSelected();
      return one ? [one] : [];
    };
    /** Selecciona varias formas; con una o ninguna, es selección simple. */
    const selectMany = (ids: string[]) => {
      if (ids.length <= 1) {
        setSelected(ids[0] ?? null);
        return;
      }
      setSelected(null);
      groupByDiagram.set(node.attrs.id, ids);
    };
    /** `ids` más todas las formas de los grupos (Agrupar) a los que
        pertenezca alguna de ellas, sin repetir. */
    const withGroups = (ids: string[]): string[] => {
      const groups = new Set(
        shapes.flatMap((s) =>
          s.kind !== "connector" && s.group && ids.includes(s.id) ? [s.group] : [],
        ),
      );
      const out = [...ids];
      for (const s of shapes) {
        if (s.kind !== "connector" && s.group && groups.has(s.group) && !out.includes(s.id)) {
          out.push(s.id);
        }
      }
      // Lo de una capa oculta o bloqueada no entra (ADR-0035).
      return out.filter((id) => {
        const s = shapes.find((x) => x.id === id);
        return !s || editableShape(s);
      });
    };

    // Estado del modo "Conectar" (ADR-0011 §Cuarta porción): ninguno de los
    // dos es un atributo del nodo — son efímeros, como `dragging` más
    // abajo. Declarados ya aquí (no junto a `dragging`) porque
    // `renderShapes` los lee y el primer `render()` corre antes de donde
    // `dragging` se declara hoy.
    let connectMode = false;
    let pendingConnectFrom: string | null = null;
    // Modo "Molécula" (ADR-0112): cada clic o arrastre dibuja un enlace.
    let bondMode = false;

    const dom = document.createElement("div");
    dom.className = "diagram-block";

    // Escenario: el lienzo y, encima, el editor de texto en el lugar
    // (posición en % del `viewBox`, así sigue al lienzo a cualquier ancho).
    const stage = document.createElement("div");
    stage.className = "diagram-stage";

    const svg = document.createElementNS(svgNS, "svg") as SVGSVGElement;
    svg.setAttribute("class", "diagram-canvas");
    /** Lleva el tamaño del lienzo al SVG: a tamaño natural, salvo que no
        quepa en el ancho de la columna (ahí se achica entero). */
    function applyCanvasSize(size: { width: number; height: number }) {
      svg.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
      svg.style.maxWidth = `${size.width}px`;
      stage.style.maxWidth = `${size.width}px`;
      // Ancho de la figura flotante (ADR-0040).
      dom.style.setProperty("--diagram-width", `${size.width}px`);
    }
    /** Texto alrededor (ADR-0040): el bloque flota a un lado. */
    function applyWrap() {
      const wrap = validWrap(node.attrs.wrap);
      if (wrap === "none") dom.removeAttribute("data-ink-wrap");
      else dom.setAttribute("data-ink-wrap", wrap);
    }
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", m.diagram.name);

    stage.append(svg);
    dom.append(stage);
    applyCanvasSize(canvas);
    applyWrap();

    /** Guarda las formas nuevas en el documento (un paso de deshacer), con
        los pegados asentados: las formas pegadas siguen a sus madres
        (`settleGlue`; `keep` y `explicit` como ahí). */
    const commit = (
      raw: DiagramShape[],
      glueOptions: { keep?: ReadonlySet<string>; explicit?: ReadonlySet<string> } = {},
      /** Un paso de deshacer propio aunque siga muy rápido a otro (cada
          enlace de una molécula, ADR-0112). */
      ownStep = false,
    ) => {
      const placed = placeNew(raw);
      if (!placed) return;
      raw = placed;
      const next = settleGlue(
        shapes as GlueShape[],
        raw as GlueShape[],
        portsOf,
        glueOptions,
      ) as DiagramShape[];
      shapes = withMechanisms(next);
      const pos = getPos();
      if (typeof pos !== "number") return;
      const tr = editor.view.state.tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        shapes: JSON.stringify(shapes),
      });
      editor.view.dispatch(ownStep ? closeHistory(tr) : tr);
    };

    const selectedShape = () => shapes.find((s) => s.id === getSelected()) ?? null;

    /** Lleva relleno: una figura, no un símbolo ni una línea. */
    const canFill = (s: DiagramShape) => s.kind === "rect" && !symbolDef(s.figure);

    /** Estilo de la forma seleccionada (la primera, si son varias), para
        copiarlo o guardarlo (ADR-0037). */
    function captureStyle(): FigureStyle | null {
      const first = shapes.find((s) => s.id === selectedIds()[0]);
      return first ? styleOfShape(first, canFill(first)) : null;
    }

    /** Aplica un estilo a todo lo seleccionado, en un paso de deshacer. */
    function applyStyle(style: FigureStyle) {
      const ids = new Set(selectedIds());
      if (!ids.size) return;
      commit(shapes.map((s) => (ids.has(s.id) ? withStyle(s, style, canFill(s)) : s)));
      render();
    }

    /** Nombre visible de una capa. */
    const layerName = (layer: DiagramLayer) =>
      layer.name || m.diagram.layers.defaultName(layers.indexOf(layer) + 1);

    /** Las formas nuevas de `raw` van a la capa actual (ADR-0035). `null`
        si esa capa está oculta o bloqueada: no se agrega nada y se avisa. */
    function placeNew(raw: DiagramShape[]): DiagramShape[] | null {
      const old = new Set(shapes.map((s) => s.id));
      if (raw.every((s) => old.has(s.id))) return raw;
      const target = layers.find((l) => l.id === activeLayer) ?? layers[layers.length - 1];
      if (target.hidden || target.locked) {
        notices.reportInfo(m.diagram.layers.notEditable(layerName(target)));
        setSelected(null);
        render();
        return null;
      }
      // Sin capas, el diagrama se guarda igual que antes (y lo pegado o
      // traído de Mis figuras pierde la capa de su diagrama de origen).
      const base = layers.length === 1 && target.id === BASE_LAYER;
      return raw.map((s) => {
        if (old.has(s.id)) return s;
        if (!base) return { ...s, layer: target.id };
        const { layer: _layer, ...rest } = s;
        return rest as DiagramShape;
      });
    }

    /** Guarda capas (y formas) en un paso de deshacer. */
    function commitLayers(nextLayers: DiagramLayer[], nextShapes: DiagramShape[] = shapes) {
      const pos = getPos();
      if (typeof pos !== "number") return;
      layers = nextLayers;
      shapes = nextShapes;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          shapes: JSON.stringify(nextShapes),
          layers: serializeLayers(nextLayers),
        }),
      );
    }

    /** La selección pierde lo que quedó en una capa oculta o bloqueada. */
    function dropUneditableSelection() {
      const keep = selectedIds().filter((id) => {
        const s = shapes.find((x) => x.id === id);
        return s && editableShape(s);
      });
      if (keep.length !== selectedIds().length) selectMany(keep);
    }

    /** Si la capa actual ya no admite formas nuevas, pasa a la de más
        arriba que sí. */
    function settleActiveLayer() {
      const current = layers.find((l) => l.id === activeLayer);
      if (!current || current.hidden || current.locked) {
        activeLayer = topEditableLayer(layers) ?? current?.id ?? layers[layers.length - 1].id;
      }
    }

    function addLayer() {
      if (layers.length >= MAX_LAYERS) {
        notices.reportInfo(m.diagram.layers.full(MAX_LAYERS));
        return;
      }
      const used = new Set(layers.map((l) => layerName(l)));
      let n = layers.length + 1;
      while (used.has(m.diagram.layers.defaultName(n))) n++;
      const layer: DiagramLayer = { id: newId(), name: m.diagram.layers.defaultName(n) };
      // La primera capa toma su nombre de siempre, ya escrito.
      const base = layers.map((l, i) =>
        l.name ? l : { ...l, name: m.diagram.layers.defaultName(i + 1) },
      );
      commitLayers([...base, layer], stampLayers(shapes, layers));
      activeLayer = layer.id;
      render();
    }

    function patchLayer(id: string, patch: Partial<Omit<DiagramLayer, "id">>) {
      const next = layers.map((l) => {
        if (l.id !== id) return l;
        const out: DiagramLayer = { ...l, ...patch };
        if (!out.hidden) delete out.hidden;
        if (!out.locked) delete out.locked;
        return out;
      });
      commitLayers(next);
      dropUneditableSelection();
      settleActiveLayer();
      render();
    }

    function renameLayer(id: string, name: string) {
      const clean = name.trim().slice(0, MAX_LAYER_NAME);
      const layer = layers.find((l) => l.id === id);
      if (!layer || !clean || clean === layerName(layer)) return;
      patchLayer(id, { name: clean });
    }

    function moveLayer(id: string, step: 1 | -1) {
      const next = movedLayer(layers, id, step);
      if (next === layers) return;
      commitLayers(next, stampLayers(shapes, layers));
      render();
    }

    /** Borra una capa con lo que tiene (un paso de deshacer); nunca la
        última. */
    function deleteLayer(id: string) {
      if (layers.length <= 1) return;
      const gone = new Set(shapes.filter((s) => layerOf(s, layers).id === id).map((s) => s.id));
      const next = layers.filter((l) => l.id !== id);
      const kept = stampLayers(
        shapes.filter(
          (s) =>
            !gone.has(s.id) &&
            !(s.kind === "connector" && (gone.has(s.fromId) || gone.has(s.toId))),
        ),
        layers,
      );
      commitLayers(next, kept);
      selectMany(selectedIds().filter((sid) => kept.some((s) => s.id === sid)));
      settleActiveLayer();
      render();
    }

    /** Pasa lo seleccionado (con sus grupos) a otra capa. */
    function moveSelectionToLayer(id: string) {
      const target = layers.find((l) => l.id === id);
      const ids = new Set(selectedIds());
      if (!target || !ids.size) return;
      const next = stampLayers(shapes, layers).map((s) =>
        ids.has(s.id) ? { ...s, layer: id } : s,
      );
      commitLayers(layers, next);
      dropUneditableSelection();
      render();
    }

    /** La capa de lo seleccionado, si es una sola. */
    function selectionLayer(): string | null {
      const ids = selectedIds();
      const found = new Set(
        ids.flatMap((id) => {
          const s = shapes.find((x) => x.id === id);
          return s ? [layerOf(s, layers).id] : [];
        }),
      );
      return found.size === 1 ? [...found][0] : null;
    }

    /** Dibujar sin selección, manijas ni modo Conectar (para exportar). */
    let cleanRender = false;
    /** Mientras se arrastra: los puntos donde la forma quedaría pegada. */
    let glueHint: GluePoint[] = [];
    /** Mientras se arrastra: las guías de alineación con otras formas. */
    let dragGuides: Guide[] = [];
    /** Mientras se arrastra: los huecos iguales con otras formas (ADR-0078). */
    let dragGaps: Gap[] = [];
    /** Alt al arrastrar: sin guías, grilla ni enganche (ADR-0078). */
    let freeDrag = false;
    /** Redimensionando una forma girada: sin igualar tamaño (ADR-0083). */
    let resizeTilted = false;

    const gridPatternId = `diagram-grid-${node.attrs.id}`;
    const arrowMarkerId = `diagram-arrow-${node.attrs.id}`;
    // Relleno rayado (ADR-0072): el corte de un material, a 45°.
    const hatchPatternId = `diagram-hatch-${node.attrs.id}`;

    function renderShapes(preview: DiagramShape[] = shapes) {
      svg.replaceChildren();
      // Flechas de mecanismo (ADR-0114): siguen a la molécula también
      // mientras se arrastra.
      preview = withMechanisms(preview);
      // Capas (ADR-0035): sin las ocultas y de abajo hacia arriba.
      preview = drawOrder(preview, layers);

      const defs = document.createElementNS(svgNS, "defs");
      const pattern = document.createElementNS(svgNS, "pattern");
      pattern.setAttribute("id", gridPatternId);
      pattern.setAttribute("width", String(GRID_SIZE));
      pattern.setAttribute("height", String(GRID_SIZE));
      pattern.setAttribute("patternUnits", "userSpaceOnUse");
      const dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("cx", "0.5");
      dot.setAttribute("cy", "0.5");
      dot.setAttribute("r", "0.75");
      dot.setAttribute("class", "diagram-grid-dot");
      pattern.appendChild(dot);
      defs.appendChild(pattern);
      // Punta de flecha de los conectores: van de la forma de origen a la
      // de destino, como en un diagrama de flujo.
      const marker = document.createElementNS(svgNS, "marker");
      marker.setAttribute("id", arrowMarkerId);
      marker.setAttribute("viewBox", "0 0 10 10");
      marker.setAttribute("refX", "10");
      marker.setAttribute("refY", "5");
      marker.setAttribute("markerWidth", "8");
      marker.setAttribute("markerHeight", "8");
      marker.setAttribute("markerUnits", "userSpaceOnUse");
      // auto-start-reverse: la misma punta sirve en `marker-start`, al revés.
      marker.setAttribute("orient", "auto-start-reverse");
      const tip = document.createElementNS(svgNS, "path");
      tip.setAttribute("d", "M 0 0 L 10 5 L 0 10 z");
      tip.setAttribute("class", "diagram-arrowhead");
      marker.appendChild(tip);
      defs.appendChild(marker);
      const hatch = document.createElementNS(svgNS, "pattern");
      hatch.setAttribute("id", hatchPatternId);
      hatch.setAttribute("class", "diagram-hatch-pattern");
      hatch.setAttribute("width", "6");
      hatch.setAttribute("height", "6");
      hatch.setAttribute("patternUnits", "userSpaceOnUse");
      hatch.setAttribute("patternTransform", "rotate(45)");
      const hatchLine = document.createElementNS(svgNS, "line");
      hatchLine.setAttribute("x1", "0");
      hatchLine.setAttribute("y1", "0");
      hatchLine.setAttribute("x2", "0");
      hatchLine.setAttribute("y2", "6");
      hatchLine.setAttribute("class", "diagram-hatch-line");
      hatch.appendChild(hatchLine);
      // Solo si algún rectángulo lo usa: un SVG exportado sin rayado no
      // lleva patrones.
      if (preview.some((s) => s.kind === "rect" && s.fill === "hatch")) defs.appendChild(hatch);
      svg.appendChild(defs);

      const gridBg = document.createElementNS(svgNS, "rect");
      gridBg.setAttribute("x", "0.5");
      gridBg.setAttribute("y", "0.5");
      gridBg.setAttribute("width", String(canvas.width - 1));
      gridBg.setAttribute("height", String(canvas.height - 1));
      gridBg.setAttribute("fill", `url(#${gridPatternId})`);
      svg.appendChild(gridBg);

      const border = document.createElementNS(svgNS, "rect");
      border.setAttribute("x", "0.5");
      border.setAttribute("y", "0.5");
      border.setAttribute("width", String(canvas.width - 1));
      border.setAttribute("height", String(canvas.height - 1));
      border.setAttribute("class", "diagram-border");
      svg.appendChild(border);

      // Para exportar, el dibujo sin selección ni manijas.
      const currentSelection = cleanRender ? null : getSelected();
      const group = new Set(cleanRender ? [] : getGroup());
      let selectedLineForHandles: LineShape | undefined;
      let selectedRectForHandles: RectShape | undefined;

      // Áreas de ciclo, debajo de todo (ADR-0016 §Área de un ciclo).
      for (const shape of preview) {
        if (shape.kind !== "line" || !shape.cycle) continue;
        const d = cycleOf(shape, preview);
        if (!d) continue;
        const area = document.createElementNS(svgNS, "path");
        area.setAttribute("d", d);
        area.setAttribute("class", "diagram-shade");
        svg.appendChild(area);
      }

      // Los conectores se dibujan primero (ADR-0011 §Cuarta porción): sus
      // puntos se calculan en cada render a partir de las formas que
      // referencian, nunca se guardan, y un conector sin forma válida de
      // alguno de los dos lados simplemente no se dibuja (defensivo).
      for (const shape of preview) {
        if (shape.kind !== "connector") continue;
        const endpoints = connectorEndpoints(shape, preview);
        if (!endpoints) continue;
        const selected = shape.id === currentSelection || group.has(shape.id);
        const route = connectorRoute(shape, preview) ?? [endpoints.from, endpoints.to];
        // Recto (dos puntos): una <line>, como siempre; con codos, una
        // <polyline> (las puntas se orientan con su primer y último tramo).
        const makePath = () => {
          if (route.length === 2) {
            const el = document.createElementNS(svgNS, "line");
            el.setAttribute("x1", String(route[0].x));
            el.setAttribute("y1", String(route[0].y));
            el.setAttribute("x2", String(route[1].x));
            el.setAttribute("y2", String(route[1].y));
            return el;
          }
          const el = document.createElementNS(svgNS, "polyline");
          el.setAttribute("points", route.map((p) => `${p.x},${p.y}`).join(" "));
          return el;
        };
        const hit = makePath();
        hit.setAttribute("class", "diagram-shape-hitarea");
        hit.setAttribute("data-shape-id", shape.id);
        svg.appendChild(hit);
        const el = makePath();
        el.setAttribute(
          "class",
          `diagram-connector${shape.dashed ? " diagram-dashed" : ""}${paintClasses(shape)}${selected ? " diagram-shape-selected" : ""}`,
        );
        if (shape.arrowEnd !== false) el.setAttribute("marker-end", `url(#${arrowMarkerId})`);
        if (shape.arrowStart) el.setAttribute("marker-start", `url(#${arrowMarkerId})`);
        el.setAttribute("data-shape-id", shape.id);
        svg.appendChild(el);
        if (shape.text && shape.id !== editingTextId) {
          svg.appendChild(labelElement(shape.text, routeLabelBox(route, textScale(shape)), shape));
        }
      }

      for (const shape of preview) {
        if (shape.kind === "connector") continue;
        const selected = shape.id === currentSelection || group.has(shape.id);
        const pending = !cleanRender && shape.id === pendingConnectFrom;
        // `pending` gana sobre una selección que sobrevivió de antes de
        // activar el modo Conectar: sin esto, marcar como origen una
        // forma ya seleccionada no mostraba ningún cambio visual.
        const extraClass = pending
          ? " diagram-shape-pending"
          : selected
            ? " diagram-shape-selected"
            : "";
        if (shape.kind === "rect") {
          const def = symbolDef(shape.figure);
          if (def) {
            // Símbolo de biblioteca: su dibujo en el marco natural, girado
            // y volteado en la caja; encima, una caja transparente que
            // recibe los clics (el dibujo tiene huecos y trazos finos).
            const { w, h } = naturalSizeOf(shape);
            const g = document.createElementNS(svgNS, "g");
            g.setAttribute("class", `diagram-symbol${paintClasses({ stroke: shape.stroke })}`);
            g.setAttribute("transform", symbolTransform(shape));
            g.append(...primitiveElements(def.draw(w, h), "canvas", shape));
            svg.appendChild(g);
            const hit = document.createElementNS(svgNS, "rect");
            hit.setAttribute("x", String(shape.x));
            hit.setAttribute("y", String(shape.y));
            hit.setAttribute("width", String(Math.max(0, shape.width)));
            hit.setAttribute("height", String(Math.max(0, shape.height)));
            hit.setAttribute("class", `diagram-symbol-hit${extraClass}`);
            hit.setAttribute("data-shape-id", shape.id);
            hit.setAttribute("data-figure", def.id);
            if (shape.tilt) hit.setAttribute("transform", tiltTransform(shape));
            svg.appendChild(hit);
            if (shape.text && shape.id !== editingTextId) {
              if (def.labelSlots) {
                // Una etiqueta por punto, separadas por comas ("P, v").
                const parts = shape.text.split(",").map((t) => t.trim());
                def.labelSlots.forEach((slot, i) => {
                  if (parts[i]) {
                    svg.appendChild(
                      labelElement(parts[i], labelBox(shape, textScale(shape), slot), shape),
                    );
                  }
                });
              } else {
                svg.appendChild(labelElement(shape.text, labelBox(shape), shape));
              }
            }
          } else {
            const el = figureElement(shape);
            const figureClass = shape.figure === "text" ? " diagram-shape-text" : "";
            el.setAttribute(
              "class",
              `diagram-shape${figureClass}${paintClasses(shape)}${extraClass}`,
            );
            el.setAttribute("data-shape-id", shape.id);
            el.setAttribute("data-figure", shape.figure ?? "rect");
            // Rayado (ADR-0072): el patrón de este diagrama, en línea para
            // que gane a la clase y salga igual al exportar.
            if (shape.fill === "hatch") el.style.fill = `url(#${hatchPatternId})`;
            // Giro libre de una figura: la figura y su texto, juntos.
            if (shape.tilt) el.setAttribute("transform", tiltTransform(shape));
            svg.appendChild(el);
            if (shape.mark === "pair") {
              // Par de electrones (ADR-0114): dos puntos dibujados, a lo
              // largo de su caja (el texto «··» es para versiones
              // anteriores).
              const g = document.createElementNS(svgNS, "g");
              g.setAttribute("class", "diagram-pair");
              g.setAttribute("data-shape-id", shape.id);
              const cx = shape.x + shape.width / 2;
              const cy = shape.y + shape.height / 2;
              const vertical = shape.height > shape.width;
              for (const d of [-2.4, 2.4]) {
                const dot = document.createElementNS(svgNS, "circle");
                dot.setAttribute("cx", String(vertical ? cx : cx + d));
                dot.setAttribute("cy", String(vertical ? cy + d : cy));
                dot.setAttribute("r", "1.3");
                g.appendChild(dot);
              }
              svg.appendChild(g);
            } else if (shape.text && shape.id !== editingTextId) {
              const text = rectText(shape);
              if (shape.tilt) text.setAttribute("transform", tiltTransform(shape));
              svg.appendChild(text);
            }
          }
          if (shape.id === currentSelection) selectedRectForHandles = shape;
        } else {
          // La zona sombreada, debajo del trazo (no se toma con el ratón).
          if (shape.shadeTo !== undefined) {
            const area = document.createElementNS(svgNS, "path");
            area.setAttribute("d", shadePath(shape));
            area.setAttribute("class", "diagram-shade");
            svg.appendChild(area);
          }
          // Una curva, un arco o una polilínea es un `<path>`; una recta,
          // `<line>` como siempre.
          const curved = !isStraight(shape);
          const stroke = (): SVGElement => {
            if (curved) {
              const path = document.createElementNS(svgNS, "path");
              path.setAttribute("d", curvePath(shape));
              return path;
            }
            const line = document.createElementNS(svgNS, "line");
            line.setAttribute("x1", String(shape.x1));
            line.setAttribute("y1", String(shape.y1));
            line.setAttribute("x2", String(shape.x2));
            line.setAttribute("y2", String(shape.y2));
            return line;
          };
          // Cuña de estereoquímica (ADR-0113): un triángulo lleno o rayas.
          const stereo = !curved && isBond(shape) ? stereoShape(shape, preview) : null;
          let el: SVGElement;
          if (stereo && "polygon" in stereo) {
            el = document.createElementNS(svgNS, "polygon");
            el.setAttribute("points", stereo.polygon.map((q) => `${q.x},${q.y}`).join(" "));
          } else if (stereo) {
            el = document.createElementNS(svgNS, "path");
            el.setAttribute(
              "d",
              stereo.hashes.map((h) => `M${h.x1},${h.y1}L${h.x2},${h.y2}`).join(""),
            );
          } else el = stroke();
          const lineClass = `diagram-shape diagram-line${shape.dashed ? " diagram-dashed" : ""}${stereo && "polygon" in stereo ? " diagram-bond-wedge" : ""}${paintClasses(shape)}${extraClass}`;
          // Enlace de molécula (ADR-0112): sus rayas (doble, triple,
          // recortado junto al símbolo de un átomo); la primera es la línea.
          const strokes = !stereo && !curved && isBond(shape) ? bondStrokes(shape, preview) : [];
          const bondLine = (seg: (typeof strokes)[number], target: Element) => {
            target.setAttribute("x1", String(seg.x1));
            target.setAttribute("y1", String(seg.y1));
            target.setAttribute("x2", String(seg.x2));
            target.setAttribute("y2", String(seg.y2));
          };
          if (strokes.length) bondLine(strokes[0], el);
          el.setAttribute("class", lineClass);
          el.setAttribute("data-shape-id", shape.id);
          if (shape.arrowStart) el.setAttribute("marker-start", `url(#${arrowMarkerId})`);
          if (shape.arrowEnd) el.setAttribute("marker-end", `url(#${arrowMarkerId})`);
          // Una línea sin grosor propio es difícil de agarrar con el mouse:
          // un trazo invisible más ancho por debajo amplía el área de click
          // sin cambiar lo que se ve.
          const hit = stroke();
          hit.setAttribute("class", "diagram-shape-hitarea");
          hit.setAttribute("data-shape-id", shape.id);
          svg.appendChild(hit);
          svg.appendChild(el);
          for (const seg of strokes.slice(1)) {
            const extra = document.createElementNS(svgNS, "line");
            bondLine(seg, extra);
            extra.setAttribute("class", `${lineClass} diagram-bond-extra`);
            extra.setAttribute("data-shape-id", shape.id);
            svg.appendChild(extra);
          }
          if (shape.text && shape.id !== editingTextId) {
            svg.appendChild(labelElement(shape.text, labelBox(shape), shape));
          }

          if (shape.id === currentSelection) selectedLineForHandles = shape;
        }
      }

      // Manijas de extremo (quinta porción, ADR-0011): en un pase FINAL,
      // después de dibujar TODAS las formas — si se dibujaran dentro del
      // bucle de arriba, una forma posterior (p. ej. un rectángulo
      // agregado después) quedaría encima en el orden de pintado y de
      // hit-testing, tapando la manija para el mouse aunque siga visible.
      if (selectedLineForHandles) {
        const shape = selectedLineForHandles;
        const handle = (x: number, y: number, endpoint: 1 | 2) => {
          const h = document.createElementNS(svgNS, "rect");
          h.setAttribute("x", String(x - 4));
          h.setAttribute("y", String(y - 4));
          h.setAttribute("width", "8");
          h.setAttribute("height", "8");
          h.setAttribute("class", "diagram-line-handle");
          h.setAttribute("data-shape-id", shape.id);
          h.setAttribute("data-endpoint", String(endpoint));
          svg.appendChild(h);
        };
        handle(shape.x1, shape.y1, 1);
        handle(shape.x2, shape.y2, 2);
        // Polilínea o curva libre (ADR-0038): un punto por vértice, para
        // moverlo (doble clic lo quita), y uno más chico en el medio de
        // cada tramo, para agregar un vértice ahí arrastrándolo.
        if (hasPoints(shape)) {
          const all = vertices(shape);
          for (let i = 0; i < all.length - 1; i++) {
            const a = all[i];
            const b = all[i + 1];
            const add = document.createElementNS(svgNS, "circle");
            add.setAttribute("cx", String((a.x + b.x) / 2));
            add.setAttribute("cy", String((a.y + b.y) / 2));
            add.setAttribute("r", "3.5");
            add.setAttribute("class", "diagram-vertex-add");
            add.setAttribute("data-vertex-add", `${shape.id}:${i}`);
            svg.appendChild(add);
          }
          shape.points.forEach((p, i) => {
            const v = document.createElementNS(svgNS, "circle");
            v.setAttribute("cx", String(p.x));
            v.setAttribute("cy", String(p.y));
            v.setAttribute("r", "5");
            v.setAttribute("class", "diagram-vertex-handle");
            v.setAttribute("data-vertex", `${shape.id}:${i}`);
            svg.appendChild(v);
          });
        } else if (shape.bend !== undefined) {
          // Curva o arco: un punto en su medio para doblarla arrastrando.
          const mid = curveMid(shape);
          const b = document.createElementNS(svgNS, "circle");
          b.setAttribute("cx", String(mid.x));
          b.setAttribute("cy", String(mid.y));
          b.setAttribute("r", "5");
          b.setAttribute("class", "diagram-bend-handle");
          b.setAttribute("data-bend", shape.id);
          svg.appendChild(b);
        }
      }

      // Manijas de redimensionar (sexta porción, ADR-0011): mismo motivo
      // de pase final que las de línea arriba. Nunca coexisten con las de
      // línea — `shapes` tiene como máximo una selección a la vez.
      if (selectedRectForHandles) {
        const shape = selectedRectForHandles;
        const handle = (x: number, y: number, dir: ResizeHandle) => {
          const h = document.createElementNS(svgNS, "rect");
          h.setAttribute("x", String(x - 4));
          h.setAttribute("y", String(y - 4));
          h.setAttribute("width", "8");
          h.setAttribute("height", "8");
          h.setAttribute("class", "diagram-rect-handle");
          h.setAttribute("data-shape-id", shape.id);
          h.setAttribute("data-resize-handle", dir);
          // Inclinado: las manijas giran con el símbolo.
          if (shape.tilt) h.setAttribute("transform", tiltTransform(shape));
          svg.appendChild(h);
        };
        const { x, y, width, height } = shape;
        const midX = x + width / 2;
        const midY = y + height / 2;
        // Giro libre (ADR-0016 §Giro libre): una manija redonda arriba
        // de la forma; arrastrarla la gira sobre su centro.
        {
          const top = rotateAround(
            { x: midX, y: y - ROTATE_HANDLE_GAP },
            { x: midX, y: midY },
            shape.tilt ?? 0,
          );
          const stem = rotateAround({ x: midX, y }, { x: midX, y: midY }, shape.tilt ?? 0);
          const line = document.createElementNS(svgNS, "line");
          line.setAttribute("x1", String(stem.x));
          line.setAttribute("y1", String(stem.y));
          line.setAttribute("x2", String(top.x));
          line.setAttribute("y2", String(top.y));
          line.setAttribute("class", "diagram-rotate-stem");
          svg.appendChild(line);
          const knob = document.createElementNS(svgNS, "circle");
          knob.setAttribute("cx", String(top.x));
          knob.setAttribute("cy", String(top.y));
          knob.setAttribute("r", "5");
          knob.setAttribute("class", "diagram-rotate-handle");
          knob.setAttribute("data-rotate", shape.id);
          svg.appendChild(knob);
        }
        handle(x, y, "nw");
        handle(x + width, y, "ne");
        handle(x, y + height, "sw");
        handle(x + width, y + height, "se");
        handle(midX, y, "n");
        handle(midX, y + height, "s");
        handle(x, midY, "w");
        handle(x + width, midY, "e");

        // Puntos de conexión (como draw.io): uno fuera de cada lado de la
        // forma seleccionada. Arrastrar desde uno hasta otra forma crea un
        // conector con flecha.
        // Un símbolo los tiene en sus propios puntos de conexión (los
        // extremos de una resistencia, el pasador de un apoyo).
        if (!connectMode) {
          const off = 18;
          const def = symbolDef(shape.figure);
          const points = def
            ? placedPorts(def, shape)
            : [
                { x: midX, y: y - off },
                { x: x + width + off, y: midY },
                { x: midX, y: y + height + off },
                { x: x - off, y: midY },
              ].map((p) => rotateAround(p, { x: midX, y: midY }, shape.tilt ?? 0));
          points.forEach((p, index) => {
            const dot = document.createElementNS(svgNS, "circle");
            dot.setAttribute("cx", String(p.x));
            dot.setAttribute("cy", String(p.y));
            dot.setAttribute("r", def ? "4" : "5");
            dot.setAttribute("class", "diagram-connect-handle");
            dot.setAttribute("data-connect-from", shape.id);
            if (def) dot.setAttribute("data-connect-port", String(index));
            svg.appendChild(dot);
          });
        }
      }

      // Varias formas seleccionadas: un recuadro punteado, un poco más
      // grande, alrededor de cada una (su propio borde lo taparía).
      for (const shape of preview) {
        if (shape.kind === "connector" || !group.has(shape.id)) continue;
        const b = shapeBounds(shape);
        const outline = document.createElementNS(svgNS, "rect");
        outline.setAttribute("x", String(b.x - 4));
        outline.setAttribute("y", String(b.y - 4));
        outline.setAttribute("width", String(b.width + 8));
        outline.setAttribute("height", String(b.height + 8));
        outline.setAttribute("class", "diagram-group-outline");
        svg.appendChild(outline);
      }
      // Un grupo (Agrupar) seleccionado: además, su caja entera.
      const groupIds = new Set(
        preview.flatMap((s) =>
          s.kind !== "connector" && group.has(s.id) && s.group ? [s.group] : [],
        ),
      );
      for (const g of groupIds) {
        const members = preview.filter(
          (s): s is RectShape | LineShape => s.kind !== "connector" && s.group === g,
        );
        const boxes = members.map(shapeBounds);
        const x0 = Math.min(...boxes.map((b) => b.x)) - 9;
        const y0 = Math.min(...boxes.map((b) => b.y)) - 9;
        const x1 = Math.max(...boxes.map((b) => b.x + b.width)) + 9;
        const y1 = Math.max(...boxes.map((b) => b.y + b.height)) + 9;
        const bounds = document.createElementNS(svgNS, "rect");
        bounds.setAttribute("x", String(x0));
        bounds.setAttribute("y", String(y0));
        bounds.setAttribute("width", String(x1 - x0));
        bounds.setAttribute("height", String(y1 - y0));
        bounds.setAttribute("class", "diagram-group-bounds");
        svg.appendChild(bounds);
      }

      // Manijas del lienzo (ADR-0016 §Tamaño del lienzo): con el bloque
      // seleccionado y ninguna forma, en el borde derecho, el de abajo y la
      // esquina, para agrandarlo o achicarlo arrastrando.
      if (!cleanRender && blockSelected && !currentSelection && !group.size && !connectMode) {
        const spots: [CanvasEdge, number, number][] = [
          ["e", canvas.width, canvas.height / 2],
          ["s", canvas.width / 2, canvas.height],
          ["se", canvas.width, canvas.height],
        ];
        for (const [edge, x, y] of spots) {
          const h = document.createElementNS(svgNS, "rect");
          h.setAttribute("x", String(x - 10));
          h.setAttribute("y", String(y - 10));
          h.setAttribute("width", "10");
          h.setAttribute("height", "10");
          h.setAttribute("class", `diagram-canvas-handle diagram-canvas-handle-${edge}`);
          h.setAttribute("data-canvas-handle", edge);
          svg.appendChild(h);
        }
      }

      // Guías de alineación (ADR-0016 §Guías de alineación), mientras se
      // arrastra: de punta a punta de las formas alineadas.
      if (!cleanRender) {
        for (const g of dragGuides) {
          const line = document.createElementNS(svgNS, "line");
          const [x1, y1, x2, y2] =
            g.axis === "x"
              ? [g.at, g.from - 8, g.at, g.to + 8]
              : [g.from - 8, g.at, g.to + 8, g.at];
          line.setAttribute("x1", String(x1));
          line.setAttribute("y1", String(y1));
          line.setAttribute("x2", String(x2));
          line.setAttribute("y2", String(y2));
          line.setAttribute("class", "diagram-guide");
          svg.appendChild(line);
        }
        // Huecos iguales (ADR-0078): una cota con topes en cada hueco.
        for (const g of dragGaps) {
          const mark = document.createElementNS(svgNS, "path");
          const d =
            g.axis === "x"
              ? `M${g.from} ${g.at}H${g.to}M${g.from} ${g.at - 4}V${g.at + 4}M${g.to} ${g.at - 4}V${g.at + 4}`
              : `M${g.at} ${g.from}V${g.to}M${g.at - 4} ${g.from}H${g.at + 4}M${g.at - 4} ${g.to}H${g.at + 4}`;
          mark.setAttribute("d", d);
          mark.setAttribute("class", "diagram-gap");
          mark.setAttribute("data-gap", String(Math.round((g.to - g.from) * 100) / 100));
          svg.appendChild(mark);
        }
      }

      // Puntos pegados (ADR-0016 §Pegado): los de la forma seleccionada y,
      // mientras se arrastra, dónde quedaría pegada si se suelta ahí.
      if (!cleanRender) {
        const selectedOne = preview.find(
          (s): s is RectShape | LineShape => s.kind !== "connector" && s.id === currentSelection,
        );
        const marks = [
          ...glueHint,
          ...(selectedOne && !dragging ? gluePoints(selectedOne as GlueShape, portsOf) : []),
        ];
        for (const p of marks) {
          const dot = document.createElementNS(svgNS, "circle");
          dot.setAttribute("cx", String(p.x));
          dot.setAttribute("cy", String(p.y));
          dot.setAttribute("r", "4");
          dot.setAttribute("class", "diagram-glue-mark");
          svg.appendChild(dot);
        }
      }

      // Tramo del medio de un conector con codos seleccionado: una manija
      // para correrlo a mano, como en draw.io (ADR-0016 §Conectores).
      const selectedConnector = preview.find(
        (s): s is ConnectorShape => s.kind === "connector" && s.id === currentSelection,
      );
      if (selectedConnector?.route === "orthogonal" && !connectMode) {
        const mid = middleSegment(selectedConnector, preview);
        if (mid) {
          const h = document.createElementNS(svgNS, "rect");
          h.setAttribute("x", String(mid.x - 5));
          h.setAttribute("y", String(mid.y - 5));
          h.setAttribute("width", "10");
          h.setAttribute("height", "10");
          h.setAttribute("class", "diagram-mid-handle");
          h.setAttribute("data-connector-mid", selectedConnector.id);
          h.setAttribute("data-axis", mid.axis);
          h.setAttribute("data-value", String(mid.value));
          svg.appendChild(h);
        }
      }

      // Una capa bloqueada se ve, pero el puntero pasa de largo.
      if (layers.some((l) => l.locked)) {
        const locked = new Set(preview.filter((s) => !editableShape(s)).map((s) => s.id));
        for (const el of svg.querySelectorAll<SVGElement>("[data-shape-id]")) {
          if (locked.has(el.getAttribute("data-shape-id") ?? "")) {
            el.style.pointerEvents = "none";
          }
        }
      }
    }

    /** El elemento SVG de una figura de caja, sin clases. Un rectángulo
        (y el texto suelto, que es un rectángulo sin borde) sigue siendo un
        `<rect>`: así los diagramas y las pruebas anteriores no cambian. */
    function figureElement(shape: RectShape): SVGElement {
      const figure = boxFigure(shape);
      const width = Math.max(0, shape.width);
      const height = Math.max(0, shape.height);
      if (figure === "ellipse") {
        const el = document.createElementNS(svgNS, "ellipse");
        el.setAttribute("cx", String(shape.x + width / 2));
        el.setAttribute("cy", String(shape.y + height / 2));
        el.setAttribute("rx", String(width / 2));
        el.setAttribute("ry", String(height / 2));
        return el;
      }
      const polygon = figurePolygon(figure, { ...shape, width, height });
      if (polygon) {
        const el = document.createElementNS(svgNS, "polygon");
        el.setAttribute("points", polygon.map((p) => `${p.x},${p.y}`).join(" "));
        return el;
      }
      const el = document.createElementNS(svgNS, "rect");
      el.setAttribute("x", String(shape.x));
      el.setAttribute("y", String(shape.y));
      el.setAttribute("width", String(width));
      el.setAttribute("height", String(height));
      if (figure === "rounded") {
        const r = String(Math.min(12, width / 4, height / 4));
        el.setAttribute("rx", r);
        el.setAttribute("ry", r);
      }
      return el;
    }

    /** Texto de un rectángulo: HTML dentro de `foreignObject` para tener
        ajuste de línea y centrado reales (un `<text>` de SVG no ajusta).
        No recibe clics: el rectángulo de debajo sigue siendo el blanco. */
    function rectText(shape: RectShape): SVGElement {
      const fo = document.createElementNS(svgNS, "foreignObject");
      fo.setAttribute("x", String(shape.x));
      fo.setAttribute("y", String(shape.y));
      fo.setAttribute("width", String(Math.max(0, shape.width)));
      fo.setAttribute("height", String(Math.max(0, shape.height)));
      fo.setAttribute("class", "diagram-text-box");
      const div = document.createElement("div");
      div.className = "diagram-text";
      applyTextStyle(div, shape, 13, false);
      fillLabel(div, shape.text ?? "");
      fo.appendChild(div);
      return fo;
    }

    /** Caja de la etiqueta de un símbolo o de una línea: junto al punto
        de anclaje, alejada del cuerpo, nunca girada (el texto de un libro
        siempre se lee horizontal). */
    function labelBox(
      shape: RectShape | LineShape,
      scale = textScale(shape),
      slot?: { x: number; y: number; side?: "above" | "below" | "left" | "right" },
    ): LabelBox {
      const w = LABEL_W * scale;
      const h = LABEL_H * scale;
      let anchor: { x: number; y: number };
      let dir: { x: number; y: number };
      if (shape.kind === "line" && hasPoints(shape)) {
        // Polilínea: a la mitad de su largo, del lado de afuera del tramo.
        const mid = polylineMid(shape);
        anchor = mid.at;
        dir = mid.normal;
      } else if (shape.kind === "line" && shape.bend) {
        // Curva: la etiqueta afuera de la panza, junto a su punto del medio.
        anchor = curveMid(shape);
        const n = curveNormal(shape);
        const sign = shape.bend > 0 ? 1 : -1;
        dir = { x: n.x * sign, y: n.y * sign };
      } else if (shape.kind === "line") {
        anchor = { x: (shape.x1 + shape.x2) / 2, y: (shape.y1 + shape.y2) / 2 };
        const len = Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1) || 1;
        // Normal a la línea: hacia arriba si la línea es más bien
        // horizontal, hacia la derecha si es más bien vertical.
        let nx = -(shape.y2 - shape.y1) / len;
        let ny = (shape.x2 - shape.x1) / len;
        if (Math.abs(ny) > Math.abs(nx) ? ny > 0 : nx < 0) {
          nx = -nx;
          ny = -ny;
        }
        dir = { x: nx, y: ny };
      } else {
        const def = symbolDef(shape.figure);
        const at = slot ?? def?.labelAt ?? { x: 0.5, y: 0 };
        anchor = placedPoint(shape, at.x, at.y);
        if (def?.labelInside) {
          // Adentro: centrada en el punto, no girada.
          return { x: anchor.x - w / 2, y: anchor.y - h / 2, width: w, height: h, align: "center" };
        }
        const cx = shape.x + shape.width / 2;
        const cy = shape.y + shape.height / 2;
        const len = Math.hypot(anchor.x - cx, anchor.y - cy);
        dir = len < 1e-9 ? { x: 1, y: -1 } : { x: (anchor.x - cx) / len, y: (anchor.y - cy) / len };
        // Un lado fijo (ADR-0105), en la hoja: con el símbolo girado o
        // volteado, el lado de la figura gira con él.
        if (slot?.side) dir = sideDirection(slot.side, shape);
      }
      const gap = 6;
      const px = anchor.x + dir.x * gap;
      const py = anchor.y + dir.y * gap;
      if (Math.abs(dir.x) >= Math.abs(dir.y)) {
        return dir.x >= 0
          ? { x: px, y: py - h / 2, width: w, height: h, align: "start" }
          : { x: px - w, y: py - h / 2, width: w, height: h, align: "end" };
      }
      return dir.y >= 0
        ? { x: px - w / 2, y: py, width: w, height: h, align: "center" }
        : { x: px - w / 2, y: py - h, width: w, height: h, align: "center" };
    }

    function labelElement(text: string, box: LabelBox, style: TextStyle = {}): SVGElement {
      const fo = document.createElementNS(svgNS, "foreignObject");
      fo.setAttribute("x", String(box.x));
      fo.setAttribute("y", String(box.y));
      fo.setAttribute("width", String(box.width));
      fo.setAttribute("height", String(box.height));
      fo.setAttribute("class", "diagram-text-box");
      const div = document.createElement("div");
      div.className = `diagram-label diagram-label-${box.align}`;
      applyTextStyle(div, style, 15, true);
      fillLabel(div, text);
      fo.appendChild(div);
      return fo;
    }

    // Forma cuyo texto se edita en el lugar (ver «Edición de texto en el
    // lugar» más abajo). Declarada antes del primer dibujo: `renderShapes`
    // la lee y un diagrama abierto con texto en sus formas se dibuja aquí
    // mismo, antes de llegar a esa parte.
    let editingTextId: string | null = null;
    let textEditor: HTMLTextAreaElement | null = null;

    const render = () => {
      renderShapes();
      // Igual motivo que CircuitExtension.ts: la pestaña contextual
      // "Diagrama" reevalúa sus comandos cuando cambia
      // `activeEditorState.version`, el único gancho que Svelte tiene para
      // estado que nunca pasa por una transacción de ProseMirror (modo
      // "Conectar", selección dentro del lienzo).
      activeEditorState.bumpVersion();
    };
    render();

    let dragging:
      | {
          id: string;
          start: { x: number; y: number };
          original: RectShape | LineShape;
          endpoint?: 1 | 2;
          resizeHandle?: ResizeHandle;
        }
      | undefined;

    /** Esquina/extremo más cercano a `(x, y)` entre TODAS las otras formas
        (excluida la que se arrastra): alinear con algo que ya está en el
        diagrama es casi siempre más útil que la grilla, así que gana
        dentro de su radio aunque la grilla también esté cerca. Sin
        ninguna dentro del radio, cae a la grilla como antes.
        `snappedToShape` (quinta porción) distingue las dos salidas sin
        otro recorrido del arreglo de formas: lo usa `snappedEndpoint`
        para saber si YA ganó una esquina real, antes de evaluar el
        ángulo. */
    function snapAnchor(
      x: number,
      y: number,
      excludeId: string,
    ): { x: number; y: number; snappedToShape: boolean } {
      const best = nearestTarget(x, y, excludeId);
      if (best) return { x: best.x, y: best.y, snappedToShape: true };
      return { x: snap(x), y: snap(y), snappedToShape: false };
    }

    /** Puntos a los que se engancha algo que se arrastra: esquinas de las
        cajas, extremos de las líneas y los puntos de conexión de los
        símbolos (así el pasador de un apoyo cae justo en el extremo de
        la viga). */
    function targetPoints(excludeId: string): { x: number; y: number }[] {
      const out: { x: number; y: number }[] = [];
      for (const other of shapes) {
        if (other.id === excludeId || other.kind === "connector") continue;
        if (other.kind === "rect") {
          out.push(
            { x: other.x, y: other.y },
            { x: other.x + other.width, y: other.y },
            { x: other.x, y: other.y + other.height },
            { x: other.x + other.width, y: other.y + other.height },
          );
          const def = symbolDef(other.figure);
          if (def) out.push(...placedPorts(def, other));
        } else {
          out.push({ x: other.x1, y: other.y1 }, { x: other.x2, y: other.y2 });
        }
      }
      return out;
    }

    /** Un símbolo en su posición tentativa, trasladado para que su punto
        de conexión más cercano a otro punto enganchable caiga justo en
        él; `undefined` si ninguno está a menos de `SNAP_RADIUS`. */
    function snapByPorts(shape: RectShape): RectShape | undefined {
      const def = symbolDef(shape.figure);
      if (!def) return undefined;
      let shift: { dx: number; dy: number; dist: number } | undefined;
      for (const port of placedPorts(def, shape)) {
        const t = nearestTarget(port.x, port.y, shape.id);
        if (t && t.dist < (shift?.dist ?? Infinity)) {
          shift = { dx: t.x - port.x, dy: t.y - port.y, dist: t.dist };
        }
      }
      return shift ? { ...shape, x: shape.x + shift.dx, y: shape.y + shift.dy } : undefined;
    }

    function nearestTarget(
      x: number,
      y: number,
      excludeId: string,
    ): { x: number; y: number; dist: number } | undefined {
      let best: { x: number; y: number; dist: number } | undefined;
      for (const p of targetPoints(excludeId)) {
        const dist = Math.hypot(p.x - x, p.y - y);
        if (dist < (best?.dist ?? SNAP_RADIUS)) best = { ...p, dist };
      }
      return best;
    }

    /** Posición arrastrada, con el punto de ANCLA de la forma (su esquina
        para un rectángulo, su primer extremo para una línea) ajustado a una
        esquina/extremo cercano de otra forma o, si no hay ninguna, a la
        grilla — el resto de la forma se traslada la misma distancia
        exacta, así que su tamaño/ángulo no cambia por el ajuste. */
    function draggedShape(
      original: RectShape | LineShape,
      dx: number,
      dy: number,
    ): RectShape | LineShape {
      if (freeDrag) return translatedShape(original, Math.round(dx), Math.round(dy));
      if (original.kind === "rect") {
        // Un símbolo engancha por sus puntos de conexión: el más cercano
        // a un punto de otra forma gana, y todo el símbolo se traslada.
        const ported = snapByPorts({ ...original, x: original.x + dx, y: original.y + dy });
        if (ported) return ported;
      }
      // Una esquina o un extremo de otra forma gana; si no, las guías de
      // alineación, y en el eje sin guía, la grilla.
      const [ax, ay] =
        original.kind === "rect" ? [original.x, original.y] : [original.x1, original.y1];
      const corner = nearestTarget(ax + dx, ay + dy, original.id);
      if (corner) return translatedShape(original, corner.x - ax, corner.y - ay);
      const raw = translatedShape(original, dx, dy);
      const aligned = snapToOthers(shapeBounds(raw), new Set([original.id]));
      const tx = aligned.dx !== undefined ? dx + aligned.dx : snap(ax + dx) - ax;
      const ty = aligned.dy !== undefined ? dy + aligned.dy : snap(ay + dy) - ay;
      return translatedShape(original, tx, ty);
    }

    /** Cajas de las formas contra las que se alinea lo que se arrastra
        (todas menos `moving` y los conectores). */
    function guideBoxes(moving: ReadonlySet<string>): GuideBox[] {
      return shapes.flatMap((s) =>
        s.kind === "connector" || moving.has(s.id) ? [] : [shapeBounds(s)],
      );
    }

    /** Alineación con otras formas o espaciado igual (ADR-0078): en cada
        eje, el corrimiento más chico de los dos. */
    function snapToOthers(box: GuideBox, moving: ReadonlySet<string>) {
      const others = guideBoxes(moving);
      const aligned = alignToOthers(box, others);
      const spaced = spaceEvenly(box, others);
      return { dx: nearer(aligned.dx, spaced.dx), dy: nearer(aligned.dy, spaced.dy) };
    }

    /** Las guías que muestran con qué quedó alineada `box` (exacto), y
        los huecos iguales (ADR-0078). */
    function guidesFor(box: GuideBox, moving: ReadonlySet<string>): Guide[] {
      if (freeDrag) {
        dragGaps = [];
        return [];
      }
      const others = guideBoxes(moving);
      dragGaps = equalGaps(box, others);
      return alignToOthers(box, others, 1e-6).guides;
    }

    /** Redimensiona un rectángulo arrastrando una manija (sexta porción,
        ADR-0011 §Sexta porción). Una esquina mueve esa esquina y deja fija
        la diagonalmente OPUESTA; un punto medio de borde mueve solo esa
        coordenada y deja fijo el borde opuesto Y la otra dimensión. El
        rectángulo final se arma con min/max entre el punto fijo y el
        arrastrado (ya ajustado), así que arrastrar más allá del lado
        opuesto "voltea" el rectángulo en vez de dejarlo con tamaño
        negativo, y `MIN_RECT_SIZE` evita que colapse a invisible. Una
        esquina ajusta su punto 2D con `snapAnchor` (grilla + esquina de
        otra forma); un borde ajusta su única coordenada libre solo con
        `snap()` (grilla) — no es un punto 2D contra otras formas, así que
        `snapAnchor` no aplica ahí (ver ADR-0011 §Sexta porción). */
    function resizedShape(
      original: RectShape,
      handle: ResizeHandle,
      dx: number,
      dy: number,
    ): RectShape {
      const left = original.x;
      const top = original.y;
      const right = original.x + original.width;
      const bottom = original.y + original.height;
      // Igualar tamaño o alinear el borde con otra forma (ADR-0083); sin
      // nada cerca, la grilla. Con Alt, libre; girada, solo la grilla.
      const others = freeDrag || resizeTilted ? [] : guideBoxes(new Set([original.id]));
      const edge = (raw: number, fixed: number, axis: "x" | "y") =>
        freeDrag ? Math.round(raw) : (snapEdge(raw, fixed, axis, others) ?? snap(raw));

      function fromCorner(fixed: { x: number; y: number }, rawX: number, rawY: number): RectShape {
        const grid = freeDrag
          ? { x: Math.round(rawX), y: Math.round(rawY) }
          : snapAnchor(rawX, rawY, original.id);
        const anchor = {
          x: snapEdge(rawX, fixed.x, "x", others) ?? grid.x,
          y: snapEdge(rawY, fixed.y, "y", others) ?? grid.y,
        };
        return {
          ...original,
          x: Math.min(fixed.x, anchor.x),
          y: Math.min(fixed.y, anchor.y),
          width: Math.max(MIN_RECT_SIZE, Math.abs(anchor.x - fixed.x)),
          height: Math.max(MIN_RECT_SIZE, Math.abs(anchor.y - fixed.y)),
        };
      }

      switch (handle) {
        case "nw":
          return fromCorner({ x: right, y: bottom }, left + dx, top + dy);
        case "ne":
          return fromCorner({ x: left, y: bottom }, right + dx, top + dy);
        case "sw":
          return fromCorner({ x: right, y: top }, left + dx, bottom + dy);
        case "se":
          return fromCorner({ x: left, y: top }, right + dx, bottom + dy);
        case "n": {
          const snapped = edge(top + dy, bottom, "y");
          return {
            ...original,
            y: Math.min(bottom, snapped),
            height: Math.max(MIN_RECT_SIZE, Math.abs(snapped - bottom)),
          };
        }
        case "s": {
          const snapped = edge(bottom + dy, top, "y");
          return {
            ...original,
            y: Math.min(top, snapped),
            height: Math.max(MIN_RECT_SIZE, Math.abs(snapped - top)),
          };
        }
        case "w": {
          const snapped = edge(left + dx, right, "x");
          return {
            ...original,
            x: Math.min(right, snapped),
            width: Math.max(MIN_RECT_SIZE, Math.abs(snapped - right)),
          };
        }
        case "e": {
          const snapped = edge(right + dx, left, "x");
          return {
            ...original,
            x: Math.min(left, snapped),
            width: Math.max(MIN_RECT_SIZE, Math.abs(snapped - left)),
          };
        }
      }
    }

    /** Arrastra SOLO un extremo de una línea (quinta porción, ADR-0011):
        el otro extremo no se toca. El punto arrastrado se ajusta con
        `snapAnchor` (esquina de otra forma o grilla) — el snapping a
        ángulos notables respecto al extremo fijo se agrega en la
        siguiente porción, aquí todavía no. */
    function draggedEndpoint(
      original: LineShape,
      endpoint: 1 | 2,
      dx: number,
      dy: number,
    ): LineShape {
      if (endpoint === 1) {
        const raw = { x: original.x1 + dx, y: original.y1 + dy };
        const fixed = { x: original.x2, y: original.y2 };
        const snapped = snappedEndpoint(raw, fixed, original.id);
        return { ...original, x1: snapped.x, y1: snapped.y };
      }
      const raw = { x: original.x2 + dx, y: original.y2 + dy };
      const fixed = { x: original.x1, y: original.y1 };
      const snapped = snappedEndpoint(raw, fixed, original.id);
      return { ...original, x2: snapped.x, y2: snapped.y };
    }

    /** Punto final del extremo arrastrado (quinta porción, ADR-0011):
        si `snapAnchor` ya encontró una esquina/extremo real de otra
        forma, esa gana siempre (sin evaluar ángulo). Si no, se mide el
        ángulo de `raw` respecto al extremo FIJO de la misma línea; si
        cae dentro de `ANGLE_SNAP_TOLERANCE_DEG` de un múltiplo de
        `ANGLE_SNAP_STEP_DEG`, se fija ese ángulo exacto conservando la
        distancia REAL del cursor al extremo fijo (no la redondeada a
        grilla). Sin ninguna de las dos condiciones, cae al punto de
        `snapAnchor` (grilla) sin cambios. */
    function snappedEndpoint(
      raw: { x: number; y: number },
      fixed: { x: number; y: number },
      excludeId: string,
    ): { x: number; y: number } {
      const result = snappedEndpointRaw(raw, fixed, excludeId);
      // Guard contra una línea de longitud cero (quinta porción): ni el
      // snapping a grilla ni el de ángulo deben poder COLAPSAR el extremo
      // arrastrado exactamente sobre el extremo fijo cuando el cursor no
      // estaba ahí de verdad — una línea así queda invisible (sin
      // `stroke-linecap`) y sin área de clic, un fantasma del que solo se
      // puede salir deshaciendo de inmediato. Si el resultado snapeado
      // coincide con el extremo fijo pero el punto crudo del cursor no,
      // se usa el punto crudo (sin snap) en vez de perder la forma.
      if (
        result.x === fixed.x &&
        result.y === fixed.y &&
        (raw.x !== fixed.x || raw.y !== fixed.y)
      ) {
        return raw;
      }
      return result;
    }

    function snappedEndpointRaw(
      raw: { x: number; y: number },
      fixed: { x: number; y: number },
      excludeId: string,
    ): { x: number; y: number } {
      const shapeSnap = snapAnchor(raw.x, raw.y, excludeId);
      if (shapeSnap.snappedToShape) return { x: shapeSnap.x, y: shapeSnap.y };
      const dx = raw.x - fixed.x;
      const dy = raw.y - fixed.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) return { x: shapeSnap.x, y: shapeSnap.y };
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const nearestNotable = Math.round(angleDeg / ANGLE_SNAP_STEP_DEG) * ANGLE_SNAP_STEP_DEG;
      if (Math.abs(angleDeg - nearestNotable) > ANGLE_SNAP_TOLERANCE_DEG) {
        return { x: shapeSnap.x, y: shapeSnap.y };
      }
      // Vector unitario exacto para cada múltiplo de 90° (0/90/180/270,
      // incluido -90 ≡ 270): `Math.cos`/`Math.sin` de esos ángulos no son
      // matemáticamente cero (p. ej. `Math.cos(Math.PI / 2) ≈ 6.12e-17`),
      // así que una línea "vertical" u "horizontal" quedaría con un
      // residuo de coma flotante guardado y mostrado (CLAUDE.md: nada de
      // reducir precisión numérica en silencio — aquí sería lo opuesto,
      // ensuciarla). Para 45/135/225/315 no hay vector unitario exacto en
      // coma flotante de todas formas, así que esos sí usan `cos`/`sin`.
      const normalized = ((nearestNotable % 360) + 360) % 360;
      let ux: number;
      let uy: number;
      if (normalized === 0) {
        ux = 1;
        uy = 0;
      } else if (normalized === 90) {
        ux = 0;
        uy = 1;
      } else if (normalized === 180) {
        ux = -1;
        uy = 0;
      } else if (normalized === 270) {
        ux = 0;
        uy = -1;
      } else {
        const rad = (nearestNotable * Math.PI) / 180;
        ux = Math.cos(rad);
        uy = Math.sin(rad);
      }
      return { x: fixed.x + dist * ux, y: fixed.y + dist * uy };
    }

    /** Centro de una forma con área/extensión propia (nunca de un
        conector, que no tiene coordenadas): para un rectángulo, su
        centro; para una línea, su punto medio. */
    function shapeCenter(shape: RectShape | LineShape): { x: number; y: number } {
      if (shape.kind === "rect")
        return { x: shape.x + shape.width / 2, y: shape.y + shape.height / 2 };
      return { x: (shape.x1 + shape.x2) / 2, y: (shape.y1 + shape.y2) / 2 };
    }

    /** Punto donde un conector toca `shape` al apuntar hacia `toward`
        (ADR-0011 §Cuarta porción, punto 1): para un rectángulo, la
        intersección del rayo desde su centro hacia `toward` con su
        borde — un recorte real, no de centro a centro; para una línea,
        que no tiene "adentro" que recortar, su propio centro sin
        recorte. */
    function connectorAnchor(
      shape: RectShape | LineShape,
      toward: { x: number; y: number },
    ): { x: number; y: number } {
      const center = shapeCenter(shape);
      if (shape.kind === "line") return center;
      // Inclinada: el recorte se hace en el marco de la figura.
      const dir = rotateAround(
        { x: toward.x - center.x, y: toward.y - center.y },
        { x: 0, y: 0 },
        -(shape.tilt ?? 0),
      );
      const p = figureOutlinePoint(boxFigure(shape), shape, dir.x, dir.y);
      return rotateAround(p, center, shape.tilt ?? 0);
    }

    /** Los dos puntos visibles de un conector, calculados a partir de las
        formas actuales — nunca guardados. `undefined` si cualquiera de
        las dos formas referenciadas ya no existe o es a su vez un
        conector (defensivo: en uso normal esto no pasa, ver
        `withoutShape`). */
    function connectorEndpoints(
      connector: ConnectorShape,
      allShapes: DiagramShape[],
    ): { from: { x: number; y: number }; to: { x: number; y: number } } | undefined {
      const from = allShapes.find((s) => s.id === connector.fromId);
      const to = allShapes.find((s) => s.id === connector.toId);
      if (!from || !to || from.kind === "connector" || to.kind === "connector") return undefined;
      const fromPort = portPoint(from, connector.fromPort);
      const toPort = portPoint(to, connector.toPort);
      return {
        from: fromPort ?? connectorAnchor(from, toPort ?? shapeCenter(to)),
        to: toPort ?? connectorAnchor(to, fromPort ?? shapeCenter(from)),
      };
    }

    /** Puntos del trazado de un conector: dos si es recto, más si tiene
        codos. `undefined` si falta alguna de sus formas. */
    function connectorRoute(
      connector: ConnectorShape,
      allShapes: DiagramShape[],
    ): Point[] | undefined {
      const ends = connectorEndpoints(connector, allShapes);
      if (!ends) return undefined;
      if (connector.route !== "orthogonal") return [ends.from, ends.to];
      const { start, ds, end, de } = connectorGeometry(connector, allShapes);
      // Tramo del medio fijado a mano: se respeta tal cual.
      if (connector.mid !== undefined && parallelAxes(ds, de)) {
        return orthogonalRoute(start, ds, end, de, connector.mid);
      }
      const boxes = obstacleBoxes(allShapes, start, ds, end, de);
      if (!routeHitsBoxes(start, ds, end, de, boxes)) return orthogonalRoute(start, ds, end, de);
      return avoidingRoute(start, ds, end, de, boxes) ?? orthogonalRoute(start, ds, end, de);
    }

    /** Puntas de un conector con codos y la dirección en que sale y entra
        en cada una. Solo con sus dos formas presentes. */
    function connectorGeometry(connector: ConnectorShape, allShapes: DiagramShape[]) {
      const from = allShapes.find((s) => s.id === connector.fromId) as RectShape | LineShape;
      const to = allShapes.find((s) => s.id === connector.toId) as RectShape | LineShape;
      const fromPort = portPoint(from, connector.fromPort);
      const toPort = portPoint(to, connector.toPort);
      // Sin punto de conexión, sale del medio del lado que mira a la otra
      // forma (no del recorte en diagonal, que daría un codo torcido).
      const fromRef = toPort ?? shapeCenter(to);
      const toRef = fromPort ?? shapeCenter(from);
      const start = fromPort ?? sideAnchor(from, fromRef);
      const end = toPort ?? sideAnchor(to, toRef);
      return { start, ds: exitDir(from, start, end), end, de: exitDir(to, end, start) };
    }

    /** El tramo del medio de un conector con codos, que se puede correr a
        mano: solo si sale y entra por el mismo eje (dos codos). Es el
        tramo interior más largo perpendicular a ese eje; `value` es su
        coordenada (x si es vertical, y si es horizontal). */
    function middleSegment(
      connector: ConnectorShape,
      allShapes: DiagramShape[],
    ): { x: number; y: number; axis: "x" | "y"; value: number } | undefined {
      const route = connectorRoute(connector, allShapes);
      if (!route) return undefined;
      const { ds, de } = connectorGeometry(connector, allShapes);
      if (!parallelAxes(ds, de)) return undefined;
      const axis = ds.x !== 0 ? "x" : "y";
      let best: { x: number; y: number; axis: "x" | "y"; value: number } | undefined;
      let bestLen = 0;
      for (let i = 1; i + 2 < route.length; i++) {
        const [a, b] = [route[i], route[i + 1]];
        const len = axis === "x" ? Math.abs(b.y - a.y) : Math.abs(b.x - a.x);
        const perpendicular = axis === "x" ? a.x === b.x : a.y === b.y;
        if (perpendicular && len > bestLen) {
          bestLen = len;
          best = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, axis, value: axis === "x" ? a.x : a.y };
        }
      }
      return best;
    }

    /** Las cajas que un conector debe esquivar: las de las figuras y
        símbolos, agrandadas un margen. La forma de una punta no cuenta
        si esa punta queda adentro de su caja (un nudo, el eje de una
        polea): ahí el conector tiene que salir de adentro. */
    function obstacleBoxes(
      allShapes: DiagramShape[],
      s: Point,
      ds: Point,
      e: Point,
      de: Point,
    ): Box[] {
      const MARGIN = 12;
      const exits = [
        { x: s.x + ds.x * STUB, y: s.y + ds.y * STUB },
        { x: e.x + de.x * STUB, y: e.y + de.y * STUB },
      ];
      const boxes: Box[] = [];
      for (const shape of allShapes) {
        if (shape.kind !== "rect") continue;
        const box = {
          x0: shape.x - MARGIN,
          y0: shape.y - MARGIN,
          x1: shape.x + shape.width + MARGIN,
          y1: shape.y + shape.height + MARGIN,
        };
        if (exits.some((p) => insideBox(p, box))) continue;
        boxes.push(box);
      }
      return boxes;
    }

    /** Medio del lado de una forma que mira hacia `toward`, sobre su
        contorno real; el centro para una línea. */
    function sideAnchor(shape: RectShape | LineShape, toward: Point): Point {
      const center = shapeCenter(shape);
      if (shape.kind === "line") return center;
      const dir = axisToward(center, toward);
      return connectorAnchor(shape, { x: center.x + dir.x * 1e4, y: center.y + dir.y * 1e4 });
    }

    /** Dirección en que un conector sale de `point` de una forma: hacia
        afuera del lado de la caja en que está el punto; si el punto no
        está en un lado (el eje de una polea, una línea), hacia la otra
        punta. */
    function exitDir(shape: RectShape | LineShape, point: Point, other: Point): Point {
      if (shape.kind === "rect") {
        const sides = [
          { d: Math.abs(point.x - shape.x), dir: { x: -1, y: 0 } },
          { d: Math.abs(shape.x + shape.width - point.x), dir: { x: 1, y: 0 } },
          { d: Math.abs(point.y - shape.y), dir: { x: 0, y: -1 } },
          { d: Math.abs(shape.y + shape.height - point.y), dir: { x: 0, y: 1 } },
        ].sort((a, b) => a.d - b.d);
        const tolerance = Math.max(2, 0.15 * Math.min(shape.width, shape.height));
        if (sides[0].d <= tolerance) return sides[0].dir;
      }
      return axisToward(point, other);
    }

    /** Caja de la etiqueta de un conector: junto al medio de su tramo
        más largo. */
    function routeLabelBox(route: Point[], scale = 1): LabelBox {
      let best = 0;
      let bestLen = -1;
      for (let i = 0; i + 1 < route.length; i++) {
        const len = Math.hypot(route[i + 1].x - route[i].x, route[i + 1].y - route[i].y);
        if (len > bestLen) {
          bestLen = len;
          best = i;
        }
      }
      const [a, b] = [route[best], route[best + 1]];
      return labelBox({ id: "", kind: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y }, scale);
    }

    /** Punto de conexión `index` de un símbolo, si existe. */
    function portPoint(
      shape: RectShape | LineShape,
      index: number | undefined,
    ): { x: number; y: number } | undefined {
      if (index === undefined || shape.kind !== "rect") return undefined;
      const def = symbolDef(shape.figure);
      return def ? placedPorts(def, shape)[index] : undefined;
    }

    /** Punto de conexión de un símbolo más cercano a (x, y). */
    function nearestPort(shape: RectShape | LineShape, x: number, y: number): number | undefined {
      if (shape.kind !== "rect") return undefined;
      const def = symbolDef(shape.figure);
      if (!def) return undefined;
      let best: number | undefined;
      let bestDist = Infinity;
      placedPorts(def, shape).forEach((p, i) => {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      return best;
    }

    /** Quita la forma `id` y, en la misma operación, cualquier conector
        cuyo `fromId` o `toId` sea `id` — nunca debe quedar un conector
        con un id que ya no existe (ADR-0011 §Cuarta porción). */
    function withoutShape(allShapes: DiagramShape[], id: string): DiagramShape[] {
      const remaining = allShapes.filter((s) => s.id !== id);
      return remaining.filter((s) => s.kind !== "connector" || (s.fromId !== id && s.toId !== id));
    }

    /** Activa o desactiva el modo "Conectar": siempre limpia el origen
        pendiente, tanto al activarlo (empieza de cero) como al
        desactivarlo (no debe sobrevivir fuera del modo). */
    function setConnectMode(active: boolean) {
      connectMode = active;
      if (active && bondMode) setBondMode(false);
      pendingConnectFrom = null;
      activeEditorState.bumpVersion();
    }

    /** Un clic en el lienzo mientras el modo "Conectar" está activo. Un
        conector no puede ser extremo de otro conector (no tiene
        coordenadas con las que recortar), y conectar una forma consigo
        misma no crea nada (se ignora en vez de cancelar el modo). */
    function handleConnectClick(id: string | null) {
      if (!id) {
        pendingConnectFrom = null;
        renderShapes();
        return;
      }
      const shape = shapes.find((s) => s.id === id);
      if (!shape || shape.kind === "connector") return;
      if (!pendingConnectFrom) {
        pendingConnectFrom = id;
        renderShapes();
        return;
      }
      if (pendingConnectFrom === id) return;
      const connector: ConnectorShape = {
        id: newId(),
        kind: "connector",
        fromId: pendingConnectFrom,
        toId: id,
        route: "orthogonal",
      };
      setConnectMode(false);
      commit([...shapes, connector]);
      setSelected(connector.id);
      render();
    }

    /** Sin movimiento real (mismo punto que al bajar el mouse), la forma
        queda EXACTAMENTE como estaba — nunca se le aplica snap de nuevo.
        Antes del snapping a ángulo (quinta porción) esto no importaba
        (una forma ya existente siempre estaba en un múltiplo de grilla,
        así que volver a redondearla era un no-op); ahora una posición
        ajustada a ángulo puede ser un número real fuera de la grilla, y
        un simple clic para reseleccionarla (mousedown+mouseup en el
        mismo punto) NO debe arrastrarla de vuelta a la grilla. */
    function draggedResult(
      original: RectShape | LineShape,
      endpoint: 1 | 2 | undefined,
      resizeHandle: ResizeHandle | undefined,
      dx: number,
      dy: number,
    ): RectShape | LineShape {
      if (dx === 0 && dy === 0) return original;
      if (resizeHandle) return tiltedResize(original as RectShape, resizeHandle, dx, dy);
      return endpoint
        ? draggedEndpoint(original as LineShape, endpoint, dx, dy)
        : draggedShape(original, dx, dy);
    }

    /** La forma soltada con sus pegados nuevos (`detectGlue`); al
        cambiarle el tamaño, los que tenía. */
    function withDetectedGlue(
      moved: RectShape | LineShape,
      drag: NonNullable<typeof dragging>,
      all: DiagramShape[],
    ): RectShape | LineShape {
      if (drag.resizeHandle) return moved;
      const glue = detectGlue(
        moved as GlueShape,
        drag.endpoint ?? "whole",
        all as GlueShape[],
        portsOf,
      );
      const { glue: _old, ...rest } = moved;
      return (glue.length ? { ...rest, glue } : rest) as RectShape | LineShape;
    }

    const onMouseMove = (event: MouseEvent) => {
      if (!dragging) return;
      freeDrag = event.altKey;
      const point = clientToSvg(svg, event.clientX, event.clientY);
      const dx = point.x - dragging.start.x;
      const dy = point.y - dragging.start.y;
      const moved = draggedResult(
        dragging.original,
        dragging.endpoint,
        dragging.resizeHandle,
        dx,
        dy,
      );
      const preview = shapes.map((s) => (s.id === dragging!.id ? moved : s));
      const glued = withDetectedGlue(moved, dragging, preview);
      glueHint =
        dragging.resizeHandle || (dx === 0 && dy === 0)
          ? []
          : gluePoints(glued as GlueShape, portsOf);
      const moving = new Set([dragging.id]);
      if (dragging.resizeHandle && !freeDrag && !((dragging.original as RectShape).tilt ?? 0)) {
        // Al cambiar el tamaño (ADR-0083): con qué quedó alineado el borde
        // y qué formas miden lo mismo.
        const box = shapeBounds(moved);
        const others = guideBoxes(moving);
        dragGuides = alignToOthers(box, others, 1e-6).guides;
        dragGaps = equalSizes(box, others);
      } else
        dragGuides =
          dragging.endpoint || dragging.resizeHandle || (dx === 0 && dy === 0)
            ? []
            : guidesFor(shapeBounds(moved), moving);
      renderShapes(
        dragging.resizeHandle
          ? (resolveGlue(preview as GlueShape[], portsOf) as DiagramShape[])
          : previewGlued(preview, moving),
      );
      glueHint = [];
      dragGuides = [];
      dragGaps = [];
    };
    const onMouseUp = (event: MouseEvent) => {
      if (!dragging) return;
      freeDrag = event.altKey;
      const point = clientToSvg(svg, event.clientX, event.clientY);
      const dx = point.x - dragging.start.x;
      const dy = point.y - dragging.start.y;
      const drag = dragging;
      const raw = draggedResult(drag.original, drag.endpoint, drag.resizeHandle, dx, dy);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      dragging = undefined;
      const still = dx === 0 && dy === 0;
      const placedShapes = shapes.map((s) => (s.id === raw.id ? raw : s));
      const moved = still ? raw : withDetectedGlue(raw, drag, placedShapes);
      const only = new Set([moved.id]);
      commit(
        shapes.map((s) => (s.id === moved.id ? moved : s)),
        still ? {} : drag.resizeHandle ? { keep: only } : { explicit: only },
      );
      // Ancho/alto/posición nuevos en el Inspector.
      activeEditorState.bumpVersion();
    };

    /** Un clic en el lienzo deja el bloque como selección del documento
        y el foco en el documento (aunque viniera de un campo del
        Inspector): así el teclado del diagrama (`DiagramKeys`) actúa. */
    function focusDiagram() {
      const pos = getPos();
      if (typeof pos !== "number") return;
      const { state } = editor.view;
      const current = state.selection;
      if (!(current instanceof NodeSelection) || current.from !== pos) {
        editor.view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
      }
      if (!editor.view.hasFocus()) editor.view.focus();
    }

    svg.addEventListener("mousedown", (event) => {
      if (event.button === 0) focusDiagram();
      if (bondMode && event.button === 0) {
        event.preventDefault();
        startBondGesture(event);
        return;
      }
      const connectHandle = (event.target as Element).closest("[data-connect-from]");
      if (connectHandle && !connectMode && event.button === 0) {
        event.preventDefault();
        const port = connectHandle.getAttribute("data-connect-port");
        startConnectDrag(
          connectHandle.getAttribute("data-connect-from")!,
          port === null ? undefined : Number(port),
        );
        return;
      }
      const rotateHandle = (event.target as Element).closest("[data-rotate]");
      if (rotateHandle && event.button === 0) {
        event.preventDefault();
        startRotateDrag(rotateHandle.getAttribute("data-rotate")!);
        return;
      }
      const vertexHandle = (event.target as Element).closest("[data-vertex], [data-vertex-add]");
      if (vertexHandle && event.button === 0) {
        event.preventDefault();
        const add = vertexHandle.getAttribute("data-vertex-add");
        const [id, index] = (add ?? vertexHandle.getAttribute("data-vertex")!).split(":");
        if (!add && event.detail >= 2) removeVertex(id, Number(index));
        else startVertexDrag(id, Number(index), !!add);
        return;
      }
      const bendHandle = (event.target as Element).closest("[data-bend]");
      if (bendHandle && event.button === 0) {
        event.preventDefault();
        startBendDrag(bendHandle.getAttribute("data-bend")!);
        return;
      }
      const canvasHandle = (event.target as Element).closest("[data-canvas-handle]");
      if (canvasHandle && event.button === 0) {
        event.preventDefault();
        startCanvasResize(event, canvasHandle.getAttribute("data-canvas-handle") as CanvasEdge);
        return;
      }
      const midHandle = (event.target as Element).closest("[data-connector-mid]");
      if (midHandle && !connectMode && event.button === 0) {
        event.preventDefault();
        // La manija está sobre el conector: el doble clic sigue siendo
        // escribir su etiqueta.
        if (event.detail >= 2) startTextEdit(midHandle.getAttribute("data-connector-mid")!);
        else startMidDrag(event, midHandle);
        return;
      }
      const target = (event.target as Element).closest("[data-shape-id]");
      const id = target?.getAttribute("data-shape-id") ?? null;
      if (connectMode) {
        // Mismo motivo que el `preventDefault` del arrastre más abajo: sin
        // esto, el mousedown nativo sobre el SVG puede mover el foco/la
        // selección de texto fuera del editor, y un Ctrl+Z inmediatamente
        // después deja de llegarle al undo real del documento.
        event.preventDefault();
        handleConnectClick(id);
        return;
      }
      if (editingTextId) finishTextEdit(true);
      if (!id) {
        // Lienzo vacío: deselecciona y, si se arrastra, un recuadro
        // selecciona lo que quede adentro.
        setSelected(null);
        render();
        if (event.button === 0) {
          event.preventDefault();
          startMarquee(event);
        }
        return;
      }
      if (event.shiftKey || event.ctrlKey || event.metaKey) {
        // Mayús o Ctrl+clic: agrega la forma a la selección o la quita.
        event.preventDefault();
        const current = selectedIds();
        const members = withGroups([id]);
        selectMany(
          current.includes(id)
            ? current.filter((x) => !members.includes(x))
            : withGroups([...current, id]),
        );
        render();
        return;
      }
      const members = withGroups([id]);
      if (members.length > 1 && event.detail < 2 && event.button === 0) {
        // Una forma de un grupo (Agrupar): se selecciona y se mueve el
        // grupo entero (o la selección que ya lo contenía).
        event.preventDefault();
        if (!members.every((m) => getGroup().includes(m))) selectMany(members);
        render();
        startGroupDrag(event, id);
        return;
      }
      if (getGroup().includes(id) && event.detail < 2 && event.button === 0) {
        // Arrastrar una forma del grupo mueve el grupo entero.
        event.preventDefault();
        startGroupDrag(event, id);
        return;
      }
      setSelected(id);
      render();
      const shape = shapes.find((s) => s.id === id);
      if (!shape) return;
      // Doble clic: el mousedown redibuja las formas y reemplaza el nodo
      // bajo el puntero, así que el navegador no emite `dblclick`; se
      // detecta con el contador de clics del propio mousedown. En un
      // conector edita su etiqueta.
      if (event.detail >= 2) {
        event.preventDefault();
        startTextEdit(id);
        return;
      }
      if (shape.kind === "connector") return;
      event.preventDefault();
      const endpointTarget = (event.target as Element).closest("[data-endpoint]");
      const endpoint =
        shape.kind === "line" && endpointTarget
          ? (Number(endpointTarget.getAttribute("data-endpoint")) as 1 | 2)
          : undefined;
      const resizeTarget = (event.target as Element).closest("[data-resize-handle]");
      const resizeHandle =
        shape.kind === "rect" && resizeTarget
          ? (resizeTarget.getAttribute("data-resize-handle") as ResizeHandle)
          : undefined;
      dragging = {
        id,
        start: clientToSvg(svg, event.clientX, event.clientY),
        original: { ...shape },
        endpoint,
        resizeHandle,
      };
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    });

    // Recuadro de selección (arrastrar sobre el lienzo vacío): selecciona
    // las figuras, símbolos y líneas que queden enteras adentro.
    let marquee: { start: Point; el: SVGRectElement } | undefined;

    function startMarquee(event: MouseEvent) {
      const el = document.createElementNS(svgNS, "rect");
      el.setAttribute("class", "diagram-marquee");
      marquee = { start: clientToSvg(svg, event.clientX, event.clientY), el };
      window.addEventListener("mousemove", onMarqueeMove);
      window.addEventListener("mouseup", onMarqueeUp);
    }

    function marqueeBox(event: MouseEvent) {
      const p = clientToSvg(svg, event.clientX, event.clientY);
      const a = marquee!.start;
      return {
        x: Math.min(a.x, p.x),
        y: Math.min(a.y, p.y),
        width: Math.abs(p.x - a.x),
        height: Math.abs(p.y - a.y),
      };
    }

    const onMarqueeMove = (event: MouseEvent) => {
      if (!marquee) return;
      const box = marqueeBox(event);
      marquee.el.setAttribute("x", String(box.x));
      marquee.el.setAttribute("y", String(box.y));
      marquee.el.setAttribute("width", String(box.width));
      marquee.el.setAttribute("height", String(box.height));
      if (!marquee.el.isConnected) svg.appendChild(marquee.el);
    };

    const onMarqueeUp = (event: MouseEvent) => {
      if (!marquee) return;
      const box = marqueeBox(event);
      endMarquee();
      if (box.width < 3 && box.height < 3) return;
      const inside = (b: { x: number; y: number; width: number; height: number }) =>
        b.x >= box.x &&
        b.y >= box.y &&
        b.x + b.width <= box.x + box.width &&
        b.y + b.height <= box.y + box.height;
      const movable = shapes.filter(
        (s): s is RectShape | LineShape => s.kind !== "connector" && editableShape(s),
      );
      const within = new Set(movable.filter((s) => inside(shapeBounds(s))).map((s) => s.id));
      // Un grupo entra solo si queda entero adentro.
      selectMany(
        movable
          .filter((s) => within.has(s.id))
          .filter((s) => !s.group || movable.every((o) => o.group !== s.group || within.has(o.id)))
          .map((s) => s.id),
      );
      render();
    };

    function endMarquee() {
      marquee?.el.remove();
      marquee = undefined;
      window.removeEventListener("mousemove", onMarqueeMove);
      window.removeEventListener("mouseup", onMarqueeUp);
    }

    // Mover varias formas: la que se agarró se ajusta a la grilla y las
    // demás se trasladan lo mismo (los conectores las siguen solos).
    let groupDrag:
      { anchorId: string; start: Point; originals: (RectShape | LineShape)[] } | undefined;

    function startGroupDrag(event: MouseEvent, anchorId: string) {
      const ids = new Set(getGroup());
      groupDrag = {
        anchorId,
        start: clientToSvg(svg, event.clientX, event.clientY),
        originals: shapes.filter(
          (s): s is RectShape | LineShape => s.kind !== "connector" && ids.has(s.id),
        ),
      };
      window.addEventListener("mousemove", onGroupMove);
      window.addEventListener("mouseup", onGroupUp);
    }

    function groupMoved(event: MouseEvent): DiagramShape[] | undefined {
      const drag = groupDrag!;
      freeDrag = event.altKey;
      const p = clientToSvg(svg, event.clientX, event.clientY);
      const dx = p.x - drag.start.x;
      const dy = p.y - drag.start.y;
      if (dx === 0 && dy === 0) return undefined;
      const anchor = drag.originals.find((s) => s.id === drag.anchorId);
      const [ax, ay] = !anchor
        ? [0, 0]
        : anchor.kind === "rect"
          ? [anchor.x, anchor.y]
          : [anchor.x1, anchor.y1];
      // Toda la selección se alinea como una sola caja; sin guía, la
      // grilla según la forma tomada.
      const moving = new Set(drag.originals.map((s) => s.id));
      const box = unionBox(drag.originals.map((s) => shapeBounds(translatedShape(s, dx, dy))));
      const aligned: { dx?: number; dy?: number } = freeDrag ? {} : snapToOthers(box, moving);
      const ddx = freeDrag
        ? Math.round(dx)
        : aligned.dx !== undefined
          ? dx + aligned.dx
          : snap(ax + dx) - ax;
      const ddy = freeDrag
        ? Math.round(dy)
        : aligned.dy !== undefined
          ? dy + aligned.dy
          : snap(ay + dy) - ay;
      const byId = new Map(drag.originals.map((s) => [s.id, translatedShape(s, ddx, ddy)]));
      return shapes.map((s) => byId.get(s.id) ?? s);
    }

    const onGroupMove = (event: MouseEvent) => {
      if (!groupDrag) return;
      const moved = groupMoved(event);
      const moving = new Set(groupDrag.originals.map((s) => s.id));
      if (moved) {
        const placedBoxes = moved.flatMap((s) =>
          s.kind !== "connector" && moving.has(s.id) ? [shapeBounds(s)] : [],
        );
        dragGuides = guidesFor(unionBox(placedBoxes), moving);
      }
      renderShapes(moved ? previewGlued(moved, moving) : shapes);
      dragGuides = [];
      dragGaps = [];
    };

    const onGroupUp = (event: MouseEvent) => {
      if (!groupDrag) return;
      const next = groupMoved(event);
      const anchorId = groupDrag.anchorId;
      endGroupDrag();
      if (next) {
        commit(next);
        activeEditorState.bumpVersion();
      } else {
        // Un clic sin arrastre sobre una forma de la selección la deja
        // sola (con su grupo, si tiene).
        selectMany(withGroups([anchorId]));
        render();
      }
    };

    function endGroupDrag() {
      groupDrag = undefined;
      window.removeEventListener("mousemove", onGroupMove);
      window.removeEventListener("mouseup", onGroupUp);
    }

    // Correr a mano el tramo del medio de un conector con codos.
    let midDrag: { id: string; axis: "x" | "y"; start: Point; value: number } | undefined;

    function startMidDrag(event: MouseEvent, handleEl: Element) {
      midDrag = {
        id: handleEl.getAttribute("data-connector-mid")!,
        axis: handleEl.getAttribute("data-axis") === "x" ? "x" : "y",
        start: clientToSvg(svg, event.clientX, event.clientY),
        value: Number(handleEl.getAttribute("data-value")),
      };
      window.addEventListener("mousemove", onMidMove);
      window.addEventListener("mouseup", onMidUp);
    }

    function midMoved(event: MouseEvent): DiagramShape[] | undefined {
      const drag = midDrag!;
      const p = clientToSvg(svg, event.clientX, event.clientY);
      const delta = drag.axis === "x" ? p.x - drag.start.x : p.y - drag.start.y;
      if (delta === 0) return undefined;
      const mid = snap(drag.value + delta);
      return shapes.map((s) => (s.id === drag.id && s.kind === "connector" ? { ...s, mid } : s));
    }

    const onMidMove = (event: MouseEvent) => {
      if (!midDrag) return;
      renderShapes(midMoved(event) ?? shapes);
    };

    const onMidUp = (event: MouseEvent) => {
      if (!midDrag) return;
      const next = midMoved(event);
      endMidDrag();
      if (next) commit(next);
      renderShapes();
    };

    function endMidDrag() {
      midDrag = undefined;
      window.removeEventListener("mousemove", onMidMove);
      window.removeEventListener("mouseup", onMidUp);
    }

    /** Las formas seleccionadas que se pueden mover (no los conectores,
        que siguen a las suyas). */
    function movableSelection(): (RectShape | LineShape)[] {
      const ids = new Set(selectedIds());
      return shapes.filter(
        (s): s is RectShape | LineShape => s.kind !== "connector" && ids.has(s.id),
      );
    }

    /** Agrega una plantilla (ADR-0016 §Plantillas): con ids nuevos,
        debajo de lo que ya haya, pegando las piezas que se tocan y
        agrandando el lienzo si hace falta; queda seleccionada. */
    function insertTemplate(templateId: string) {
      const template = DIAGRAM_TEMPLATES.find((t) => t.id === templateId);
      if (!template) return;
      const ids = new Map(template.shapes.map((s) => [s.id, newId()]));
      const below = shapes.some((s) => s.kind !== "connector")
        ? Math.ceil((drawingExtent(shapes).height + GRID_SIZE) / GRID_SIZE) * GRID_SIZE
        : 0;
      let added: DiagramShape[] = template.shapes.map((s) => {
        const id = ids.get(s.id)!;
        if (s.kind === "connector") {
          return { ...s, id, fromId: ids.get(s.fromId)!, toId: ids.get(s.toId)! };
        }
        return { ...translatedShape(s, 0, below), id };
      });
      const all = () => [...shapes, ...added] as GlueShape[];
      added = added.map((s) => {
        if (s.kind === "connector") return s;
        const glue = detectGlue(s as GlueShape, "whole", all(), portsOf);
        return glue.length ? { ...s, glue } : s;
      });
      const next = [...shapes, ...added];
      const size = canvasSize(canvas.width, canvas.height, drawingExtent(next));
      if (size.width !== canvas.width || size.height !== canvas.height) {
        commitCanvas(size, next);
        applyCanvasSize(size);
      } else {
        commit(next);
      }
      selectMany(added.filter((s) => s.kind !== "connector").map((s) => s.id));
      render();
    }

    /** Contorno del ciclo que cierra `host` con sus `cycle`, si cierra. */
    function cycleOf(host: LineShape, all: DiagramShape[]): string | undefined {
      const edges = [host.id, ...(host.cycle ?? [])].map((id) =>
        all.find((s): s is LineShape => s.id === id && s.kind === "line"),
      );
      if (edges.some((e) => !e)) return undefined;
      return cyclePath(edges as LineShape[]);
    }

    /** Las líneas seleccionadas, si cierran un ciclo. */
    function cycleCandidates(): LineShape[] | undefined {
      const lines = movableSelection().filter((s): s is LineShape => s.kind === "line");
      return lines.length >= 2 && cyclePath(lines) ? lines : undefined;
    }

    /** Sombrea lo que encierran las líneas y curvas seleccionadas (un
        ciclo de Carnot en P-v): la primera guarda a las demás. */
    function shadeCycle() {
      const lines = cycleCandidates();
      if (!lines) return;
      const [host, ...others] = lines;
      commitReplaced([
        { ...host, cycle: others.map((l) => l.id) },
        ...others.map((l) => {
          const { cycle: _cycle, ...rest } = l;
          return rest;
        }),
      ]);
    }

    /** Reemplaza formas por sus versiones nuevas, en un paso de deshacer. */
    function commitReplaced(changed: (RectShape | LineShape)[]) {
      const byId = new Map(changed.map((s) => [s.id, s]));
      commit(shapes.map((s) => byId.get(s.id) ?? s));
      render();
    }

    /** Lo que se copia de la selección: sus formas y los conectores que
        unen dos de ellas (un conector suelto no tendría a qué pegarse). */
    function copyableSelection(): DiagramShape[] {
      const chosen = movableSelection();
      const ids = new Set(chosen.map((s) => s.id));
      const connectors = shapes.filter(
        (s) => s.kind === "connector" && ids.has(s.fromId) && ids.has(s.toId),
      );
      return [...chosen, ...connectors];
    }

    /** Pega copias de `source`, corridas una celda de la grilla, y las deja
        seleccionadas. Devuelve las copias. */
    function pasteShapes(source: DiagramShape[]): DiagramShape[] {
      const copies = copiesOf(source, GRID_SIZE, GRID_SIZE);
      commit([...shapes, ...copies]);
      selectMany(copies.filter((c) => c.kind !== "connector").map((c) => c.id));
      render();
      return copies;
    }

    /** Copias de `source` con ids nuevos, corridas `(dx, dy)`: los grupos
        copiados forman grupos nuevos y el pegado se queda entre copias. */
    function copiesOf(source: DiagramShape[], dx: number, dy: number): DiagramShape[] {
      const ids = new Map(source.map((s) => [s.id, newId()]));
      // Las copias de un grupo forman un grupo nuevo.
      const groups = new Map<string, string>();
      const copyGroup = (g: string) => {
        if (!groups.has(g)) groups.set(g, newId());
        return groups.get(g)!;
      };
      const copies: DiagramShape[] = source.map((s) => {
        const id = ids.get(s.id)!;
        if (s.kind !== "connector") {
          const { glue: _glue, ...moved } = { ...translatedShape(s, dx, dy), id };
          // Una copia sigue pegada solo a la copia de su madre.
          const glue = remapGlue(s.glue, ids);
          const withGlue = glue ? { ...moved, glue } : moved;
          return s.group ? { ...withGlue, group: copyGroup(s.group) } : withGlue;
        }
        return {
          ...s,
          id,
          fromId: ids.get(s.fromId)!,
          toId: ids.get(s.toId)!,
          // El tramo del medio es una x o una y según el trazado: con
          // corrimiento distinto en cada eje, se deja que se trace solo.
          ...(s.mid !== undefined && dx === dy ? { mid: s.mid + dx } : {}),
        };
      });
      return copies.map((c) => {
        if (c.kind !== "connector" || dx === dy) return c;
        const { mid: _mid, ...rest } = c;
        return rest;
      });
    }

    /** La selección como figura de Mis figuras (ADR-0034): sus formas con
        la esquina del dibujo en (0, 0) y su miniatura. */
    function captureFigure(): Omit<LibraryFigure, "id" | "name"> | null {
      if (editingTextId) finishTextEdit(true);
      const chosen = copyableSelection();
      const box = drawingBox(chosen);
      if (!box) return null;
      const keep = new Map(chosen.map((s) => [s.id, s.id]));
      const moved = chosen.map((s): DiagramShape => {
        if (s.kind === "connector") {
          const { mid: _mid, ...rest } = s;
          return rest;
        }
        const { glue: _glue, ...rest } = translatedShape(s, -box.x0, -box.y0);
        const glue = remapGlue(s.glue, keep);
        return glue ? { ...rest, glue } : rest;
      });
      let image: ReturnType<typeof diagramSvg>;
      cleanRender = true;
      try {
        renderShapes(chosen);
        image = diagramSvg(svg);
      } finally {
        cleanRender = false;
        renderShapes();
      }
      return {
        shapes: structuredClone(moved),
        width: Math.ceil(box.x1 - box.x0),
        height: Math.ceil(box.y1 - box.y0),
        thumbnail: image.svg.replace(/^<\?xml[^>]*>\s*/, ""),
      };
    }

    function libraryFigure(item: string): LibraryFigure | undefined {
      return item.startsWith(LIBRARY_ITEM)
        ? diagramLibrary.get(item.slice(LIBRARY_ITEM.length))
        : undefined;
    }

    /** Dónde va una figura de Mis figuras: centrada en `center` (soltada
        sobre el lienzo) o en el primer hueco libre. */
    function libraryPlacement(figure: LibraryFigure, center?: { x: number; y: number }) {
      return center
        ? dropPosition(center, figure.width, figure.height)
        : freeSlot(shapes, figure.width, figure.height, canvas);
    }

    /** Agrega una figura de Mis figuras, seleccionada y en un paso de
        deshacer; el lienzo crece si no cabe. */
    function insertLibraryFigure(figure: LibraryFigure, center?: { x: number; y: number }) {
      const at = libraryPlacement(figure, center);
      const added = copiesOf(figure.shapes, at.x, at.y);
      const next = [...shapes, ...added];
      const size = canvasSize(canvas.width, canvas.height, drawingExtent(next));
      if (size.width !== canvas.width || size.height !== canvas.height) {
        commitCanvas(size, next);
        applyCanvasSize(size);
      } else {
        commit(next);
      }
      selectMany(added.filter((s) => s.kind !== "connector").map((s) => s.id));
      render();
    }

    function copySelected(): boolean {
      const copy = copyableSelection();
      if (!copy.length) return false;
      shapeClipboard = structuredClone(copy);
      return true;
    }

    function pasteClipboard(): boolean {
      if (!shapeClipboard.length) return false;
      // Lo pegado pasa a ser lo copiado: pegar otra vez sigue en escalera.
      shapeClipboard = structuredClone(pasteShapes(shapeClipboard));
      return true;
    }

    function duplicateSelected() {
      const copy = copyableSelection();
      if (copy.length) pasteShapes(copy);
    }

    function alignSelected(mode: AlignMode) {
      const items = movableSelection();
      if (items.length >= 2) commitReplaced(alignedShapes(items, mode));
    }

    function distributeSelected(axis: "horizontal" | "vertical") {
      const items = movableSelection();
      if (items.length >= 3) commitReplaced(distributedShapes(items, axis));
    }

    function reorderSelected(mode: OrderMode) {
      const ids = new Set(movableSelection().map((s) => s.id));
      if (!ids.size) return;
      commit(reorderedShapes(shapes, ids, mode));
      render();
    }

    /** Dos o más formas que no son ya, todas, un mismo grupo. */
    function canGroup(): boolean {
      const items = movableSelection();
      if (items.length < 2) return false;
      const first = items[0].group;
      return !first || items.some((s) => s.group !== first);
    }

    function canUngroup(): boolean {
      return movableSelection().some((s) => !!s.group);
    }

    /** Agrupa la selección (si alguna ya estaba en un grupo, el grupo
        nuevo la reemplaza). */
    function groupSelected() {
      if (!canGroup()) return;
      const group = newId();
      commitReplaced(movableSelection().map((s) => ({ ...s, group })));
    }

    function ungroupSelected() {
      const items = movableSelection().filter((s) => s.group);
      if (!items.length) return;
      commitReplaced(
        items.map((s) => {
          const { group: _group, ...rest } = s;
          return rest as typeof s;
        }),
      );
    }

    /** Nombres de las formas a las que está pegada (para el Inspector). */
    function gluedToName(shape: RectShape | LineShape): string[] {
      return (shape.glue ?? []).flatMap((g) => {
        const parent = shapes.find((s) => s.id === g.to);
        return parent && parent.kind !== "connector" ? [shapeName(parent)] : [];
      });
    }

    function canUnglue(): boolean {
      return movableSelection().some((s) => !!s.glue?.length);
    }

    /** Despega la selección: queda donde está y ya no sigue a nada. */
    function unglueSelected() {
      const items = movableSelection().filter((s) => s.glue?.length);
      if (!items.length) return;
      commitReplaced(
        items.map((s) => {
          const { glue: _glue, ...rest } = s;
          return rest as typeof s;
        }),
      );
    }

    /** Teclado con el bloque seleccionado en el documento y formas
        seleccionadas en el lienzo. `true` si la tecla era para el diagrama
        (no llega al documento). */
    function handleKey(event: KeyboardEvent): boolean {
      if (editingTextId || event.altKey) return false;
      if (bondMode && event.key === "Escape") {
        setBondMode(false);
        return true;
      }
      if (bondMode && !event.ctrlKey && !event.metaKey && !event.altKey) {
        // Una tecla suelta en el modo es del dibujo, aunque no haya nada
        // abajo: nunca escribe en la hoja ni reemplaza el diagrama.
        moleculeKey(event);
        if (event.key.length === 1 || event.key === "Delete" || event.key === "Backspace")
          return true;
      }
      const ids = selectedIds();
      if (event.ctrlKey || event.metaKey) {
        // Ctrl+Mayús+C / Ctrl+Mayús+V: copiar y pegar el estilo, como el
        // formato en Word (ADR-0037).
        if (
          event.shiftKey &&
          (event.key.toLowerCase() === "c" || event.key.toLowerCase() === "v")
        ) {
          if (!ids.length) return false;
          if (event.key.toLowerCase() === "c") {
            const style = captureStyle();
            if (style) {
              figureStyles.copy(style);
              notices.reportInfo(m.diagram.styles.copied);
            }
          } else if (figureStyles.copied) {
            applyStyle(figureStyles.copied);
          } else return false;
          render();
          return true;
        }
        switch (event.key.toLowerCase()) {
          case "c":
            return copySelected();
          case "x":
            if (!copySelected()) return false;
            deleteSelected();
            return true;
          case "v":
            return pasteClipboard();
          case "d":
            if (!ids.length) return false;
            duplicateSelected();
            return true;
          case "g":
            if (event.shiftKey) {
              if (!canUngroup()) return false;
              ungroupSelected();
            } else {
              if (!canGroup()) return false;
              groupSelected();
            }
            return true;
          case "a":
            if (!ids.length) return false;
            // Sin lo de capas ocultas o bloqueadas (ADR-0035).
            selectMany(
              shapes.filter((s) => s.kind !== "connector" && editableShape(s)).map((s) => s.id),
            );
            render();
            return true;
        }
        return false;
      }
      if (!ids.length) return false;
      const arrows: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      if (event.key in arrows) {
        // Una celda de la grilla; con Mayús, una unidad (ajuste fino).
        const step = event.shiftKey ? 1 : GRID_SIZE;
        const [x, y] = arrows[event.key];
        const items = movableSelection();
        if (!items.length) return false;
        commitReplaced(items.map((s) => translatedShape(s, x * step, y * step)));
        return true;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        deleteSelected();
        return true;
      }
      if (event.key === "Escape") {
        setSelected(null);
        render();
        return true;
      }
      return false;
    }
    keyHandlers.set(node.attrs.id, handleKey);

    // Edición de texto en el lugar (doble clic sobre un rectángulo): un
    // <textarea> encima del rectángulo. Enter confirma, Mayús+Enter salta
    // de línea, Escape cancela y salir del campo confirma. Un solo paso de
    // deshacer por edición (se confirma una vez, no por tecla).

    function startTextEdit(id: string) {
      const shape = shapes.find((s) => s.id === id);
      if (!shape) return;
      const route = shape.kind === "connector" ? connectorRoute(shape, shapes) : undefined;
      if (shape.kind === "connector" && !route) return;
      if (editingTextId) finishTextEdit(true);
      editingTextId = id;
      setSelected(id);
      render();
      const ta = document.createElement("textarea");
      ta.className = "diagram-text-editor";
      ta.value = shape.text ?? "";
      ta.setAttribute("aria-label", m.diagram.text);
      const pct = (v: number, total: number) => `${(v / total) * 100}%`;
      // Una figura se escribe adentro; un símbolo o una línea, en su
      // etiqueta (afuera).
      const inside = shape.kind === "rect" && !symbolDef(shape.figure);
      let box: { x: number; y: number; width: number; height: number };
      if (route && shape.kind === "connector") box = routeLabelBox(route, textScale(shape));
      else if (shape.kind === "connector") return;
      else if (shape.kind === "rect" && inside) {
        box = {
          x: shape.x,
          y: shape.y,
          width: Math.max(shape.width, 40),
          height: Math.max(shape.height, 24),
        };
      } else box = labelBox(shape);
      ta.style.left = pct(box.x, canvas.width);
      ta.style.top = pct(box.y, canvas.height);
      ta.style.width = pct(box.width, canvas.width);
      ta.style.height = pct(box.height, canvas.height);
      if (!inside) ta.classList.add("diagram-label-editor");
      applyTextStyle(ta, shape, inside ? 13 : 15, !inside);
      ta.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          finishTextEdit(true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          finishTextEdit(false);
        }
      });
      ta.addEventListener("blur", () => finishTextEdit(true));
      stage.append(ta);
      textEditor = ta;
      ta.focus();
      ta.select();
    }

    function finishTextEdit(save: boolean) {
      const id = editingTextId;
      const ta = textEditor;
      if (!id || !ta) return;
      editingTextId = null;
      textEditor = null;
      ta.remove();
      const shape = shapes.find((s) => s.id === id);
      const atomLabelOf = newAtomLabel?.id === id ? newAtomLabel.atom : null;
      newAtomLabel = null;
      if (atomLabelOf && shape && !(save ? ta.value : "").trim()) {
        // El símbolo de un átomo que quedó vacío no se queda (ADR-0112).
        commit(shapes.filter((s) => s.id !== id));
      } else if (atomLabelOf && shape && save) {
        // Con la primera letra sobre el átomo (ADR-0113).
        const box = labelBoxFor(atomLabelOf, measureLabel(ta.value));
        commit(shapes.map((s) => (s.id === id ? { ...shape, ...box, text: ta.value } : s)));
      } else if (save && shape && (shape.text ?? "") !== ta.value) {
        commit(shapes.map((s) => (s.id === id ? { ...shape, text: ta.value } : s)));
      }
      render();
    }

    // Conectar arrastrando desde un punto de conexión hasta otra forma.
    let connectDragFrom: string | null = null;
    let connectDragPort: number | undefined;

    function startConnectDrag(fromId: string, port?: number) {
      if (editingTextId) finishTextEdit(true);
      connectDragFrom = fromId;
      connectDragPort = port;
      window.addEventListener("mousemove", onConnectDragMove);
      window.addEventListener("mouseup", onConnectDragUp);
    }

    /** Forma (no conector) bajo el puntero, distinta del origen. */
    function connectTargetAt(clientX: number, clientY: number): string | null {
      const el = document.elementFromPoint(clientX, clientY);
      const id = el?.closest(".diagram-canvas [data-shape-id]")?.getAttribute("data-shape-id");
      if (!id || id === connectDragFrom) return null;
      if (!svg.contains(el)) return null;
      const shape = shapes.find((s) => s.id === id);
      return shape && shape.kind !== "connector" ? id : null;
    }

    function onConnectDragMove(event: MouseEvent) {
      const from = shapes.find((s) => s.id === connectDragFrom);
      if (!from || from.kind === "connector") return;
      const targetId = connectTargetAt(event.clientX, event.clientY);
      renderShapes();
      const p = clientToSvg(svg, event.clientX, event.clientY);
      const target = targetId ? shapes.find((s) => s.id === targetId) : undefined;
      const fromPort = portPoint(from, connectDragPort);
      const targetShape = target && target.kind !== "connector" ? target : undefined;
      const toPort = targetShape
        ? portPoint(targetShape, nearestPort(targetShape, p.x, p.y))
        : undefined;
      const end = targetShape
        ? (toPort ?? connectorAnchor(targetShape, fromPort ?? shapeCenter(from)))
        : p;
      const start =
        fromPort ?? connectorAnchor(from, targetShape ? (toPort ?? shapeCenter(targetShape)) : p);
      const line = document.createElementNS(svgNS, "line");
      line.setAttribute("x1", String(start.x));
      line.setAttribute("y1", String(start.y));
      line.setAttribute("x2", String(end.x));
      line.setAttribute("y2", String(end.y));
      line.setAttribute("class", "diagram-connector diagram-connect-preview");
      line.setAttribute("marker-end", `url(#${arrowMarkerId})`);
      svg.appendChild(line);
      if (targetId)
        svg
          .querySelector(
            `.diagram-shape[data-shape-id="${targetId}"], .diagram-symbol-hit[data-shape-id="${targetId}"]`,
          )
          ?.classList.add("diagram-shape-pending");
    }

    function onConnectDragUp(event: MouseEvent) {
      const fromId = connectDragFrom;
      const fromPort = connectDragPort;
      const targetId = connectTargetAt(event.clientX, event.clientY);
      endConnectDrag();
      const target = shapes.find((s) => s.id === targetId);
      const p = clientToSvg(svg, event.clientX, event.clientY);
      const toPort =
        target && target.kind !== "connector" ? nearestPort(target, p.x, p.y) : undefined;
      const exists = shapes.some(
        (s) => s.kind === "connector" && s.fromId === fromId && s.toId === targetId,
      );
      if (fromId && targetId && !exists) {
        const connector: ConnectorShape = {
          id: newId(),
          kind: "connector",
          fromId,
          toId: targetId,
          route: "orthogonal",
          ...(fromPort !== undefined ? { fromPort } : {}),
          ...(toPort !== undefined ? { toPort } : {}),
        };
        commit([...shapes, connector]);
        setSelected(connector.id);
      }
      render();
    }

    function endConnectDrag() {
      connectDragFrom = null;
      connectDragPort = undefined;
      window.removeEventListener("mousemove", onConnectDragMove);
      window.removeEventListener("mouseup", onConnectDragUp);
    }

    // Arrastrar una forma desde la galería "Formas" de la cinta (como
    // draw.io/Lucidchart): mientras el puntero está sobre el lienzo se ve
    // dónde quedará; al soltarla ahí se agrega. Un clic sin arrastre lo
    // resuelve el comando (`addFigure`, primer hueco libre).
    let paletteDrag:
      | {
          figure: string;
          startX: number;
          startY: number;
          ghost: HTMLElement | null;
        }
      | undefined;

    function startPaletteDrag(event: MouseEvent, figure: string) {
      if (event.button !== 0) return;
      // Sin esto el botón de la cinta toma el foco y se puede seleccionar
      // texto al arrastrar (los comandos de la cinta no roban el foco).
      event.preventDefault();
      paletteDrag = {
        figure,
        startX: event.clientX,
        startY: event.clientY,
        ghost: null,
      };
      window.addEventListener("mousemove", onPaletteMove);
      window.addEventListener("mouseup", onPaletteUp);
    }

    /** Centro del lienzo bajo el puntero, o `null` si está fuera. */
    function canvasPoint(clientX: number, clientY: number) {
      const r = svg.getBoundingClientRect();
      if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom)
        return null;
      return clientToSvg(svg, clientX, clientY);
    }

    function previewShapes(item: string, center: { x: number; y: number }): DiagramShape[] {
      const figure = libraryFigure(item);
      if (figure) {
        const at = libraryPlacement(figure, center);
        return copiesOf(figure.shapes, at.x, at.y);
      }
      if (item.startsWith(LIBRARY_ITEM)) return [];
      return [droppedShape(item, "__palette-preview", center)];
    }

    /** La forma de un ítem soltado con su centro en `center`: un símbolo
        se engancha por sus puntos de conexión si cae cerca de otra forma
        (el apoyo al extremo de la viga); si no, va a la grilla. */
    function droppedShape(item: string, id: string, center: { x: number; y: number }) {
      const { width, height } = itemSize(item);
      const raw = itemShape(item, id, center.x - width / 2, center.y - height / 2);
      if (raw.kind === "rect") {
        const ported = snapByPorts(raw);
        if (ported) return ported;
      }
      const { x, y } = dropPosition(center, width, height);
      return itemShape(item, id, x, y);
    }

    function onPaletteMove(event: MouseEvent) {
      const drag = paletteDrag;
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4) return;
        // Recién ahora es un arrastre: un clic simple en la galería no debe
        // cerrar el texto en edición ni apagar el modo Conectar.
        if (editingTextId) finishTextEdit(true);
        if (connectMode) setConnectMode(false);
        if (bondMode) setBondMode(false);
        const ghost = document.createElement("div");
        ghost.className = "diagram-palette-ghost";
        ghost.setAttribute("aria-hidden", "true");
        Object.assign(ghost.style, {
          position: "fixed",
          pointerEvents: "none",
          zIndex: "1000",
          opacity: "0.7",
          color: getComputedStyle(svg).getPropertyValue("--document-accent") || "currentColor",
        });
        const figure = libraryFigure(drag.figure);
        ghost.appendChild(
          figure
            ? libraryIcon(figure)
            : (symbolIcon(drag.figure) ?? paletteIcon(drag.figure as Figure | "line")),
        );
        document.body.appendChild(ghost);
        drag.ghost = ghost;
      }
      drag.ghost.style.left = `${event.clientX + 8}px`;
      drag.ghost.style.top = `${event.clientY + 8}px`;
      const point = canvasPoint(event.clientX, event.clientY);
      renderShapes(point ? [...shapes, ...previewShapes(drag.figure, point)] : shapes);
    }

    function onPaletteUp(event: MouseEvent) {
      const drag = paletteDrag;
      endPaletteDrag();
      if (!drag) return;
      if (!drag.ghost) return;
      const point = canvasPoint(event.clientX, event.clientY);
      if (point) addFigure(drag.figure, point);
      else renderShapes();
    }

    function endPaletteDrag() {
      paletteDrag?.ghost?.remove();
      paletteDrag = undefined;
      window.removeEventListener("mousemove", onPaletteMove);
      window.removeEventListener("mouseup", onPaletteUp);
    }

    function toggleConnectMode() {
      setConnectMode(!connectMode);
      renderShapes();
    }

    // Molécula (ADR-0112, ADR-0113): dibujar como en ChemDraw, con la
    // herramienta de la pestaña Química (`moleculeTool`):
    // - enlace (sencillo, doble, triple, cuña, cuña punteada): un clic en
    //   el lienzo o en un átomo agrega uno (a 120° de los que ya tiene); un
    //   arrastre lo apunta de a 30°; el final cae en un átomo cercano (así
    //   se cierran los anillos); un clic en un enlace le pone el orden o la
    //   cuña de la herramienta (con la de sencillo, lo pasa a doble, triple
    //   y sencillo; con la misma cuña, la voltea);
    // - anillo: en el lienzo, suelto; en un átomo, con ese vértice; en un
    //   enlace, fusionado;
    // - átomo (C, O, N…): un clic en un átomo le pone el símbolo.
    // Con el puntero encima, se ve de antemano lo que hará el clic, y las
    // teclas actúan sobre el átomo o el enlace de abajo. Doble clic en un
    // átomo: escribir su símbolo.
    let bondGesture:
      | {
          start: Pt;
          fromAtom: boolean;
          clientX: number;
          clientY: number;
          bondId: string | null;
          /** Cadena (ADR-0114): el arrastre la hace crecer. */
          chain?: boolean;
          /** Flecha de mecanismo (ADR-0114): de dónde sale. */
          arrowFrom?: MechEnd;
        }
      | undefined;
    /** El enlace que agregó el último clic en un átomo: si ese clic era el
        primero de un doble clic, el doble clic lo cambia por el símbolo. */
    let lastClickBond: { id: string; atom: Pt; before: DiagramShape[] } | null = null;
    /** El texto de un símbolo de átomo recién puesto: vacío, se quita. */
    let newAtomLabel: { id: string; atom: Pt } | null = null;
    /** Lo que está bajo el puntero en el modo: un átomo o un enlace. */
    type Hover = { atom: Pt } | { bond: LineShape } | null;
    let hover: Hover = null;
    let hoverPoint: Pt | null = null;
    let hoverKey = "";

    function setBondMode(active: boolean) {
      bondMode = active;
      lastClickBond = null;
      hover = null;
      hoverPoint = null;
      hoverKey = "";
      if (active) {
        if (editingTextId) finishTextEdit(true);
        if (connectMode) setConnectMode(false);
        setSelected(null);
      }
      svg.classList.toggle("diagram-bond-mode", active);
      activeEditorState.bumpVersion();
    }

    function toggleBondMode() {
      setBondMode(!bondMode);
      render();
    }

    /** Prende el modo (una herramienta de la pestaña Química lo pide). */
    function startMolecule() {
      if (!bondMode) setBondMode(true);
      render();
    }

    const tool = () => moleculeTool.tool;
    const bondTool = () => {
      const t = tool();
      return (
        t === "bond1" ||
        t === "bond2" ||
        t === "bond3" ||
        t === "wedge" ||
        t === "hash" ||
        t === "chain"
      );
    };
    const ringTool = (): RingKind | null => {
      const t = tool();
      if (t === "benzene") return "benzene";
      return t.startsWith("ring") ? (Number(t.slice(4)) as RingKind) : null;
    };
    const atomTool = () => (tool().startsWith("atom") ? tool().slice(4) : null);
    const toolOrder = (): BondOrder => (tool() === "bond2" ? 2 : tool() === "bond3" ? 3 : 1);
    const toolStereo = (): Stereo | undefined =>
      tool() === "wedge" ? "wedge" : tool() === "hash" ? "hash" : undefined;

    function hoverAt(p: Pt): Hover {
      const atom = atomAt(shapes, p);
      if (atom) return { atom };
      const bond = bondAt(shapes, p);
      return bond ? { bond: bond as LineShape } : null;
    }

    function bondShape(a: Pt, b: Pt, id: string, order: BondOrder = 1, stereo?: Stereo): LineShape {
      return {
        id,
        kind: "line",
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        bond: order,
        ...(stereo ? { stereo } : {}),
      };
    }

    /** Los enlaces de un anillo de la herramienta en `p` (o su átomo o
        enlace), con ids `prefix`-k. */
    function ringShapes(kind: RingKind, p: Pt, h: Hover, prefix: string): LineShape[] {
      const at = h && "atom" in h ? { atom: h.atom } : h ? { bond: h.bond } : { point: p };
      const ring = ringAtoms(shapes, kind, at);
      return ringBonds(shapes, ring, kind === "benzene").map((b, k) =>
        bondShape(b.a, b.b, prefix === "__ghost" ? `__ghost-${k}` : newId(), b.bond),
      );
    }

    /** Lo que agregaría un clic ahora: la vista previa del modo. */
    function clickGhost(p: Pt, h: Hover): DiagramShape[] {
      const ring = ringTool();
      if (ring) return ringShapes(ring, p, h, "__ghost");
      if (!bondTool() || (h && "bond" in h)) return [];
      // Cadena: un clic pone un enlace, como el sencillo.
      const start = h && "atom" in h ? h.atom : { x: Math.round(p.x), y: Math.round(p.y) };
      let end = bondEnd(start, nextBondAngle(shapes, start));
      const other = atomAt(shapes, end);
      if (other) end = other;
      return [bondShape(start, end, "__ghost-bond", toolOrder(), toolStereo())];
    }

    /** Dibuja el lienzo con la vista previa y el átomo o enlace bajo el
        puntero resaltado. */
    function renderMolecule(extra: DiagramShape[]) {
      renderShapes([...shapes, ...extra]);
      if (!hover) return;
      if ("atom" in hover) {
        const c = document.createElementNS(svgNS, "circle");
        c.setAttribute("cx", String(hover.atom.x));
        c.setAttribute("cy", String(hover.atom.y));
        c.setAttribute("r", "6");
        c.setAttribute("class", "diagram-bond-hover");
        svg.appendChild(c);
      } else {
        const l = document.createElementNS(svgNS, "line");
        l.setAttribute("x1", String(hover.bond.x1));
        l.setAttribute("y1", String(hover.bond.y1));
        l.setAttribute("x2", String(hover.bond.x2));
        l.setAttribute("y2", String(hover.bond.y2));
        l.setAttribute("class", "diagram-bond-hover");
        svg.appendChild(l);
      }
    }

    svg.addEventListener("mousemove", (event) => {
      if (!bondMode || bondGesture || editingTextId || event.buttons) return;
      const p = clientToSvg(svg, event.clientX, event.clientY);
      hover = hoverAt(p);
      hoverPoint = p;
      const target = !hover
        ? `p${Math.round(p.x / 2)},${Math.round(p.y / 2)}`
        : "atom" in hover
          ? `a${hover.atom.x},${hover.atom.y}`
          : `b${hover.bond.id}`;
      const key = `${tool()}|${target}`;
      if (key === hoverKey) return;
      hoverKey = key;
      renderMolecule(clickGhost(p, hover));
    });
    svg.addEventListener("mouseleave", () => {
      if (!bondMode || bondGesture) return;
      hover = null;
      hoverPoint = null;
      hoverKey = "";
      renderShapes();
    });

    /** Vuelve a dibujar la vista previa tras un cambio (el puntero sigue
        ahí). */
    function refreshHover() {
      hoverKey = "";
      if (!bondMode || !hoverPoint) return render();
      hover = hoverAt(hoverPoint);
      render();
      renderMolecule(clickGhost(hoverPoint, hover));
    }

    /** Ancho del texto de un símbolo y de su primera letra, en unidades
        del lienzo, medidos con la letra del diagrama. */
    function measureLabel(text: string): { text: number; first: number } {
      const fallback = { text: 9 * Math.max(1, text.length), first: 9 };
      const ctm = svg.getScreenCTM();
      if (!ctm || !text) return fallback;
      const fo = document.createElementNS(svgNS, "foreignObject");
      fo.setAttribute("width", "400");
      fo.setAttribute("height", "40");
      fo.setAttribute("class", "diagram-text-box");
      const div = document.createElement("div");
      div.className = "diagram-text";
      applyTextStyle(div, {}, 13, false);
      fillLabel(div, text);
      fo.appendChild(div);
      svg.appendChild(fo);
      const span = div.querySelector("span");
      const scale = Math.hypot(ctm.a, ctm.b) || 1;
      const whole = span?.getBoundingClientRect().width ?? 0;
      let first = 0;
      const node = span?.firstChild;
      if (node && node.nodeType === 3 && (node.textContent ?? "").length) {
        const range = document.createRange();
        range.setStart(node, 0);
        range.setEnd(node, 1);
        first = range.getBoundingClientRect().width;
      }
      fo.remove();
      if (!whole) return fallback;
      return { text: whole / scale, first: (first || whole) / scale };
    }

    /** Pone (o quita, con C) el símbolo de un átomo, en un paso. */
    function setAtomLabel(atom: Pt, text: string) {
      const old = atomLabel(shapes, atom);
      const base = old ? shapes.filter((s) => s.id !== old.id) : shapes;
      if (text === "C" && atomAt(shapes, atom)) {
        commit(base, {}, true);
      } else {
        const label: RectShape = {
          id: newId(),
          kind: "rect",
          figure: "text",
          ...labelBoxFor(atom, measureLabel(text)),
          text,
        };
        commit([...base, label], {}, true);
      }
      refreshHover();
    }

    /** Carga del átomo (ADR-0114): la pone, la cambia de signo o, si ya
        tenía ese signo, la quita. */
    function toggleCharge(atom: Pt, sign: "+" | "−") {
      const old = marksOf(shapes as RectShape[], atom).find((s) => s.mark === "charge");
      let next: DiagramShape[];
      if (old && old.text === sign) next = shapes.filter((s) => s.id !== old.id);
      else if (old) next = shapes.map((s) => (s.id === old.id ? { ...old, text: sign } : s));
      else {
        const { at } = markSpot(shapes, atom, "charge");
        next = [...shapes, markShape(at, sign, "charge", false)];
      }
      commit(next, {}, true);
      refreshHover();
    }

    /** Un par de electrones más en el átomo, en el lado más libre (hasta
        cuatro). */
    function addPair(atom: Pt) {
      if (marksOf(shapes as RectShape[], atom).filter((s) => s.mark === "pair").length >= 4) return;
      const { at, vertical } = markSpot(shapes, atom, "pair");
      commit([...shapes, markShape(at, vertical ? "∶" : "··", "pair", vertical)], {}, true);
      refreshHover();
    }

    function markShape(at: Pt, text: string, mark: AtomMark, vertical: boolean): RectShape {
      // Con holgura: la caja recorta lo que no cabe en su renglón.
      const width = mark === "charge" ? 12 : vertical ? 8 : 12;
      const height = mark === "charge" ? 16 : vertical ? 12 : 8;
      return {
        id: newId(),
        kind: "rect",
        figure: "text",
        x: at.x - width / 2,
        y: at.y - height / 2,
        width,
        height,
        text,
        textSize: "small",
        mark,
      };
    }

    /** Teclas del modo con el puntero sobre un átomo o un enlace, como en
        ChemDraw: la inicial del elemento (l: Cl, b: Br) le pone el símbolo
        al átomo; 1, 2, 3 cambian el orden del enlace y w, h lo hacen cuña;
        Suprimir borra lo que esté abajo. */
    function moleculeKey(event: KeyboardEvent): boolean {
      if (!hover) return false;
      const key = event.key.toLowerCase();
      if ("atom" in hover) {
        const atom = hover.atom;
        if (event.key === "Delete" || event.key === "Backspace") {
          const marks = new Set(marksOf(shapes, atom).map((s) => s.id));
          commit(
            withoutAtom(shapes, atom).filter((s) => !marks.has(s.id)),
            {},
            true,
          );
          refreshHover();
          return true;
        }
        // Cargas y par (ADR-0114): + (o =), − y punto.
        if (event.key === "+" || event.key === "=") {
          toggleCharge(atom, "+");
          return true;
        }
        if (event.key === "-") {
          toggleCharge(atom, "−");
          return true;
        }
        if (event.key === ".") {
          addPair(atom);
          return true;
        }
        const element = ELEMENT_KEYS[key];
        if (!element) return false;
        setAtomLabel(atom, element);
        return true;
      }
      const id = hover.bond.id;
      if (event.key === "Delete" || event.key === "Backspace") {
        commit(
          shapes.filter((s) => s.id !== id),
          {},
          true,
        );
        refreshHover();
        return true;
      }
      const change: Partial<LineShape> | null =
        key === "1" || key === "2" || key === "3"
          ? { bond: Number(key) as BondOrder, stereo: undefined }
          : key === "w"
            ? { bond: 1, stereo: "wedge" }
            : key === "h"
              ? { bond: 1, stereo: "hash" }
              : null;
      if (!change) return false;
      commit(
        shapes.map((s) => (s.id === id && s.kind === "line" ? cleanBond({ ...s, ...change }) : s)),
        {},
        true,
      );
      refreshHover();
      return true;
    }

    /** Sin `stereo: undefined` en el archivo. */
    function cleanBond(s: LineShape): LineShape {
      if (s.stereo) return s;
      const { stereo: _stereo, ...rest } = s;
      return rest;
    }

    /** El enlace que dejaría el gesto con el puntero en (clientX, clientY). */
    function gestureBond(clientX: number, clientY: number): { a: Pt; b: Pt } | null {
      const g = bondGesture;
      if (!g) return null;
      const moved = Math.hypot(clientX - g.clientX, clientY - g.clientY) >= 6;
      const p = clientToSvg(svg, clientX, clientY);
      const angle = moved
        ? snapAngle(p.x - g.start.x, p.y - g.start.y)
        : nextBondAngle(shapes, g.start);
      let end = bondEnd(g.start, angle);
      const other = atomAt(shapes, end);
      if (other && Math.hypot(other.x - g.start.x, other.y - g.start.y) > 1) end = other;
      return { a: g.start, b: end };
    }

    function startBondGesture(event: MouseEvent) {
      if (editingTextId) finishTextEdit(true);
      const p = clientToSvg(svg, event.clientX, event.clientY);
      const atom = atomAt(shapes, p);
      // Doble clic en un átomo: su símbolo, en lugar del enlace que puso
      // el primer clic (los dos pasos se deshacen juntos).
      if (event.detail >= 2 && atom) {
        const base =
          lastClickBond &&
          Math.hypot(lastClickBond.atom.x - atom.x, lastClickBond.atom.y - atom.y) < 1
            ? lastClickBond.before
            : shapes;
        lastClickBond = null;
        labelAtom(atom, base);
        return;
      }
      lastClickBond = null;
      const h = hoverAt(p);
      // Anillo: de un clic.
      const ring = ringTool();
      if (ring) {
        const added = ringShapes(ring, p, h, "");
        if (added.length) commit([...shapes, ...added], {}, true);
        refreshHover();
        return;
      }
      // Cargas y par (ADR-0114): en un átomo.
      const t = tool();
      if (t === "chargePlus" || t === "chargeMinus" || t === "pair") {
        if (h && "atom" in h) {
          if (t === "pair") addPair(h.atom);
          else toggleCharge(h.atom, t === "chargePlus" ? "+" : "−");
        }
        return;
      }
      // Flecha de mecanismo (ADR-0114): sale de un par, un enlace o un
      // átomo y se suelta en un átomo o un enlace.
      if (t === "arrow") {
        const from = mechEndAt(p);
        if (!from) return;
        bondGesture = {
          start: mechPoint(shapes, from)!,
          fromAtom: false,
          clientX: event.clientX,
          clientY: event.clientY,
          bondId: null,
          arrowFrom: from,
        };
        window.addEventListener("mousemove", onBondMove);
        window.addEventListener("mouseup", onBondUp);
        return;
      }
      // Átomo: su símbolo.
      const element = atomTool();
      if (element) {
        if (h && "atom" in h) setAtomLabel(h.atom, element);
        else if (!h) setAtomLabel({ x: Math.round(p.x), y: Math.round(p.y) }, element);
        return;
      }
      bondGesture = {
        start: atom ?? { x: Math.round(p.x), y: Math.round(p.y) },
        fromAtom: !!atom,
        clientX: event.clientX,
        clientY: event.clientY,
        // Un clic en el medio de un enlace (no en un átomo) lo cambia.
        bondId: !atom && h && "bond" in h ? h.bond.id : null,
        chain: tool() === "chain",
      };
      window.addEventListener("mousemove", onBondMove);
      window.addEventListener("mouseup", onBondUp);
    }

    /** El extremo de flecha bajo `p`: un par, un átomo o un enlace. */
    function mechEndAt(p: Pt): MechEnd | null {
      const pair = shapes.find(
        (s) =>
          s.kind === "rect" &&
          s.mark === "pair" &&
          Math.hypot(s.x + s.width / 2 - p.x, s.y + s.height / 2 - p.y) <= 7,
      );
      if (pair) return { mark: pair.id };
      const atom = atomAt(shapes, p);
      if (atom) {
        const b = shapes.find(
          (s) =>
            s.kind === "line" &&
            isBond(s) &&
            (Math.hypot(s.x1 - atom.x, s.y1 - atom.y) < 0.5 ||
              Math.hypot(s.x2 - atom.x, s.y2 - atom.y) < 0.5),
        ) as LineShape | undefined;
        if (!b) return null;
        return { bond: b.id, end: Math.hypot(b.x1 - atom.x, b.y1 - atom.y) < 0.5 ? 1 : 2 };
      }
      const bond = bondAt(shapes, p);
      return bond ? { bond: bond.id } : null;
    }

    /** La flecha que dejaría soltar en (clientX, clientY), o null. */
    function gestureArrow(clientX: number, clientY: number): LineShape | null {
      const g = bondGesture;
      if (!g?.arrowFrom) return null;
      const p = clientToSvg(svg, clientX, clientY);
      const to = mechEndAt(p);
      const same = to && JSON.stringify(to) === JSON.stringify(g.arrowFrom);
      if (to && !same) {
        const geo = mechGeometry(shapes, g.arrowFrom, to);
        if (geo)
          return { id: "", kind: "line", ...geo, arrowEnd: true, mech: { from: g.arrowFrom, to } };
      }
      return null;
    }

    /** La cadena que dejaría el arrastre (ADR-0114): sus enlaces nuevos. */
    function gestureChain(clientX: number, clientY: number): LineShape[] {
      const g = bondGesture;
      if (!g) return [];
      const p = clientToSvg(svg, clientX, clientY);
      const pts = chainAtoms(shapes, g.start, p);
      const last = atomAt(shapes, pts[pts.length - 1]);
      if (last) pts[pts.length - 1] = last;
      const out: LineShape[] = [];
      for (let k = 0; k + 1 < pts.length; k++) {
        if (bondBetween(shapes, pts[k], pts[k + 1])) continue;
        out.push(bondShape(pts[k], pts[k + 1], `__ghost-chain-${k}`));
      }
      return out;
    }

    function onBondMove(event: MouseEvent) {
      const g = bondGesture;
      if (!g) return;
      if (g.arrowFrom) {
        const arrow = gestureArrow(event.clientX, event.clientY);
        const p = clientToSvg(svg, event.clientX, event.clientY);
        // Sin destino todavía: una flecha recta hasta el puntero.
        renderShapes([
          ...shapes,
          arrow
            ? { ...arrow, id: "__ghost-arrow" }
            : {
                id: "__ghost-arrow",
                kind: "line",
                x1: g.start.x,
                y1: g.start.y,
                x2: p.x,
                y2: p.y,
                arrowEnd: true,
              },
        ]);
        return;
      }
      if (g.chain && Math.hypot(event.clientX - g.clientX, event.clientY - g.clientY) >= 6) {
        const chain = gestureChain(event.clientX, event.clientY);
        hover = null;
        renderShapes([...shapes, ...chain]);
        // Cuántos enlaces lleva, junto al puntero (no es del dibujo).
        const last = chain[chain.length - 1];
        if (last) {
          const count = document.createElementNS(svgNS, "text");
          count.setAttribute("x", String(last.x2 + 6));
          count.setAttribute("y", String(last.y2 - 6));
          count.setAttribute("class", "diagram-bond-count");
          count.textContent = String(
            chainAtoms(shapes, g.start, clientToSvg(svg, event.clientX, event.clientY)).length - 1,
          );
          svg.appendChild(count);
        }
        return;
      }
      if (g.bondId && Math.hypot(event.clientX - g.clientX, event.clientY - g.clientY) < 6) return;
      const next = gestureBond(event.clientX, event.clientY);
      hover = null;
      if (next)
        renderShapes([
          ...shapes,
          bondShape(next.a, next.b, "__ghost-drag", toolOrder(), toolStereo()),
        ]);
    }

    /** Lo que le hace al enlace `s` un clic con la herramienta de enlace. */
    function clickedBond(s: LineShape): LineShape {
      const t = tool();
      if (t === "bond1")
        return cleanBond({ ...s, bond: nextOrder(s.bond ?? 1), stereo: undefined });
      if (t === "bond2" || t === "bond3")
        return cleanBond({ ...s, bond: toolOrder(), stereo: undefined });
      // La misma cuña otra vez: se voltea (lo angosto al otro átomo).
      if (s.stereo === toolStereo()) return { ...s, x1: s.x2, y1: s.y2, x2: s.x1, y2: s.y1 };
      return { ...s, bond: 1, stereo: toolStereo() };
    }

    function onBondUp(event: MouseEvent) {
      window.removeEventListener("mousemove", onBondMove);
      window.removeEventListener("mouseup", onBondUp);
      const g = bondGesture;
      if (!g) return;
      const moved = Math.hypot(event.clientX - g.clientX, event.clientY - g.clientY) >= 6;
      if (g.arrowFrom) {
        const arrow = gestureArrow(event.clientX, event.clientY);
        bondGesture = undefined;
        if (arrow) commit([...shapes, { ...arrow, id: newId() }], {}, true);
        refreshHover();
        return;
      }
      if (g.chain && moved && !g.bondId) {
        const chain = gestureChain(event.clientX, event.clientY);
        bondGesture = undefined;
        if (chain.length)
          commit([...shapes, ...chain.map((b) => ({ ...b, id: newId() }))], {}, true);
        refreshHover();
        return;
      }
      if (g.bondId && !moved) {
        bondGesture = undefined;
        commit(
          shapes.map((s) => (s.id === g.bondId && s.kind === "line" ? clickedBond(s) : s)),
          {},
          true,
        );
        refreshHover();
        return;
      }
      const next = gestureBond(event.clientX, event.clientY);
      bondGesture = undefined;
      if (!next || bondBetween(shapes, next.a, next.b)) {
        refreshHover();
        return;
      }
      const before = shapes;
      const id = newId();
      commit([...shapes, bondShape(next.a, next.b, id, toolOrder(), toolStereo())], {}, true);
      lastClickBond = !moved && g.fromAtom ? { id, atom: g.start, before } : null;
      refreshHover();
    }

    /** Pone el símbolo de un átomo para escribirlo ya: un texto suelto
        sobre él; al terminar, su primera letra queda sobre el átomo. */
    function labelAtom(atom: Pt, base: DiagramShape[]) {
      const id = newId();
      const width = 32;
      const height = 22;
      const old = atomLabel(base, atom);
      const label: RectShape = {
        id,
        kind: "rect",
        figure: "text",
        x: atom.x - width / 2,
        y: atom.y - height / 2,
        width,
        height,
        text: "",
      };
      commit([...base.filter((s) => s !== old), label]);
      newAtomLabel = { id, atom };
      render();
      startTextEdit(id);
    }

    /** Tamaño de la caja de un ítem de galería (figura, línea, símbolo
        o línea de biblioteca como una fuerza). */
    function itemSize(item: string): { width: number; height: number } {
      if (item === "line") return LINE_SIZE;
      if ((FIGURES as readonly string[]).includes(item)) return FIGURE_SIZE[item as Figure];
      const def = symbolDef(item);
      if (def) return def.size;
      const line = linePreset(item);
      if (line?.points || line?.arc) {
        const b = lineBox(presetLine(line, 0, 0));
        return { width: b.width, height: b.height };
      }
      if (line) return { width: Math.abs(line.dx), height: Math.abs(line.dy) };
      return FIGURE_SIZE.rect;
    }

    /** Una línea de biblioteca con vértices o arco, con su extremo 1 en
        (x1, y1) (ADR-0038). */
    function presetLine(line: LinePreset, x1: number, y1: number): LineShape {
      return {
        id: "",
        kind: "line",
        x1,
        y1,
        x2: x1 + line.dx,
        y2: y1 + line.dy,
        ...(line.bend !== undefined ? { bend: line.bend } : {}),
        ...(line.arc ? { arc: true } : {}),
        ...(line.points
          ? { points: line.points.map((p) => ({ x: x1 + p.dx, y: y1 + p.dy })) }
          : {}),
        ...(line.smooth ? { smooth: true } : {}),
      };
    }

    /** La forma nueva de un ítem de galería, con su caja en (x, y). */
    function itemShape(item: string, id: string, x: number, y: number): DiagramShape {
      const { width, height } = itemSize(item);
      if (item === "line") return { id, kind: "line", x1: x, y1: y, x2: x + width, y2: y + height };
      const line = linePreset(item);
      if (line?.points || line?.arc) {
        // La caja es la del trazo entero (vértices, panza del arco), no la
        // de los dos extremos: así no queda afuera del lienzo ni encima
        // de otra forma.
        const b = lineBox(presetLine(line, 0, 0));
        return {
          ...presetLine(line, Math.round(x - b.x), Math.round(y - b.y)),
          id,
          ...(line.arrowStart ? { arrowStart: true } : {}),
          ...(line.arrowEnd ? { arrowEnd: true } : {}),
          ...(line.defaultLabel ? { text: line.defaultLabel } : {}),
        };
      }
      if (line) {
        const x1 = line.dx < 0 ? x + width : x;
        const y1 = line.dy < 0 ? y + height : y;
        return {
          id,
          kind: "line",
          x1,
          y1,
          x2: x1 + line.dx,
          y2: y1 + line.dy,
          ...(line.arrowStart ? { arrowStart: true } : {}),
          ...(line.arrowEnd ? { arrowEnd: true } : {}),
          ...(line.defaultLabel ? { text: line.defaultLabel } : {}),
          ...(line.bend !== undefined ? { bend: line.bend } : {}),
          ...(line.arc ? { arc: true } : {}),
          ...(line.points
            ? { points: line.points.map((p) => ({ x: x1 + p.dx, y: y1 + p.dy })) }
            : {}),
          ...(line.smooth ? { smooth: true } : {}),
          ...(line.shade
            ? { shadeTo: shadeBaseline({ x1, y1, x2: x1 + line.dx, y2: y1 + line.dy }) }
            : {}),
        };
      }
      const def = symbolDef(item);
      if (def) {
        return {
          id,
          kind: "rect",
          figure: def.id,
          x,
          y,
          width,
          height,
          ...(def.defaultLabel ? { text: def.defaultLabel } : {}),
        };
      }
      return item === "rect"
        ? { id, kind: "rect", x, y, width, height }
        : { id, kind: "rect", figure: item, x, y, width, height };
    }

    /** Agrega un ítem de galería. Con `center` (soltado al arrastrar sobre
        el lienzo) queda centrado ahí, alineado a la grilla y dentro del
        lienzo; sin él (clic o teclado) va al primer hueco libre. */
    function addFigure(item: string, center?: { x: number; y: number }) {
      const figure = libraryFigure(item);
      if (item.startsWith(LIBRARY_ITEM)) {
        if (figure) insertLibraryFigure(figure, center);
        return;
      }
      const id = newId();
      let shape: DiagramShape;
      if (center) {
        shape = droppedShape(item, id, center);
        if (shape.kind !== "connector") {
          const glue = detectGlue(shape as GlueShape, "whole", shapes as GlueShape[], portsOf);
          if (glue.length) shape = { ...shape, glue };
        }
      } else {
        const { width, height } = itemSize(item);
        const { x, y } = freeSlot(shapes, width, height, canvas);
        shape = itemShape(item, id, x, y);
      }
      commit([...shapes, shape]);
      setSelected(id);
      render();
      // El texto suelto no tiene sentido vacío: se escribe al soltarlo.
      if (item === "text") startTextEdit(id);
    }

    function dropPosition(center: { x: number; y: number }, width: number, height: number) {
      const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), Math.max(0, max));
      return {
        x: clamp(snap(center.x - width / 2), canvas.width - width),
        y: clamp(snap(center.y - height / 2), canvas.height - height),
      };
    }

    /** Cambiar el tamaño de un símbolo inclinado: el arrastre se lleva al
        marco del símbolo y, al final, la caja se corre para que la
        esquina (o el lado) opuesta quede donde estaba. */
    function tiltedResize(
      original: RectShape,
      handle: ResizeHandle,
      dx: number,
      dy: number,
    ): RectShape {
      const tilt = original.tilt ?? 0;
      if (!tilt) return resizedShape(original, handle, dx, dy);
      const local = rotateAround({ x: dx, y: dy }, { x: 0, y: 0 }, -tilt);
      resizeTilted = true;
      const r = resizedShape(original, handle, local.x, local.y);
      resizeTilted = false;
      const c0 = { x: original.x + original.width / 2, y: original.y + original.height / 2 };
      const c1 = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      const real = rotateAround(c1, c0, tilt);
      return { ...r, x: r.x + real.x - c1.x, y: r.y + real.y - c1.y };
    }

    /** Hasta dónde sombrear debajo de una línea: el eje horizontal de los
        Ejes que tiene abajo (el más cercano), o 40 más abajo que su punto
        más bajo, dentro del lienzo. */
    function shadeBaseline(line: { x1: number; y1: number; x2: number; y2: number }): number {
      const low = Math.max(line.y1, line.y2);
      const mid = (line.x1 + line.x2) / 2;
      let best: number | undefined;
      for (const s of shapes) {
        if (s.kind !== "rect" || s.figure !== "graphs.axes") continue;
        const axis = placedPoint(s, 0, 1).y;
        const b = shapeBounds(s);
        if (mid < b.x || mid > b.x + b.width || axis < low) continue;
        if (best === undefined || axis < best) best = axis;
      }
      return best ?? Math.min(low + 40, canvas.height);
    }

    /** El símbolo con su ángulo total en `angle` grados: el cuarto de
        vuelta más cercano va a `rotation` (la caja intercambia ancho y
        alto sobre su centro, como Girar 90°) y el resto a `tilt`. */
    function withAngle(shape: RectShape, angle: number): RectShape {
      if (!symbolDef(shape.figure)) {
        // Una figura no tiene marco natural: todo el ángulo es inclinación
        // (entre −180 y 180), la caja no cambia.
        const { tilt: _old, ...base } = shape;
        let tilt = Math.round((((angle % 360) + 360) % 360) * 10) / 10;
        if (tilt > 180) tilt -= 360;
        return tilt ? { ...base, tilt } : base;
      }
      const { rotation, tilt } = splitAngle(angle);
      const swap = ((shape.rotation ?? 0) % 180 !== 0) !== (rotation % 180 !== 0);
      const { tilt: _tilt, ...rest } = shape;
      const cx = shape.x + shape.width / 2;
      const cy = shape.y + shape.height / 2;
      return {
        ...rest,
        ...(swap
          ? {
              x: cx - shape.height / 2,
              y: cy - shape.width / 2,
              width: shape.height,
              height: shape.width,
            }
          : {}),
        rotation,
        ...(tilt ? { tilt } : {}),
      };
    }

    // Girar libremente arrastrando la manija redonda de arriba.
    let rotateDrag: { id: string; original: RectShape } | undefined;

    function startRotateDrag(id: string) {
      const shape = shapes.find((s) => s.id === id);
      if (shape?.kind !== "rect") return;
      rotateDrag = { id, original: { ...shape } };
      window.addEventListener("mousemove", onRotateMove);
      window.addEventListener("mouseup", onRotateUp);
    }

    function rotatedShapes(event: MouseEvent): DiagramShape[] {
      const { id, original } = rotateDrag!;
      const p = clientToSvg(svg, event.clientX, event.clientY);
      const cx = original.x + original.width / 2;
      const cy = original.y + original.height / 2;
      let angle = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
      // De a 15° (30° de un plano inclinado, 45°…); con Alt, de a 1°.
      angle = event.altKey ? Math.round(angle) : Math.round(angle / 15) * 15;
      return shapes.map((s) => (s.id === id ? withAngle(original, angle) : s));
    }

    const onRotateMove = (event: MouseEvent) => {
      if (!rotateDrag) return;
      renderShapes(resolveGlue(rotatedShapes(event) as GlueShape[], portsOf) as DiagramShape[]);
    };

    const onRotateUp = (event: MouseEvent) => {
      if (!rotateDrag) return;
      const next = rotatedShapes(event);
      const id = rotateDrag.id;
      endRotateDrag();
      commit(next, { keep: new Set([id]) });
      render();
    };

    function endRotateDrag() {
      rotateDrag = undefined;
      window.removeEventListener("mousemove", onRotateMove);
      window.removeEventListener("mouseup", onRotateUp);
    }

    /** Gira el símbolo seleccionado 90° (horario) sobre su centro: la caja
        intercambia ancho y alto, exacto, sin coma flotante. */
    function rotateSelected() {
      const shape = selectedShape();
      if (shape?.kind !== "rect") return;
      if (!symbolDef(shape.figure)) {
        // Una figura: 90° más de inclinación.
        commit(
          shapes.map((s) => (s.id === shape.id ? withAngle(shape, angleOf(shape) + 90) : s)),
          { keep: new Set([shape.id]) },
        );
        render();
        return;
      }
      const cx = shape.x + shape.width / 2;
      const cy = shape.y + shape.height / 2;
      const rotated: RectShape = {
        ...shape,
        x: cx - shape.height / 2,
        y: cy - shape.width / 2,
        width: shape.height,
        height: shape.width,
        rotation: (((shape.rotation ?? 0) + 90) % 360) as Rotation,
      };
      commit(
        shapes.map((s) => (s.id === shape.id ? rotated : s)),
        { keep: new Set([shape.id]) },
      );
      render();
    }

    /** Voltea el símbolo seleccionado como en un espejo (izquierda ↔
        derecha, tal como se lo ve). */
    function flipSelected() {
      const shape = selectedShape();
      if (shape?.kind !== "rect" || !symbolDef(shape.figure)) return;
      // A 90°/270° el eje horizontal visible es el vertical natural:
      // voltear y girar media vuelta equivale a voltear en el otro eje.
      const quarter = (shape.rotation ?? 0) % 180 !== 0;
      const flipped: RectShape = {
        ...shape,
        flip: !shape.flip,
        // Visto en un espejo, una inclinación se invierte.
        ...(shape.tilt ? { tilt: -shape.tilt } : {}),
        rotation: quarter ? ((((shape.rotation ?? 0) + 180) % 360) as Rotation) : shape.rotation,
      };
      commit(
        shapes.map((s) => (s.id === shape.id ? flipped : s)),
        { keep: new Set([shape.id]) },
      );
      render();
    }

    function deleteSelected() {
      const ids = selectedIds();
      if (!ids.length) return;
      if (pendingConnectFrom && ids.includes(pendingConnectFrom)) pendingConnectFrom = null;
      commit(ids.reduce((rest, id) => withoutShape(rest, id), shapes));
      setSelected(null);
      render();
    }

    /** Tras un comando de la cinta, el foco vuelve al documento (como en
        Word): así Supr, las flechas y Ctrl+D siguen actuando sobre las
        formas seleccionadas. Después del cierre del menú, que devuelve el
        foco a su botón. */
    const fromRibbon =
      <A extends unknown[]>(action: (...args: A) => void) =>
      (...args: A) => {
        action(...args);
        setTimeout(() => {
          if (!editor.isDestroyed) editor.view.focus();
        }, 0);
      };

    // Mover un vértice de una polilínea, o agregar uno arrastrando el
    // punto del medio de un tramo (ADR-0038).
    let vertexDrag: { id: string; index: number; insert: boolean } | undefined;

    function startVertexDrag(id: string, index: number, insert: boolean) {
      vertexDrag = { id, index, insert };
      window.addEventListener("mousemove", onVertexMove);
      window.addEventListener("mouseup", onVertexUp);
    }

    function vertexShapes(event: MouseEvent): DiagramShape[] {
      const drag = vertexDrag;
      if (!drag) return shapes;
      const raw = clientToSvg(svg, event.clientX, event.clientY);
      return shapes.map((s) => {
        if (s.id !== drag.id || s.kind !== "line" || !s.points) return s;
        // Se ajusta como un extremo: a la grilla, a otra forma o a un
        // ángulo notable respecto del vértice anterior.
        const before = vertices(s)[drag.index];
        // Redondeado: el ajuste a un ángulo notable puede dejar decimales.
        const snapped = snappedEndpoint(raw, before, s.id);
        const p = { x: Math.round(snapped.x), y: Math.round(snapped.y) };
        const points = [...s.points];
        if (drag.insert) points.splice(drag.index, 0, p);
        else points[drag.index] = p;
        return { ...s, points };
      });
    }

    const onVertexMove = (event: MouseEvent) => {
      if (vertexDrag) renderShapes(vertexShapes(event));
    };

    const onVertexUp = (event: MouseEvent) => {
      if (!vertexDrag) return;
      const next = vertexShapes(event);
      endVertexDrag();
      commit(next);
      render();
    };

    function endVertexDrag() {
      vertexDrag = undefined;
      window.removeEventListener("mousemove", onVertexMove);
      window.removeEventListener("mouseup", onVertexUp);
    }

    /** Quita un vértice (doble clic en él); sin ninguno, queda recta. */
    function removeVertex(id: string, index: number) {
      commit(
        shapes.map((s) => {
          if (s.id !== id || s.kind !== "line" || !s.points) return s;
          const points = s.points.filter((_, i) => i !== index);
          if (points.length) return { ...s, points };
          const { points: _p, smooth: _s, ...rest } = s;
          return rest;
        }),
      );
      render();
    }

    // Doblar una curva arrastrando el punto de su medio.
    let bendDrag: string | undefined;

    function startBendDrag(id: string) {
      bendDrag = id;
      window.addEventListener("mousemove", onBendMove);
      window.addEventListener("mouseup", onBendUp);
    }

    function bentShapes(event: MouseEvent): DiagramShape[] {
      const p = clientToSvg(svg, event.clientX, event.clientY);
      return shapes.map((s) =>
        s.id === bendDrag && s.kind === "line" ? { ...s, bend: bendToward(s, p) } : s,
      );
    }

    const onBendMove = (event: MouseEvent) => {
      if (bendDrag) renderShapes(bentShapes(event));
    };

    const onBendUp = (event: MouseEvent) => {
      if (!bendDrag) return;
      const next = bentShapes(event);
      endBendDrag();
      commit(next);
      render();
    };

    function endBendDrag() {
      bendDrag = undefined;
      window.removeEventListener("mousemove", onBendMove);
      window.removeEventListener("mouseup", onBendUp);
    }

    /** Guarda el tamaño del lienzo (y, si cambian, las formas) en el
        documento, en un paso de deshacer. */
    function commitCanvas(size: { width: number; height: number }, next = shapes) {
      const pos = getPos();
      if (typeof pos !== "number") return;
      const placed = placeNew(next);
      if (!placed) return;
      next = placed;
      shapes = next;
      canvas = size;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          shapes: JSON.stringify(next),
          width: size.width,
          height: size.height,
        }),
      );
    }

    /** Texto alrededor del diagrama (ADR-0040). */
    function setWrap(wrap: FigureWrap) {
      const pos = getPos();
      if (typeof pos !== "number" || validWrap(node.attrs.wrap) === wrap) return;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, wrap }),
      );
    }

    /** Tamaño del lienzo pedido (Inspector o manijas), ajustado a la
        grilla y sin recortar nada de lo dibujado. */
    function setCanvasSize(width: number, height: number) {
      const size = canvasSize(width, height, drawingExtent(shapes));
      if (size.width === canvas.width && size.height === canvas.height) {
        render();
        return;
      }
      commitCanvas(size);
      applyCanvasSize(size);
      render();
    }

    /** Lienzo justo alrededor del dibujo: lo corre para dejar dos celdas
        de margen arriba y a la izquierda, y otras dos abajo y a la derecha. */
    function fitCanvas() {
      const items = shapes.filter((s): s is RectShape | LineShape => s.kind !== "connector");
      if (!items.length) return;
      const box = unionBox(items.map(shapeBounds));
      const margin = 2 * GRID_SIZE;
      const dx = margin - Math.floor(box.x / GRID_SIZE) * GRID_SIZE;
      const dy = margin - Math.floor(box.y / GRID_SIZE) * GRID_SIZE;
      const moved = shapes.map((s) => (s.kind === "connector" ? s : translatedShape(s, dx, dy)));
      const extent = drawingExtent(moved);
      const size = canvasSize(extent.width + margin, extent.height + margin, extent);
      commitCanvas(size, moved);
      applyCanvasSize(size);
      render();
    }

    let canvasDrag:
      { edge: CanvasEdge; start: Point; size: { width: number; height: number } } | undefined;

    function startCanvasResize(event: MouseEvent, edge: CanvasEdge) {
      canvasDrag = { edge, start: clientToSvg(svg, event.clientX, event.clientY), size: canvas };
      window.addEventListener("mousemove", onCanvasMove);
      window.addEventListener("mouseup", onCanvasUp);
    }

    function draggedCanvas(event: MouseEvent) {
      const drag = canvasDrag!;
      const p = clientToSvg(svg, event.clientX, event.clientY);
      const dx = drag.edge === "s" ? 0 : p.x - drag.start.x;
      const dy = drag.edge === "e" ? 0 : p.y - drag.start.y;
      return canvasSize(drag.size.width + dx, drag.size.height + dy, drawingExtent(shapes));
    }

    const onCanvasMove = (event: MouseEvent) => {
      if (!canvasDrag) return;
      // Vista previa: el SVG cambia de tamaño, pero las coordenadas del
      // arrastre se miden contra el lienzo del comienzo (el SVG no se
      // reescala mientras crece, porque el tamaño natural es 1:1).
      canvas = draggedCanvas(event);
      applyCanvasSize(canvas);
      renderShapes();
    };

    const onCanvasUp = (event: MouseEvent) => {
      if (!canvasDrag) return;
      const size = draggedCanvas(event);
      const before = canvasDrag.size;
      endCanvasResize();
      canvas = before;
      if (size.width !== before.width || size.height !== before.height) commitCanvas(size);
      applyCanvasSize(canvas);
      render();
    };

    function endCanvasResize() {
      canvasDrag = undefined;
      window.removeEventListener("mousemove", onCanvasMove);
      window.removeEventListener("mouseup", onCanvasUp);
    }

    /** Exporta el diagrama como imagen (ADR-0016 §Exportar como imagen):
        lo dibuja un instante sin selección, toma la imagen y lo vuelve a
        dejar como estaba. */
    async function exportImage(format: ImageFormat, baseName: string) {
      if (editingTextId) finishTextEdit(true);
      let image: ReturnType<typeof diagramSvg>;
      cleanRender = true;
      try {
        renderShapes();
        image = diagramSvg(svg);
      } finally {
        cleanRender = false;
        renderShapes();
      }
      try {
        const data =
          format === "svg" ? image.svg : await svgToPng(image.svg, image.width, image.height);
        if (await saveImage(data, format, baseName)) {
          notices.reportInfo(m.diagram.exported(format.toUpperCase()));
        }
      } catch (e) {
        notices.reportError(m.diagram.exportFailed(describeError(e)));
      }
    }

    // Puente hacia la pestaña contextual "Diagrama" del ribbon — mismo
    // patrón que CircuitExtension.ts/circuitContext.svelte.ts.
    const handle: DiagramHandle = {
      addFigure: (item: string) => addFigure(item),
      captureFigure,
      beginFigureDrag: (item: string, event: MouseEvent) => startPaletteDrag(event, item),
      get canTransform() {
        const shape = selectedShape();
        return shape?.kind === "rect" && !!symbolDef(shape.figure);
      },
      get canRotate() {
        return selectedShape()?.kind === "rect";
      },
      rotateSelected: fromRibbon(rotateSelected),
      flipSelected: fromRibbon(flipSelected),
      get connectMode() {
        return connectMode;
      },
      toggleConnectMode,
      get bondMode() {
        return bondMode;
      },
      toggleBondMode,
      startMolecule,
      get canDelete() {
        return selectedIds().length > 0;
      },
      deleteSelected: fromRibbon(deleteSelected),
      get canDuplicate() {
        return movableSelection().length > 0;
      },
      duplicateSelected: fromRibbon(duplicateSelected),
      get canAlign() {
        return movableSelection().length >= 2;
      },
      alignSelected: fromRibbon(alignSelected),
      get canDistribute() {
        return movableSelection().length >= 3;
      },
      distributeSelected: fromRibbon(distributeSelected),
      get canReorder() {
        return movableSelection().length > 0;
      },
      reorderSelected: fromRibbon(reorderSelected),
      get canGroup() {
        return canGroup();
      },
      groupSelected: fromRibbon(groupSelected),
      get canUngroup() {
        return canUngroup();
      },
      ungroupSelected: fromRibbon(ungroupSelected),
      get canUnglue() {
        return canUnglue();
      },
      unglueSelected: fromRibbon(unglueSelected),
      get canShadeCycle() {
        return !!cycleCandidates();
      },
      shadeCycle: fromRibbon(shadeCycle),
      insertTemplate: fromRibbon(insertTemplate),
      exportImage,
      get canvas() {
        return canvas;
      },
      setCanvasSize,
      get wrap() {
        return validWrap(node.attrs.wrap);
      },
      setWrap,
      get canFitCanvas() {
        return shapes.some((s) => s.kind !== "connector");
      },
      fitCanvas: fromRibbon(fitCanvas),
      captureStyle,
      applyStyle: fromRibbon(applyStyle),
      get layers() {
        return layers.map((l) => ({
          id: l.id,
          name: layerName(l),
          hidden: !!l.hidden,
          locked: !!l.locked,
          count: shapes.filter((s) => layerOf(s, layers).id === l.id).length,
        }));
      },
      get activeLayer() {
        return activeLayer;
      },
      setActiveLayer(id: string) {
        if (!layers.some((l) => l.id === id)) return;
        activeLayer = id;
        render();
      },
      addLayer,
      renameLayer,
      setLayerHidden: (id: string, hidden: boolean) => patchLayer(id, { hidden }),
      setLayerLocked: (id: string, locked: boolean) => patchLayer(id, { locked }),
      moveLayer,
      deleteLayer,
      get selectionLayer() {
        return selectionLayer();
      },
      moveSelectionToLayer: fromRibbon(moveSelectionToLayer),
      get selected(): DiagramSelection | null {
        const group = getGroup();
        if (group.length) {
          const first = shapes.find((s) => s.id === group[0]);
          const groupOf = (id: string) => {
            const s = shapes.find((x) => x.id === id);
            return s && s.kind !== "connector" ? s.group : undefined;
          };
          const g0 = groupOf(group[0]);
          return {
            kind: "multiple",
            count: group.length,
            grouped: !!g0 && group.every((id) => groupOf(id) === g0),
            style: first
              ? styleOf(first)
              : { size: "normal", bold: false, italic: false, stroke: "normal", fill: null },
          };
        }
        const shape = selectedShape();
        if (!shape) return null;
        if (shape.kind === "connector") {
          return {
            style: styleOf(shape),
            kind: "connector",
            id: shape.id,
            text: shape.text ?? "",
            orthogonal: shape.route === "orthogonal",
            arrowStart: !!shape.arrowStart,
            arrowEnd: shape.arrowEnd !== false,
            dashed: !!shape.dashed,
          };
        }
        return shape.kind === "rect"
          ? {
              style: styleOf(shape),
              kind: "rect",
              id: shape.id,
              figure: shape.figure ?? "rect",
              symbol: !!symbolDef(shape.figure),
              angle: angleOf(shape),
              x: shape.x,
              y: shape.y,
              width: shape.width,
              height: shape.height,
              text: shape.text ?? "",
              gluedTo: gluedToName(shape),
            }
          : {
              style: styleOf(shape),
              kind: "line",
              id: shape.id,
              x1: shape.x1,
              y1: shape.y1,
              x2: shape.x2,
              y2: shape.y2,
              text: shape.text ?? "",
              gluedTo: gluedToName(shape),
              bend: shape.bend ?? 0,
              trace: traceOf(shape),
              points: shape.points?.length ?? 0,
              shadeTo: shape.shadeTo ?? null,
              cycle: !!shape.cycle,
              arrowStart: !!shape.arrowStart,
              arrowEnd: !!shape.arrowEnd,
              dashed: !!shape.dashed,
            };
      },
      setSelectedField(patch: DiagramField) {
        if (getGroup().length) {
          // Varias formas: solo el estilo del texto, a todas.
          const { textSize, bold, italic, stroke, fill } = patch;
          const style = {
            ...(textSize !== undefined ? { textSize } : {}),
            ...(bold !== undefined ? { bold } : {}),
            ...(italic !== undefined ? { italic } : {}),
            ...(stroke !== undefined ? { stroke } : {}),
          };
          if (!Object.keys(style).length && fill === undefined) return;
          const ids = new Set(getGroup());
          // El relleno, solo a las figuras del grupo.
          const fills = (s: DiagramShape) =>
            fill !== undefined && s.kind === "rect" && !symbolDef(s.figure) ? { fill } : {};
          commit(
            shapes.map((s) =>
              ids.has(s.id) ? ({ ...s, ...style, ...fills(s) } as DiagramShape) : s,
            ),
          );
          render();
          return;
        }
        const shape = selectedShape();
        if (!shape) return;
        if (shape.kind === "connector") {
          // Solo lo que un conector tiene: no coordenadas (salen de sus
          // formas).
          const { orthogonal, text, arrowStart, arrowEnd, dashed, textSize, bold, italic, stroke } =
            patch;
          // Cambiar el trazado vuelve el tramo del medio a automático.
          const { mid: _mid, ...rest } = shape;
          const next: ConnectorShape = {
            ...(orthogonal !== undefined ? rest : shape),
            ...(text !== undefined ? { text } : {}),
            ...(arrowStart !== undefined ? { arrowStart } : {}),
            ...(arrowEnd !== undefined ? { arrowEnd } : {}),
            ...(dashed !== undefined ? { dashed } : {}),
            ...(textSize !== undefined ? { textSize } : {}),
            ...(bold !== undefined ? { bold } : {}),
            ...(italic !== undefined ? { italic } : {}),
            ...(stroke !== undefined ? { stroke } : {}),
            ...(orthogonal !== undefined ? { route: orthogonal ? "orthogonal" : "straight" } : {}),
          };
          commit(shapes.map((s) => (s.id === shape.id ? next : s)));
          renderShapes();
          return;
        }
        for (const v of Object.values(patch)) {
          if (typeof v === "number" && !Number.isFinite(v)) return;
        }
        if (patch.cycle === false) {
          // Quitar el área del ciclo.
          if (shape.kind !== "line" || !shape.cycle) return;
          const { cycle: _cycle, ...rest } = shape;
          commit(shapes.map((s) => (s.id === shape.id ? rest : s)));
          renderShapes();
          return;
        }
        if (patch.trace !== undefined) {
          // Otro trazo (ADR-0038): recta, curva, arco, polilínea o curva libre.
          if (shape.kind !== "line") return;
          commit(shapes.map((s) => (s.id === shape.id ? withTrace(shape, patch.trace!) : s)));
          renderShapes();
          return;
        }
        if (patch.shade !== undefined) {
          // Sombrear debajo (ADR-0016 §Zonas sombreadas): al prenderlo, hasta
          // el eje de abajo.
          if (shape.kind !== "line") return;
          const { shadeTo: _shadeTo, ...rest } = shape;
          const next: LineShape = patch.shade ? { ...rest, shadeTo: shadeBaseline(shape) } : rest;
          commit(shapes.map((s) => (s.id === shape.id ? next : s)));
          renderShapes();
          return;
        }
        if (patch.angle !== undefined) {
          // Ángulo de un símbolo o una figura (ADR-0016 §Giro libre).
          if (shape.kind !== "rect") return;
          commit(
            shapes.map((s) => (s.id === shape.id ? withAngle(shape, patch.angle!) : s)),
            { keep: new Set([shape.id]) },
          );
          renderShapes();
          return;
        }
        commit(shapes.map((s) => (s.id === shape.id ? ({ ...s, ...patch } as DiagramShape) : s)));
        renderShapes();
      },
    };
    registerDiagramHandle(dom, handle);
    if (consumePendingDiagramActivation(node.attrs.id, handle)) {
      // Insertar › Molécula (ADR-0114): a dibujar de una vez.
      setBondMode(true);
      ribbonRequest.tab = "chemistry";
    }

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        shapes = parseShapes(node.attrs.shapes);
        layers = parseLayers(node.attrs.layers);
        if (!layers.some((l) => l.id === activeLayer)) {
          activeLayer = topEditableLayer(layers) ?? layers[layers.length - 1].id;
        }
        if (!canvasDrag) {
          canvas = storedCanvas();
          applyCanvasSize(canvas);
        }
        applyWrap();
        if (pendingConnectFrom && !shapes.some((s) => s.id === pendingConnectFrom)) {
          pendingConnectFrom = null;
        }
        const selected = getSelected();
        if (selected && !shapes.some((s) => s.id === selected)) setSelected(null);
        const group = getGroup();
        if (group.length) selectMany(group.filter((id) => shapes.some((s) => s.id === id)));
        dropUneditableSelection();
        render();
        return true;
      },
      destroy() {
        textEditor?.remove();
        endPaletteDrag();
        endConnectDrag();
        endMarquee();
        endGroupDrag();
        endMidDrag();
        endCanvasResize();
        endBendDrag();
        endRotateDrag();
        if (keyHandlers.get(node.attrs.id) === handleKey) keyHandlers.delete(node.attrs.id);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
        unregisterDiagramHandle(dom, handle);
      },
      selectNode() {
        blockSelected = true;
        renderShapes();
      },
      deselectNode() {
        blockSelected = false;
        renderShapes();
      },
      stopEvent: () => true,
    };
  };
}

/** Teclado de los diagramas: con un diagrama seleccionado en el documento
    y formas seleccionadas en su lienzo, Supr borra las formas (no el
    bloque), las flechas las mueven, Ctrl+C/X/V/D copian, cortan, pegan y
    duplican, y Ctrl+A selecciona todas. Extensión aparte con prioridad
    alta: tiene que ver la tecla antes que el mapa de teclas base del
    documento, que con el bloque seleccionado lo borraría entero. */
export const DiagramKeys = Extension.create({
  name: "diagramKeys",
  priority: 1000,
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleKeyDown(view, event) {
            const { selection } = view.state;
            if (!(selection instanceof NodeSelection)) return false;
            if (selection.node.type.name !== "diagram") return false;
            return keyHandlers.get(selection.node.attrs.id)?.(event) ?? false;
          },
        },
      }),
    ];
  },
});

export const Diagram = Node.create({
  name: "diagram",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: idAttribute("diagram-id"),
      shapes: {
        default: "[]",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-shapes") ?? "[]",
        renderHTML: (attributes: { shapes: string }) => ({ "data-shapes": attributes.shapes }),
      },
      // Tamaño del lienzo (ADR-0016 §Tamaño del lienzo); un diagrama
      // anterior no los tiene y usa el de siempre.
      width: {
        default: DEFAULT_CANVAS.width,
        parseHTML: (element: HTMLElement) =>
          Number(element.getAttribute("data-width")) || DEFAULT_CANVAS.width,
        renderHTML: (attributes: { width: number }) => ({ "data-width": attributes.width }),
      },
      height: {
        default: DEFAULT_CANVAS.height,
        parseHTML: (element: HTMLElement) =>
          Number(element.getAttribute("data-height")) || DEFAULT_CANVAS.height,
        renderHTML: (attributes: { height: number }) => ({ "data-height": attributes.height }),
      },
      // Texto alrededor (ADR-0040); sin el atributo, en línea.
      wrap: wrapAttribute,
      // Capas del lienzo (ADR-0035); vacío: una sola, como antes.
      layers: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-layers") ?? "",
        renderHTML: (attributes: { layers: string }) =>
          attributes.layers ? { "data-layers": attributes.layers } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-diagram]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-diagram": "" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      // Ver insertBlockAtom.ts: no se usa `commands.insertContent` a
      // propósito (bug real de NodeSelection ya encontrado con Calculation,
      // MathBlock y Plot para esta misma familia de nodo).
      insertDiagram: () => (props) => {
        const id = newId();
        markPendingDiagramActivation(id);
        return insertBlockAtom(this.name, {
          shapes: JSON.stringify(defaultShapes()),
          id,
        })(props);
      },
      insertMolecule: () => (props) => {
        const id = newId();
        markPendingDiagramActivation(id, true);
        return insertBlockAtom(this.name, { shapes: "[]", id })(props);
      },
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name)];
  },

  addNodeView() {
    return createDiagramNodeView();
  },
});
