/**
 * Biblioteca Control (ADR-0016): diagramas de bloques de libro de
 * control (Ogata, Nise, Dorf), solo dibujo. La señal entra por la
 * izquierda y sale por la derecha en el marco natural.
 *
 * ADR-0098: función de transferencia escrita como fracción, controlador,
 * planta, sensor, PID, derivador, retardo, saturación, zona muerta,
 * muestreador, retenedor de orden cero y sumador con dos signos +.
 */
import type { LinePreset, SymbolDef, SymbolPrimitive } from "./primitives";

const BLOCK_PORTS = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
  { x: 0.5, y: 0 },
  { x: 0.5, y: 1 },
];

const block = (
  id: string,
  label: string,
  opts: { width?: number; height?: number; hideIconLabel?: boolean } = {},
): SymbolDef => ({
  id,
  size: { width: opts.width ?? 80, height: opts.height ?? 48 },
  preview: { width: 44, height: 28 },
  draw: (w, h) => [{ tag: "rect", x: 0, y: 0, width: w, height: h, style: "solid" }],
  ports: BLOCK_PORTS,
  labelAt: { x: 0.5, y: 0.5 },
  labelInside: true,
  defaultLabel: label,
  ...(opts.hideIconLabel ? { hideIconLabel: true } : {}),
});

/** Bloque no lineal: la característica entrada-salida dibujada adentro
    sobre unos ejes finos (Ogata, cap. de no linealidades). */
function nonlinear(id: string, curve: (w: number, h: number) => string): SymbolDef {
  return {
    id,
    size: { width: 60, height: 48 },
    preview: { width: 36, height: 28 },
    draw: (w, h) => [
      { tag: "rect", x: 0, y: 0, width: w, height: h, style: "solid" },
      { tag: "line", x1: w * 0.15, y1: h / 2, x2: w * 0.85, y2: h / 2, style: "hatch" },
      { tag: "line", x1: w / 2, y1: h * 0.15, x2: w / 2, y2: h * 0.85, style: "hatch" },
      { tag: "path", d: curve(w, h), style: "ink" },
    ],
    ports: BLOCK_PORTS,
    labelAt: { x: 0.5, y: 0 },
  };
}

/** Sumador: círculo con cruz; + junto a la entrada izquierda y, junto a
    la de abajo, − (realimentación negativa) o + (positiva). */
function sumDraw(w: number, h: number, bottomPlus: boolean): SymbolPrimitive[] {
  const cx = w / 2;
  const cy = h / 2;
  const r = 14;
  const d = r * Math.SQRT1_2;
  const s = 3.5;
  const plus = { x: cx - r - 6, y: cy - 9 };
  const bottom = { x: cx - 9, y: cy + r + 6 };
  const out: SymbolPrimitive[] = [
    { tag: "circle", cx, cy, r, style: "solid" },
    { tag: "line", x1: cx - d, y1: cy - d, x2: cx + d, y2: cy + d, style: "ink" },
    { tag: "line", x1: cx - d, y1: cy + d, x2: cx + d, y2: cy - d, style: "ink" },
    { tag: "line", x1: plus.x - s, y1: plus.y, x2: plus.x + s, y2: plus.y, style: "ink" },
    { tag: "line", x1: plus.x, y1: plus.y - s, x2: plus.x, y2: plus.y + s, style: "ink" },
    { tag: "line", x1: bottom.x - s, y1: bottom.y, x2: bottom.x + s, y2: bottom.y, style: "ink" },
  ];
  if (bottomPlus)
    out.push({
      tag: "line",
      x1: bottom.x,
      y1: bottom.y - s,
      x2: bottom.x,
      y2: bottom.y + s,
      style: "ink",
    });
  return out;
}

// Entradas y salida del sumador en el contorno del círculo (radio 14 en 44).
const SUM_PORTS = [
  { x: 8 / 44, y: 0.5 },
  { x: 36 / 44, y: 0.5 },
  { x: 0.5, y: 8 / 44 },
  { x: 0.5, y: 36 / 44 },
];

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
    // Voltear o girar lo adapta a otras disposiciones.
    draw: (w, h) => sumDraw(w, h, false),
    ports: SUM_PORTS,
    labelAt: { x: 1, y: 0 },
  },
  {
    id: "control.sumPositive",
    size: { width: 44, height: 44 },
    preview: { width: 30, height: 30 },
    draw: (w, h) => sumDraw(w, h, true),
    ports: SUM_PORTS,
    labelAt: { x: 1, y: 0 },
  },
  // La fracción va como fórmula ($…$, ADR-0033).
  block("control.transferFunction", "$\\dfrac{K}{s(s+a)}$", { height: 60, hideIconLabel: true }),
  block("control.controller", "G_c(s)", { hideIconLabel: true }),
  block("control.plant", "G_p(s)", { hideIconLabel: true }),
  block("control.sensor", "H(s)", { hideIconLabel: true }),
  block("control.pid", "$K_p+\\dfrac{K_i}{s}+K_d s$", {
    width: 130,
    height: 60,
    hideIconLabel: true,
  }),
  block("control.derivative", "s"),
  block("control.delay", "$e^{-sT}$", { hideIconLabel: true }),
  block("control.zoh", "$\\mathrm{ZOH}$"),
  // Saturación: pendiente en el medio, plana en los extremos.
  nonlinear(
    "control.saturation",
    (w, h) =>
      `M ${w * 0.18} ${h * 0.72} L ${w * 0.38} ${h * 0.72} L ${w * 0.62} ${h * 0.28} L ${w * 0.82} ${h * 0.28}`,
  ),
  // Zona muerta: plana alrededor del cero, pendiente afuera.
  nonlinear(
    "control.deadZone",
    (w, h) =>
      `M ${w * 0.18} ${h * 0.8} L ${w * 0.38} ${h / 2} L ${w * 0.62} ${h / 2} L ${w * 0.82} ${h * 0.2}`,
  ),
  {
    // Muestreador: el interruptor que cierra cada T (control digital).
    id: "control.sampler",
    size: { width: 60, height: 30 },
    draw: (w, h) => {
      const a = w * 0.3;
      const b = w * 0.7;
      const y = h * 0.6;
      return [
        { tag: "line", x1: 0, y1: y, x2: a, y2: y, style: "ink" },
        { tag: "line", x1: b, y1: y, x2: w, y2: y, style: "ink" },
        { tag: "line", x1: a, y1: y, x2: b - 2, y2: h * 0.1, style: "ink" },
        { tag: "circle", cx: b, cy: y, r: 2, style: "fill" },
      ];
    },
    ports: [
      { x: 0, y: 0.6 },
      { x: 1, y: 0.6 },
    ],
    labelAt: { x: 0.5, y: 1 },
    defaultLabel: "T",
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
  "control.sumPositive",
  "control.transferFunction",
  "control.controller",
  "control.plant",
  "control.sensor",
  "control.pid",
  "control.derivative",
  "control.delay",
  "control.saturation",
  "control.deadZone",
  "control.sampler",
  "control.zoh",
  "control.branch",
  "control.signal",
];
