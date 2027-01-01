/**
 * Señales y respuesta (ADR-0106): las gráficas a mano de los libros de
 * señales, control, circuitos y vibraciones (Ogata, Oppenheim, Nise),
 * solo dibujo. Van al final de la galería Control (ADR-0099).
 *
 * Cada figura trae sus ejes. Las curvas salen de su fórmula, no a ojo:
 * - la respuesta subamortiguada es la de un sistema de segundo orden con
 *   ζ = 0.3, y su sobrepaso marcado es el de la fórmula;
 * - el decaimiento pasa por 1/e en t = τ, y su tangente en 0 corta el
 *   eje en τ;
 * - en Bode, la curva real pasa 3 dB abajo de las asíntotas en ω_c.
 *
 * Es trazo: ningún valor se le muestra al lector como resultado.
 */
import { arrowHead, type SymbolDef, type SymbolPrimitive } from "./primitives";

type Pt = { x: number; y: number };

/** Amortiguamiento de la respuesta subamortiguada. */
export const ZETA = 0.3;
/** Sobrepaso máximo de ese sistema: e^(−ζπ/√(1−ζ²)). */
export const OVERSHOOT = Math.exp((-ZETA * Math.PI) / Math.sqrt(1 - ZETA * ZETA));

const line = (x1: number, y1: number, x2: number, y2: number, dash = false): SymbolPrimitive => ({
  tag: "line",
  x1,
  y1,
  x2,
  y2,
  style: dash ? "dash" : "ink",
});

const letter = (x: number, y: number, text: string): SymbolPrimitive => ({
  tag: "text",
  x,
  y,
  text,
  size: 13,
  style: "fill",
  italic: true,
  canvasOnly: true,
});

/** Ejes: horizontal (t, o el que se diga) y vertical, con punta. */
function axes(o: Pt, w: number, top: number, bottom: number, xName = "t"): SymbolPrimitive[] {
  return [
    line(o.x, o.y, w - 6, o.y),
    arrowHead(w, o.y, 0, 6),
    line(o.x, bottom, o.x, top + 6),
    arrowHead(o.x, top, -Math.PI / 2, 6),
    letter(w - 4, o.y + 13, xName),
  ];
}

/** Una curva por puntos. */
function curve(points: Pt[]): SymbolPrimitive {
  return {
    tag: "path",
    d: points.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" "),
    style: "ink",
  };
}

const SIZE = { width: 160, height: 100 };
const PREVIEW = { width: 38, height: 24 };
/** Origen de las señales que empiezan en t = 0. */
const origin = (w: number, h: number) => ({ x: w * 0.1, y: h * 0.82 });

/** Respuesta al escalón de segundo orden (ζ = 0.3), normalizada: t en
    múltiplos de 1/ω_n. */
export function secondOrder(t: number): number {
  const wd = Math.sqrt(1 - ZETA * ZETA);
  const phi = Math.acos(ZETA);
  return 1 - (Math.exp(-ZETA * t) / wd) * Math.sin(wd * t + phi);
}

/** Geometría de la respuesta subamortiguada en la hoja. */
export function stepResponse(w: number, h: number) {
  const o = origin(w, h);
  const tMax = 16;
  const sx = (w * 0.82) / tMax;
  const final = h * 0.42; // alto del valor final sobre el eje
  const at = (t: number) => ({ x: o.x + t * sx, y: o.y - secondOrder(t) * final });
  const tp = Math.PI / Math.sqrt(1 - ZETA * ZETA);
  // Tiempo de asentamiento al 2 %: 4/(ζω_n).
  const ts = 4 / ZETA;
  return { o, sx, final, at, tp, ts, tMax };
}

/** Decaimiento exponencial x = e^(−t/τ), con τ en la hoja. */
export function decay(w: number, h: number) {
  const o = origin(w, h);
  const tau = w * 0.2;
  const amp = h * 0.62;
  const at = (x: number) => ({ x: o.x + x, y: o.y - amp * Math.exp(-x / tau) });
  return { o, tau, amp, at };
}

/** Bode de magnitud de un polo simple: asíntotas y curva real, con ω en
    décadas. */
export function bode(w: number, h: number) {
  const o = { x: w * 0.1, y: h * 0.86 };
  const decades = 3;
  const dx = (w * 0.82) / decades;
  const corner = 1; // ω_c a una década del origen
  const flat = h * 0.22; // 0 dB
  const dbScale = (h * 0.55) / 40; // 40 dB de alto
  const x = (dec: number) => o.x + dec * dx;
  const y = (db: number) => flat - db * dbScale;
  const real = (dec: number) => -10 * Math.log10(1 + Math.pow(10, 2 * (dec - corner)));
  return { o, x, y, real, corner, decades, dbScale };
}

export const SIGNALS_SYMBOLS: SymbolDef[] = [
  {
    id: "signals.step",
    size: SIZE,
    preview: PREVIEW,
    draw: (w, h) => {
      const o = origin(w, h);
      const top = o.y - h * 0.45;
      return [
        ...axes(o, w, 4, h),
        line(o.x - w * 0.06, o.y, o.x, o.y),
        line(o.x, top, w * 0.85, top),
        { tag: "circle", cx: o.x, cy: top, r: 2.5, style: "fill" },
      ];
    },
    ports: [{ x: 0.1, y: 0.82 }],
    labelAt: { x: 0.1, y: 0 },
    labelSlots: [{ x: 0.1, y: 0.04, side: "right" }],
    defaultLabel: "u(t)",
  },
  {
    id: "signals.impulse",
    size: SIZE,
    preview: PREVIEW,
    draw: (w, h) => {
      const o = origin(w, h);
      const x = o.x + w * 0.25;
      return [
        ...axes(o, w, 4, h),
        line(x, o.y, x, o.y - h * 0.5 + 7),
        arrowHead(x, o.y - h * 0.5, -Math.PI / 2, 7),
      ];
    },
    ports: [{ x: 0.1, y: 0.82 }],
    labelAt: { x: 0.35, y: 0.32 },
    labelSlots: [
      { x: 0.1, y: 0.04, side: "right" },
      { x: 0.35, y: 0.32, side: "right" },
    ],
    defaultLabel: "x(t), \\delta(t − t_0)",
    hideIconLabel: true,
  },
  {
    id: "signals.ramp",
    size: SIZE,
    preview: PREVIEW,
    draw: (w, h) => {
      const o = origin(w, h);
      return [
        ...axes(o, w, 4, h),
        line(o.x - w * 0.06, o.y, o.x, o.y),
        line(o.x, o.y, w * 0.8, o.y - h * 0.62),
      ];
    },
    ports: [{ x: 0.1, y: 0.82 }],
    labelAt: { x: 0.1, y: 0 },
    labelSlots: [{ x: 0.1, y: 0.04, side: "right" }],
    defaultLabel: "r(t)",
  },
  {
    id: "signals.sine",
    size: SIZE,
    preview: PREVIEW,
    draw: (w, h) => {
      const o = { x: w * 0.08, y: h * 0.5 };
      const period = w * 0.36;
      const amp = h * 0.3;
      const pts: Pt[] = [];
      for (let i = 0; i <= 80; i++) {
        const x = (i / 80) * w * 0.82;
        pts.push({ x: o.x + x, y: o.y - amp * Math.sin((2 * Math.PI * x) / period) });
      }
      // El periodo T, acotado entre dos crestas, arriba.
      const p1 = o.x + period / 4;
      const p2 = p1 + period;
      const yT = o.y - amp - 8;
      return [
        ...axes(o, w, 4, h - 4),
        curve(pts),
        line(p1, o.y - amp, p1, yT - 4, true),
        line(p2, o.y - amp, p2, yT - 4, true),
        line(p1 + 5, yT, p2 - 5, yT),
        arrowHead(p1, yT, Math.PI, 5),
        arrowHead(p2, yT, 0, 5),
      ];
    },
    ports: [{ x: 0.08, y: 0.5 }],
    labelAt: { x: 0.08, y: 0 },
    labelSlots: [
      { x: 0.08, y: 0.06, side: "left" },
      { x: 0.51, y: 0.12, side: "above" },
    ],
    defaultLabel: "v(t), T",
    hideIconLabel: true,
  },
  {
    id: "signals.square",
    size: SIZE,
    preview: PREVIEW,
    draw: (w, h) => {
      const o = { x: w * 0.08, y: h * 0.5 };
      const half = w * 0.14;
      const amp = h * 0.3;
      const pts: Pt[] = [{ x: o.x, y: o.y - amp }];
      let x = o.x;
      let up = true;
      while (x + half <= w * 0.9 + 1e-9) {
        x += half;
        pts.push({ x, y: o.y + (up ? -amp : amp) });
        up = !up;
        pts.push({ x, y: o.y + (up ? -amp : amp) });
      }
      return [...axes(o, w, 4, h - 4), curve(pts)];
    },
    ports: [{ x: 0.08, y: 0.5 }],
    labelAt: { x: 0.08, y: 0 },
    labelSlots: [{ x: 0.08, y: 0.06, side: "left" }],
    defaultLabel: "v(t)",
  },
  {
    id: "signals.triangle",
    size: SIZE,
    preview: PREVIEW,
    draw: (w, h) => {
      const o = { x: w * 0.08, y: h * 0.5 };
      const quarter = w * 0.07;
      const amp = h * 0.3;
      const pts: Pt[] = [];
      const levels = [0, -1, 0, 1];
      for (let i = 0; o.x + i * quarter <= w * 0.9 + 1e-9; i++) {
        pts.push({ x: o.x + i * quarter, y: o.y + levels[i % 4] * amp });
      }
      return [...axes(o, w, 4, h - 4), curve(pts)];
    },
    ports: [{ x: 0.08, y: 0.5 }],
    labelAt: { x: 0.08, y: 0 },
    labelSlots: [{ x: 0.08, y: 0.06, side: "left" }],
    defaultLabel: "v(t)",
  },
  {
    id: "signals.decay",
    size: SIZE,
    preview: PREVIEW,
    draw: (w, h) => {
      const { o, tau, amp, at } = decay(w, h);
      const pts: Pt[] = [];
      for (let i = 0; i <= 60; i++) pts.push(at((i / 60) * w * 0.82));
      const mark = at(tau);
      return [
        ...axes(o, w, 4, h),
        curve(pts),
        // Tangente en 0: corta el eje en τ.
        line(o.x, o.y - amp, o.x + tau, o.y, true),
        // 1/e del valor inicial, en t = τ.
        line(o.x, mark.y, mark.x, mark.y, true),
        line(mark.x, mark.y, mark.x, o.y, true),
        { tag: "circle", cx: mark.x, cy: mark.y, r: 2.5, style: "fill" },
      ];
    },
    ports: [{ x: 0.1, y: 0.82 }],
    labelAt: { x: 0.1, y: 0 },
    labelSlots: [
      { x: 0.1, y: 0.04, side: "right" },
      { x: 0.3, y: 0.82, side: "below" },
      { x: 0.1, y: 0.53, side: "left" },
    ],
    defaultLabel: "x(t), \\tau, 0.368",
    hideIconLabel: true,
  },
  {
    id: "signals.stepResponse",
    size: { width: 180, height: 120 },
    preview: PREVIEW,
    draw: (w, h) => {
      const { o, sx, final, at, tp, ts, tMax } = stepResponse(w, h);
      const pts: Pt[] = [];
      for (let i = 0; i <= 160; i++) pts.push(at((i / 160) * tMax));
      const yFinal = o.y - final;
      const peak = at(tp);
      const band = final * 0.02;
      const end = o.x + tMax * sx;
      return [
        ...axes(o, w, 4, h),
        curve(pts),
        // Valor final y banda del 2 %.
        line(o.x, yFinal, end, yFinal, true),
        line(o.x + ts * sx, yFinal - band, end, yFinal - band, true),
        line(o.x + ts * sx, yFinal + band, end, yFinal + band, true),
        // Sobrepaso en t_p y asentamiento en t_s.
        line(peak.x, peak.y, peak.x, o.y, true),
        line(o.x, peak.y, peak.x, peak.y, true),
        line(o.x + ts * sx, yFinal, o.x + ts * sx, o.y, true),
        { tag: "circle", cx: peak.x, cy: peak.y, r: 2.5, style: "fill" },
      ];
    },
    ports: [{ x: 0.1, y: 0.82 }],
    labelAt: { x: 0.1, y: 0 },
    labelSlots: [
      { x: 0.1, y: 0.04, side: "right" },
      { x: 0.1, y: 0.26, side: "left" },
      { x: 0.24, y: 0.82, side: "below" },
      { x: 0.79, y: 0.82, side: "below" },
    ],
    defaultLabel: "c(t), M_p, t_p, t_s",
    hideIconLabel: true,
  },
  {
    id: "signals.bode",
    size: { width: 180, height: 110 },
    preview: PREVIEW,
    draw: (w, h) => {
      const { o, x, y, real, corner, decades } = bode(w, h);
      const pts: Pt[] = [];
      for (let i = 0; i <= 90; i++) {
        const dec = (i / 90) * decades;
        pts.push({ x: x(dec), y: y(real(dec)) });
      }
      const ticks: SymbolPrimitive[] = [];
      for (let d = 1; d <= decades; d++) ticks.push(line(x(d), o.y - 3, x(d), o.y + 3));
      return [
        ...axes({ x: o.x, y: o.y }, w, 4, h, "\u03c9"),
        ...ticks,
        // Asíntotas: 0 dB hasta ω_c y −20 dB/década después.
        line(x(0), y(0), x(corner), y(0), true),
        line(x(corner), y(0), x(decades), y(-20 * (decades - corner)), true),
        line(x(corner), y(0), x(corner), o.y, true),
        curve(pts),
      ];
    },
    ports: [{ x: 0.1, y: 0.86 }],
    labelAt: { x: 0.1, y: 0 },
    labelSlots: [
      { x: 0.1, y: 0.04, side: "right" },
      { x: 0.37, y: 0.86, side: "below" },
      { x: 0.72, y: 0.45, side: "right" },
    ],
    defaultLabel: "|G| (dB), \\omega_c, −20 dB/déc",
    hideIconLabel: true,
  },
];

/** Orden de las señales, al final de la galería Control. */
export const SIGNALS_ITEMS: string[] = [
  "signals.step",
  "signals.impulse",
  "signals.ramp",
  "signals.sine",
  "signals.square",
  "signals.triangle",
  "signals.decay",
  "signals.stepResponse",
  "signals.bode",
];
