/**
 * Biblioteca Control (ADR-0016): diagramas de bloques de libro de
 * control (Ogata, Nise, Dorf), solo dibujo. La señal entra por la
 * izquierda y sale por la derecha en el marco natural.
 */
import type { LinePreset, SymbolDef } from "./primitives";

const BLOCK_PORTS = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
  { x: 0.5, y: 0 },
  { x: 0.5, y: 1 },
];

const block = (id: string, label: string): SymbolDef => ({
  id,
  size: { width: 80, height: 48 },
  preview: { width: 44, height: 28 },
  draw: (w, h) => [{ tag: "rect", x: 0, y: 0, width: w, height: h, style: "solid" }],
  ports: BLOCK_PORTS,
  labelAt: { x: 0.5, y: 0.5 },
  labelInside: true,
  defaultLabel: label,
});

export const CONTROL_SYMBOLS: SymbolDef[] = [
  block("control.block", "G(s)"),
  block("control.integrator", "1/s"),
  {
    id: "control.gain",
    size: { width: 60, height: 44 },
    draw: (w, h) => [
      {
        tag: "polygon",
        points: [
          { x: 0, y: 0 },
          { x: 0, y: h },
          { x: w, y: h / 2 },
        ],
        style: "solid",
      },
    ],
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 0.35, y: 0.5 },
    labelInside: true,
    defaultLabel: "K",
  },
  {
    id: "control.sum",
    size: { width: 44, height: 44 },
    preview: { width: 30, height: 30 },
    draw: (w, h) => {
      // Círculo de 28 en el centro; signos + junto a la entrada izquierda
      // y − junto a la de abajo (realimentación negativa, la de libro).
      // Voltear o girar lo adapta a otras disposiciones.
      const cx = w / 2;
      const cy = h / 2;
      const r = 14;
      const d = r * Math.SQRT1_2;
      const s = 3.5;
      const plus = { x: cx - r - 6, y: cy - 9 };
      const minus = { x: cx - 9, y: cy + r + 6 };
      return [
        { tag: "circle", cx, cy, r, style: "solid" },
        { tag: "line", x1: cx - d, y1: cy - d, x2: cx + d, y2: cy + d, style: "ink" },
        { tag: "line", x1: cx - d, y1: cy + d, x2: cx + d, y2: cy - d, style: "ink" },
        { tag: "line", x1: plus.x - s, y1: plus.y, x2: plus.x + s, y2: plus.y, style: "ink" },
        { tag: "line", x1: plus.x, y1: plus.y - s, x2: plus.x, y2: plus.y + s, style: "ink" },
        { tag: "line", x1: minus.x - s, y1: minus.y, x2: minus.x + s, y2: minus.y, style: "ink" },
      ];
    },
    // Entradas y salida en el contorno del círculo (radio 14 en 44).
    ports: [
      { x: 8 / 44, y: 0.5 },
      { x: 36 / 44, y: 0.5 },
      { x: 0.5, y: 8 / 44 },
      { x: 0.5, y: 36 / 44 },
    ],
    labelAt: { x: 1, y: 0 },
  },
  {
    id: "control.branch",
    size: { width: 8, height: 8 },
    preview: { width: 10, height: 10 },
    draw: (w, h) => [{ tag: "circle", cx: w / 2, cy: h / 2, r: Math.min(w, h) / 2, style: "fill" }],
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 1, y: 0 },
  },
];

export const CONTROL_LINES: LinePreset[] = [
  { id: "control.signal", dx: 60, dy: 0, arrowStart: false, arrowEnd: true },
];

/** Orden de la galería "Control" de la cinta. */
export const CONTROL_ITEMS: string[] = [
  "control.block",
  "control.integrator",
  "control.gain",
  "control.sum",
  "control.branch",
  "control.signal",
];
