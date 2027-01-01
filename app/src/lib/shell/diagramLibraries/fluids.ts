/**
 * Biblioteca Fluidos (ADR-0099): figuras de libro de mecánica de fluidos
 * (White, Çengel–Cimbala, Fox–McDonald), solo dibujo. Las tuberías tienen
 * doble pared; el flujo va de izquierda a derecha en el marco natural.
 * La superficie libre lleva el ▽ de libro.
 */
import { arrowHead, hatchBelow, type SymbolDef, type SymbolPrimitive } from "./primitives";

/** ▽ de superficie libre: el triángulo con la punta en (x, y) sobre la
    superficie y dos rayitas debajo. */
export function freeSurfaceMark(x: number, y: number): SymbolPrimitive[] {
  return [
    {
      tag: "polygon",
      points: [
        { x: x - 5, y: y - 8 },
        { x: x + 5, y: y - 8 },
        { x, y },
      ],
      style: "solid",
    },
    { tag: "line", x1: x - 5, y1: y + 3, x2: x + 5, y2: y + 3, style: "ink" },
    { tag: "line", x1: x - 2.5, y1: y + 6, x2: x + 2.5, y2: y + 6, style: "ink" },
  ];
}

const line = (x1: number, y1: number, x2: number, y2: number): SymbolPrimitive => ({
  tag: "line",
  x1,
  y1,
  x2,
  y2,
  style: "ink",
});

const PIPE_ENDS = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
];

export const FLUIDS_SYMBOLS: SymbolDef[] = [
  {
    // Depósito abierto arriba con el nivel del líquido y su ▽.
    id: "fluids.openTank",
    size: { width: 100, height: 80 },
    preview: { width: 30, height: 24 },
    draw: (w, h) => {
      const level = h * 0.3;
      return [
        { tag: "path", d: `M 0 0 V ${h} H ${w} V 0`, style: "ink" },
        line(0, level, w, level),
        ...freeSurfaceMark(w * 0.7, level),
      ];
    },
    ports: [
      { x: 0, y: 0.85 },
      { x: 1, y: 0.85 },
      { x: 0.5, y: 1 },
    ],
    labelAt: { x: 0.35, y: 0.65 },
    labelInside: true,
  },
  {
    id: "fluids.freeSurface",
    size: { width: 60, height: 20 },
    preview: { width: 30, height: 14 },
    draw: (w, h) => [line(0, h * 0.45, w, h * 0.45), ...freeSurfaceMark(w / 2, h * 0.45)],
    ports: [
      { x: 0, y: 0.45 },
      { x: 1, y: 0.45 },
    ],
    labelAt: { x: 1, y: 0 },
  },
  {
    // Manómetro en U: tubo de doble pared; el líquido manométrico más
    // alto a la izquierda que a la derecha (la presión empuja en la
    // derecha). La diferencia de niveles se acota con una cota.
    id: "fluids.uManometer",
    size: { width: 60, height: 110 },
    preview: { width: 20, height: 34 },
    draw: (w, h) => {
      const t = Math.min(10, w * 0.18);
      const ro = w / 2;
      const ri = ro - t;
      const yb = h - ro;
      return [
        { tag: "path", d: `M 0 0 V ${yb} A ${ro} ${ro} 0 0 0 ${w} ${yb} V 0`, style: "ink" },
        { tag: "path", d: `M ${t} 0 V ${yb} A ${ri} ${ri} 0 0 0 ${w - t} ${yb} V 0`, style: "ink" },
        line(0, h * 0.35, t, h * 0.35),
        line(w - t, h * 0.55, w, h * 0.55),
      ];
    },
    ports: [
      { x: 0.08, y: 0 },
      { x: 0.92, y: 0 },
    ],
    labelAt: { x: 1, y: 0.45 },
    defaultLabel: "h",
  },
  {
    // Piezómetro: tubo vertical sobre una tubería, con el nivel y su ▽.
    id: "fluids.piezometer",
    size: { width: 100, height: 100 },
    preview: { width: 30, height: 30 },
    draw: (w, h) => {
      const top = h * 0.7;
      const a = w * 0.45;
      const b = w * 0.55;
      const level = h * 0.25;
      return [
        line(0, top, a, top),
        line(b, top, w, top),
        line(0, h, w, h),
        line(a, 0, a, top),
        line(b, 0, b, top),
        line(a, level, b, level),
        ...freeSurfaceMark(b + 10, level),
      ];
    },
    ports: [
      { x: 0, y: 0.85 },
      { x: 1, y: 0.85 },
    ],
    labelAt: { x: 0.5, y: 1 },
  },
  {
    // Tubo de Pitot: la boca mira contra el flujo (a la izquierda) dentro
    // de la tubería y sube por la pared de arriba; el nivel marca la
    // presión de estancamiento.
    id: "fluids.pitot",
    size: { width: 100, height: 100 },
    preview: { width: 30, height: 30 },
    draw: (w, h) => {
      const top = h * 0.6;
      const cy = h * 0.8;
      const t = 3;
      const nose = w * 0.3;
      const x = w * 0.6;
      const level = h * 0.2;
      return [
        line(0, top, x - t, top),
        line(x + t, top, w, top),
        line(0, h, w, h),
        // Pared de arriba del tubo: de la boca al codo y sube.
        { tag: "path", d: `M ${nose} ${cy - t} H ${x - t} V 0`, style: "ink" },
        { tag: "path", d: `M ${nose} ${cy + t} H ${x + t} V 0`, style: "ink" },
        line(x - t, level, x + t, level),
        ...freeSurfaceMark(x + t + 10, level),
      ];
    },
    ports: [
      { x: 0, y: 0.8 },
      { x: 1, y: 0.8 },
    ],
    labelAt: { x: 0.5, y: 1 },
  },
  {
    // Venturi: se angosta hasta la garganta y se abre despacio. Tomas de
    // presión (puntos de conexión) arriba, a la entrada y en la garganta.
    id: "fluids.venturi",
    size: { width: 140, height: 50 },
    preview: { width: 40, height: 14 },
    draw: (w, h) => {
      const x = [0, 0.25, 0.42, 0.52, 0.85, 1].map((f) => f * w);
      const y0 = h * 0.08;
      const y1 = h * 0.32;
      const wall = (y: (v: number) => number) =>
        `M ${x[0]} ${y(y0)} L ${x[1]} ${y(y0)} L ${x[2]} ${y(y1)} L ${x[3]} ${y(y1)} L ${x[4]} ${y(y0)} L ${x[5]} ${y(y0)}`;
      return [
        { tag: "path", d: wall((v) => v), style: "ink" },
        { tag: "path", d: wall((v) => h - v), style: "ink" },
      ];
    },
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
      { x: 0.12, y: 0.08 },
      { x: 0.47, y: 0.32 },
    ],
    labelAt: { x: 0.5, y: 1 },
  },
  {
    // Compuerta vertical articulada arriba, con agua a la izquierda y la
    // distribución hidrostática de presión: flechas que crecen con la
    // profundidad contra la compuerta.
    id: "fluids.submergedGate",
    size: { width: 130, height: 110 },
    preview: { width: 34, height: 30 },
    draw: (w, h) => {
      const gx = w * 0.72;
      const surface = h * 0.1;
      const hinge = h * 0.35;
      const floor = h * 0.88;
      const k = (w * 0.45) / (floor - surface);
      const out: SymbolPrimitive[] = [
        line(0, surface, gx, surface),
        ...freeSurfaceMark(w * 0.25, surface),
        line(0, floor, w, floor),
        ...hatchBelow(0, w, floor, h - floor),
        line(gx, hinge, gx, floor),
        line(gx + 3, hinge, gx + 3, floor),
        { tag: "circle", cx: gx + 1.5, cy: hinge, r: 3, style: "solid" },
        // Contorno del trapecio de presión.
        line(gx - k * (hinge - surface), hinge, gx - k * (floor - surface), floor),
      ];
      const n = 5;
      for (let i = 0; i <= n; i++) {
        const y = hinge + ((floor - hinge) * i) / n;
        const x0 = gx - k * (y - surface);
        out.push(line(x0, y, gx - 6, y), arrowHead(gx - 1, y, 0, 6));
      }
      return out;
    },
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 1, y: 0.3 },
  },
  {
    id: "fluids.pipe",
    size: { width: 100, height: 20 },
    preview: { width: 30, height: 8 },
    draw: (w, h) => [line(0, 0, w, 0), line(0, h, w, h)],
    ports: PIPE_ENDS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    // Codo de 90°: entra por la izquierda (arriba) y sale hacia abajo
    // (a la derecha); diámetro de un tercio del marco.
    id: "fluids.elbow",
    size: { width: 60, height: 60 },
    preview: { width: 24, height: 24 },
    draw: (w, h) => {
      const d = w / 3;
      return [
        { tag: "path", d: `M 0 0 A ${w} ${h} 0 0 1 ${w} ${h}`, style: "ink" },
        { tag: "path", d: `M 0 ${d} A ${w - d} ${h - d} 0 0 1 ${w - d} ${h}`, style: "ink" },
      ];
    },
    ports: [
      { x: 0, y: 1 / 6 },
      { x: 5 / 6, y: 1 },
    ],
    labelAt: { x: 1, y: 0 },
  },
  {
    // Te: tramo recto abajo y derivación hacia arriba en el medio.
    id: "fluids.tee",
    size: { width: 80, height: 50 },
    preview: { width: 30, height: 20 },
    draw: (w, h) => {
      const top = h * 0.6;
      const a = w * 0.375;
      const b = w * 0.625;
      return [
        line(0, top, a, top),
        line(b, top, w, top),
        line(0, h, w, h),
        line(a, 0, a, top),
        line(b, 0, b, top),
      ];
    },
    ports: [
      { x: 0, y: 0.8 },
      { x: 1, y: 0.8 },
      { x: 0.5, y: 0 },
    ],
    labelAt: { x: 1, y: 0 },
  },
  {
    // Reducción concéntrica: del diámetro grande (izquierda) al chico.
    id: "fluids.reducer",
    size: { width: 80, height: 30 },
    preview: { width: 30, height: 12 },
    draw: (w, h) => {
      const a = w * 0.35;
      const b = w * 0.65;
      const s = h * 0.27;
      return [
        { tag: "path", d: `M 0 0 H ${a} L ${b} ${s} H ${w}`, style: "ink" },
        { tag: "path", d: `M 0 ${h} H ${a} L ${b} ${h - s} H ${w}`, style: "ink" },
      ];
    },
    ports: PIPE_ENDS,
    labelAt: { x: 0.5, y: 0 },
  },
];

/** Orden de las figuras de fluidos, al final de la galería «Térmica y
    fluidos» de la cinta. */
export const FLUIDS_ITEMS: string[] = [
  "fluids.openTank",
  "fluids.freeSurface",
  "fluids.uManometer",
  "fluids.piezometer",
  "fluids.pitot",
  "fluids.venturi",
  "fluids.submergedGate",
  "fluids.pipe",
  "fluids.elbow",
  "fluids.tee",
  "fluids.reducer",
];
