/**
 * Biblioteca Eléctrica (ADR-0016): símbolos de libro de circuitos
 * (ANSI/IEEE 315, los de Hayt, Alexander–Sadiku, Nilsson), solo dibujo,
 * sin cálculo — el bloque Circuito (ADR-0014) es el que resuelve.
 *
 * Todos los de dos terminales están en horizontal en su marco natural,
 * con sus terminales en los extremos a media altura (puntos de conexión
 * 0 y 1): girarlos 90° los pone en vertical, con la terminal 0 arriba.
 */
import { arrowHead, type LinePreset, type SymbolDef, type SymbolPrimitive } from "./primitives";

/** Extremos del cuerpo de un símbolo de dos terminales: las patas van
    de 0 a `a` y de `b` a `w`. */
function body(w: number, fraction = 0.6) {
  const a = (w * (1 - fraction)) / 2;
  return { a, b: w - a };
}

function leads(w: number, h: number, a: number, b: number): SymbolPrimitive[] {
  return [
    { tag: "line", x1: 0, y1: h / 2, x2: a, y2: h / 2, style: "ink" },
    { tag: "line", x1: b, y1: h / 2, x2: w, y2: h / 2, style: "ink" },
  ];
}

const TWO_PORTS = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
];

/** Fuente o instrumento circular: círculo centrado con patas. */
function circleBody(w: number, h: number) {
  const r = Math.min(h / 2 - 1, w * 0.22);
  const cx = w / 2;
  const cy = h / 2;
  return {
    r,
    cx,
    cy,
    prims: [
      ...leads(w, h, cx - r, cx + r),
      { tag: "circle", cx, cy, r, style: "solid" } as SymbolPrimitive,
    ],
  };
}

export const ELECTRICAL_SYMBOLS: SymbolDef[] = [
  {
    id: "electrical.resistor",
    size: { width: 80, height: 20 },
    draw: (w, h) => {
      const { a, b } = body(w);
      const peaks = 6;
      const step = (b - a) / peaks;
      const amp = h / 2 - 1;
      let d = `M ${a} ${h / 2}`;
      for (let i = 0; i < peaks; i++) {
        const x = a + step * (i + 0.5);
        d += ` L ${x} ${h / 2 + (i % 2 === 0 ? -amp : amp)}`;
      }
      d += ` L ${b} ${h / 2}`;
      return [...leads(w, h, a, b), { tag: "path", d, style: "ink" }];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "R",
  },
  {
    id: "electrical.capacitor",
    size: { width: 80, height: 32 },
    draw: (w, h) => {
      const gap = 4;
      const a = w / 2 - gap;
      const b = w / 2 + gap;
      return [
        ...leads(w, h, a, b),
        { tag: "line", x1: a, y1: 0, x2: a, y2: h, style: "ink" },
        { tag: "line", x1: b, y1: 0, x2: b, y2: h, style: "ink" },
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "C",
  },
  {
    id: "electrical.inductor",
    size: { width: 80, height: 20 },
    draw: (w, h) => {
      const { a, b } = body(w);
      const turns = 4;
      const r = (b - a) / turns / 2;
      let d = `M ${a} ${h / 2}`;
      for (let i = 0; i < turns; i++) d += ` A ${r} ${r} 0 0 1 ${a + 2 * r * (i + 1)} ${h / 2}`;
      return [...leads(w, h, a, b), { tag: "path", d, style: "ink" }];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "L",
  },
  {
    id: "electrical.battery",
    size: { width: 80, height: 32 },
    draw: (w, h) => {
      // Placa larga (+) a la izquierda, corta (−) a la derecha.
      const a = w / 2 - 4;
      const b = w / 2 + 4;
      return [
        ...leads(w, h, a, b),
        { tag: "line", x1: a, y1: 0, x2: a, y2: h, style: "ink" },
        { tag: "line", x1: b, y1: h * 0.25, x2: b, y2: h * 0.75, style: "ink" },
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "V",
  },
  {
    id: "electrical.voltageSource",
    size: { width: 80, height: 40 },
    draw: (w, h) => {
      // Terminal 0 (izquierda; arriba al girarla) es la positiva.
      const { r, cx, cy, prims } = circleBody(w, h);
      const s = r * 0.28;
      const px = cx - r * 0.5;
      const mx = cx + r * 0.5;
      return [
        ...prims,
        { tag: "line", x1: px - s, y1: cy, x2: px + s, y2: cy, style: "ink" },
        { tag: "line", x1: px, y1: cy - s, x2: px, y2: cy + s, style: "ink" },
        { tag: "line", x1: mx, y1: cy - s, x2: mx, y2: cy + s, style: "ink" },
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "v_s",
  },
  {
    id: "electrical.currentSource",
    size: { width: 80, height: 40 },
    draw: (w, h) => {
      // La flecha apunta a la terminal 1.
      const { r, cx, cy, prims } = circleBody(w, h);
      const x0 = cx - r * 0.6;
      const x1 = cx + r * 0.6;
      return [
        ...prims,
        { tag: "line", x1: x0, y1: cy, x2: x1 - 5, y2: cy, style: "ink" },
        arrowHead(x1, cy, 0, 6),
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "i_s",
  },
  {
    id: "electrical.acSource",
    size: { width: 80, height: 40 },
    draw: (w, h) => {
      const { r, cx, cy, prims } = circleBody(w, h);
      const half = r * 0.55;
      const amp = r * 0.35;
      // Un período de seno con dos arcos de Bézier cúbica.
      const d =
        `M ${cx - half} ${cy} C ${cx - half * 0.6} ${cy - amp * 1.3}, ${cx - half * 0.4} ${cy - amp * 1.3}, ${cx} ${cy}` +
        ` S ${cx + half * 0.6} ${cy + amp * 1.3}, ${cx + half} ${cy}`;
      return [...prims, { tag: "path", d, style: "ink" }];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "v_s",
  },
  {
    id: "electrical.ground",
    size: { width: 24, height: 24 },
    draw: (w, h) => {
      const y0 = h * 0.45;
      const gap = (h - y0) / 3;
      return [
        { tag: "line", x1: w / 2, y1: 0, x2: w / 2, y2: y0, style: "ink" },
        { tag: "line", x1: 0, y1: y0, x2: w, y2: y0, style: "ink" },
        { tag: "line", x1: w * 0.2, y1: y0 + gap, x2: w * 0.8, y2: y0 + gap, style: "ink" },
        {
          tag: "line",
          x1: w * 0.38,
          y1: y0 + 2 * gap,
          x2: w * 0.62,
          y2: y0 + 2 * gap,
          style: "ink",
        },
      ];
    },
    ports: [{ x: 0.5, y: 0 }],
    labelAt: { x: 1, y: 0.5 },
  },
  {
    id: "electrical.switch",
    size: { width: 80, height: 24 },
    draw: (w, h) => {
      const { a, b } = body(w, 0.5);
      const y = h / 2;
      return [
        ...leads(w, h, a, b),
        { tag: "circle", cx: a, cy: y, r: 2.5, style: "solid" },
        { tag: "circle", cx: b, cy: y, r: 2.5, style: "solid" },
        { tag: "line", x1: a, y1: y, x2: b - 2, y2: 1, style: "ink" },
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 1 },
    defaultLabel: "S",
  },
  {
    id: "electrical.diode",
    size: { width: 80, height: 24 },
    draw: (w, h) => {
      // Ánodo en la terminal 0, cátodo (la barra) en la 1.
      const half = h / 2 - 1;
      const a = w / 2 - half;
      const b = w / 2 + half;
      return [
        ...leads(w, h, a, b),
        {
          tag: "polygon",
          points: [
            { x: a, y: h / 2 - half },
            { x: a, y: h / 2 + half },
            { x: b, y: h / 2 },
          ],
          style: "solid",
        },
        { tag: "line", x1: b, y1: h / 2 - half, x2: b, y2: h / 2 + half, style: "ink" },
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "D",
  },
  {
    id: "electrical.ammeter",
    size: { width: 80, height: 40 },
    draw: (w, h) => {
      const { r, cx, cy, prims } = circleBody(w, h);
      return [...prims, { tag: "text", x: cx, y: cy, text: "A", size: r * 1.1, style: "fill" }];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.voltmeter",
    size: { width: 80, height: 40 },
    draw: (w, h) => {
      const { r, cx, cy, prims } = circleBody(w, h);
      return [...prims, { tag: "text", x: cx, y: cy, text: "V", size: r * 1.1, style: "fill" }];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.opamp",
    size: { width: 80, height: 60 },
    draw: (w, h) => {
      const a = w * 0.15;
      const b = w * 0.85;
      const s = 3.5;
      const yMinus = h * 0.3;
      const yPlus = h * 0.7;
      const sx = a + 8;
      return [
        { tag: "line", x1: 0, y1: yMinus, x2: a, y2: yMinus, style: "ink" },
        { tag: "line", x1: 0, y1: yPlus, x2: a, y2: yPlus, style: "ink" },
        { tag: "line", x1: b, y1: h / 2, x2: w, y2: h / 2, style: "ink" },
        {
          tag: "polygon",
          points: [
            { x: a, y: 0 },
            { x: a, y: h },
            { x: b, y: h / 2 },
          ],
          style: "solid",
        },
        // Entrada inversora (−) arriba, no inversora (+) abajo.
        { tag: "line", x1: sx - s, y1: yMinus, x2: sx + s, y2: yMinus, style: "ink" },
        { tag: "line", x1: sx - s, y1: yPlus, x2: sx + s, y2: yPlus, style: "ink" },
        { tag: "line", x1: sx, y1: yPlus - s, x2: sx, y2: yPlus + s, style: "ink" },
      ];
    },
    ports: [
      { x: 0, y: 0.3 },
      { x: 0, y: 0.7 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.node",
    size: { width: 8, height: 8 },
    preview: { width: 10, height: 10 },
    draw: (w, h) => [{ tag: "circle", cx: w / 2, cy: h / 2, r: Math.min(w, h) / 2, style: "fill" }],
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 1, y: 0 },
  },
];

export const ELECTRICAL_LINES: LinePreset[] = [
  // Un cable es una línea sin puntas; sus extremos se enganchan a las
  // terminales de los símbolos.
  { id: "electrical.wire", dx: 80, dy: 0, arrowStart: false, arrowEnd: false },
];

/** Orden de la galería "Eléctrica" de la cinta. */
export const ELECTRICAL_ITEMS: string[] = [
  "electrical.resistor",
  "electrical.capacitor",
  "electrical.inductor",
  "electrical.battery",
  "electrical.voltageSource",
  "electrical.currentSource",
  "electrical.acSource",
  "electrical.ground",
  "electrical.switch",
  "electrical.diode",
  "electrical.ammeter",
  "electrical.voltmeter",
  "electrical.opamp",
  "electrical.node",
  "electrical.wire",
];
