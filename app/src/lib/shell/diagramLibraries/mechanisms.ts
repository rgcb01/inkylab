/**
 * Máquinas y mecanismos (ADR-0102): figuras de libro de dinámica y de
 * diseño de máquinas (Beer–Johnston, Hibbeler, Norton), solo dibujo. Van
 * al final de la galería Dinámica de la cinta (la pestaña Diagrama no
 * tiene ancho para otra, ADR-0099).
 *
 * La geometría es la de un mecanismo de verdad, no a ojo: la biela mide
 * lo mismo en cualquier posición, el cuatro barras cierra (el punto B
 * está a la distancia del acoplador y del balancín), la banda es tangente
 * a las dos poleas y los engranes se tocan en sus círculos primitivos.
 * Es trazo, no un resultado: nada se calcula para el lector.
 */
import { arrowHead, hatchBelow, type SymbolDef, type SymbolPrimitive } from "./primitives";

type Pt = { x: number; y: number };

const SIDES = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
  { x: 0.5, y: 0 },
  { x: 0.5, y: 1 },
];

/** Articulación: un círculo chico sobre los eslabones. */
const pin = (p: Pt, r = 3.5): SymbolPrimitive => ({
  tag: "circle",
  cx: p.x,
  cy: p.y,
  r,
  style: "solid",
});

const link = (a: Pt, b: Pt): SymbolPrimitive => ({
  tag: "line",
  x1: a.x,
  y1: a.y,
  x2: b.x,
  y2: b.y,
  style: "ink",
});

/** Apoyo fijo de un eslabón: triángulo bajo la articulación y suelo
    rayado. */
function groundPivot(p: Pt): SymbolPrimitive[] {
  const base = p.y + 12;
  return [
    {
      tag: "polygon",
      points: [
        { x: p.x, y: p.y },
        { x: p.x + 8, y: base },
        { x: p.x - 8, y: base },
      ],
      style: "solid",
    },
    { tag: "line", x1: p.x - 12, y1: base, x2: p.x + 12, y2: base, style: "ink" },
    ...hatchBelow(p.x - 12, p.x + 12, base, 6),
  ];
}

/** Flecha curva de giro (ω), de `a0` a `a1` (radianes, y hacia abajo),
    con la punta al final. */
export function turnArrow(c: Pt, r: number, a0: number, a1: number): SymbolPrimitive[] {
  const p0 = { x: c.x + r * Math.cos(a0), y: c.y + r * Math.sin(a0) };
  const p1 = { x: c.x + r * Math.cos(a1), y: c.y + r * Math.sin(a1) };
  const sweep = a1 > a0 ? 1 : 0;
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  // La tangente en el final, en el sentido del giro.
  const tangent = a1 + (sweep ? Math.PI / 2 : -Math.PI / 2);
  return [
    {
      tag: "path",
      d: `M ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} ${sweep} ${p1.x} ${p1.y}`,
      style: "ink",
    },
    arrowHead(p1.x, p1.y, tangent, 6),
  ];
}

/** Biela-manivela: O (manivela), A (manivela-biela) y B (corredera). */
export function sliderCrank(w: number, h: number): { O: Pt; A: Pt; B: Pt; r: number; L: number } {
  const O = { x: w * 0.16, y: h * 0.62 };
  const r = w * 0.15;
  const L = w * 0.45;
  const t = (55 * Math.PI) / 180;
  const A = { x: O.x + r * Math.cos(t), y: O.y - r * Math.sin(t) };
  const B = { x: A.x + Math.sqrt(L * L - (O.y - A.y) ** 2), y: O.y };
  return { O, A, B, r, L };
}

/** Cuatro barras: O2 y O4 fijos, manivela O2A, acoplador AB y balancín
    O4B; B es el cruce de los círculos de A (acoplador) y O4 (balancín),
    el de arriba. */
export function fourBar(w: number, h: number) {
  const O2 = { x: w * 0.14, y: h * 0.78 };
  const O4 = { x: w * 0.84, y: h * 0.78 };
  const crank = w * 0.2;
  const coupler = w * 0.58;
  const rocker = w * 0.38;
  const t = (70 * Math.PI) / 180;
  const A = { x: O2.x + crank * Math.cos(t), y: O2.y - crank * Math.sin(t) };
  const dx = O4.x - A.x;
  const dy = O4.y - A.y;
  const d = Math.hypot(dx, dy);
  const a = (coupler * coupler - rocker * rocker + d * d) / (2 * d);
  const k = Math.sqrt(Math.max(coupler * coupler - a * a, 0));
  const mx = A.x + (a * dx) / d;
  const my = A.y + (a * dy) / d;
  // De los dos cruces, el de arriba (y menor).
  const c1 = { x: mx + (k * dy) / d, y: my - (k * dx) / d };
  const c2 = { x: mx - (k * dy) / d, y: my + (k * dx) / d };
  const B = c1.y < c2.y ? c1 : c2;
  return { O2, O4, A, B, crank, coupler, rocker };
}

/** Contorno dentado de un engrane: `n` dientes trapeciales sobre el
    círculo primitivo `r`, girado `phase` radianes. */
export function gearOutline(c: Pt, r: number, n: number, phase: number): Pt[] {
  // Altura del diente proporcional al radio: a cualquier tamaño se ve
  // igual.
  const add = r * 0.11;
  const pts: Pt[] = [];
  const step = (2 * Math.PI) / n;
  const at = (a: number, rr: number) => ({ x: c.x + rr * Math.cos(a), y: c.y + rr * Math.sin(a) });
  for (let i = 0; i < n; i++) {
    const a = phase + i * step;
    pts.push(at(a - step * 0.25, r - add));
    pts.push(at(a - step * 0.15, r + add));
    pts.push(at(a + step * 0.15, r + add));
    pts.push(at(a + step * 0.25, r - add));
  }
  return pts;
}

/** Los dos engranes: centros a la suma de los radios primitivos (se
    tocan en el punto de paso) y el mismo paso de diente. */
export function gearPair(w: number, h: number) {
  const r1 = Math.min(h * 0.36, w * 0.24);
  const r2 = r1 * 0.62;
  const c1 = { x: w * 0.08 + r1 + 4, y: h / 2 };
  const c2 = { x: c1.x + r1 + r2, y: h / 2 };
  const n1 = 18;
  const n2 = Math.round((n1 * r2) / r1);
  return { c1, c2, r1, r2, n1, n2 };
}

/** Banda abierta: tangentes exteriores a las dos poleas. */
export function beltDrive(w: number, h: number) {
  const r1 = h * 0.36;
  const r2 = h * 0.22;
  const c1 = { x: w * 0.06 + r1, y: h / 2 };
  const c2 = { x: w * 0.92 - r2, y: h / 2 };
  const d = c2.x - c1.x;
  // El radio a cada punto de tangencia forma `alpha` con la línea de
  // centros: cos α = (r1 − r2)/d.
  const alpha = Math.acos((r1 - r2) / d);
  const on = (c: Pt, r: number, s: number) => ({
    x: c.x + r * Math.cos(alpha),
    y: c.y + s * r * Math.sin(alpha),
  });
  return {
    c1,
    c2,
    r1,
    r2,
    upper: [on(c1, r1, -1), on(c2, r2, -1)] as [Pt, Pt],
    lower: [on(c1, r1, 1), on(c2, r2, 1)] as [Pt, Pt],
  };
}

export const MECHANISMS_SYMBOLS: SymbolDef[] = [
  {
    id: "mechanisms.sliderCrank",
    size: { width: 190, height: 90 },
    preview: { width: 44, height: 21 },
    draw: (w, h) => {
      const { O, A, B } = sliderCrank(w, h);
      const bw = 30;
      const bh = 18;
      const guide = O.y + bh / 2;
      return [
        // Guía de la corredera.
        { tag: "line", x1: B.x - bw * 1.6, y1: guide, x2: w, y2: guide, style: "ink" },
        ...hatchBelow(B.x - bw * 1.6, w, guide, 6),
        { tag: "rect", x: B.x - bw / 2, y: O.y - bh / 2, width: bw, height: bh, style: "solid" },
        ...groundPivot(O),
        link(O, A),
        link(A, B),
        pin(O),
        pin(A),
        pin(B),
        ...turnArrow(O, 14, (-160 * Math.PI) / 180, (-100 * Math.PI) / 180),
      ];
    },
    ports: [
      { x: 0.16, y: 0.62 },
      { x: 1, y: 0.62 },
      { x: 0.5, y: 0 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.02, y: 0.62 },
      { x: 0.24, y: 0.22 },
      { x: 0.74, y: 0.42 },
    ],
    defaultLabel: "O, A, B",
    hideIconLabel: true,
  },
  {
    id: "mechanisms.fourBar",
    size: { width: 180, height: 110 },
    preview: { width: 40, height: 25 },
    draw: (w, h) => {
      const { O2, O4, A, B } = fourBar(w, h);
      return [
        ...groundPivot(O2),
        ...groundPivot(O4),
        link(O2, A),
        link(A, B),
        link(O4, B),
        pin(O2),
        pin(O4),
        pin(A),
        pin(B),
        ...turnArrow(O2, 14, (-150 * Math.PI) / 180, (-90 * Math.PI) / 180),
      ];
    },
    ports: [
      { x: 0.14, y: 0.78 },
      { x: 0.84, y: 0.78 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.05, y: 0.35 },
      { x: 0.75, y: 0 },
      { x: 0, y: 0.8 },
      { x: 1, y: 0.8 },
    ],
    defaultLabel: "A, B, O_2, O_4",
    hideIconLabel: true,
  },
  {
    id: "mechanisms.gears",
    size: { width: 150, height: 90 },
    preview: { width: 38, height: 23 },
    draw: (w, h) => {
      const { c1, c2, r1, r2, n1, n2 } = gearPair(w, h);
      // Un diente del 1 apunta al punto de paso; el 2 muestra ahí un
      // hueco, para que engranen.
      const g1 = gearOutline(c1, r1, n1, 0);
      const g2 = gearOutline(c2, r2, n2, Math.PI + Math.PI / n2);
      return [
        { tag: "polygon", points: g1, style: "solid" },
        { tag: "polygon", points: g2, style: "solid" },
        { tag: "circle", cx: c1.x, cy: c1.y, r: r1, style: "dash" },
        { tag: "circle", cx: c2.x, cy: c2.y, r: r2, style: "dash" },
        { tag: "circle", cx: c1.x, cy: c1.y, r: 3, style: "fill" },
        { tag: "circle", cx: c2.x, cy: c2.y, r: 3, style: "fill" },
      ];
    },
    ports: SIDES,
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.3, y: 0 },
      { x: 0.8, y: 0 },
    ],
    defaultLabel: "\\omega_1, \\omega_2",
    hideIconLabel: true,
  },
  {
    id: "mechanisms.rollingDisk",
    size: { width: 110, height: 90 },
    preview: { width: 30, height: 25 },
    draw: (w, h) => {
      const ground = h - 10;
      const r = Math.min(w * 0.3, ground * 0.42);
      const c = { x: w * 0.42, y: ground - r };
      return [
        { tag: "line", x1: 0, y1: ground, x2: w, y2: ground, style: "ink" },
        ...hatchBelow(0, w, ground, 8),
        { tag: "circle", cx: c.x, cy: c.y, r, style: "solid" },
        { tag: "circle", cx: c.x, cy: c.y, r: 2.5, style: "fill" },
        // P: el punto de contacto (velocidad cero si no desliza).
        { tag: "circle", cx: c.x, cy: ground, r: 2.5, style: "fill" },
        // v del centro, a la derecha.
        { tag: "line", x1: c.x, y1: c.y, x2: c.x + r + 14, y2: c.y, style: "ink" },
        arrowHead(c.x + r + 20, c.y, 0, 6),
        // ω, en el sentido de las manecillas (rueda a la derecha).
        ...turnArrow(c, r * 0.55, (-150 * Math.PI) / 180, (-40 * Math.PI) / 180),
      ];
    },
    ports: [
      { x: 0, y: 1 - 10 / 90 },
      { x: 1, y: 1 - 10 / 90 },
      { x: 0.42, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.42, y: 0 },
      { x: 1, y: 0.4 },
      { x: 0.3, y: 1 },
    ],
    defaultLabel: "\\omega, v, P",
    hideIconLabel: true,
  },
  {
    id: "mechanisms.frictionBlock",
    size: { width: 130, height: 70 },
    preview: { width: 34, height: 18 },
    draw: (w, h) => {
      const ground = h - 12;
      const bw = w * 0.34;
      const bh = ground * 0.55;
      const x0 = (w - bw) / 2;
      const y0 = ground - bh;
      return [
        { tag: "line", x1: 0, y1: ground, x2: w, y2: ground, style: "ink" },
        ...hatchBelow(0, w, ground, 8),
        { tag: "rect", x: x0, y: y0, width: bw, height: bh, style: "solid" },
        // F aplicada a la derecha; f, la fricción, en la cara de abajo y
        // en contra.
        { tag: "line", x1: x0 + bw, y1: y0 + bh / 2, x2: w - 8, y2: y0 + bh / 2, style: "ink" },
        arrowHead(w - 2, y0 + bh / 2, 0, 6),
        {
          tag: "line",
          x1: x0 + bw * 0.6,
          y1: ground - 3,
          x2: x0 - 14,
          y2: ground - 3,
          style: "ink",
        },
        arrowHead(x0 - 20, ground - 3, Math.PI, 6),
      ];
    },
    ports: SIDES,
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 1, y: 0.3 },
      { x: 0, y: 0.75 },
      { x: 1, y: 1 },
    ],
    defaultLabel: "F, f, \\mu_k",
    hideIconLabel: true,
  },
  {
    id: "mechanisms.beltDrive",
    size: { width: 180, height: 80 },
    preview: { width: 44, height: 20 },
    draw: (w, h) => {
      const { c1, c2, r1, r2, upper, lower } = beltDrive(w, h);
      return [
        { tag: "circle", cx: c1.x, cy: c1.y, r: r1, style: "solid" },
        { tag: "circle", cx: c2.x, cy: c2.y, r: r2, style: "solid" },
        { tag: "circle", cx: c1.x, cy: c1.y, r: 3, style: "fill" },
        { tag: "circle", cx: c2.x, cy: c2.y, r: 3, style: "fill" },
        link(upper[0], upper[1]),
        link(lower[0], lower[1]),
      ];
    },
    ports: [
      { x: 0.06 + 0.36 * (80 / 180), y: 0.5 },
      { x: 0.92 - 0.22 * (80 / 180), y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.22, y: 0 },
      { x: 0.82, y: 0.1 },
    ],
    defaultLabel: "\\omega_1, \\omega_2",
    hideIconLabel: true,
  },
  {
    id: "mechanisms.cam",
    size: { width: 90, height: 140 },
    preview: { width: 20, height: 31 },
    draw: (w, h) => {
      const shaft = { x: w / 2, y: h * 0.7 };
      const R = Math.min(w * 0.32, h * 0.2);
      const e = R * 0.3;
      // Leva excéntrica: un disco cuyo centro está `e` arriba del eje.
      const cam = { x: shaft.x, y: shaft.y - e };
      const top = cam.y - R;
      const roller = 6;
      const rc = { x: shaft.x, y: top - roller };
      const guideY = h * 0.14;
      return [
        { tag: "circle", cx: cam.x, cy: cam.y, r: R, style: "solid" },
        { tag: "circle", cx: shaft.x, cy: shaft.y, r: 3, style: "fill" },
        // Seguidor de rodillo: vástago vertical con su guía.
        { tag: "line", x1: rc.x, y1: rc.y, x2: rc.x, y2: 0, style: "ink" },
        { tag: "circle", cx: rc.x, cy: rc.y, r: roller, style: "solid" },
        { tag: "circle", cx: rc.x, cy: rc.y, r: 1.5, style: "fill" },
        { tag: "line", x1: rc.x - 7, y1: guideY - 10, x2: rc.x - 7, y2: guideY + 10, style: "ink" },
        { tag: "line", x1: rc.x + 7, y1: guideY - 10, x2: rc.x + 7, y2: guideY + 10, style: "ink" },
        ...turnArrow(shaft, R + 9, (20 * Math.PI) / 180, (110 * Math.PI) / 180),
      ];
    },
    ports: [
      { x: 0.5, y: 0 },
      { x: 0.5, y: 0.7 },
    ],
    labelAt: { x: 1, y: 0.85 },
    defaultLabel: "\\omega",
  },
];

/** Orden de las figuras de máquinas, al final de la galería Dinámica. */
export const MECHANISMS_ITEMS: string[] = [
  "mechanisms.sliderCrank",
  "mechanisms.fourBar",
  "mechanisms.gears",
  "mechanisms.rollingDisk",
  "mechanisms.frictionBlock",
  "mechanisms.beltDrive",
  "mechanisms.cam",
];
