/**
 * Química orgánica (ADR-0110): las estructuras y flechas de los libros de
 * orgánica (McMurry, Wade, Clayden), solo dibujo, con las convenciones
 * de la ACS: fórmulas de esqueleto con ángulos de 120°, anillos
 * regulares, dobles enlaces del anillo por dentro y más cortos, cuñas, y
 * las flechas de reacción y de mecanismo. Van al final de la galería
 * Térmica y fluidos (ADR-0099), junto a los procesos químicos (ADR-0109).
 *
 * Los enlaces sueltos se giran a cualquier ángulo (Girar en el
 * Inspector) y cada vértice de un anillo o de una cadena es un punto de
 * conexión, para colgarle un sustituyente con una línea.
 */
import { arrowHead, type SymbolDef, type SymbolPrimitive } from "./primitives";

type Pt = { x: number; y: number };

const seg = (a: Pt, b: Pt, style: SymbolPrimitive["style"] = "ink"): SymbolPrimitive => ({
  tag: "line",
  x1: a.x,
  y1: a.y,
  x2: b.x,
  y2: b.y,
  style,
});

const rad = (deg: number) => (deg * Math.PI) / 180;

// --- Anillos ----------------------------------------------------------

/** Vértices de un polígono regular de `n` lados con un vértice arriba,
    en fracciones del marco (inscrito en él). */
export function ringVertices(n: number): Pt[] {
  const pts = Array.from({ length: n }, (_, k) => {
    const a = rad(-90 + (360 * k) / n);
    return { x: Math.cos(a), y: Math.sin(a) };
  });
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return pts.map((p) => ({ x: (p.x - x0) / (x1 - x0), y: (p.y - y0) / (y1 - y0) }));
}

/** Segunda raya de un doble enlace de anillo: por dentro (hacia `center`),
    a 0.18 del largo del enlace y recortada 0.15 en cada punta (ACS). */
function innerBond(a: Pt, b: Pt, center: Pt): SymbolPrimitive {
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
  let n = { x: -u.y, y: u.x };
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if ((center.x - mid.x) * n.x + (center.y - mid.y) * n.y < 0) n = { x: -n.x, y: -n.y };
  const off = 0.18 * L;
  const cut = 0.15 * L;
  return seg(
    { x: a.x + n.x * off + u.x * cut, y: a.y + n.y * off + u.y * cut },
    { x: b.x + n.x * off - u.x * cut, y: b.y + n.y * off - u.y * cut },
  );
}

/** Un anillo de esqueleto: sus lados y, en `doubles` (índice del lado
    que sale del vértice k), la segunda raya por dentro. */
function drawRing(pts: Pt[], doubles: number[]): SymbolPrimitive[] {
  const n = pts.length;
  const c = { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
  return [
    { tag: "polygon", points: pts, style: "ink" },
    ...doubles.map((k) => innerBond(pts[k], pts[(k + 1) % n], c)),
  ];
}

const scaled = (pts: Pt[], w: number, h: number) => pts.map((p) => ({ x: p.x * w, y: p.y * h }));

/** Hexágono regular con el lado de 30 px: 52 × 60. */
const HEX = { width: 52, height: 60 };

/** Naftaleno: dos hexágonos que comparten el lado vertical de en medio.
    Vértices 0–9 en el contorno (empezando arriba a la izquierda) y el
    lado común entre los vértices 2 y 7. */
export function naphthalene(): {
  atoms: Pt[];
  bonds: [number, number][];
  doubles: [number, number][];
} {
  const s = Math.sqrt(3) / 2;
  // En unidades del largo de enlace, con el lado común en x = 0.
  const raw: Pt[] = [
    { x: -s, y: -1 }, // 0: arriba, anillo izquierdo
    { x: 0, y: -0.5 }, // 1: unión de arriba
    { x: s, y: -1 }, // 2: arriba, anillo derecho
    { x: 2 * s, y: -0.5 },
    { x: 2 * s, y: 0.5 },
    { x: s, y: 1 },
    { x: 0, y: 0.5 }, // 6: unión de abajo
    { x: -s, y: 1 },
    { x: -2 * s, y: 0.5 },
    { x: -2 * s, y: -0.5 },
  ];
  const atoms = raw.map((p) => ({ x: (p.x + 2 * s) / (4 * s), y: (p.y + 1) / 2 }));
  const bonds: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 8],
    [8, 9],
    [9, 0],
    [1, 6],
  ];
  // Una estructura de Kekulé: cada átomo en un solo doble enlace.
  const doubles: [number, number][] = [
    [0, 9],
    [1, 2],
    [3, 4],
    [5, 6],
    [7, 8],
  ];
  return { atoms, bonds, doubles };
}

/** Silla del ciclohexano: el anillo en 3D (carbonos alternados ±h sobre
    un hexágono regular), visto desde 25° arriba. Así los lados opuestos
    salen paralelos, como en los libros. */
export function chair(): Pt[] {
  const h = 0.3;
  const e = rad(25);
  const pts = Array.from({ length: 6 }, (_, k) => {
    const t = rad(60 * k);
    const z = k % 2 ? -h : h;
    return { x: Math.cos(t), y: -(z * Math.cos(e) + Math.sin(t) * Math.sin(e)) };
  });
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return pts.map((p) => ({
    x: 0.04 + (0.92 * (p.x - x0)) / (x1 - x0),
    y: 0.08 + (0.84 * (p.y - y0)) / (y1 - y0),
  }));
}

/** Cadena en zigzag de `n` carbonos: enlaces a ±30° de la horizontal, así
    el ángulo entre enlaces es de 120°. */
export function zigzag(n: number): Pt[] {
  return Array.from({ length: n }, (_, k) => ({
    x: 0.04 + (0.92 * k) / (n - 1),
    y: k % 2 ? 0.2 : 0.8,
  }));
}

/** Punta de media flecha (arpón): solo la barba de un lado. */
function halfHead(tip: Pt, angle: number, side: 1 | -1, size = 8): SymbolPrimitive {
  const back = { x: tip.x - Math.cos(angle) * size, y: tip.y - Math.sin(angle) * size };
  const n = { x: -Math.sin(angle) * side, y: Math.cos(angle) * side };
  return {
    tag: "polygon",
    points: [tip, { x: back.x + n.x * size * 0.45, y: back.y + n.y * size * 0.45 }, back],
    style: "fill",
  };
}

/** Flecha curva de mecanismo: de `a` a `b` pasando por arriba, con punta
    completa (par de electrones) o media (un electrón). */
function curvedArrow(w: number, h: number, half: boolean): SymbolPrimitive[] {
  const a = { x: 0.1 * w, y: 0.85 * h };
  const b = { x: 0.9 * w, y: 0.85 * h };
  const c1 = { x: 0.2 * w, y: -0.15 * h };
  const c2 = { x: 0.8 * w, y: -0.15 * h };
  const angle = Math.atan2(b.y - c2.y, b.x - c2.x);
  const size = 8;
  const end = { x: b.x - Math.cos(angle) * size * 0.8, y: b.y - Math.sin(angle) * size * 0.8 };
  return [
    {
      tag: "path",
      d: `M ${a.x} ${a.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${end.x} ${end.y}`,
      style: "ink",
    },
    half ? halfHead(b, angle, -1, size) : arrowHead(b.x, b.y, angle, size),
  ];
}

/** Carbonilo en fracciones de su marco de 60 × 50: O arriba, C, y los
    dos enlaces a R a 120° del C=O (y entre sí). */
export const CARBONYL: Pt[] = (() => {
  const [w, h] = [60, 50];
  const C = { x: 0.5 * w, y: 0.58 * h };
  const L = 0.46 * h;
  const R = (sign: number) => ({
    x: C.x + sign * L * Math.cos(rad(30)),
    y: C.y + L * Math.sin(rad(30)),
  });
  return [{ x: 0.5 * w, y: C.y - L }, C, R(-1), R(1)].map((p) => ({ x: p.x / w, y: p.y / h }));
})();

const BOND = { width: 40, height: 12 };
const BOND_PORTS = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
];

export const ORGANIC_SYMBOLS: SymbolDef[] = [
  {
    id: "organic.benzene",
    size: HEX,
    preview: { width: 21, height: 24 },
    draw: (w, h) => drawRing(scaled(ringVertices(6), w, h), [0, 2, 4]),
    ports: ringVertices(6),
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.benzeneAromatic",
    size: HEX,
    preview: { width: 21, height: 24 },
    draw: (w, h) => {
      const pts = scaled(ringVertices(6), w, h);
      // El círculo, a 0.62 de la apotema.
      const apothem = (Math.sqrt(3) / 2) * (h / 2);
      return [
        { tag: "polygon", points: pts, style: "ink" },
        { tag: "circle", cx: w / 2, cy: h / 2, r: 0.62 * Math.min(apothem, w / 2), style: "ink" },
      ];
    },
    ports: ringVertices(6),
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.cyclohexane",
    size: HEX,
    preview: { width: 21, height: 24 },
    draw: (w, h) => drawRing(scaled(ringVertices(6), w, h), []),
    ports: ringVertices(6),
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.cyclopentane",
    // Pentágono regular con el lado de 30 px.
    size: { width: 49, height: 46 },
    preview: { width: 24, height: 23 },
    draw: (w, h) => drawRing(scaled(ringVertices(5), w, h), []),
    ports: ringVertices(5),
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.naphthalene",
    size: { width: 104, height: 60 },
    preview: { width: 36, height: 21 },
    draw: (w, h) => {
      const { atoms, bonds, doubles } = naphthalene();
      const P = scaled(atoms, w, h);
      // Centro de cada anillo, para poner la segunda raya por dentro.
      const left = { x: 0.25 * w, y: 0.5 * h };
      const right = { x: 0.75 * w, y: 0.5 * h };
      return [
        ...bonds.map(([a, b]) => seg(P[a], P[b])),
        ...doubles.map(([a, b]) => {
          const mx = (P[a].x + P[b].x) / 2;
          return innerBond(P[a], P[b], mx < 0.5 * w - 1 ? left : mx > 0.5 * w + 1 ? right : left);
        }),
      ];
    },
    ports: naphthalene().atoms,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.chair",
    size: { width: 90, height: 50 },
    preview: { width: 36, height: 20 },
    draw: (w, h) => [{ tag: "polygon", points: scaled(chair(), w, h), style: "ink" }],
    ports: chair(),
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.zigzag",
    // Seis carbonos con enlaces de 30 px: 5 × 26 de ancho.
    size: { width: 140, height: 25 },
    preview: { width: 38, height: 10 },
    draw: (w, h) => {
      const P = scaled(zigzag(6), w, h);
      return [
        {
          tag: "path",
          d: P.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" "),
          style: "ink",
        },
      ];
    },
    ports: zigzag(6),
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.doubleBond",
    size: BOND,
    preview: { width: 30, height: 9 },
    draw: (w, h) => [
      seg({ x: 0, y: h / 2 - 2.6 }, { x: w, y: h / 2 - 2.6 }),
      seg({ x: 0, y: h / 2 + 2.6 }, { x: w, y: h / 2 + 2.6 }),
    ],
    ports: BOND_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.tripleBond",
    size: BOND,
    preview: { width: 30, height: 9 },
    draw: (w, h) => [-4, 0, 4].map((d) => seg({ x: 0, y: h / 2 + d }, { x: w, y: h / 2 + d })),
    ports: BOND_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.wedge",
    size: BOND,
    preview: { width: 30, height: 9 },
    // Cuña llena: el enlace sale hacia el lector; la punta en el centro
    // estereogénico (a la izquierda).
    draw: (w, h) => [
      {
        tag: "polygon",
        points: [
          { x: 0, y: h / 2 },
          { x: w, y: h / 2 - 3.5 },
          { x: w, y: h / 2 + 3.5 },
        ],
        style: "fill",
      },
    ],
    ports: BOND_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.hashedWedge",
    size: BOND,
    preview: { width: 30, height: 9 },
    // Cuña punteada: el enlace se aleja; rayas que crecen desde la punta.
    draw: (w, h) =>
      Array.from({ length: 7 }, (_, k) => {
        const t = (k + 0.5) / 7;
        const half = 1 + 3.5 * t;
        return seg({ x: t * w, y: h / 2 - half }, { x: t * w, y: h / 2 + half });
      }),
    ports: BOND_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.carbonyl",
    size: { width: 60, height: 50 },
    preview: { width: 24, height: 20 },
    draw: (w, h) => {
      const [O, C, R1, R2] = scaled(CARBONYL, w, h);
      return [
        seg({ x: C.x - 2.6, y: C.y }, { x: O.x - 2.6, y: O.y }),
        seg({ x: C.x + 2.6, y: C.y }, { x: O.x + 2.6, y: O.y }),
        seg(C, R1),
        seg(C, R2),
      ];
    },
    ports: [CARBONYL[0], CARBONYL[2], CARBONYL[3]],
    labelAt: { x: 0.5, y: 0.12 },
    labelSlots: [
      { ...CARBONYL[0], side: "above" },
      { ...CARBONYL[2], side: "left" },
      { ...CARBONYL[3], side: "right" },
    ],
    defaultLabel: "O, R, R'",
    hideIconLabel: true,
  },
  {
    id: "organic.fischer",
    size: { width: 70, height: 80 },
    preview: { width: 21, height: 24 },
    draw: (w, h) => [
      seg({ x: w / 2, y: 0.08 * h }, { x: w / 2, y: 0.92 * h }),
      seg({ x: 0.08 * w, y: h / 2 }, { x: 0.92 * w, y: h / 2 }),
    ],
    ports: [
      { x: 0.5, y: 0.08 },
      { x: 0.92, y: 0.5 },
      { x: 0.5, y: 0.92 },
      { x: 0.08, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.5, y: 0.08, side: "above" },
      { x: 0.08, y: 0.5, side: "left" },
      { x: 0.92, y: 0.5, side: "right" },
      { x: 0.5, y: 0.92, side: "below" },
    ],
    // D-gliceraldehído.
    defaultLabel: "CHO, H, OH, CH_2OH",
    hideIconLabel: true,
  },
  {
    id: "organic.newman",
    size: { width: 80, height: 80 },
    preview: { width: 24, height: 24 },
    draw: (w, h) => {
      const c = { x: w / 2, y: h / 2 };
      const R = 0.2 * Math.min(w, h);
      const L = 0.42 * Math.min(w, h);
      const at = (deg: number, r: number) => ({
        x: c.x + r * Math.cos(rad(deg)),
        y: c.y - r * Math.sin(rad(deg)),
      });
      return [
        { tag: "circle", cx: c.x, cy: c.y, r: R, style: "solid" },
        // Carbono de atrás: del borde del círculo, alternados (escalonada).
        ...[30, 150, 270].map((d) => seg(at(d, R), at(d, L))),
        // Carbono de adelante: del centro.
        ...[90, 210, 330].map((d) => seg(c, at(d, L))),
      ];
    },
    ports: [90, 210, 330, 30, 150, 270].map((d) => ({
      x: 0.5 + 0.42 * Math.cos(rad(d)),
      y: 0.5 - 0.42 * Math.sin(rad(d)),
    })),
    labelAt: { x: 0.5, y: 0 },
    labelSlots: [
      { x: 0.5, y: 0.08, side: "above" },
      { x: 0.5 + 0.42 * Math.cos(rad(210)), y: 0.5 - 0.42 * Math.sin(rad(210)), side: "left" },
      { x: 0.5 + 0.42 * Math.cos(rad(330)), y: 0.5 - 0.42 * Math.sin(rad(330)), side: "right" },
      { x: 0.5 + 0.42 * Math.cos(rad(30)), y: 0.5 - 0.42 * Math.sin(rad(30)), side: "right" },
      { x: 0.5 + 0.42 * Math.cos(rad(150)), y: 0.5 - 0.42 * Math.sin(rad(150)), side: "left" },
      { x: 0.5, y: 0.92, side: "below" },
    ],
    defaultLabel: "H, H, H, H, H, H",
    hideIconLabel: true,
  },
  {
    id: "organic.reactionArrow",
    size: { width: 120, height: 50 },
    preview: { width: 36, height: 15 },
    draw: (w, h) => [
      seg({ x: 0.04 * w, y: h / 2 }, { x: 0.96 * w - 8, y: h / 2 }),
      arrowHead(0.96 * w, h / 2, 0, 9),
    ],
    ports: [
      { x: 0.04, y: 0.5 },
      { x: 0.96, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0.5 },
    labelSlots: [
      { x: 0.5, y: 0.5, side: "above" },
      { x: 0.5, y: 0.5, side: "below" },
    ],
    // Reactivo arriba y condiciones abajo.
    defaultLabel: "H_2SO_4, \\Delta",
    hideIconLabel: true,
  },
  {
    id: "organic.equilibrium",
    size: { width: 120, height: 50 },
    preview: { width: 36, height: 15 },
    // Dos arpones: el de ida con la barba arriba y el de vuelta abajo.
    draw: (w, h) => {
      const [y1, y2] = [h / 2 - 3, h / 2 + 3];
      const [x0, x1] = [0.04 * w, 0.96 * w];
      return [
        seg({ x: x0, y: y1 }, { x: x1, y: y1 }),
        halfHead({ x: x1, y: y1 }, 0, -1, 10),
        seg({ x: x0, y: y2 }, { x: x1, y: y2 }),
        halfHead({ x: x0, y: y2 }, Math.PI, -1, 10),
      ];
    },
    ports: [
      { x: 0.04, y: 0.5 },
      { x: 0.96, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0.3 },
  },
  {
    id: "organic.retro",
    size: { width: 90, height: 30 },
    preview: { width: 33, height: 11 },
    // Flecha retrosintética: dos rayas y punta abierta.
    draw: (w, h) => {
      const tip = { x: 0.96 * w, y: h / 2 };
      const back = tip.x - 10;
      return [
        seg({ x: 0.04 * w, y: h / 2 - 3 }, { x: back + 2, y: h / 2 - 3 }),
        seg({ x: 0.04 * w, y: h / 2 + 3 }, { x: back + 2, y: h / 2 + 3 }),
        seg({ x: back, y: h / 2 - 9 }, tip),
        seg({ x: back, y: h / 2 + 9 }, tip),
      ];
    },
    ports: [
      { x: 0.04, y: 0.5 },
      { x: 0.96, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.curvedArrow",
    size: { width: 80, height: 40 },
    preview: { width: 30, height: 15 },
    draw: (w, h) => curvedArrow(w, h, false),
    ports: [
      { x: 0.1, y: 0.85 },
      { x: 0.9, y: 0.85 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "organic.fishhook",
    size: { width: 80, height: 40 },
    preview: { width: 30, height: 15 },
    draw: (w, h) => curvedArrow(w, h, true),
    ports: [
      { x: 0.1, y: 0.85 },
      { x: 0.9, y: 0.85 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
];

/** Orden de la química orgánica, al final de Térmica y fluidos. */
export const ORGANIC_ITEMS: string[] = ORGANIC_SYMBOLS.map((s) => s.id);
