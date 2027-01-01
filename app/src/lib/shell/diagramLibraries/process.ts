/**
 * Procesos químicos (ADR-0109): los equipos de los diagramas de flujo de
 * proceso de los libros de operaciones unitarias y de reactores (Felder,
 * Seader, Fogler, Perry), solo dibujo. Van al final de la galería
 * Térmica y fluidos (ADR-0099), que ya tiene tanques, bombas, válvulas,
 * el intercambiador sencillo y el flash.
 *
 * Los recipientes llevan cabezas elípticas 2:1, como los de proceso; las
 * columnas, sus platos con el bajante alternado; las empacadas, su
 * relleno con rayado cruzado; los instrumentos, la burbuja de ISA-5.1.
 */
import { freeSurfaceMark } from "./fluids";
import { arrowHead, HATCH, type SymbolDef, type SymbolPrimitive } from "./primitives";

type Pt = { x: number; y: number };

const seg = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  style: SymbolPrimitive["style"] = "ink",
): SymbolPrimitive => ({ tag: "line", x1, y1, x2, y2, style });

/** Tubería por puntos, con flecha en el último si `arrow`. */
function pipe(points: Pt[], arrow = false): SymbolPrimitive[] {
  const out: SymbolPrimitive[] = [];
  const n = points.length;
  const last = points[n - 1];
  const prev = points[n - 2];
  const angle = Math.atan2(last.y - prev.y, last.x - prev.x);
  const end = arrow ? { x: last.x - Math.cos(angle) * 6, y: last.y - Math.sin(angle) * 6 } : last;
  const pts = [...points.slice(0, -1), end];
  out.push({
    tag: "path",
    d: pts.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" "),
    style: "ink",
  });
  if (arrow) out.push(arrowHead(last.x, last.y, angle, 6));
  return out;
}

/** Recipiente vertical con cabezas elípticas 2:1 (alto de cabeza = D/4). */
export function verticalVessel(
  x0: number,
  x1: number,
  top: number,
  bottom: number,
): SymbolPrimitive {
  const rx = (x1 - x0) / 2;
  const hr = rx / 2;
  return {
    tag: "path",
    d:
      `M ${x0} ${top + hr} A ${rx} ${hr} 0 0 1 ${x1} ${top + hr} ` +
      `L ${x1} ${bottom - hr} A ${rx} ${hr} 0 0 1 ${x0} ${bottom - hr} Z`,
    style: "solid",
  };
}

/** Recipiente horizontal con cabezas elípticas 2:1. */
function horizontalVessel(x0: number, x1: number, top: number, bottom: number): SymbolPrimitive {
  const ry = (bottom - top) / 2;
  const hr = ry / 2;
  return {
    tag: "path",
    d:
      `M ${x0 + hr} ${top} L ${x1 - hr} ${top} A ${hr} ${ry} 0 0 1 ${x1 - hr} ${bottom} ` +
      `L ${x0 + hr} ${bottom} A ${hr} ${ry} 0 0 1 ${x0 + hr} ${top} Z`,
    style: "solid",
  };
}

/** Platos de una columna: `n` platos parejos entre `top` y `bottom`, cada
    uno con su bajante, alternando de lado (como los de los libros). */
export function trays(
  x0: number,
  x1: number,
  top: number,
  bottom: number,
  n: number,
): SymbolPrimitive[] {
  const out: SymbolPrimitive[] = [];
  const D = x1 - x0;
  const step = (bottom - top) / (n + 1);
  for (let i = 1; i <= n; i++) {
    const y = top + i * step;
    const fromLeft = i % 2 === 1;
    const a = fromLeft ? x0 : x0 + 0.25 * D;
    const b = fromLeft ? x1 - 0.25 * D : x1;
    const weir = fromLeft ? b : a;
    out.push(seg(a, y, b, y), seg(weir, y, weir, y + 0.55 * step));
  }
  return out;
}

/** Relleno: rayado cruzado (las dos familias a ±45°) en un rectángulo,
    entre su soporte y su retén. */
export function packing(x: number, y: number, w: number, h: number): SymbolPrimitive[] {
  const out: SymbolPrimitive[] = [seg(x, y, x + w, y), seg(x, y + h, x + w, y + h)];
  const step = HATCH * 1.5;
  // x + y = c
  for (let c = Math.ceil((x + y) / step) * step; c <= x + w + y + h; c += step) {
    const xa = Math.max(x, c - (y + h));
    const xb = Math.min(x + w, c - y);
    if (xb - xa > 0.5) out.push(seg(xa, c - xa, xb, c - xb, "hatch"));
  }
  // x − y = c
  for (let c = Math.ceil((x - (y + h)) / step) * step; c <= x + w - y; c += step) {
    const xa = Math.max(x, c + y);
    const xb = Math.min(x + w, c + y + h);
    if (xb - xa > 0.5) out.push(seg(xa, xa - c, xb, xb - c, "hatch"));
  }
  return out;
}

/** Intercambiador en un diagrama de flujo: círculo con el serpentín. */
function exchanger(c: Pt, r: number): SymbolPrimitive[] {
  return [
    { tag: "circle", cx: c.x, cy: c.y, r, style: "solid" },
    {
      tag: "path",
      d: `M ${c.x - r - 5} ${c.y} L ${c.x - r / 2} ${c.y} L ${c.x - r / 4} ${c.y - r / 2} L ${c.x + r / 4} ${c.y + r / 2} L ${c.x + r / 2} ${c.y} L ${c.x + r + 5} ${c.y}`,
      style: "ink",
    },
  ];
}

// --- Geometría en fracciones, compartida con los puntos de conexión ---

const COLUMN = { x0: 0.22, x1: 0.78, top: 0.06, bottom: 0.94 };
const TRAYS = 8;

export const DISTILLATION = {
  col: { x0: 0.14, x1: 0.34, top: 0.1, bottom: 0.9 },
  condenser: { x: 0.6, y: 0.12 },
  drum: { x0: 0.5, x1: 0.74, top: 0.23, bottom: 0.31 },
  reboiler: { x: 0.6, y: 0.78 },
  feed: 0.52,
  distillate: 0.38,
  bottoms: 0.96,
};

function drawDistillation(w: number, h: number): SymbolPrimitive[] {
  const d = DISTILLATION;
  const X = (f: number) => f * w;
  const Y = (f: number) => f * h;
  const [x0, x1] = [X(d.col.x0), X(d.col.x1)];
  const xc = (x0 + x1) / 2;
  const r = 0.045 * w;
  const C = { x: X(d.condenser.x), y: Y(d.condenser.y) };
  const R = { x: X(d.reboiler.x), y: Y(d.reboiler.y) };
  const drumOut = X(0.62);
  return [
    verticalVessel(x0, x1, Y(d.col.top), Y(d.col.bottom)),
    ...trays(x0, x1, Y(d.col.top) + 8, Y(d.col.bottom) - 8, 10),
    // Vapor de domo al condensador y de ahí al tanque de reflujo.
    ...pipe([
      { x: xc, y: Y(d.col.top) },
      { x: xc, y: Y(0.03) },
      { x: C.x, y: Y(0.03) },
      { x: C.x, y: C.y - r },
    ]),
    ...exchanger(C, r),
    ...pipe([
      { x: C.x, y: C.y + r },
      { x: C.x, y: Y(d.drum.top) },
    ]),
    horizontalVessel(X(d.drum.x0), X(d.drum.x1), Y(d.drum.top), Y(d.drum.bottom)),
    // Del tanque: el reflujo vuelve al domo y el destilado sale.
    ...pipe(
      [
        { x: drumOut, y: Y(d.drum.bottom) },
        { x: drumOut, y: Y(d.distillate) },
        { x: X(0.44), y: Y(d.distillate) },
        { x: X(0.44), y: Y(0.19) },
        { x: x1, y: Y(0.19) },
      ],
      true,
    ),
    ...pipe(
      [
        { x: drumOut, y: Y(d.distillate) },
        { x: X(0.96), y: Y(d.distillate) },
      ],
      true,
    ),
    { tag: "circle", cx: drumOut, cy: Y(d.distillate), r: 2, style: "fill" },
    // Alimentación.
    ...pipe(
      [
        { x: X(0.02), y: Y(d.feed) },
        { x: x0, y: Y(d.feed) },
      ],
      true,
    ),
    // Fondos: al rehervidor y afuera; el vapor del rehervidor regresa.
    ...pipe(
      [
        { x: xc, y: Y(d.col.bottom) },
        { x: xc, y: Y(d.bottoms) },
        { x: X(0.96), y: Y(d.bottoms) },
      ],
      true,
    ),
    { tag: "circle", cx: R.x, cy: Y(d.bottoms), r: 2, style: "fill" },
    ...pipe([
      { x: R.x, y: Y(d.bottoms) },
      { x: R.x, y: R.y + r },
    ]),
    ...exchanger(R, r),
    ...pipe(
      [
        { x: R.x, y: R.y - r },
        { x: R.x, y: Y(0.7) },
        { x: x1, y: Y(0.7) },
      ],
      true,
    ),
  ];
}

/** Reactor de tanque agitado: motor, flecha, turbina, nivel; con
    `jacket`, la chaqueta de calentamiento con su entrada y su salida. */
function drawStirred(w: number, h: number, jacket: boolean): SymbolPrimitive[] {
  const [x0, x1] = [0.18 * w, 0.82 * w];
  const top = 0.24 * h;
  const bottom = 0.92 * h;
  const rx = (x1 - x0) / 2;
  const hr = rx / 2;
  const xc = w / 2;
  const motor = { x: xc, y: 0.09 * h };
  const mr = 0.08 * w;
  const out: SymbolPrimitive[] = [];
  if (jacket) {
    const g = 6;
    const jt = 0.42 * h;
    out.push({
      tag: "path",
      d:
        `M ${x0 - g} ${jt} L ${x0 - g} ${bottom - hr} ` +
        `A ${rx + g} ${hr + g} 0 0 0 ${x1 + g} ${bottom - hr} L ${x1 + g} ${jt} Z`,
      style: "solid",
    });
    out.push(
      seg(x0 - g, bottom - hr, 0.02 * w, bottom - hr),
      seg(x1 + g, jt + 6, 0.98 * w, jt + 6),
    );
  }
  out.push({
    tag: "path",
    d: `M ${x0} ${top} L ${x1} ${top} L ${x1} ${bottom - hr} A ${rx} ${hr} 0 0 1 ${x0} ${bottom - hr} Z`,
    style: "solid",
  });
  const level = 0.38 * h;
  out.push(
    seg(x0, level, x1, level, "hatch"),
    ...freeSurfaceMark(x0 + 0.22 * (x1 - x0), level),
    { tag: "circle", cx: motor.x, cy: motor.y, r: mr, style: "solid" },
    seg(xc, motor.y + mr, xc, 0.74 * h),
    // Turbina: dos paletas.
    seg(xc - 0.16 * w, 0.74 * h, xc + 0.16 * w, 0.74 * h),
    { tag: "rect", x: xc - 0.16 * w - 3, y: 0.74 * h - 6, width: 6, height: 12, style: "fill" },
    { tag: "rect", x: xc + 0.16 * w - 3, y: 0.74 * h - 6, width: 6, height: 12, style: "fill" },
    // Entrada por arriba y salida por el costado, abajo.
    seg(0.3 * w, top, 0.3 * w, 0.04 * h),
    seg(x1, 0.8 * h, w, 0.8 * h),
  );
  return out;
}

/** Burbuja de instrumento (ISA-5.1); `panel` le pone la raya del tablero. */
function instrument(panel: boolean): SymbolDef {
  return {
    id: panel ? "process.instrumentPanel" : "process.instrumentField",
    size: { width: 54, height: 54 },
    preview: { width: 22, height: 22 },
    draw: (w, h) => [
      { tag: "circle", cx: w / 2, cy: h / 2, r: 0.46 * Math.min(w, h), style: "solid" },
      ...(panel ? [seg(0.04 * w, h / 2, 0.96 * w, h / 2)] : []),
    ],
    ports: [
      { x: 0.5, y: 0.04 },
      { x: 0.96, y: 0.5 },
      { x: 0.5, y: 0.96 },
      { x: 0.04, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0.5 },
    labelSlots: [
      { x: 0.5, y: 0.3 },
      { x: 0.5, y: 0.72 },
    ],
    labelInside: true,
    defaultLabel: "TC, 101",
    hideIconLabel: true,
  };
}

export const PROCESS_SYMBOLS: SymbolDef[] = [
  {
    id: "process.distillation",
    size: { width: 220, height: 250 },
    preview: { width: 22, height: 25 },
    draw: drawDistillation,
    ports: [
      { x: 0.02, y: DISTILLATION.feed },
      { x: 0.96, y: DISTILLATION.distillate },
      { x: 0.96, y: DISTILLATION.bottoms },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.06, y: DISTILLATION.feed, side: "above" },
      { x: 0.9, y: DISTILLATION.distillate, side: "above" },
      { x: 0.9, y: DISTILLATION.bottoms, side: "above" },
    ],
    defaultLabel: "F, D, B",
    hideIconLabel: true,
  },
  {
    id: "process.trayColumn",
    size: { width: 60, height: 200 },
    preview: { width: 9, height: 28 },
    draw: (w, h) => {
      const c = COLUMN;
      const [x0, x1] = [c.x0 * w, c.x1 * w];
      const [top, bottom] = [c.top * h, c.bottom * h];
      const xc = w / 2;
      const hr = (x1 - x0) / 4;
      return [
        verticalVessel(x0, x1, top, bottom),
        ...trays(x0, x1, top + hr, bottom - hr, TRAYS),
        seg(xc, top, xc, 0),
        seg(xc, bottom, xc, h),
        seg(0, h / 2, x0, h / 2),
      ];
    },
    ports: [
      { x: 0.5, y: 0 },
      { x: 0, y: 0.5 },
      { x: 0.5, y: 1 },
    ],
    labelAt: { x: 0.78, y: 0.06 },
  },
  {
    id: "process.packedColumn",
    size: { width: 60, height: 200 },
    preview: { width: 9, height: 28 },
    draw: (w, h) => {
      const c = COLUMN;
      const [x0, x1] = [c.x0 * w, c.x1 * w];
      const [top, bottom] = [c.top * h, c.bottom * h];
      const xc = w / 2;
      const D = x1 - x0;
      return [
        verticalVessel(x0, x1, top, bottom),
        // Dos lechos de relleno.
        ...packing(x0, 0.22 * h, D, 0.24 * h),
        ...packing(x0, 0.54 * h, D, 0.24 * h),
        // Distribuidor de líquido, con sus gotas.
        seg(x0 + 0.15 * D, 0.16 * h, x1 - 0.15 * D, 0.16 * h),
        ...[0.3, 0.5, 0.7].map((f) => seg(x0 + f * D, 0.16 * h, x0 + f * D, 0.16 * h + 5)),
        // Gas: entra abajo y sale por el domo; líquido: entra arriba y sale
        // por el fondo.
        seg(xc, top, xc, 0),
        seg(0, 0.16 * h, x0 + 0.15 * D, 0.16 * h),
        seg(0, 0.84 * h, x0, 0.84 * h),
        seg(xc, bottom, xc, h),
      ];
    },
    ports: [
      { x: 0.5, y: 0 },
      { x: 0, y: 0.16 },
      { x: 0, y: 0.84 },
      { x: 0.5, y: 1 },
    ],
    labelAt: { x: 0.78, y: 0.06 },
  },
  {
    id: "process.cstr",
    size: { width: 90, height: 120 },
    preview: { width: 19, height: 25 },
    draw: (w, h) => drawStirred(w, h, false),
    ports: [
      { x: 0.3, y: 0.04 },
      { x: 1, y: 0.8 },
    ],
    labelAt: { x: 0.5, y: 0.09 },
    labelInside: true,
    defaultLabel: "M",
    hideIconLabel: true,
  },
  {
    id: "process.jacketedCstr",
    size: { width: 100, height: 120 },
    preview: { width: 21, height: 25 },
    draw: (w, h) => drawStirred(w, h, true),
    ports: [
      { x: 0.3, y: 0.04 },
      { x: 1, y: 0.8 },
    ],
    labelAt: { x: 0.5, y: 0.09 },
    labelInside: true,
    defaultLabel: "M",
    hideIconLabel: true,
  },
  {
    id: "process.pfr",
    size: { width: 200, height: 60 },
    preview: { width: 36, height: 11 },
    draw: (w, h) => {
      const [x0, x1] = [0.1 * w, 0.9 * w];
      const [top, bottom] = [0.34 * h, 0.74 * h];
      const y = (top + bottom) / 2;
      return [
        horizontalVessel(x0, x1, top, bottom),
        seg(0, y, x0, y),
        seg(x1, y, w, y),
        // El elemento de volumen ΔV.
        seg(0.48 * w, top, 0.48 * w, bottom, "dash"),
        seg(0.56 * w, top, 0.56 * w, bottom, "dash"),
        ...pipe(
          [
            { x: 0.2 * w, y },
            { x: 0.36 * w, y },
          ],
          true,
        ),
      ];
    },
    ports: [
      { x: 0, y: 0.54 },
      { x: 1, y: 0.54 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.05, y: 0.54, side: "above" },
      { x: 0.95, y: 0.54, side: "above" },
      { x: 0.52, y: 0.34, side: "above" },
    ],
    defaultLabel: "F_{A0}, F_A, \\Delta V",
    hideIconLabel: true,
  },
  {
    id: "process.drum",
    size: { width: 130, height: 70 },
    preview: { width: 30, height: 16 },
    draw: (w, h) => {
      const [x0, x1] = [0.08 * w, 0.92 * w];
      const [top, bottom] = [0.2 * h, 0.8 * h];
      const level = 0.55 * h;
      return [
        horizontalVessel(x0, x1, top, bottom),
        seg(x0 + 10, level, x1 - 10, level, "hatch"),
        ...freeSurfaceMark(0.62 * w, level),
        // Entrada arriba a la izquierda, vapor arriba a la derecha y
        // líquido por abajo.
        seg(0.25 * w, top, 0.25 * w, 0),
        seg(0.78 * w, top, 0.78 * w, 0),
        seg(0.5 * w, bottom, 0.5 * w, h),
      ];
    },
    ports: [
      { x: 0.25, y: 0 },
      { x: 0.78, y: 0 },
      { x: 0.5, y: 1 },
    ],
    labelAt: { x: 0.5, y: 0.2 },
  },
  {
    id: "process.shellTube",
    size: { width: 170, height: 80 },
    preview: { width: 32, height: 15 },
    draw: (w, h) => {
      const [s0, s1] = [0.14 * w, 0.86 * w];
      const [top, bottom] = [0.25 * h, 0.75 * h];
      const out: SymbolPrimitive[] = [
        // Cabezales y coraza.
        {
          tag: "rect",
          x: 0.04 * w,
          y: top + 4,
          width: s0 - 0.04 * w,
          height: bottom - top - 8,
          style: "solid",
        },
        {
          tag: "rect",
          x: s1,
          y: top + 4,
          width: 0.96 * w - s1,
          height: bottom - top - 8,
          style: "solid",
        },
        { tag: "rect", x: s0, y: top, width: s1 - s0, height: bottom - top, style: "solid" },
      ];
      // Tubos.
      for (const f of [0.35, 0.5, 0.65]) out.push(seg(s0, f * h, s1, f * h, "hatch"));
      // Mamparas, alternadas arriba y abajo.
      const n = 5;
      for (let i = 1; i <= n; i++) {
        const x = s0 + ((s1 - s0) * i) / (n + 1);
        out.push(
          i % 2
            ? seg(x, top, x, top + 0.7 * (bottom - top))
            : seg(x, bottom, x, bottom - 0.7 * (bottom - top)),
        );
      }
      // Boquillas: lado tubos en los cabezales, lado coraza arriba y abajo.
      out.push(
        seg(0, h / 2, 0.04 * w, h / 2),
        seg(0.96 * w, h / 2, w, h / 2),
        seg(0.24 * w, top, 0.24 * w, 0.04 * h),
        seg(0.76 * w, bottom, 0.76 * w, 0.96 * h),
      );
      return out;
    },
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
      { x: 0.24, y: 0.04 },
      { x: 0.76, y: 0.96 },
    ],
    labelAt: { x: 0.5, y: 0.25 },
  },
  {
    id: "process.cyclone",
    size: { width: 80, height: 140 },
    preview: { width: 15, height: 26 },
    draw: (w, h) => {
      const [x0, x1] = [0.22 * w, 0.78 * w];
      const [top, mid, low] = [0.12 * h, 0.44 * h, 0.86 * h];
      return [
        {
          tag: "polygon",
          points: [
            { x: x0, y: top },
            { x: x1, y: top },
            { x: x1, y: mid },
            { x: 0.58 * w, y: low },
            { x: 0.42 * w, y: low },
            { x: x0, y: mid },
          ],
          style: "solid",
        },
        // Entrada tangencial.
        { tag: "rect", x: 0, y: top + 2, width: x0, height: 0.1 * h, style: "solid" },
        // Buscador de vórtice: el tubo de salida del gas, que entra al cuerpo.
        { tag: "rect", x: 0.4 * w, y: 0, width: 0.2 * w, height: 0.3 * h, style: "solid" },
        seg(0.5 * w, low, 0.5 * w, h),
      ];
    },
    ports: [
      { x: 0, y: 0.19 },
      { x: 0.5, y: 0 },
      { x: 0.5, y: 1 },
    ],
    labelAt: { x: 0.78, y: 0.12 },
  },
  instrument(false),
  instrument(true),
];

/** Orden de los equipos de proceso, al final de Térmica y fluidos. */
export const PROCESS_ITEMS: string[] = [
  "process.distillation",
  "process.trayColumn",
  "process.packedColumn",
  "process.cstr",
  "process.jacketedCstr",
  "process.pfr",
  "process.drum",
  "process.shellTube",
  "process.cyclone",
  "process.instrumentField",
  "process.instrumentPanel",
];
