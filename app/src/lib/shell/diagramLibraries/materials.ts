/**
 * Resistencia de materiales (ADR-0100): figuras de libro de mecánica de
 * materiales (Beer–Johnston, Hibbeler, Gere), solo dibujo. Van en la
 * galería Estática de la cinta, como en los libros, donde «Mecánica de
 * materiales» sigue a «Estática».
 *
 * Las secciones llevan sus ejes centroidales punteados y el centroide
 * donde de verdad cae (la T y la canal no son simétricas): es geometría
 * del dibujo, no un cálculo que se muestre como resultado.
 */
import { arrowHead, type SymbolDef, type SymbolPrimitive } from "./primitives";

const SIDES = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
  { x: 0.5, y: 0 },
  { x: 0.5, y: 1 },
];

/** Margen del marco para que los ejes sobresalgan de la sección. */
const MARGIN = 0.14;

/** Rectángulo en coordenadas del marco. */
type Box = { x: number; y: number; w: number; h: number };

/** Centroide de una sección hecha de rectángulos (sin huecos). */
export function centroidOf(parts: Box[]): { x: number; y: number } {
  let a = 0;
  let sx = 0;
  let sy = 0;
  for (const p of parts) {
    const ai = p.w * p.h;
    a += ai;
    sx += ai * (p.x + p.w / 2);
    sy += ai * (p.y + p.h / 2);
  }
  return { x: sx / a, y: sy / a };
}

/** Ejes centroidales punteados y la marca del centroide (⊕). */
function centroidal(w: number, h: number, c: { x: number; y: number }): SymbolPrimitive[] {
  const r = 3.5;
  return [
    { tag: "line", x1: 0, y1: c.y, x2: w, y2: c.y, style: "dash" },
    { tag: "line", x1: c.x, y1: 0, x2: c.x, y2: h, style: "dash" },
    { tag: "circle", cx: c.x, cy: c.y, r, style: "solid" },
    { tag: "line", x1: c.x - r, y1: c.y, x2: c.x + r, y2: c.y, style: "ink" },
    { tag: "line", x1: c.x, y1: c.y - r, x2: c.x, y2: c.y + r, style: "ink" },
  ];
}

/** Contorno de una sección a partir de sus vértices. */
function outline(points: [number, number][]): SymbolPrimitive {
  return { tag: "polygon", points: points.map(([x, y]) => ({ x, y })), style: "solid" };
}

/** Marco interior de la sección (sin el margen de los ejes). */
function inner(w: number, h: number) {
  const x0 = w * MARGIN;
  const y0 = h * MARGIN;
  return { x0, y0, x1: w - x0, y1: h - y0, bw: w - 2 * x0, bh: h - 2 * y0 };
}

function section(id: string, draw: (w: number, h: number) => SymbolPrimitive[]): SymbolDef {
  return {
    id,
    size: { width: 90, height: 100 },
    preview: { width: 26, height: 29 },
    draw,
    ports: SIDES,
    labelAt: { x: 1, y: 0.5 },
  };
}

/** Sección I (perfil W): patines arriba y abajo, alma al centro. */
export function iSection(w: number, h: number) {
  const { x0, y0, x1, y1, bw, bh } = inner(w, h);
  const tf = bh * 0.14;
  const tw = bw * 0.14;
  const a = x0 + (bw - tw) / 2;
  const b = a + tw;
  const poly: [number, number][] = [
    [x0, y0],
    [x1, y0],
    [x1, y0 + tf],
    [b, y0 + tf],
    [b, y1 - tf],
    [x1, y1 - tf],
    [x1, y1],
    [x0, y1],
    [x0, y1 - tf],
    [a, y1 - tf],
    [a, y0 + tf],
    [x0, y0 + tf],
  ];
  return { poly, c: { x: x0 + bw / 2, y: y0 + bh / 2 } };
}

/** Sección T: patín arriba, alma abajo; el centroide queda arriba de la
    mitad. */
export function tSection(w: number, h: number) {
  const { x0, y0, x1, y1, bw, bh } = inner(w, h);
  const tf = bh * 0.2;
  const tw = bw * 0.2;
  const a = x0 + (bw - tw) / 2;
  const b = a + tw;
  const poly: [number, number][] = [
    [x0, y0],
    [x1, y0],
    [x1, y0 + tf],
    [b, y0 + tf],
    [b, y1],
    [a, y1],
    [a, y0 + tf],
    [x0, y0 + tf],
  ];
  const c = centroidOf([
    { x: x0, y: y0, w: bw, h: tf },
    { x: a, y: y0 + tf, w: tw, h: bh - tf },
  ]);
  return { poly, c };
}

/** Sección canal (perfil C): alma a la izquierda, abierta a la derecha;
    el centroide queda cerca del alma. */
export function channelSection(w: number, h: number) {
  const { x0, y0, x1, y1, bw, bh } = inner(w, h);
  const tf = bh * 0.14;
  const tw = bw * 0.2;
  const poly: [number, number][] = [
    [x0, y0],
    [x1, y0],
    [x1, y0 + tf],
    [x0 + tw, y0 + tf],
    [x0 + tw, y1 - tf],
    [x1, y1 - tf],
    [x1, y1],
    [x0, y1],
  ];
  const c = centroidOf([
    { x: x0, y: y0, w: tw, h: bh },
    { x: x0 + tw, y: y0, w: bw - tw, h: tf },
    { x: x0 + tw, y: y1 - tf, w: bw - tw, h: tf },
  ]);
  return { poly, c };
}

export const MATERIALS_SYMBOLS: SymbolDef[] = [
  section("materials.sectionRect", (w, h) => {
    const { x0, y0, x1, y1 } = inner(w, h);
    return [
      outline([
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ]),
      ...centroidal(w, h, { x: w / 2, y: h / 2 }),
    ];
  }),
  section("materials.sectionI", (w, h) => {
    const { poly, c } = iSection(w, h);
    return [outline(poly), ...centroidal(w, h, c)];
  }),
  section("materials.sectionT", (w, h) => {
    const { poly, c } = tSection(w, h);
    return [outline(poly), ...centroidal(w, h, c)];
  }),
  section("materials.sectionChannel", (w, h) => {
    const { poly, c } = channelSection(w, h);
    return [outline(poly), ...centroidal(w, h, c)];
  }),
  section("materials.sectionHollowCircle", (w, h) => {
    const r = Math.min(w, h) * (0.5 - MARGIN);
    return [
      { tag: "circle", cx: w / 2, cy: h / 2, r, style: "solid" },
      { tag: "circle", cx: w / 2, cy: h / 2, r: r * 0.65, style: "ink" },
      ...centroidal(w, h, { x: w / 2, y: h / 2 }),
    ];
  }),
  {
    // Elemento de esfuerzo plano: σx en las caras verticales, σy en las
    // horizontales (de tensión, hacia afuera) y τxy a lo largo de las
    // cuatro caras, en el sentido positivo de los libros.
    id: "materials.stressElement",
    size: { width: 120, height: 120 },
    preview: { width: 30, height: 30 },
    draw: (w, h) => {
      const s = Math.min(w, h) * 0.4;
      const x0 = (w - s) / 2;
      const y0 = (h - s) / 2;
      const x1 = x0 + s;
      const y1 = y0 + s;
      const cx = w / 2;
      const cy = h / 2;
      const n = Math.min(w, h) * 0.16;
      const g = 4;
      const arrow = (ax: number, ay: number, bx: number, by: number): SymbolPrimitive[] => {
        const angle = Math.atan2(by - ay, bx - ax);
        return [
          {
            tag: "line",
            x1: ax,
            y1: ay,
            x2: bx - 5 * Math.cos(angle),
            y2: by - 5 * Math.sin(angle),
            style: "ink",
          },
          arrowHead(bx, by, angle, 6),
        ];
      };
      const k = s * 0.35;
      return [
        { tag: "rect", x: x0, y: y0, width: s, height: s, style: "solid" },
        // Normales.
        ...arrow(x1, cy, x1 + n, cy),
        ...arrow(x0, cy, x0 - n, cy),
        ...arrow(cx, y0, cx, y0 - n),
        ...arrow(cx, y1, cx, y1 + n),
        // Cortantes: arriba en la cara derecha, a la derecha en la de
        // arriba; al revés en las opuestas.
        ...arrow(x1 + g, cy + k, x1 + g, cy - k),
        ...arrow(cx - k, y0 - g, cx + k, y0 - g),
        ...arrow(x0 - g, cy - k, x0 - g, cy + k),
        ...arrow(cx + k, y1 + g, cx - k, y1 + g),
      ];
    },
    ports: SIDES,
    labelAt: { x: 1, y: 0.5 },
    labelSlots: [
      { x: 1, y: 0.5 },
      { x: 0.5, y: 0 },
      { x: 0.9, y: 0.12 },
    ],
    defaultLabel: "\\sigma_x, \\sigma_y, \\tau_{xy}",
    hideIconLabel: true,
  },
  {
    // Círculo de Mohr: ejes σ (horizontal) y τ, el círculo con su centro
    // C y el diámetro XY girado.
    id: "materials.mohrCircle",
    size: { width: 180, height: 150 },
    preview: { width: 36, height: 30 },
    draw: (w, h) => {
      const ax = w * 0.12;
      const cy = h / 2;
      const cx = w * 0.56;
      const r = Math.min(w * 0.3, h / 2 - 10);
      const t = -Math.PI / 6;
      const X = { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
      const Y = { x: cx - r * Math.cos(t), y: cy - r * Math.sin(t) };
      return [
        { tag: "line", x1: 0, y1: cy, x2: w - 6, y2: cy, style: "ink" },
        arrowHead(w, cy, 0, 7),
        { tag: "line", x1: ax, y1: h, x2: ax, y2: 6, style: "ink" },
        arrowHead(ax, 0, -Math.PI / 2, 7),
        { tag: "circle", cx, cy, r, style: "ink" },
        { tag: "line", x1: X.x, y1: X.y, x2: Y.x, y2: Y.y, style: "ink" },
        { tag: "circle", cx, cy, r: 2.5, style: "fill" },
        { tag: "circle", cx: X.x, cy: X.y, r: 2.5, style: "fill" },
        { tag: "circle", cx: Y.x, cy: Y.y, r: 2.5, style: "fill" },
      ];
    },
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 1, y: 0.5 },
    labelSlots: [
      { x: 1, y: 0.5 },
      { x: 0.12, y: 0 },
      { x: 0.6, y: 0.5 },
      { x: 0.84, y: 0.31 },
      { x: 0.28, y: 0.69 },
    ],
    defaultLabel: "\\sigma, \\tau, C, X, Y",
    hideIconLabel: true,
  },
  {
    // Viga deformada (la elástica): el eje sin carga punteado, la curva
    // que baja entre los apoyos y la flecha máxima acotada al centro.
    id: "materials.deflectedBeam",
    size: { width: 200, height: 70 },
    preview: { width: 50, height: 18 },
    draw: (w, h) => {
      const y0 = h * 0.25;
      const x0 = w * 0.06;
      const x1 = w * 0.94;
      const sag = h * 0.32;
      const xm = (x0 + x1) / 2;
      // Cuadrática con control al doble de la flecha: su punto medio
      // baja exactamente `sag`.
      const curve = `M ${x0} ${y0} Q ${xm} ${y0 + 2 * sag} ${x1} ${y0}`;
      const tri = (x: number): SymbolPrimitive => ({
        tag: "polygon",
        points: [
          { x, y: y0 },
          { x: x + 7, y: y0 + 11 },
          { x: x - 7, y: y0 + 11 },
        ],
        style: "solid",
      });
      return [
        { tag: "line", x1: x0, y1: y0, x2: x1, y2: y0, style: "dash" },
        { tag: "path", d: curve, style: "ink" },
        tri(x0),
        tri(x1),
        { tag: "circle", cx: x1 - 4, cy: y0 + 14, r: 3, style: "solid" },
        { tag: "circle", cx: x1 + 4, cy: y0 + 14, r: 3, style: "solid" },
        // Flecha máxima: cota vertical con dos puntas.
        { tag: "line", x1: xm, y1: y0 + 6, x2: xm, y2: y0 + sag - 6, style: "ink" },
        arrowHead(xm, y0 + 1, -Math.PI / 2, 5),
        arrowHead(xm, y0 + sag - 1, Math.PI / 2, 5),
      ];
    },
    ports: [
      { x: 0.06, y: 0.25 },
      { x: 0.94, y: 0.25 },
      { x: 0.5, y: 0.25 },
    ],
    labelAt: { x: 0.56, y: 0.5 },
    defaultLabel: "\\delta_{max}",
  },
];

/** Orden de las figuras de materiales, al final de la galería Estática. */
export const MATERIALS_ITEMS: string[] = [
  "materials.sectionRect",
  "materials.sectionI",
  "materials.sectionT",
  "materials.sectionChannel",
  "materials.sectionHollowCircle",
  "materials.stressElement",
  "materials.mohrCircle",
  "materials.deflectedBeam",
];
