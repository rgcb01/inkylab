/**
 * Transferencia de calor (ADR-0107): las figuras de conducción,
 * convección y radiación de los libros (Çengel, Incropera), solo dibujo.
 * Van al final de la galería Térmica y fluidos (ADR-0099).
 *
 * El trazo sale de la física, no a ojo:
 * - en la pared compuesta, cada capa baja la temperatura en proporción a
 *   su resistencia L/k; así el flujo k·dT/dx es el mismo en todas;
 * - la aleta de punta aislada sigue θ/θ_b = cosh m(L − x) / cosh mL;
 * - la capa límite sigue el perfil cúbico u/u_∞ = 3/2·η − 1/2·η³.
 *
 * Es trazo: ningún valor se le muestra al lector como resultado.
 */
import { arrowHead, hatchBelow, HATCH, type SymbolDef, type SymbolPrimitive } from "./primitives";

type Pt = { x: number; y: number };

const line = (x1: number, y1: number, x2: number, y2: number, dash = false): SymbolPrimitive => ({
  tag: "line",
  x1,
  y1,
  x2,
  y2,
  style: dash ? "dash" : "ink",
});

const path = (points: Pt[]): SymbolPrimitive => ({
  tag: "path",
  d: points.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" "),
  style: "ink",
});

/** Flecha recta de `a` a `b`, con la punta en `b`. */
function arrow(a: Pt, b: Pt, size = 6): SymbolPrimitive[] {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const back = { x: b.x - Math.cos(angle) * size, y: b.y - Math.sin(angle) * size };
  return [line(a.x, a.y, back.x, back.y), arrowHead(b.x, b.y, angle, size)];
}

/** Rayado a 45° dentro de un rectángulo (el corte de un material). */
function hatchRect(x: number, y: number, w: number, h: number): SymbolPrimitive[] {
  const out: SymbolPrimitive[] = [];
  for (let c = -h + HATCH; c < w; c += HATCH) {
    const t0 = Math.max(0, -c);
    const t1 = Math.min(h, w - c);
    if (t1 - t0 < 1) continue;
    out.push({
      tag: "line",
      x1: x + c + t0,
      y1: y + h - t0,
      x2: x + c + t1,
      y2: y + h - t1,
      style: "hatch",
    });
  }
  return out;
}

/** Rayado a la izquierda de una pared vertical en `x`. */
function hatchLeft(x: number, y0: number, y1: number, depth: number): SymbolPrimitive[] {
  const out: SymbolPrimitive[] = [];
  for (let y = y0; y + depth <= y1 + 1e-9; y += HATCH) {
    out.push({ tag: "line", x1: x, y1: y, x2: x - depth, y2: y + depth, style: "hatch" });
  }
  return out;
}

// --- Pared compuesta ---------------------------------------------------

/** Espesores de las capas (fracción del ancho) y su conductividad
    relativa: la de en medio es el aislante. */
export const LAYERS = [
  { L: 0.14, k: 0.8 },
  { L: 0.28, k: 0.3 },
  { L: 0.14, k: 0.8 },
];
/** Resistencias de convección a cada lado, en las mismas unidades que L/k. */
export const CONVECTION = [0.15, 0.15];
const WALL_X0 = 0.22;
const T_HOT = 0.16;
const T_COLD = 0.84;

/** Geometría de la pared compuesta en fracciones del marco: las caras y
    la temperatura en cada una (caída proporcional a cada resistencia). */
export function compositeWall() {
  const R = [CONVECTION[0], ...LAYERS.map((l) => l.L / l.k), CONVECTION[1]];
  const total = R.reduce((a, b) => a + b, 0);
  const temps = [T_HOT];
  for (const r of R) temps.push(temps[temps.length - 1] + ((T_COLD - T_HOT) * r) / total);
  const faces = [WALL_X0];
  for (const l of LAYERS) faces.push(faces[faces.length - 1] + l.L);
  // temps: T∞1, T1, T2, T3, T4, T∞2.
  return { faces, temps };
}

// --- Aleta -------------------------------------------------------------

/** mL de la aleta dibujada. */
export const FIN_ML = 1.5;
/** θ/θ_b de una aleta de punta aislada, con ξ = x/L. */
export const finProfile = (xi: number) => Math.cosh(FIN_ML * (1 - xi)) / Math.cosh(FIN_ML);

// --- Capa límite -------------------------------------------------------

/** u/u_∞ con η = y/δ: perfil cúbico (Pohlhausen); 1 fuera de la capa. */
export const boundaryLayer = (eta: number) => (eta >= 1 ? 1 : 1.5 * eta - 0.5 * eta ** 3);

/** Flecha ondulada (radiación) de `a` a lo largo de `angle`. */
function wavyArrow(a: Pt, angle: number, length: number): SymbolPrimitive[] {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const body = length - 7;
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * body;
    const off = 3 * Math.sin((t / body) * 3 * 2 * Math.PI);
    pts.push({ x: a.x + c * t - s * off, y: a.y + s * t + c * off });
  }
  return [path(pts), arrowHead(a.x + c * length, a.y + s * length, angle, 6)];
}

export const HEAT_SYMBOLS: SymbolDef[] = [
  {
    id: "heat.compositeWall",
    size: { width: 220, height: 150 },
    preview: { width: 36, height: 25 },
    draw: (w, h) => {
      const { faces, temps } = compositeWall();
      const top = 0.08 * h;
      const bottom = 0.86 * h;
      const X = faces.map((f) => f * w);
      const T = temps.map((t) => t * h);
      const out: SymbolPrimitive[] = [
        // El perfil de temperatura en la pared, primero.
        path(X.map((x, i) => ({ x, y: T[i + 1] }))),
        // Película de convección a cada lado: del fluido a la superficie.
        {
          tag: "path",
          d: `M ${0.03 * w} ${T[0]} L ${0.1 * w} ${T[0]} Q ${X[0]} ${T[0]} ${X[0]} ${T[1]}`,
          style: "ink",
        },
        {
          tag: "path",
          d: `M ${X[3]} ${T[4]} Q ${X[3]} ${T[5]} ${0.9 * w} ${T[5]} L ${0.97 * w} ${T[5]}`,
          style: "ink",
        },
      ];
      for (let i = 0; i < 3; i++) {
        out.push({
          tag: "rect",
          x: X[i],
          y: top,
          width: X[i + 1] - X[i],
          height: bottom - top,
          style: "ink",
        });
      }
      // El aislante (la capa de en medio), rayado.
      out.push(...hatchRect(X[1], top, X[2] - X[1], bottom - top));
      out.push(
        ...X.map((x, i): SymbolPrimitive => ({
          tag: "circle",
          cx: x,
          cy: T[i + 1],
          r: 2.5,
          style: "solid",
        })),
      );
      out.push(...arrow({ x: 0.4 * w, y: 0.95 * h }, { x: 0.6 * w, y: 0.95 * h }));
      return out;
    },
    ports: [
      { x: WALL_X0, y: 0.5 },
      { x: WALL_X0 + 0.56, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: (() => {
      const { faces, temps } = compositeWall();
      return [
        { x: 0.065, y: temps[0], side: "above" as const },
        { x: faces[0], y: temps[1] - 0.05, side: "right" as const },
        { x: faces[1], y: temps[2] + 0.06, side: "left" as const },
        { x: faces[2], y: temps[3] - 0.05, side: "right" as const },
        { x: faces[3], y: temps[4] + 0.05, side: "left" as const },
        { x: 0.935, y: temps[5], side: "above" as const },
        ...LAYERS.map((_, i) => ({
          x: (faces[i] + faces[i + 1]) / 2,
          y: 0.08,
          side: "above" as const,
        })),
        { x: 0.6, y: 0.95, side: "right" as const },
      ];
    })(),
    defaultLabel: "T_{\\infty1}, T_1, T_2, T_3, T_4, T_{\\infty2}, k_1, k_2, k_3, \\dot{Q}",
    hideIconLabel: true,
  },
  {
    id: "heat.resistances",
    size: { width: 300, height: 90 },
    preview: { width: 46, height: 14 },
    draw: (w, h) => {
      const y = 0.66 * h;
      const xs = [0, 1, 2, 3, 4, 5].map((i) => (0.05 + 0.18 * i) * w);
      const out: SymbolPrimitive[] = [];
      for (let i = 0; i < 5; i++) {
        const [a, b] = [xs[i], xs[i + 1]];
        const z0 = a + (b - a) * 0.22;
        const z1 = b - (b - a) * 0.22;
        const pts: Pt[] = [
          { x: a, y },
          { x: z0, y },
        ];
        for (let j = 1; j < 12; j++)
          pts.push({ x: z0 + ((z1 - z0) * j) / 12, y: y + (j % 2 ? -6 : 6) });
        pts.push({ x: z1, y }, { x: b, y });
        out.push(path(pts));
      }
      out.push(
        ...xs.map((x): SymbolPrimitive => ({ tag: "circle", cx: x, cy: y, r: 3, style: "solid" })),
      );
      out.push(...arrow({ x: 0.42 * w, y: 0.12 * h }, { x: 0.58 * w, y: 0.12 * h }));
      return out;
    },
    ports: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 0.05 + 0.18 * i, y: 0.66 })),
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 0.05 + 0.18 * i, y: 0.66, side: "below" as const })),
      ...[0, 1, 2, 3, 4].map((i) => ({ x: 0.14 + 0.18 * i, y: 0.57, side: "above" as const })),
      { x: 0.58, y: 0.12, side: "right" as const },
    ],
    defaultLabel:
      "T_{\\infty1}, T_1, T_2, T_3, T_4, T_{\\infty2}, R_{conv1}, R_1, R_2, R_3, R_{conv2}, \\dot{Q}",
    hideIconLabel: true,
  },
  {
    id: "heat.fin",
    size: { width: 220, height: 160 },
    preview: { width: 34, height: 25 },
    draw: (w, h) => {
      const xb = 0.12 * w;
      const xt = 0.88 * w;
      const [f0, f1] = [0.22 * h, 0.3 * h];
      const o = { x: xb, y: 0.9 * h };
      const scale = 0.34 * h;
      const pts: Pt[] = [];
      for (let i = 0; i <= 60; i++) {
        const xi = i / 60;
        pts.push({ x: xb + xi * (xt - xb), y: o.y - finProfile(xi) * scale });
      }
      const conv: SymbolPrimitive[] = [];
      for (const f of [0.25, 0.5, 0.75]) {
        const x = xb + f * (xt - xb);
        conv.push(...arrow({ x, y: f0 - 2 }, { x, y: f0 - 16 }, 5));
        conv.push(...arrow({ x, y: f1 + 2 }, { x, y: f1 + 16 }, 5));
      }
      return [
        // θ/θ_b a lo largo de la aleta, primero; alineada con la aleta.
        path(pts),
        line(xb, 0.06 * h, xb, 0.46 * h),
        ...hatchLeft(xb, 0.06 * h, 0.46 * h, 8),
        { tag: "rect", x: xb, y: f0, width: xt - xb, height: f1 - f0, style: "ink" },
        ...conv,
        // Ejes de la gráfica.
        line(o.x, o.y, 0.96 * w - 6, o.y),
        arrowHead(0.96 * w, o.y, 0, 6),
        line(o.x, o.y, o.x, 0.5 * h + 6),
        arrowHead(o.x, 0.5 * h, -Math.PI / 2, 6),
        {
          tag: "text",
          x: 0.95 * w,
          y: o.y + 13,
          text: "x",
          size: 13,
          style: "fill",
          italic: true,
          canvasOnly: true,
        },
        line(xt, f1, xt, o.y, true),
        line(o.x - 3, o.y - scale, o.x + 3, o.y - scale),
      ];
    },
    ports: [{ x: 0.12, y: 0.26 }],
    labelAt: { x: 0.12, y: 0 },
    labelSlots: [
      { x: 0.12, y: 0.06, side: "above" },
      { x: 0.31, y: 0.1, side: "right" },
      { x: 0.69, y: 0.1, side: "left" },
      { x: 0.12, y: 0.5, side: "right" },
      { x: 0.88, y: 0.9, side: "below" },
      { x: 0.12, y: 0.56, side: "left" },
    ],
    defaultLabel: "T_b, h, T_\\infty, \\theta/\\theta_b, L, 1",
    hideIconLabel: true,
  },
  {
    id: "heat.insulatedPipe",
    size: { width: 150, height: 150 },
    preview: { width: 25, height: 25 },
    draw: (w) => {
      const c = { x: w / 2, y: w / 2 };
      const [r1, r2, r3] = [0.17 * w, 0.23 * w, 0.42 * w];
      const ring: SymbolPrimitive[] = [];
      // Pared del tubo, rayada: trazos cortos a 45° entre r1 y r2.
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * 2 * Math.PI;
        const p = { x: c.x + r1 * Math.cos(a), y: c.y + r1 * Math.sin(a) };
        const b = a + 0.22;
        ring.push({
          tag: "line",
          x1: p.x,
          y1: p.y,
          x2: c.x + r2 * Math.cos(b),
          y2: c.y + r2 * Math.sin(b),
          style: "hatch",
        });
      }
      const radius = (r: number, deg: number) => {
        const a = (deg * Math.PI) / 180;
        return arrow(c, { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }, 5);
      };
      return [
        { tag: "circle", cx: c.x, cy: c.y, r: r1, style: "ink" },
        { tag: "circle", cx: c.x, cy: c.y, r: r2, style: "ink" },
        { tag: "circle", cx: c.x, cy: c.y, r: r3, style: "ink" },
        ...ring,
        ...radius(r1, 180),
        ...radius(r2, 235),
        ...radius(r3, 325),
      ];
    },
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.415, y: 0.5, side: "below" },
      {
        x: 0.5 + 0.27 * Math.cos((235 * Math.PI) / 180),
        y: 0.5 + 0.27 * Math.sin((235 * Math.PI) / 180),
        side: "above",
      },
      {
        x: 0.5 + 0.3 * Math.cos((325 * Math.PI) / 180),
        y: 0.5 + 0.3 * Math.sin((325 * Math.PI) / 180),
        side: "above",
      },
      { x: 0.53, y: 0.52, side: "right" },
      { x: 0.86, y: 0.86, side: "right" },
    ],
    defaultLabel: "r_1, r_2, r_3, T_i, T_\\infty",
    hideIconLabel: true,
  },
  {
    id: "heat.convection",
    size: { width: 200, height: 130 },
    preview: { width: 31, height: 20 },
    draw: (w, h) => {
      const ys = 0.78 * h;
      const x0 = 0.12 * w;
      const delta = 0.5 * h;
      const uInf = 0.42 * w;
      const etas = [0.15, 0.35, 0.55, 0.75, 1, 1.3];
      const tips: Pt[] = [];
      for (let i = 0; i <= 40; i++) {
        const eta = (i / 40) * 1.3;
        tips.push({ x: x0 + boundaryLayer(eta) * uInf, y: ys - eta * delta });
      }
      return [
        // El perfil de velocidad, primero.
        path([{ x: x0, y: ys }, ...tips]),
        ...etas.flatMap((eta) =>
          arrow(
            { x: x0, y: ys - eta * delta },
            { x: x0 + boundaryLayer(eta) * uInf, y: ys - eta * delta },
            5,
          ),
        ),
        line(x0, ys, x0, ys - 1.35 * delta),
        line(x0, ys - delta, 0.96 * w, ys - delta, true),
        line(0.04 * w, ys, 0.96 * w, ys),
        ...hatchBelow(0.04 * w, 0.96 * w, ys, 8),
        ...arrow({ x: 0.78 * w, y: ys - 2 }, { x: 0.78 * w, y: ys - 0.38 * delta }),
      ];
    },
    ports: [{ x: 0.5, y: 0.78 }],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.54, y: 0.13, side: "right" },
      { x: 0.96, y: 0.18, side: "above" },
      { x: 0.96, y: 0.78, side: "right" },
      { x: 0.78, y: 0.59, side: "above" },
      { x: 0.96, y: 0.28, side: "right" },
    ],
    defaultLabel: "u_\\infty, T_\\infty, T_s, \\dot{q}_{conv}, \\delta",
    hideIconLabel: true,
  },
  {
    id: "heat.radiation",
    size: { width: 160, height: 120 },
    preview: { width: 27, height: 20 },
    draw: (w, h) => {
      const ys = 0.78 * h;
      const length = 0.55 * h;
      return [
        line(0.06 * w, ys, 0.94 * w, ys),
        ...hatchBelow(0.06 * w, 0.94 * w, ys, 8),
        ...[-120, -90, -60].flatMap((deg) =>
          wavyArrow({ x: 0.5 * w, y: ys - 2 }, (deg * Math.PI) / 180, length),
        ),
      ];
    },
    ports: [{ x: 0.5, y: 0.78 }],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.5, y: 0.14, side: "above" },
      { x: 0.94, y: 0.78, side: "right" },
      { x: 0.06, y: 0.78, side: "left" },
    ],
    defaultLabel: "\\dot{q}_{rad}, \\varepsilon, T_s",
    hideIconLabel: true,
  },
];

/** Orden de las figuras de calor, al final de Térmica y fluidos. */
export const HEAT_ITEMS: string[] = [
  "heat.compositeWall",
  "heat.resistances",
  "heat.fin",
  "heat.insulatedPipe",
  "heat.convection",
  "heat.radiation",
];
