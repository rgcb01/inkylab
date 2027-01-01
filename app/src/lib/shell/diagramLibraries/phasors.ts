/**
 * Fasores y potencia (ADR-0104): las figuras de corriente alterna de los
 * libros de circuitos (Hayt, Alexander–Sadiku, Boylestad), solo dibujo.
 * Van al final de la galería Eléctrica (ADR-0099).
 *
 * Los ángulos son los de verdad en la figura: la corriente atrasada φ
 * respecto al voltaje, el triángulo de potencias recto, los fasores
 * trifásicos del mismo largo y a 120°, y las ramas de la estrella a 120°.
 * Es trazo: ningún valor se calcula para el lector.
 */
import { arrowHead, type SymbolDef, type SymbolPrimitive } from "./primitives";

type Pt = { x: number; y: number };

const deg = (d: number) => (d * Math.PI) / 180;

/** Flecha de `a` a `b`: el trazo acaba donde empieza la punta. */
function arrow(a: Pt, b: Pt, size = 7): SymbolPrimitive[] {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  return [
    {
      tag: "line",
      x1: a.x,
      y1: a.y,
      x2: b.x - (size - 1) * Math.cos(angle),
      y2: b.y - (size - 1) * Math.sin(angle),
      style: "ink",
    },
    arrowHead(b.x, b.y, angle, size),
  ];
}

/** Punto a distancia `r` y ángulo `a` (grados, contra las manecillas,
    como en el plano complejo: y de la hoja hacia abajo). */
export function polar(o: Pt, r: number, a: number): Pt {
  return { x: o.x + r * Math.cos(deg(a)), y: o.y - r * Math.sin(deg(a)) };
}

/** Arco de ángulo entre `a0` y `a1` grados alrededor de `o`. */
function arc(o: Pt, r: number, a0: number, a1: number): SymbolPrimitive {
  const p0 = polar(o, r, a0);
  const p1 = polar(o, r, a1);
  // En la hoja, contra las manecillas es barrido 0.
  return {
    tag: "path",
    d: `M ${p0.x} ${p0.y} A ${r} ${r} 0 0 ${a1 > a0 ? 0 : 1} ${p1.x} ${p1.y}`,
    style: "ink",
  };
}

/** Zigzag de una impedancia de `a` a `b`, con tramos rectos en los
    extremos. */
function zigzag(a: Pt, b: Pt, amp = 4.5, peaks = 6): SymbolPrimitive {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const lead = len * 0.25;
  const body = len - 2 * lead;
  const pts: string[] = [`M ${a.x} ${a.y}`];
  const at = (t: number, off: number) => `L ${a.x + ux * t - uy * off} ${a.y + uy * t + ux * off}`;
  pts.push(at(lead, 0));
  for (let i = 0; i < peaks; i++) {
    pts.push(at(lead + (body * (i + 0.5)) / peaks, i % 2 ? -amp : amp));
  }
  pts.push(at(lead + body, 0));
  pts.push(`L ${b.x} ${b.y}`);
  return { tag: "path", d: pts.join(" "), style: "ink" };
}

const dot = (p: Pt, r = 2.5): SymbolPrimitive => ({
  tag: "circle",
  cx: p.x,
  cy: p.y,
  r,
  style: "fill",
});

/** El atraso de la corriente en el diagrama fasorial (grados). */
export const LAG = 30;
/** El ángulo del triángulo de potencias (grados). */
export const POWER_ANGLE = 35;

/** Triángulo rectángulo de P (o R), Q (o X) y S (o Z). */
function rightTriangle(w: number, h: number): SymbolPrimitive[] {
  const o = { x: w * 0.08, y: h * 0.85 };
  const base = w * 0.8;
  const top = { x: o.x + base, y: o.y - base * Math.tan(deg(POWER_ANGLE)) };
  const corner = { x: o.x + base, y: o.y };
  const m = 7;
  return [
    ...arrow(o, corner),
    ...arrow(corner, top),
    ...arrow(o, top),
    // Marca del ángulo recto.
    {
      tag: "path",
      d: `M ${corner.x - m} ${corner.y} L ${corner.x - m} ${corner.y - m} L ${corner.x} ${corner.y - m}`,
      style: "ink",
    },
    arc(o, base * 0.22, 0, POWER_ANGLE),
  ];
}

export const PHASORS_SYMBOLS: SymbolDef[] = [
  {
    id: "phasors.diagram",
    size: { width: 140, height: 110 },
    preview: { width: 32, height: 25 },
    draw: (w, h) => {
      const o = { x: w * 0.12, y: h * 0.42 };
      const V = polar(o, w * 0.78, 0);
      const I = polar(o, w * 0.5, -LAG);
      return [
        // Eje de referencia (real), punteado.
        { tag: "line", x1: o.x - 8, y1: o.y, x2: w, y2: o.y, style: "dash" },
        ...arrow(o, V, 8),
        ...arrow(o, I, 8),
        arc(o, w * 0.2, -LAG, 0),
      ];
    },
    ports: [
      { x: 0.12, y: 0.42 },
      { x: 1, y: 0.42 },
    ],
    labelAt: { x: 1, y: 0.42 },
    labelSlots: [
      { x: 0.9, y: 0.25 },
      { x: 0.6, y: 0.95 },
      { x: 0.42, y: 0.58 },
    ],
    defaultLabel: "V, I, \\varphi",
    hideIconLabel: true,
  },
  {
    id: "phasors.powerTriangle",
    size: { width: 150, height: 110 },
    preview: { width: 34, height: 25 },
    draw: rightTriangle,
    ports: [
      { x: 0.08, y: 0.85 },
      { x: 0.88, y: 0.85 },
    ],
    labelAt: { x: 0.5, y: 1 },
    labelSlots: [
      { x: 0.48, y: 1 },
      { x: 1, y: 0.55 },
      { x: 0.35, y: 0.3 },
      { x: 0.3, y: 0.62 },
    ],
    defaultLabel: "P, Q, S, \\varphi",
    hideIconLabel: true,
  },
  {
    id: "phasors.impedanceTriangle",
    size: { width: 150, height: 110 },
    preview: { width: 34, height: 25 },
    draw: rightTriangle,
    ports: [
      { x: 0.08, y: 0.85 },
      { x: 0.88, y: 0.85 },
    ],
    labelAt: { x: 0.5, y: 1 },
    labelSlots: [
      { x: 0.48, y: 1 },
      { x: 1, y: 0.55 },
      { x: 0.35, y: 0.3 },
      { x: 0.3, y: 0.62 },
    ],
    defaultLabel: "R, X_L, Z, \\theta",
    hideIconLabel: true,
  },
  {
    id: "phasors.threePhase",
    size: { width: 130, height: 130 },
    preview: { width: 28, height: 28 },
    draw: (w, h) => {
      const o = { x: w / 2, y: h / 2 };
      const r = Math.min(w, h) * 0.4;
      // Secuencia abc: Va a 0°, Vb a −120° y Vc a +120°.
      return [
        ...arrow(o, polar(o, r, 0), 8),
        ...arrow(o, polar(o, r, -120), 8),
        ...arrow(o, polar(o, r, 120), 8),
        arc(o, r * 0.3, 0, 120),
      ];
    },
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 1, y: 0.5 },
    labelSlots: [
      { x: 1, y: 0.5 },
      { x: 0.3, y: 1 },
      { x: 0.3, y: 0 },
      { x: 0.66, y: 0.38 },
    ],
    defaultLabel: "V_a, V_b, V_c, 120°",
    hideIconLabel: true,
  },
  {
    id: "phasors.wye",
    size: { width: 120, height: 120 },
    preview: { width: 26, height: 26 },
    draw: (w, h) => {
      const n = { x: w / 2, y: h * 0.56 };
      const r = Math.min(w, h) * 0.42;
      // Tres ramas a 120°: a arriba, b abajo a la derecha, c abajo a la
      // izquierda.
      const ends = [90, -30, 210].map((a) => polar(n, r, a));
      return [...ends.map((e) => zigzag(n, e)), ...ends.map((e) => dot(e)), dot(n)];
    },
    ports: [
      { x: 0.5, y: 0.56 - 0.42 },
      { x: 0.5 + 0.42 * Math.cos(deg(-30)), y: 0.56 + 0.42 * 0.5 },
      { x: 0.5 - 0.42 * Math.cos(deg(-30)), y: 0.56 + 0.42 * 0.5 },
      { x: 0.5, y: 0.56 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.5, y: 0 },
      { x: 1, y: 0.8 },
      { x: 0, y: 0.8 },
      { x: 0.62, y: 0.6 },
    ],
    defaultLabel: "a, b, c, n",
    hideIconLabel: true,
  },
  {
    id: "phasors.delta",
    size: { width: 130, height: 115 },
    preview: { width: 28, height: 25 },
    draw: (w, h) => {
      const side = Math.min(w * 0.8, (h * 0.85) / Math.sin(deg(60)));
      const a = { x: w / 2, y: h * 0.08 };
      const b = { x: w / 2 + side / 2, y: a.y + side * Math.sin(deg(60)) };
      const c = { x: w / 2 - side / 2, y: b.y };
      return [zigzag(a, b), zigzag(b, c), zigzag(c, a), dot(a), dot(b), dot(c)];
    },
    ports: [
      { x: 0.5, y: 0.08 },
      { x: 0.9, y: 0.93 },
      { x: 0.1, y: 0.93 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.5, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
    defaultLabel: "a, b, c",
    hideIconLabel: true,
  },
];

/** Orden de los fasores, al final de la galería Eléctrica. */
export const PHASORS_ITEMS: string[] = [
  "phasors.diagram",
  "phasors.powerTriangle",
  "phasors.impedanceTriangle",
  "phasors.threePhase",
  "phasors.wye",
  "phasors.delta",
];
