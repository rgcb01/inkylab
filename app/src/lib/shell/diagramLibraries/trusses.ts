/**
 * Armaduras y marcos (ADR-0105): las figuras del capítulo de estructuras
 * de estática (Beer–Johnston, Hibbeler), solo dibujo. Van al final de la
 * galería Estática (ADR-0099). Antes una armadura se armaba a mano barra
 * por barra.
 *
 * Cada armadura es simple y estáticamente determinada, como las de los
 * libros: m = 2j − 3 (barras y nudos). Los nudos llevan su letra (A, B,
 * C…) arriba o abajo del nudo, editable como cualquier rótulo, y cada
 * nudo es un punto de conexión para colgarle una fuerza.
 */
import {
  arrowHead,
  hatchBelow,
  type LabelSlot,
  type SymbolDef,
  type SymbolPrimitive,
} from "./primitives";

type Pt = { x: number; y: number };
/** Una armadura en fracciones del marco: nudos y barras (por índice). */
export type TrussGeometry = { joints: Pt[]; members: [number, number][] };

const LETTERS = "ABCDEFGHIJKLMNOP";

/** Apoyo articulado bajo un nudo (triángulo, suelo rayado). */
function pinSupport(p: Pt): SymbolPrimitive[] {
  const base = p.y + 14;
  return [
    {
      tag: "polygon",
      points: [
        { x: p.x, y: p.y },
        { x: p.x + 9, y: base },
        { x: p.x - 9, y: base },
      ],
      style: "solid",
    },
    { tag: "line", x1: p.x - 13, y1: base, x2: p.x + 13, y2: base, style: "ink" },
    ...hatchBelow(p.x - 13, p.x + 13, base, 6),
  ];
}

/** Apoyo de rodillos bajo un nudo. */
function rollerSupport(p: Pt): SymbolPrimitive[] {
  const tri = p.y + 10;
  const ground = tri + 7;
  return [
    {
      tag: "polygon",
      points: [
        { x: p.x, y: p.y },
        { x: p.x + 8, y: tri },
        { x: p.x - 8, y: tri },
      ],
      style: "solid",
    },
    { tag: "circle", cx: p.x - 4.5, cy: tri + 3.5, r: 3.5, style: "solid" },
    { tag: "circle", cx: p.x + 4.5, cy: tri + 3.5, r: 3.5, style: "solid" },
    { tag: "line", x1: p.x - 13, y1: ground, x2: p.x + 13, y2: ground, style: "ink" },
    ...hatchBelow(p.x - 13, p.x + 13, ground, 6),
  ];
}

/** Dibujo de una armadura: barras, nudos y los dos apoyos (articulado
    en el primer nudo, rodillos en `roller`). */
function drawTruss(g: TrussGeometry, roller: number, w: number, h: number): SymbolPrimitive[] {
  const at = (i: number) => ({ x: g.joints[i].x * w, y: g.joints[i].y * h });
  return [
    ...g.members.map(([a, b]): SymbolPrimitive => {
      const p = at(a);
      const q = at(b);
      return { tag: "line", x1: p.x, y1: p.y, x2: q.x, y2: q.y, style: "ink" };
    }),
    ...pinSupport(at(0)),
    ...rollerSupport(at(roller)),
    ...g.joints.map((_, i): SymbolPrimitive => {
      const p = at(i);
      return { tag: "circle", cx: p.x, cy: p.y, r: 3, style: "solid" };
    }),
  ];
}

const X0 = 0.06;
const X1 = 0.94;
const BOTTOM = 0.66;
const TOP = 0.12;
const xAt = (i: number, n: number) => X0 + ((X1 - X0) * i) / n;

/** Pratt (n paneles, n par): montantes y diagonales que bajan hacia el
    centro (trabajan a tensión con carga hacia abajo). Con `howe`, las
    diagonales suben hacia el centro. Nudos: abajo 0..n, arriba 1..n−1. */
export function prattOrHowe(n: number, howe: boolean): TrussGeometry {
  const joints: Pt[] = [];
  for (let i = 0; i <= n; i++) joints.push({ x: xAt(i, n), y: BOTTOM });
  for (let i = 1; i < n; i++) joints.push({ x: xAt(i, n), y: TOP });
  const top = (i: number) => n + i; // nudo de arriba sobre la abscisa i
  const members: [number, number][] = [];
  for (let i = 0; i < n; i++) members.push([i, i + 1]);
  for (let i = 1; i < n - 1; i++) members.push([top(i), top(i + 1)]);
  members.push([0, top(1)], [n, top(n - 1)]);
  for (let i = 1; i < n; i++) members.push([i, top(i)]);
  for (let i = 1; i < n - 1; i++) {
    const towardCenter = i < n / 2;
    if (!howe) {
      // Pratt: del nudo de arriba baja al de abajo del lado del centro.
      members.push(towardCenter ? [top(i), i + 1] : [top(i + 1), i]);
    } else {
      // Howe: del nudo de abajo sube al de arriba del lado del centro.
      members.push(towardCenter ? [i, top(i + 1)] : [i + 1, top(i)]);
    }
  }
  return { joints, members };
}

/** Warren (n paneles abajo): triángulos sin montantes; los nudos de
    arriba a la mitad de cada panel. */
export function warren(n: number): TrussGeometry {
  const joints: Pt[] = [];
  for (let i = 0; i <= n; i++) joints.push({ x: xAt(i, n), y: BOTTOM });
  for (let i = 0; i < n; i++) joints.push({ x: xAt(i + 0.5, n), y: TOP });
  const top = (i: number) => n + 1 + i;
  const members: [number, number][] = [];
  for (let i = 0; i < n; i++) members.push([i, i + 1]);
  for (let i = 0; i < n - 1; i++) members.push([top(i), top(i + 1)]);
  for (let i = 0; i < n; i++) members.push([i, top(i)], [top(i), i + 1]);
  return { joints, members };
}

/** Armadura de techo (tipo Howe): cuerda inferior en cuatro tramos,
    dos pares inclinados hasta la cumbrera, montantes y dos diagonales. */
export function roofTruss(): TrussGeometry {
  const y = (x: number) => BOTTOM - (BOTTOM - TOP) * (1 - Math.abs(x - 0.5) / 0.44);
  const xs = [0, 1, 2, 3, 4].map((i) => xAt(i, 4));
  const joints: Pt[] = [
    ...xs.map((x) => ({ x, y: BOTTOM })),
    { x: xs[1], y: y(xs[1]) },
    { x: xs[2], y: TOP },
    { x: xs[3], y: y(xs[3]) },
  ];
  const members: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [0, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    [1, 5],
    [2, 6],
    [3, 7],
    [5, 2],
    [7, 2],
  ];
  return { joints, members };
}

/** Letras de los nudos: abajo o arriba de cada uno; los de los apoyos
    de los extremos, al lado. */
function jointSlots(g: TrussGeometry): LabelSlot[] {
  return g.joints.map((p) => {
    const bottom = p.y === BOTTOM;
    const side =
      bottom && p.x === X0 ? "left" : bottom && p.x === X1 ? "right" : bottom ? "below" : "above";
    return { x: p.x, y: p.y, side };
  });
}

const letters = (n: number) => LETTERS.slice(0, n).split("").join(", ");

function trussSymbol(id: string, g: TrussGeometry, roller: number): SymbolDef {
  return {
    id,
    size: { width: 240, height: 110 },
    preview: { width: 50, height: 23 },
    draw: (w, h) => drawTruss(g, roller, w, h),
    ports: g.joints,
    labelAt: { x: 0.5, y: 0 },
    labelSlots: jointSlots(g),
    defaultLabel: letters(g.joints.length),
    hideIconLabel: true,
  };
}

/** Marco en A: dos piezas articuladas en la cumbre C, apoyadas en A y
    B, y un travesaño DE entre ellas. No es una armadura: las piezas
    trabajan a flexión (marco), como en los libros. */
export function aFrame() {
  const A = { x: 0.14, y: BOTTOM };
  const B = { x: 0.86, y: BOTTOM };
  const C = { x: 0.5, y: TOP };
  const along = (p: Pt, q: Pt, t: number) => ({
    x: p.x + (q.x - p.x) * t,
    y: p.y + (q.y - p.y) * t,
  });
  const D = along(A, C, 0.45);
  const E = along(B, C, 0.45);
  return { A, B, C, D, E };
}

/** Cable con tres cargas colgadas: entre cargas, tramos rectos (así se
    acomoda un cable con cargas puntuales). */
export function loadedCable() {
  const xs = [0.06, 0.28, 0.5, 0.72, 0.94];
  const sag = [0, 0.32, 0.42, 0.3, 0];
  return xs.map((x, i) => ({ x, y: 0.18 + sag[i] }));
}

export const TRUSSES_SYMBOLS: SymbolDef[] = [
  trussSymbol("trusses.pratt", prattOrHowe(4, false), 4),
  trussSymbol("trusses.howe", prattOrHowe(4, true), 4),
  trussSymbol("trusses.warren", warren(4), 4),
  trussSymbol("trusses.roof", roofTruss(), 4),
  {
    id: "trusses.aFrame",
    size: { width: 160, height: 120 },
    preview: { width: 30, height: 23 },
    draw: (w, h) => {
      const { A, B, C, D, E } = aFrame();
      const at = (p: Pt) => ({ x: p.x * w, y: p.y * h });
      const bar = (p: Pt, q: Pt): SymbolPrimitive => ({
        tag: "line",
        x1: at(p).x,
        y1: at(p).y,
        x2: at(q).x,
        y2: at(q).y,
        style: "ink",
      });
      return [
        bar(A, C),
        bar(B, C),
        bar(D, E),
        ...pinSupport(at(A)),
        ...pinSupport(at(B)),
        ...[A, B, C, D, E].map((p): SymbolPrimitive => ({
          tag: "circle",
          cx: at(p).x,
          cy: at(p).y,
          r: 3,
          style: "solid",
        })),
      ];
    },
    ports: Object.values(aFrame()),
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { ...aFrame().A, side: "left" },
      { ...aFrame().B, side: "right" },
      { ...aFrame().C, side: "above" },
      { ...aFrame().D, side: "left" },
      { ...aFrame().E, side: "right" },
    ],
    defaultLabel: "A, B, C, D, E",
    hideIconLabel: true,
  },
  {
    id: "trusses.cable",
    size: { width: 220, height: 120 },
    preview: { width: 46, height: 25 },
    draw: (w, h) => {
      const pts = loadedCable().map((p) => ({ x: p.x * w, y: p.y * h }));
      const wall = (p: Pt, left: boolean): SymbolPrimitive[] => {
        const x = left ? p.x - 4 : p.x + 4;
        return [
          { tag: "line", x1: x, y1: p.y - 14, x2: x, y2: p.y + 14, style: "ink" },
          ...[-12, -6, 0, 6].map((dy): SymbolPrimitive => ({
            tag: "line",
            x1: x,
            y1: p.y + dy,
            x2: x + (left ? -6 : 6),
            y2: p.y + dy + 6,
            style: "hatch",
          })),
        ];
      };
      return [
        ...pts.slice(1).map((p, i): SymbolPrimitive => ({
          tag: "line",
          x1: pts[i].x,
          y1: pts[i].y,
          x2: p.x,
          y2: p.y,
          style: "ink",
        })),
        ...wall(pts[0], true),
        ...wall(pts[4], false),
        // Cargas colgadas: flechas hacia abajo desde B, C y D.
        ...pts
          .slice(1, 4)
          .flatMap((p): SymbolPrimitive[] => [
            { tag: "line", x1: p.x, y1: p.y + 3, x2: p.x, y2: p.y + 26, style: "ink" },
            arrowHead(p.x, p.y + 32, Math.PI / 2, 6),
          ]),
        ...pts.map((p): SymbolPrimitive => ({
          tag: "circle",
          cx: p.x,
          cy: p.y,
          r: 3,
          style: "solid",
        })),
      ];
    },
    ports: loadedCable(),
    labelAt: { x: 0.5, y: 0 },
    labelSlots: loadedCable().map((p) => ({ ...p, side: "above" as const })),
    defaultLabel: "A, B, C, D, E",
    hideIconLabel: true,
  },
];

/** Orden de las armaduras, al final de la galería Estática. */
export const TRUSSES_ITEMS: string[] = [
  "trusses.pratt",
  "trusses.howe",
  "trusses.warren",
  "trusses.roof",
  "trusses.aFrame",
  "trusses.cable",
];
