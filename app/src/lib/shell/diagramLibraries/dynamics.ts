/**
 * Biblioteca Dinámica (ADR-0016): figuras de libro de dinámica y
 * vibraciones (Hibbeler, Beer–Johnston, Meriam), solo dibujo.
 */
import {
  arrowHead,
  HATCH,
  type LinePreset,
  type SymbolDef,
  type SymbolPrimitive,
} from "./primitives";
import { STATICS_SYMBOLS } from "./statics";

/** Zigzag horizontal de `a` a `b` a la altura `y` (un resorte). */
function zigzag(a: number, b: number, y: number, amp: number, peaks: number): string {
  const step = (b - a) / peaks;
  let d = `M ${a} ${y}`;
  for (let i = 0; i < peaks; i++)
    d += ` L ${a + step * (i + 0.5)} ${y + (i % 2 === 0 ? -amp : amp)}`;
  return `${d} L ${b} ${y}`;
}

/** Rayado sobre una superficie (un techo): trazos a 45° hacia arriba. */
function hatchAbove(x0: number, x1: number, y0: number, depth: number): SymbolPrimitive[] {
  const out: SymbolPrimitive[] = [];
  for (let x = x0; x + depth <= x1 + 1e-9; x += HATCH) {
    out.push({ tag: "line", x1: x, y1: y0, x2: x + depth, y2: y0 - depth, style: "hatch" });
  }
  return out;
}

const moment = STATICS_SYMBOLS.find((s) => s.id === "statics.moment")!;

const SIDES = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
  { x: 0.5, y: 0 },
  { x: 0.5, y: 1 },
];

export const DYNAMICS_SYMBOLS: SymbolDef[] = [
  {
    id: "dynamics.mass",
    size: { width: 60, height: 40 },
    draw: (w, h) => [{ tag: "rect", x: 0, y: 0, width: w, height: h, style: "solid" }],
    ports: [...SIDES, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
    labelAt: { x: 0.5, y: 0.5 },
    labelInside: true,
    defaultLabel: "m",
  },
  {
    id: "dynamics.spring",
    size: { width: 80, height: 20 },
    draw: (w, h) => {
      const a = w * 0.15;
      const b = w * 0.85;
      return [
        { tag: "line", x1: 0, y1: h / 2, x2: a, y2: h / 2, style: "ink" },
        { tag: "line", x1: b, y1: h / 2, x2: w, y2: h / 2, style: "ink" },
        { tag: "path", d: zigzag(a, b, h / 2, h / 2 - 1, 8), style: "ink" },
      ];
    },
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "k",
  },
  {
    id: "dynamics.damper",
    size: { width: 80, height: 24 },
    draw: (w, h) => {
      // Cilindro abierto a la derecha y pistón que entra desde la derecha.
      const c0 = w * 0.3;
      const c1 = w * 0.62;
      const piston = w * 0.5;
      const y = h / 2;
      return [
        { tag: "line", x1: 0, y1: y, x2: c0, y2: y, style: "ink" },
        { tag: "line", x1: c0, y1: 1, x2: c0, y2: h - 1, style: "ink" },
        { tag: "line", x1: c0, y1: 1, x2: c1, y2: 1, style: "ink" },
        { tag: "line", x1: c0, y1: h - 1, x2: c1, y2: h - 1, style: "ink" },
        { tag: "line", x1: piston, y1: 5, x2: piston, y2: h - 5, style: "ink" },
        { tag: "line", x1: piston, y1: y, x2: w, y2: y, style: "ink" },
      ];
    },
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 1 },
    defaultLabel: "c",
  },
  {
    id: "dynamics.pulley",
    size: { width: 40, height: 40 },
    draw: (w, h) => [
      { tag: "circle", cx: w / 2, cy: h / 2, r: Math.min(w, h) / 2 - 1, style: "solid" },
      { tag: "circle", cx: w / 2, cy: h / 2, r: 2.5, style: "fill" },
    ],
    // Centro (eje) y los cuatro puntos de tangencia de la cuerda.
    ports: [{ x: 0.5, y: 0.5 }, ...SIDES],
    labelAt: { x: 1, y: 0 },
  },
  {
    id: "dynamics.incline",
    size: { width: 160, height: 80 },
    preview: { width: 40, height: 22 },
    draw: (w, h) => {
      // Sube hacia la derecha; el ángulo θ en el vértice izquierdo.
      const r = Math.min(28, w * 0.25);
      const angle = Math.atan2(h, w);
      return [
        {
          tag: "polygon",
          points: [
            { x: 0, y: h },
            { x: w, y: h },
            { x: w, y: 0 },
          ],
          style: "solid",
        },
        {
          tag: "path",
          d: `M ${r} ${h} A ${r} ${r} 0 0 0 ${r * Math.cos(angle)} ${h - r * Math.sin(angle)}`,
          style: "ink",
        },
      ];
    },
    ports: [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 0 },
      { x: 0.5, y: 0.5 },
    ],
    labelAt: { x: 0, y: 1 },
    defaultLabel: "\\theta",
  },
  {
    id: "dynamics.ceiling",
    size: { width: 120, height: 10 },
    preview: { width: 50, height: 10 },
    draw: (w, h) => [
      { tag: "line", x1: 0, y1: h, x2: w, y2: h, style: "ink" },
      ...hatchAbove(0, w, h, 8),
    ],
    ports: [
      { x: 0, y: 1 },
      { x: 0.5, y: 1 },
      { x: 1, y: 1 },
    ],
    labelAt: { x: 1, y: 0.5 },
  },
  {
    id: "dynamics.pendulum",
    size: { width: 40, height: 100 },
    preview: { width: 20, height: 40 },
    draw: (w, h) => {
      const bob = Math.min(w, h) * 0.22;
      return [
        { tag: "line", x1: w * 0.15, y1: 4, x2: w * 0.85, y2: 4, style: "ink" },
        ...hatchAbove(w * 0.15, w * 0.85, 4, 4),
        { tag: "line", x1: w / 2, y1: 4, x2: w / 2, y2: h - 2 * bob, style: "ink" },
        { tag: "circle", cx: w / 2, cy: h - bob, r: bob, style: "solid" },
      ];
    },
    ports: [
      { x: 0.5, y: 0.04 },
      { x: 0.5, y: 1 },
    ],
    labelAt: { x: 1, y: 0.5 },
    defaultLabel: "L",
  },
  {
    id: "dynamics.angular",
    size: moment.size,
    draw: moment.draw,
    ports: moment.ports,
    labelAt: moment.labelAt,
    defaultLabel: "\\omega",
  },
  {
    id: "dynamics.axes",
    size: { width: 60, height: 60 },
    draw: (w, h) => {
      const o = { x: 8, y: h - 8 };
      return [
        { tag: "line", x1: o.x, y1: o.y, x2: w - 14, y2: o.y, style: "ink" },
        arrowHead(w - 8, o.y, 0, 6),
        { tag: "line", x1: o.x, y1: o.y, x2: o.x, y2: 14, style: "ink" },
        arrowHead(o.x, 8, -Math.PI / 2, 6),
        {
          tag: "text",
          x: w - 6,
          y: o.y - 9,
          text: "x",
          size: 13,
          style: "fill",
          italic: true,
          canvasOnly: true,
        },
        {
          tag: "text",
          x: o.x + 9,
          y: 6,
          text: "y",
          size: 13,
          style: "fill",
          italic: true,
          canvasOnly: true,
        },
      ];
    },
    ports: [{ x: 8 / 60, y: 52 / 60 }],
    labelAt: { x: 0, y: 1 },
  },
];

export const DYNAMICS_LINES: LinePreset[] = [
  { id: "dynamics.rope", dx: 0, dy: 80, arrowStart: false, arrowEnd: false },
  { id: "dynamics.velocity", dx: 60, dy: 0, arrowStart: false, arrowEnd: true, defaultLabel: "v" },
  {
    id: "dynamics.acceleration",
    dx: 60,
    dy: 0,
    arrowStart: false,
    arrowEnd: true,
    defaultLabel: "a",
  },
];

/** Orden de la galería "Dinámica" de la cinta. */
export const DYNAMICS_ITEMS: string[] = [
  "dynamics.mass",
  "dynamics.spring",
  "dynamics.damper",
  "dynamics.pulley",
  "dynamics.rope",
  "dynamics.incline",
  "dynamics.ceiling",
  "dynamics.pendulum",
  "dynamics.velocity",
  "dynamics.acceleration",
  "dynamics.angular",
  "dynamics.axes",
];
