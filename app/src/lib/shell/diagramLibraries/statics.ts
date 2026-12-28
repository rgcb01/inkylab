/** Biblioteca Estática (ADR-0016): figuras de libro de estática, solo
    dibujo, sin cálculo. */
import {
  arrowHead,
  downArrow,
  hatchBelow,
  spread,
  HATCH,
  type LinePreset,
  type SymbolDef,
  type SymbolPrimitive,
} from "./primitives";

export const STATICS_SYMBOLS: SymbolDef[] = [
  {
    id: "statics.beam",
    size: { width: 200, height: 12 },
    preview: { width: 60, height: 10 },
    draw: (w, h) => [{ tag: "rect", x: 0, y: 0, width: w, height: h, style: "solid" }],
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 0.5, y: 0 },
      { x: 0.5, y: 1 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "statics.pin",
    size: { width: 40, height: 36 },
    draw: (w, h) => {
      const base = h - 10;
      return [
        {
          tag: "polygon",
          points: [
            { x: w / 2, y: 4 },
            { x: w / 2 + 14, y: base },
            { x: w / 2 - 14, y: base },
          ],
          style: "solid",
        },
        { tag: "circle", cx: w / 2, cy: 4, r: 4, style: "solid" },
        { tag: "line", x1: 0, y1: base, x2: w, y2: base, style: "ink" },
        ...hatchBelow(0, w, base, 8),
      ];
    },
    ports: [{ x: 0.5, y: 0 }],
    labelAt: { x: 0, y: 0.5 },
  },
  {
    id: "statics.roller",
    size: { width: 40, height: 40 },
    draw: (w, h) => {
      const ground = h - 10;
      const base = ground - 9;
      return [
        {
          tag: "polygon",
          points: [
            { x: w / 2, y: 4 },
            { x: w / 2 + 14, y: base },
            { x: w / 2 - 14, y: base },
          ],
          style: "solid",
        },
        { tag: "circle", cx: w / 2, cy: 4, r: 4, style: "solid" },
        { tag: "circle", cx: w / 2 - 8, cy: base + 4.5, r: 4.5, style: "solid" },
        { tag: "circle", cx: w / 2 + 8, cy: base + 4.5, r: 4.5, style: "solid" },
        { tag: "line", x1: 0, y1: ground, x2: w, y2: ground, style: "ink" },
        ...hatchBelow(0, w, ground, 8),
      ];
    },
    ports: [{ x: 0.5, y: 0 }],
    labelAt: { x: 0, y: 0.5 },
  },
  {
    id: "statics.fixed",
    size: { width: 20, height: 80 },
    preview: { width: 14, height: 40 },
    draw: (w, h) => {
      const out: SymbolPrimitive[] = [{ tag: "line", x1: w, y1: 0, x2: w, y2: h, style: "ink" }];
      for (let y = 0; y + 8 <= h + 1e-9; y += HATCH) {
        out.push({ tag: "line", x1: w, y1: y, x2: w - 8, y2: y + 8, style: "hatch" });
      }
      return out;
    },
    ports: [
      { x: 1, y: 0.5 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ],
    labelAt: { x: 0.5, y: 1 },
  },
  {
    id: "statics.ground",
    size: { width: 120, height: 10 },
    preview: { width: 50, height: 10 },
    draw: (w) => [
      { tag: "line", x1: 0, y1: 0, x2: w, y2: 0, style: "ink" },
      ...hatchBelow(0, w, 0, 8),
    ],
    ports: [
      { x: 0, y: 0 },
      { x: 0.5, y: 0 },
      { x: 1, y: 0 },
    ],
    labelAt: { x: 1, y: 0.5 },
  },
  {
    id: "statics.joint",
    size: { width: 12, height: 12 },
    preview: { width: 14, height: 14 },
    draw: (w, h) => [
      { tag: "circle", cx: w / 2, cy: h / 2, r: Math.min(w, h) / 2 - 1, style: "solid" },
    ],
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 1, y: 0 },
  },
  {
    id: "statics.moment",
    size: { width: 40, height: 40 },
    draw: (w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) / 2 - 4;
      // Arco antihorario (como se ve) de 270°: de -45° a 225°, ángulos
      // matemáticos con y hacia arriba; `p` los lleva a pantalla.
      const a0 = (-45 * Math.PI) / 180;
      const a1 = (225 * Math.PI) / 180;
      const p = (a: number) => ({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) });
      const s = p(a0);
      const e = p(a1);
      // Tangente del recorrido antihorario en el final, en pantalla.
      const tangent = Math.atan2(-Math.cos(a1), -Math.sin(a1));
      return [
        // sweep-flag 0: sentido antihorario en pantalla (y hacia abajo).
        { tag: "path", d: `M ${s.x} ${s.y} A ${r} ${r} 0 1 0 ${e.x} ${e.y}`, style: "ink" },
        arrowHead(e.x, e.y, tangent, 7),
      ];
    },
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 1, y: 0 },
    defaultLabel: "M",
  },
  {
    id: "statics.distributed",
    size: { width: 160, height: 40 },
    preview: { width: 60, height: 30 },
    draw: (w, h) => [
      { tag: "line", x1: 0, y1: 0, x2: w, y2: 0, style: "ink" },
      ...spread(w).flatMap((x) => downArrow(x, 0, h)),
    ],
    ports: [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "w",
  },
  {
    id: "statics.triangular",
    size: { width: 160, height: 40 },
    preview: { width: 60, height: 30 },
    draw: (w, h) => [
      { tag: "line", x1: 0, y1: h, x2: w, y2: 0, style: "ink" },
      ...spread(w).flatMap((x) => {
        const top = h * (1 - x / w);
        return h - top >= 8 ? downArrow(x, top, h) : [];
      }),
    ],
    ports: [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    labelAt: { x: 1, y: 0 },
    defaultLabel: "w_0",
  },
];

export const STATICS_LINES: LinePreset[] = [
  { id: "statics.force", dx: 0, dy: 60, arrowStart: false, arrowEnd: true, defaultLabel: "F" },
  { id: "statics.dimension", dx: 160, dy: 0, arrowStart: true, arrowEnd: true, defaultLabel: "L" },
  // Cota angular (ADR-0038): un arco con sus dos puntas y la letra.
  {
    id: "statics.angle",
    dx: 0,
    dy: -60,
    arrowStart: true,
    arrowEnd: true,
    defaultLabel: "\\theta",
    bend: -18,
    arc: true,
  },
];

/** Orden de la galería "Estática" de la cinta. */
export const STATICS_ITEMS: string[] = [
  "statics.beam",
  "statics.pin",
  "statics.roller",
  "statics.fixed",
  "statics.ground",
  "statics.joint",
  "statics.force",
  "statics.moment",
  "statics.distributed",
  "statics.triangular",
  "statics.dimension",
  "statics.angle",
];
