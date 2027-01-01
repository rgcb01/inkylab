/**
 * Dibujo técnico (ADR-0108): las figuras de los libros de dibujo y de
 * diseño de máquinas (Jensen, Shigley), solo dibujo. Van al final de la
 * galería Dinámica, junto a máquinas y mecanismos (ADR-0099, ADR-0102).
 *
 * Con las líneas de ISO 128: visible gruesa (`ink`), oculta a trazos
 * (`dash`), de centro a raya y punto (`center`, nueva) y fina para cotas
 * y rayado (`hatch`). Las vistas van en tercer ángulo (ASME Y14.3): la
 * superior encima de la frontal y la lateral derecha a su derecha, y se
 * corresponden de verdad (mismo ancho, misma altura, misma profundidad).
 */
import { arrowHead, hatch45, type SymbolDef, type SymbolPrimitive } from "./primitives";

type Pt = { x: number; y: number };

const seg = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  style: SymbolPrimitive["style"] = "ink",
): SymbolPrimitive => ({ tag: "line", x1, y1, x2, y2, style });

/** Cota: línea fina de `a` a `b` con flecha en cada punta. */
function dimLine(a: Pt, b: Pt, size = 6): SymbolPrimitive[] {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const [c, s] = [Math.cos(angle) * size, Math.sin(angle) * size];
  return [
    seg(a.x + c, a.y + s, b.x - c, b.y - s, "hatch"),
    arrowHead(a.x, a.y, angle + Math.PI, size),
    arrowHead(b.x, b.y, angle, size),
  ];
}

// --- Vistas ortogonales ---------------------------------------------------

/** La pieza de las vistas: una escuadra (base y respaldo) con un agujero
    pasado en la base. Medidas en unidades de la pieza. */
export const PART = { W: 60, D: 40, H: 40, base: 12, back: 12, hole: 14 };
const GAP = 18;

/** Dónde cae cada vista en la hoja, en fracciones del marco. `s` escala
    unidades de la pieza a fracciones (x e y por separado: al estirar la
    figura, las vistas siguen alineadas). */
export function threeViews() {
  const { W, D, H } = PART;
  const sx = 0.86 / (W + GAP + D);
  const sy = 0.74 / (D + GAP + H);
  const x0 = 0.06;
  const bottom = 0.84;
  return {
    sx,
    sy,
    front: { x: x0, y: bottom - H * sy, w: W * sx, h: H * sy },
    top: { x: x0, y: bottom - (H + GAP + D) * sy, w: W * sx, h: D * sy },
    side: { x: x0 + (W + GAP) * sx, y: bottom - H * sy, w: D * sx, h: H * sy },
  };
}

function drawThreeViews(w: number, h: number): SymbolPrimitive[] {
  const { W, D, H, base, back, hole } = PART;
  const v = threeViews();
  const sx = v.sx * w;
  const sy = v.sy * h;
  const F = { x: v.front.x * w, y: v.front.y * h };
  const T = { x: v.top.x * w, y: v.top.y * h };
  const S = { x: v.side.x * w, y: v.side.y * h };
  const yb = F.y + H * sy; // pie de la frontal y de la lateral
  const cx = W / 2;
  const cy = (D - back) / 2; // el agujero, al centro de la base libre
  const r = hole / 2;
  const over = 5; // lo que sobresale una línea de centro
  return [
    // Frontal: contorno, arista de la base y el agujero oculto.
    { tag: "rect", x: F.x, y: F.y, width: W * sx, height: H * sy, style: "ink" },
    seg(F.x, yb - base * sy, F.x + W * sx, yb - base * sy),
    seg(F.x + (cx - r) * sx, yb, F.x + (cx - r) * sx, yb - base * sy, "dash"),
    seg(F.x + (cx + r) * sx, yb, F.x + (cx + r) * sx, yb - base * sy, "dash"),
    seg(F.x + cx * sx, yb + over, F.x + cx * sx, yb - base * sy - over, "center"),
    // Superior: contorno, arista del respaldo y el agujero con sus ejes.
    { tag: "rect", x: T.x, y: T.y, width: W * sx, height: D * sy, style: "ink" },
    seg(T.x, T.y + back * sy, T.x + W * sx, T.y + back * sy),
    {
      tag: "path",
      d: (() => {
        const c = { x: T.x + cx * sx, y: T.y + (D - cy) * sy };
        const pts: string[] = [];
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * 2 * Math.PI;
          pts.push(`${i ? "L" : "M"} ${c.x + r * sx * Math.cos(a)} ${c.y + r * sy * Math.sin(a)}`);
        }
        return pts.join(" ") + " Z";
      })(),
      style: "ink",
    },
    seg(
      T.x + (cx - r) * sx - over,
      T.y + (D - cy) * sy,
      T.x + (cx + r) * sx + over,
      T.y + (D - cy) * sy,
      "center",
    ),
    seg(
      T.x + cx * sx,
      T.y + (D - cy - r) * sy - over,
      T.x + cx * sx,
      T.y + (D - cy + r) * sy + over,
      "center",
    ),
    // Lateral derecha: la escuadra en L, con el frente hacia la frontal.
    {
      tag: "polygon",
      points: [
        { x: S.x, y: yb },
        { x: S.x + D * sx, y: yb },
        { x: S.x + D * sx, y: yb - H * sy },
        { x: S.x + (D - back) * sx, y: yb - H * sy },
        { x: S.x + (D - back) * sx, y: yb - base * sy },
        { x: S.x, y: yb - base * sy },
      ],
      style: "ink",
    },
    seg(S.x + (cy - r) * sx, yb, S.x + (cy - r) * sx, yb - base * sy, "dash"),
    seg(S.x + (cy + r) * sx, yb, S.x + (cy + r) * sx, yb - base * sy, "dash"),
    seg(S.x + cy * sx, yb + over, S.x + cy * sx, yb - base * sy - over, "center"),
  ];
}

// --- Corte ------------------------------------------------------------

/** Bloque con agujero con caja (caja de 36 × 12, agujero de 18),
    cortado por el eje: medidas en unidades de la pieza. */
export const SECTION = { W: 80, H: 40, bore: 36, depth: 12, hole: 18 };

/** Los rectángulos de material cortado, en fracciones del marco. */
export function sectionSolids() {
  const { W, H, bore, depth, hole } = SECTION;
  const sx = 0.8 / W;
  const sy = 0.6 / H;
  const x0 = 0.1;
  const top = 0.12;
  const r = (x: number, y: number, w: number, h: number) => ({
    x: x0 + x * sx,
    y: top + y * sy,
    w: w * sx,
    h: h * sy,
  });
  const a = (W - bore) / 2;
  const b = (W - hole) / 2;
  return {
    hole: r(b, 0, hole, H),
    bore: r(a, 0, bore, depth),
    solids: [
      r(0, 0, a, H),
      r(a, depth, b - a, H - depth),
      r(W - b, depth, b - a, H - depth),
      r(W - a, 0, a, H),
    ],
  };
}

// --- Acabado superficial ----------------------------------------------

/** Símbolo de acabado (ISO 1302): dos patas a 60° de la superficie, la
    corta a la izquierda; la raya cierra el triángulo (con arranque de
    viruta) y la larga sigue en horizontal para el valor Ra. */
export function surfaceFinish(w: number, h: number) {
  const base = { x: 0.3 * w, y: 0.9 * h };
  const h1 = 0.32 * h;
  const h2 = 0.7 * h;
  const t = Math.tan(Math.PI / 3);
  const short = { x: base.x - h1 / t, y: base.y - h1 };
  const long = { x: base.x + h2 / t, y: base.y - h2 };
  const bar = { x: base.x + h1 / t, y: base.y - h1 };
  const end = { x: 0.96 * w, y: long.y };
  return { base, short, long, bar, end };
}

// --- Soldadura --------------------------------------------------------

export function weld(w: number, h: number) {
  const ref = 0.42 * h;
  const a = { x: 0.32 * w, y: ref };
  const b = { x: 0.84 * w, y: ref };
  const joint = { x: 0.06 * w, y: 0.92 * h };
  const leg = 14;
  const m = 0.54 * w;
  // Filete del lado de la flecha (bajo la línea), con la pata vertical a
  // la izquierda, como pide la norma.
  const fillet = [
    { x: m, y: ref },
    { x: m, y: ref + leg },
    { x: m + leg, y: ref },
  ];
  return { a, b, joint, fillet, ref };
}

export const TECHDRAW_SYMBOLS: SymbolDef[] = [
  {
    id: "techdraw.threeViews",
    size: { width: 240, height: 210 },
    preview: { width: 28, height: 25 },
    draw: drawThreeViews,
    ports: [],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: (() => {
      const v = threeViews();
      return [
        { x: v.front.x + v.front.w / 2, y: v.front.y + v.front.h + 0.03, side: "below" as const },
        { x: v.top.x + v.top.w / 2, y: v.top.y + v.top.h, side: "below" as const },
        { x: v.side.x + v.side.w / 2, y: v.side.y + v.side.h + 0.03, side: "below" as const },
      ];
    })(),
    defaultLabel: "Frontal, Superior, Lateral derecha",
    hideIconLabel: true,
  },
  {
    id: "techdraw.section",
    size: { width: 200, height: 120 },
    preview: { width: 33, height: 20 },
    draw: (w, h) => {
      const { solids, hole } = sectionSolids();
      const px = (r: { x: number; y: number; w: number; h: number }) => ({
        x: r.x * w,
        y: r.y * h,
        w: r.w * w,
        h: r.h * h,
      });
      const S = solids.map(px);
      const out: SymbolPrimitive[] = S.flatMap((r) => hatch45(r.x, r.y, r.w, r.h));
      // Contorno de cada mitad cortada (en L).
      const half = (outer: (typeof S)[0], inner: (typeof S)[0], left: boolean): SymbolPrimitive => {
        const xo = left ? outer.x : outer.x + outer.w;
        const xm = left ? outer.x + outer.w : outer.x;
        const xi = left ? inner.x + inner.w : inner.x;
        return {
          tag: "polygon",
          points: [
            { x: xo, y: outer.y },
            { x: xm, y: outer.y },
            { x: xm, y: inner.y },
            { x: xi, y: inner.y },
            { x: xi, y: outer.y + outer.h },
            { x: xo, y: outer.y + outer.h },
          ],
          style: "ink",
        };
      };
      out.push(half(S[0], S[1], true), half(S[3], S[2], false));
      const H = px(hole);
      out.push(seg(H.x + H.w / 2, H.y - 8, H.x + H.w / 2, H.y + H.h + 8, "center"));
      return out;
    },
    ports: [],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [{ x: 0.5, y: 0.86, side: "below" }],
    defaultLabel: "Corte A–A",
    hideIconLabel: true,
  },
  {
    id: "techdraw.cuttingPlane",
    size: { width: 200, height: 60 },
    preview: { width: 36, height: 11 },
    draw: (w, h) => {
      const y = 0.7 * h;
      const [x0, x1] = [0.08 * w, 0.92 * w];
      const up = 0.15 * h;
      return [
        seg(x0 + 10, y, x1 - 10, y, "center"),
        seg(x0, y, x0 + 12, y),
        seg(x1 - 12, y, x1, y),
        seg(x0, y, x0, up + 6),
        arrowHead(x0, up, -Math.PI / 2, 6),
        seg(x1, y, x1, up + 6),
        arrowHead(x1, up, -Math.PI / 2, 6),
      ];
    },
    ports: [
      { x: 0.08, y: 0.7 },
      { x: 0.92, y: 0.7 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.08, y: 0.32, side: "left" },
      { x: 0.92, y: 0.32, side: "right" },
    ],
    defaultLabel: "A, A",
    hideIconLabel: true,
  },
  {
    id: "techdraw.linearDimension",
    size: { width: 160, height: 60 },
    preview: { width: 30, height: 11 },
    draw: (w, h) => {
      const [x0, x1] = [0.1 * w, 0.9 * w];
      const y = 0.45 * h;
      return [
        seg(x0, 0.92 * h, x0, y - 6, "hatch"),
        seg(x1, 0.92 * h, x1, y - 6, "hatch"),
        ...dimLine({ x: x0, y }, { x: x1, y }),
      ];
    },
    ports: [
      { x: 0.1, y: 0.92 },
      { x: 0.9, y: 0.92 },
    ],
    labelAt: { x: 0.5, y: 0.45 },
    labelSlots: [{ x: 0.5, y: 0.42, side: "above" }],
    defaultLabel: "50 \\pm 0.1",
  },
  {
    id: "techdraw.diameter",
    size: { width: 110, height: 100 },
    preview: { width: 25, height: 23 },
    draw: (w, h) => {
      const c = { x: 0.4 * w, y: 0.58 * h };
      const r = 0.3 * Math.min(w, h);
      const a = -Math.PI / 4;
      const p = { x: c.x - r * Math.cos(a), y: c.y - r * Math.sin(a) };
      const q = { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
      const knee = { x: q.x + 0.12 * w, y: q.y - 0.12 * w };
      return [
        { tag: "circle", cx: c.x, cy: c.y, r, style: "ink" },
        seg(c.x - r - 5, c.y, c.x + r + 5, c.y, "center"),
        seg(c.x, c.y - r - 5, c.x, c.y + r + 5, "center"),
        ...dimLine(p, q),
        seg(q.x, q.y, knee.x, knee.y, "hatch"),
        seg(knee.x, knee.y, 0.98 * w, knee.y, "hatch"),
      ];
    },
    ports: [{ x: 0.4, y: 0.58 }],
    labelAt: { x: 0.8, y: 0.1 },
    labelSlots: [{ x: 0.86, y: 0.1, side: "above" }],
    defaultLabel: "⌀30 H7",
  },
  {
    id: "techdraw.centerLine",
    size: { width: 160, height: 16 },
    preview: { width: 36, height: 6 },
    draw: (w, h) => [seg(0, h / 2, w, h / 2, "center")],
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "techdraw.circleCenters",
    size: { width: 80, height: 80 },
    preview: { width: 22, height: 22 },
    draw: (w, h) => {
      const c = { x: w / 2, y: h / 2 };
      return [
        { tag: "circle", cx: c.x, cy: c.y, r: 0.34 * Math.min(w, h), style: "ink" },
        seg(0.04 * w, c.y, 0.96 * w, c.y, "center"),
        seg(c.x, 0.04 * h, c.x, 0.96 * h, "center"),
      ];
    },
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "techdraw.surfaceFinish",
    size: { width: 80, height: 60 },
    preview: { width: 25, height: 19 },
    draw: (w, h) => {
      const { base, short, long, bar, end } = surfaceFinish(w, h);
      return [
        seg(base.x, base.y, short.x, short.y),
        seg(base.x, base.y, long.x, long.y),
        seg(short.x, short.y, bar.x, bar.y),
        seg(long.x, long.y, end.x, end.y),
      ];
    },
    ports: [{ x: 0.3, y: 0.9 }],
    labelAt: { x: 0.7, y: 0.2 },
    labelSlots: [{ x: 0.72, y: 0.2, side: "above" }],
    defaultLabel: "Ra 1.6",
  },
  {
    id: "techdraw.weld",
    size: { width: 180, height: 90 },
    preview: { width: 34, height: 17 },
    draw: (w, h) => {
      const { a, b, joint, fillet } = weld(w, h);
      const angle = Math.atan2(joint.y - a.y, joint.x - a.x);
      return [
        seg(a.x, a.y, b.x, b.y),
        seg(a.x, a.y, joint.x - 7 * Math.cos(angle), joint.y - 7 * Math.sin(angle)),
        arrowHead(joint.x, joint.y, angle, 7),
        { tag: "polygon", points: fillet, style: "ink" },
        // Cola: la horquilla de la nota (proceso, electrodo).
        seg(b.x, b.y, b.x + 12, b.y - 12),
        seg(b.x, b.y, b.x + 12, b.y + 12),
      ];
    },
    ports: [{ x: 0.06, y: 0.92 }],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.52, y: 0.5, side: "left" },
      { x: 0.92, y: 0.42, side: "right" },
    ],
    defaultLabel: "6, E70XX",
    hideIconLabel: true,
  },
];

/** Orden del dibujo técnico, al final de la galería Dinámica. */
export const TECHDRAW_ITEMS: string[] = [
  "techdraw.threeViews",
  "techdraw.section",
  "techdraw.cuttingPlane",
  "techdraw.linearDimension",
  "techdraw.diameter",
  "techdraw.centerLine",
  "techdraw.circleCenters",
  "techdraw.surfaceFinish",
  "techdraw.weld",
];
