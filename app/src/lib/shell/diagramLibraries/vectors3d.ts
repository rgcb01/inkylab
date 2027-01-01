/**
 * Vectores en el espacio (ADR-0103): las figuras 3D de los capítulos de
 * vectores de estática y dinámica (Beer–Johnston, Hibbeler), solo
 * dibujo. Van al final de la galería Estática (ADR-0099).
 *
 * Una sola proyección para todas, la oblicua de los libros: z hacia
 * arriba, y a la derecha, x hacia el lector (abajo a la izquierda,
 * acortado). Así las figuras de la galería encajan entre sí, y las
 * componentes punteadas de un vector caen de verdad en los planos.
 */
import { arrowHead, type SymbolDef, type SymbolPrimitive } from "./primitives";

type Pt = { x: number; y: number };
type V3 = [number, number, number];

/** Direcciones de los ejes en la hoja, por unidad de longitud. */
export const AXIS_X: Pt = { x: -0.62, y: 0.42 };
export const AXIS_Y: Pt = { x: 1, y: 0 };
export const AXIS_Z: Pt = { x: 0, y: -1 };

/** Proyección de un punto (x, y, z) a la hoja, desde el origen `o`. */
export function project(o: Pt, [x, y, z]: V3): Pt {
  return {
    x: o.x + x * AXIS_X.x + y * AXIS_Y.x + z * AXIS_Z.x,
    y: o.y + x * AXIS_X.y + y * AXIS_Y.y + z * AXIS_Z.y,
  };
}

const seg = (a: Pt, b: Pt, style: "ink" | "dash" = "ink"): SymbolPrimitive => ({
  tag: "line",
  x1: a.x,
  y1: a.y,
  x2: b.x,
  y2: b.y,
  style,
});

/** Flecha de `a` a `b`: el trazo acaba donde empieza la punta. */
function arrow(a: Pt, b: Pt, size = 7): SymbolPrimitive[] {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  return [
    seg(a, { x: b.x - (size - 1) * Math.cos(angle), y: b.y - (size - 1) * Math.sin(angle) }),
    arrowHead(b.x, b.y, angle, size),
  ];
}

const letter = (p: Pt, text: string): SymbolPrimitive => ({
  tag: "text",
  x: p.x,
  y: p.y,
  text,
  size: 13,
  style: "fill",
  italic: true,
  canvasOnly: true,
});

/** Origen y largo de los ejes para un marco w × h. */
function frame(w: number, h: number) {
  const L = Math.min(w * 0.55, h * 0.62);
  // El origen deja lugar al eje x (abajo a la izquierda) y al z (arriba).
  return { o: { x: w * 0.42, y: h * 0.62 }, L };
}

/** Los tres ejes con su letra. */
function axes(o: Pt, L: number): SymbolPrimitive[] {
  const ends: [Pt, string, Pt][] = [
    [project(o, [L * 0.75, 0, 0]), "x", { x: -12, y: 4 }],
    [project(o, [0, L, 0]), "y", { x: 4, y: -8 }],
    [project(o, [0, 0, L * 0.85]), "z", { x: 9, y: 4 }],
  ];
  return ends.flatMap(([end, name, off]) => [
    ...arrow(o, end, 6),
    letter({ x: end.x + off.x, y: end.y + off.y }, name),
  ]);
}

/** Arco de ángulo entre dos direcciones del espacio, de radio `r`
    alrededor de `o`: la curva en el plano que forman, proyectada (en la
    hoja es una elipse, como en los libros). */
export function angleArc3(o: Pt, r: number, from: V3, to: V3): SymbolPrimitive {
  const unit = (v: V3): V3 => {
    const n = Math.hypot(...v);
    return [v[0] / n, v[1] / n, v[2] / n];
  };
  const e = unit(from);
  const t = unit(to);
  const cos = e[0] * t[0] + e[1] * t[1] + e[2] * t[2];
  const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
  // La parte de `to` perpendicular a `from`.
  const n = unit([t[0] - cos * e[0], t[1] - cos * e[1], t[2] - cos * e[2]]);
  const steps = 16;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (angle * i) / steps;
    const p = project(o, [
      r * (Math.cos(a) * e[0] + Math.sin(a) * n[0]),
      r * (Math.cos(a) * e[1] + Math.sin(a) * n[1]),
      r * (Math.cos(a) * e[2] + Math.sin(a) * n[2]),
    ]);
    pts.push(`${i ? "L" : "M"} ${p.x} ${p.y}`);
  }
  return { tag: "path", d: pts.join(" "), style: "ink" };
}

/** Las componentes del vector de las figuras, en fracciones de L. */
const COMPONENTS: V3 = [0.55, 0.7, 0.6];

/** El vector de las figuras: su punta P, su pie Q en el plano xy y las
    dos componentes sobre los ejes. */
export function vectorPoints(w: number, h: number) {
  const { o, L } = frame(w, h);
  const [a, b, c] = COMPONENTS.map((k) => k * L) as V3;
  return {
    o,
    L,
    P: project(o, [a, b, c]),
    Q: project(o, [a, b, 0]),
    A: project(o, [a, 0, 0]),
    B: project(o, [0, b, 0]),
  };
}

const PORTS = [
  { x: 0.42, y: 0.62 },
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
];

export const VECTORS3D_SYMBOLS: SymbolDef[] = [
  {
    id: "vectors3d.axes",
    size: { width: 110, height: 100 },
    preview: { width: 28, height: 26 },
    draw: (w, h) => {
      const { o, L } = frame(w, h);
      return axes(o, L);
    },
    ports: PORTS,
    labelAt: { x: 0.42, y: 1 },
  },
  {
    id: "vectors3d.vector",
    size: { width: 140, height: 120 },
    preview: { width: 30, height: 26 },
    draw: (w, h) => {
      const { o, L, P, Q, A, B } = vectorPoints(w, h);
      return [
        ...axes(o, L),
        // Componentes: de P baja a Q en el plano xy, y de Q a los ejes.
        seg(P, Q, "dash"),
        seg(Q, A, "dash"),
        seg(Q, B, "dash"),
        seg(o, Q, "dash"),
        ...arrow(o, P, 8),
      ];
    },
    ports: PORTS,
    labelAt: { x: 0.8, y: 0.15 },
    defaultLabel: "F",
  },
  {
    id: "vectors3d.directionAngles",
    size: { width: 140, height: 120 },
    preview: { width: 30, height: 26 },
    draw: (w, h) => {
      const { o, L, P } = vectorPoints(w, h);
      return [
        ...axes(o, L),
        ...arrow(o, P, 8),
        angleArc3(o, L * 0.3, [1, 0, 0], COMPONENTS),
        angleArc3(o, L * 0.4, [0, 1, 0], COMPONENTS),
        angleArc3(o, L * 0.25, [0, 0, 1], COMPONENTS),
      ];
    },
    ports: PORTS,
    labelAt: { x: 0.8, y: 0.15 },
    labelSlots: [
      { x: 0.38, y: 0.82 },
      { x: 0.7, y: 0.74 },
      { x: 0.53, y: 0.36 },
      { x: 0.85, y: 0.12 },
    ],
    defaultLabel: "\\theta_x, \\theta_y, \\theta_z, F",
    hideIconLabel: true,
  },
  {
    id: "vectors3d.unitVectors",
    size: { width: 110, height: 100 },
    preview: { width: 28, height: 26 },
    draw: (w, h) => {
      const { o, L } = frame(w, h);
      const u = L * 0.32;
      return [
        ...axes(o, L),
        // i, j, k: flechas cortas y gruesas sobre cada eje.
        ...[
          [u, 0, 0],
          [0, u, 0],
          [0, 0, u],
        ].flatMap((p) => {
          const tip = project(o, p as V3);
          return [
            { ...seg(o, tip), style: "solid" as const },
            arrowHead(tip.x, tip.y, Math.atan2(tip.y - o.y, tip.x - o.x), 8),
          ];
        }),
      ];
    },
    ports: PORTS,
    labelAt: { x: 0.42, y: 1 },
    labelSlots: [
      { x: 0.2, y: 0.9 },
      { x: 0.75, y: 0.75 },
      { x: 0.3, y: 0.3 },
    ],
    defaultLabel: "$\\mathbf{i}$, $\\mathbf{j}$, $\\mathbf{k}$",
    hideIconLabel: true,
  },
  {
    id: "vectors3d.boxDiagonal",
    size: { width: 150, height: 120 },
    preview: { width: 32, height: 26 },
    draw: (w, h) => {
      const { o, L } = frame(w, h);
      const [a, b, c] = [0.6 * L, 0.85 * L, 0.55 * L];
      const p = (x: number, y: number, z: number) => project(o, [x, y, z]);
      // Aristas de la caja: las tres que se ven de frente, continuas; las
      // de atrás (las que salen del origen), punteadas.
      const solid: [Pt, Pt][] = [
        [p(a, 0, 0), p(a, b, 0)],
        [p(a, b, 0), p(0, b, 0)],
        [p(a, 0, 0), p(a, 0, c)],
        [p(a, b, 0), p(a, b, c)],
        [p(0, b, 0), p(0, b, c)],
        [p(a, 0, c), p(a, b, c)],
        [p(a, b, c), p(0, b, c)],
        [p(a, 0, c), p(0, 0, c)],
        [p(0, 0, c), p(0, b, c)],
      ];
      return [
        ...axes(o, L * 1.15),
        ...solid.map(([s, e]) => seg(s, e)),
        // La diagonal, de A (en el eje z) a B (esquina del plano xy).
        ...arrow(p(0, 0, c), p(a, b, 0), 8),
      ];
    },
    ports: PORTS,
    labelAt: { x: 0.9, y: 0.6 },
    labelSlots: [
      { x: 0.35, y: 0.05 },
      { x: 0.75, y: 0.95 },
      { x: 0.85, y: 0.4 },
    ],
    defaultLabel: "A, B, F",
    hideIconLabel: true,
  },
  {
    id: "vectors3d.crossProduct",
    size: { width: 130, height: 120 },
    preview: { width: 28, height: 26 },
    draw: (w, h) => {
      const o = { x: w * 0.35, y: h * 0.7 };
      const L = Math.min(w, h) * 0.5;
      // r sobre x, F en el plano xy; M = r × F, sobre z (regla de la mano
      // derecha), con doble punta como en los libros, y su giro.
      const r = project(o, [L * 0.9, 0, 0]);
      const F = project(o, [0, L, 0]);
      const M = project(o, [0, 0, L * 0.95]);
      return [
        ...arrow(o, r, 8),
        ...arrow(o, F, 8),
        ...arrow(o, M, 8),
        arrowHead(M.x, M.y + 7, -Math.PI / 2, 8),
        angleArc3(o, L * 0.25, [1, 0, 0], [0, 1, 0]),
        {
          tag: "path",
          d: `M ${M.x - 10} ${M.y + 24} A 10 4 0 1 0 ${M.x + 10} ${M.y + 24}`,
          style: "ink",
        },
        arrowHead(M.x + 10, M.y + 24, -Math.PI / 2 + 0.4, 5),
      ];
    },
    ports: PORTS,
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.05, y: 1 },
      { x: 1, y: 0.7 },
      { x: 0.35, y: 0 },
    ],
    defaultLabel: "r, F, M = r × F",
    hideIconLabel: true,
  },
];

/** Orden de los vectores en 3D, al final de la galería Estática. */
export const VECTORS3D_ITEMS: string[] = [
  "vectors3d.axes",
  "vectors3d.vector",
  "vectors3d.directionAngles",
  "vectors3d.unitVectors",
  "vectors3d.boxDiagonal",
  "vectors3d.crossProduct",
];
