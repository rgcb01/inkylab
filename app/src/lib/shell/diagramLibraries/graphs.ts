/**
 * Piezas de gráficas (ADR-0016 §Curvas y gráficas): lo que hace falta
 * para una gráfica de libro, como un diagrama P-v o T-s de termodinámica
 * o una función de cálculo: ejes con nombre, puntos numerados, la
 * campana de saturación y una curva de proceso con su sentido. Solo
 * dibujo: no grafica datos (eso es el bloque Gráfica).
 */
import { arrowHead, type LinePreset, type SymbolDef } from "./primitives";

export const GRAPHS_SYMBOLS: SymbolDef[] = [
  {
    // El origen abajo a la izquierda; la etiqueta "P, v" nombra el eje
    // vertical (arriba) y el horizontal (a la derecha).
    id: "graphs.axes",
    size: { width: 240, height: 180 },
    preview: { width: 40, height: 30 },
    draw: (w, h) => [
      { tag: "line", x1: 0, y1: h, x2: 0, y2: 4, style: "ink" },
      { tag: "line", x1: 0, y1: h, x2: w - 4, y2: h, style: "ink" },
      arrowHead(0, 0, -Math.PI / 2, 8),
      arrowHead(w, h, 0, 8),
    ],
    ports: [
      { x: 0, y: 1 },
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    labelAt: { x: 0, y: 0 },
    labelSlots: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    defaultLabel: "y, x",
    hideIconLabel: true,
  },
  {
    id: "graphs.point",
    size: { width: 10, height: 10 },
    preview: { width: 12, height: 12 },
    draw: (w, h) => [{ tag: "circle", cx: w / 2, cy: h / 2, r: 3.5, style: "fill" }],
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 1, y: 0 },
    defaultLabel: "1",
    hideIconLabel: true,
  },
  {
    // Campana de saturación: líquido saturado a la izquierda, vapor
    // saturado a la derecha y el punto crítico arriba.
    id: "graphs.dome",
    size: { width: 200, height: 150 },
    preview: { width: 40, height: 30 },
    draw: (w, h) => [
      {
        tag: "path",
        d:
          `M 0 ${h} C ${0.12 * w} ${0.35 * h} ${0.32 * w} 0 ${0.5 * w} 0 ` +
          `C ${0.68 * w} 0 ${0.88 * w} ${0.35 * h} ${w} ${h}`,
        style: "ink",
      },
    ],
    ports: [
      { x: 0.5, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
];

export const GRAPHS_LINES: LinePreset[] = [
  // Una curva suave; la panza se ajusta arrastrando el punto del medio.
  { id: "graphs.curve", dx: 120, dy: -60, arrowStart: false, arrowEnd: false, bend: 20 },
  // Curva libre y polilínea (ADR-0038): pasan por sus vértices, que se
  // mueven, agregan y quitan con el ratón.
  {
    id: "graphs.freeCurve",
    dx: 160,
    dy: -20,
    arrowStart: false,
    arrowEnd: false,
    points: [
      { dx: 40, dy: -50 },
      { dx: 100, dy: 20 },
    ],
    smooth: true,
  },
  {
    id: "graphs.polyline",
    dx: 160,
    dy: 0,
    arrowStart: false,
    arrowEnd: false,
    points: [
      { dx: 40, dy: -40 },
      { dx: 100, dy: -40 },
    ],
  },
  // Un arco de círculo (ADR-0038), para marcar un ángulo o una trayectoria.
  { id: "graphs.arc", dx: 80, dy: 0, arrowStart: false, arrowEnd: false, bend: 30, arc: true },
  // Proceso de un estado a otro de un diagrama P-v o T-s, con su sentido.
  { id: "graphs.process", dx: 120, dy: 60, arrowStart: false, arrowEnd: true, bend: -20 },
  // El área bajo un proceso (el trabajo en P-v, el calor en T-s),
  // sombreada hasta el eje de abajo.
  {
    id: "graphs.area",
    dx: 120,
    dy: 40,
    arrowStart: false,
    arrowEnd: true,
    bend: -15,
    shade: true,
  },
];

/** Lo que va al final de la galería "Formas": sirve en cualquier gráfica. */
export const GRAPHS_SHAPE_ITEMS: string[] = [
  "graphs.curve",
  "graphs.freeCurve",
  "graphs.polyline",
  "graphs.arc",
  "graphs.axes",
  "graphs.point",
];
/** Lo que va al final de la galería "Termodinámica". */
export const GRAPHS_THERMO_ITEMS: string[] = ["graphs.process", "graphs.area", "graphs.dome"];
