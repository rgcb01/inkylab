/**
 * Tipos y ayudantes de dibujo de las bibliotecas de símbolos (ADR-0016).
 * Sin dependencias: cada biblioteca (`statics.ts`, `electrical.ts`…)
 * importa de aquí y `diagramSymbols.ts` las reúne.
 */

/** Primitiva de dibujo. `style`: "ink" trazo sin relleno; "solid" trazo
    con relleno de papel (tapa lo que hay detrás); "fill" relleno de
    tinta (puntas de flecha); "hatch" rayado fino. */
export type SymbolPrimitive =
  | { tag: "line"; x1: number; y1: number; x2: number; y2: number; style: SymbolStyle }
  | { tag: "rect"; x: number; y: number; width: number; height: number; style: SymbolStyle }
  | { tag: "circle"; cx: number; cy: number; r: number; style: SymbolStyle }
  | { tag: "polygon"; points: { x: number; y: number }[]; style: SymbolStyle }
  | { tag: "path"; d: string; style: SymbolStyle }
  | {
      tag: "text";
      x: number;
      y: number;
      text: string;
      size: number;
      style: SymbolStyle;
      /** Cursiva, como una variable (los ejes x, y). */
      italic?: boolean;
      /** Solo en el lienzo, no en la miniatura de la cinta (ahí el texto
          visible debe estar en el nombre del botón, WCAG 2.5.3). */
      canvasOnly?: boolean;
    };
/** "dash": trazo punteado sin relleno (la frontera de un sistema; en
    dibujo técnico, la arista oculta). "center": raya y punto, fino (la
    línea de centro y de eje del dibujo técnico, ADR-0108). */
export type SymbolStyle = "ink" | "solid" | "fill" | "hatch" | "dash" | "center";

export type LabelSlot = {
  x: number;
  y: number;
  side?: "above" | "below" | "left" | "right";
};

export type SymbolDef = {
  id: string;
  /** Tamaño con el que entra (unidades del diagrama, orientación natural). */
  size: { width: number; height: number };
  /** Tamaño para la muestra de la galería, si conviene otra proporción. */
  preview?: { width: number; height: number };
  draw: (w: number, h: number) => SymbolPrimitive[];
  /** Puntos de conexión, en fracciones del marco natural (0..1). */
  ports: { x: number; y: number }[];
  /** Dónde se ancla la etiqueta, en fracciones del marco natural; la
      etiqueta se aleja del centro en esa dirección y nunca gira. */
  labelAt: { x: number; y: number };
  /** Varias etiquetas: el texto se separa por comas y cada parte va en
      su punto (los nombres de los ejes "P, v"). `side` fija de qué lado
      del punto va (la letra de un nudo, arriba o abajo de él, ADR-0105);
      si falta, el lado que se aleja del centro del símbolo. */
  labelSlots?: LabelSlot[];
  defaultLabel?: string;
  /** La etiqueta va adentro, centrada en `labelAt` (la "m" de una masa,
      la "G(s)" de un bloque), en vez de afuera. */
  labelInside?: boolean;
  /** No escribir la etiqueta en la miniatura de la cinta: el texto
      visible de un botón tiene que estar en su nombre (WCAG 2.5.3), y
      "T_H" no está en "Depósito térmico". */
  hideIconLabel?: boolean;
};

/** Ítems de línea de una biblioteca (fuerza, cota): son líneas con
    puntas de flecha, para tener cualquier ángulo y manijas en los
    extremos, no una caja que solo gira de a 90°. */
export type LinePreset = {
  id: string;
  dx: number;
  dy: number;
  arrowStart: boolean;
  arrowEnd: boolean;
  defaultLabel?: string;
  /** Curva (ADR-0016 §Curvas y gráficas): ver `LineShape.bend`. */
  bend?: number;
  /** Arco de círculo (ADR-0038): ver `LineShape.arc`. */
  arc?: boolean;
  /** Vértices de en medio, relativos al extremo 1 (ADR-0038). */
  points?: { dx: number; dy: number }[];
  /** Con `points`, curva suave por ellos. */
  smooth?: boolean;
  /** Sombrear debajo hasta el eje (ver `LineShape.shadeTo`). */
  shade?: boolean;
};

export const HATCH = 6;

/** Rayado de libro bajo (o junto a) una superficie: trazos cortos a 45°
    entre `y0` y `y0 + depth`, de `x0` a `x1`. */
export function hatchBelow(x0: number, x1: number, y0: number, depth: number): SymbolPrimitive[] {
  const out: SymbolPrimitive[] = [];
  for (let x = x0 + depth; x <= x1 + 1e-9; x += HATCH) {
    out.push({ tag: "line", x1: x, y1: y0, x2: x - depth, y2: y0 + depth, style: "hatch" });
  }
  return out;
}

/** Rayado de corte a 45° dentro de un rectángulo. Las rayas son de una
    sola familia en todo el símbolo (x + y constante cada HATCH), así dos
    rectángulos juntos se ven como un solo corte (ADR-0108). */
export function hatch45(x: number, y: number, w: number, h: number): SymbolPrimitive[] {
  const out: SymbolPrimitive[] = [];
  const first = Math.ceil((x + y) / HATCH);
  const last = Math.floor((x + w + y + h) / HATCH);
  for (let k = first; k <= last; k++) {
    const c = k * HATCH;
    const xa = Math.max(x, c - (y + h));
    const xb = Math.min(x + w, c - y);
    if (xb - xa < 0.5) continue;
    out.push({ tag: "line", x1: xa, y1: c - xa, x2: xb, y2: c - xb, style: "hatch" });
  }
  return out;
}

/** Punta de flecha rellena con la punta en (x, y), apuntando según
    `angle` (radianes, 0 = hacia +x). */
export function arrowHead(x: number, y: number, angle: number, size = 7): SymbolPrimitive {
  const back = (a: number) => ({
    x: x - size * Math.cos(angle + a),
    y: y - size * Math.sin(angle + a),
  });
  return { tag: "polygon", points: [{ x, y }, back(0.38), back(-0.38)], style: "fill" };
}

/** Flecha vertical hacia abajo con la punta en `yTip`. */
export function downArrow(x: number, yTail: number, yTip: number): SymbolPrimitive[] {
  return [
    { tag: "line", x1: x, y1: yTail, x2: x, y2: yTip - 6, style: "ink" },
    arrowHead(x, yTip, Math.PI / 2, 6),
  ];
}

/** Posiciones equiespaciadas a lo largo de `w`, cerca de cada 20 unidades. */
export function spread(w: number): number[] {
  const n = Math.max(2, Math.round(w / 20) + 1);
  return Array.from({ length: n }, (_, i) => (w * i) / (n - 1));
}
