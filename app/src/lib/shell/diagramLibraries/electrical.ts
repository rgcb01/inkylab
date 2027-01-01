/**
 * Biblioteca Eléctrica (ADR-0016): símbolos de libro de circuitos
 * (ANSI/IEEE 315, los de Hayt, Alexander–Sadiku, Nilsson), solo dibujo,
 * sin cálculo — el bloque Circuito (ADR-0014) es el que resuelve.
 *
 * Fuentes dependientes, transistores, transformador, compuertas lógicas y
 * flip-flop: ADR-0097.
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

/** Fuente dependiente: rombo centrado con patas (Alexander–Sadiku). */
function diamondBody(w: number, h: number) {
  const r = Math.min(h / 2 - 1, w * 0.24);
  const cx = w / 2;
  const cy = h / 2;
  return {
    r,
    cx,
    cy,
    prims: [
      ...leads(w, h, cx - r, cx + r),
      {
        tag: "polygon",
        points: [
          { x: cx - r, y: cy },
          { x: cx, y: cy - r },
          { x: cx + r, y: cy },
          { x: cx, y: cy + r },
        ],
        style: "solid",
      } as SymbolPrimitive,
    ],
  };
}

/** Signos + (en `px`) y − (en `mx`) de una fuente de voltaje. */
function polarity(px: number, mx: number, cy: number, s: number): SymbolPrimitive[] {
  return [
    { tag: "line", x1: px - s, y1: cy, x2: px + s, y2: cy, style: "ink" },
    { tag: "line", x1: px, y1: cy - s, x2: px, y2: cy + s, style: "ink" },
    { tag: "line", x1: mx, y1: cy - s, x2: mx, y2: cy + s, style: "ink" },
  ];
}

/** Triángulo del diodo (ánodo a la izquierda) centrado en `y`, con su
    barra; devuelve también los extremos del cuerpo. */
function diodeBody(w: number, y: number, half: number) {
  const a = w / 2 - half;
  const b = w / 2 + half;
  const prims: SymbolPrimitive[] = [
    { tag: "line", x1: 0, y1: y, x2: a, y2: y, style: "ink" },
    { tag: "line", x1: b, y1: y, x2: w, y2: y, style: "ink" },
    {
      tag: "polygon",
      points: [
        { x: a, y: y - half },
        { x: a, y: y + half },
        { x: b, y },
      ],
      style: "solid",
    },
  ];
  return { a, b, prims };
}

/** Flecha corta recta de (x0, y0) a (x1, y1), con punta. */
function shortArrow(x0: number, y0: number, x1: number, y1: number, size = 4): SymbolPrimitive[] {
  const angle = Math.atan2(y1 - y0, x1 - x0);
  return [
    {
      tag: "line",
      x1: x0,
      y1: y0,
      x2: x1 - size * 0.8 * Math.cos(angle),
      y2: y1 - size * 0.8 * Math.sin(angle),
      style: "ink",
    },
    arrowHead(x1, y1, angle, size),
  ];
}

// --- Compuertas lógicas (ANSI/IEEE 91, las «de forma distintiva») ------
// Marco 80 × 50: entradas a la izquierda al 30 % y 70 % de la altura,
// salida a la derecha a media altura. El cuerpo va de `GA` a `GB`.

const GATE_PORTS = [
  { x: 0, y: 0.3 },
  { x: 0, y: 0.7 },
  { x: 1, y: 0.5 },
];
const gateA = (w: number) => w * 0.2;
const gateB = (w: number) => w * 0.8;
const BUBBLE = 3;

/** Patas de entrada (hasta `x`) y de salida (desde `xOut`). */
function gateLeads(w: number, h: number, x: number, xOut: number): SymbolPrimitive[] {
  return [
    { tag: "line", x1: 0, y1: h * 0.3, x2: x, y2: h * 0.3, style: "ink" },
    { tag: "line", x1: 0, y1: h * 0.7, x2: x, y2: h * 0.7, style: "ink" },
    { tag: "line", x1: xOut, y1: h / 2, x2: w, y2: h / 2, style: "ink" },
  ];
}

/** Cuerpo de AND: recto atrás, medio círculo adelante, hasta `right`. */
function andBody(w: number, h: number, right: number): SymbolPrimitive {
  const a = gateA(w);
  const m = right - h / 2;
  return {
    tag: "path",
    d: `M ${a} 0 L ${m} 0 A ${h / 2} ${h / 2} 0 0 1 ${m} ${h} L ${a} ${h} Z`,
    style: "solid",
  };
}

/** Cuerpo de OR: la parte de atrás cóncava y la punta en `right`. */
function orBody(w: number, h: number, right: number): SymbolPrimitive {
  const a = gateA(w);
  const c = a + (right - a) * 0.6;
  return {
    tag: "path",
    d: `M ${a} 0 Q ${c} 0 ${right} ${h / 2} Q ${c} ${h} ${a} ${h} Q ${a + 12} ${h / 2} ${a} 0 Z`,
    style: "solid",
  };
}
/** Dónde toca una entrada (al 30 % o 70 %) la parte de atrás del OR. */
const orBack = (a: number) => a + 5;

function bubble(x: number, y: number): SymbolPrimitive {
  return { tag: "circle", cx: x + BUBBLE, cy: y, r: BUBBLE, style: "solid" };
}

/** Transistor bipolar: base a la izquierda, colector arriba y emisor
    abajo; la flecha del emisor sale (NPN) o entra (PNP). */
function bjt(w: number, h: number, npn: boolean): SymbolPrimitive[] {
  const bx = w * 0.4;
  const lx = w * 0.75;
  const e0 = { x: bx, y: h * 0.6 };
  const e1 = { x: lx, y: h * 0.82 };
  const at = (t: number) => ({ x: e0.x + (e1.x - e0.x) * t, y: e0.y + (e1.y - e0.y) * t });
  const angle = Math.atan2(e1.y - e0.y, e1.x - e0.x);
  const tip = npn ? at(0.85) : at(0.2);
  return [
    { tag: "line", x1: 0, y1: h / 2, x2: bx, y2: h / 2, style: "ink" },
    { tag: "line", x1: bx, y1: h * 0.25, x2: bx, y2: h * 0.75, style: "ink" },
    { tag: "line", x1: bx, y1: h * 0.4, x2: lx, y2: h * 0.18, style: "ink" },
    { tag: "line", x1: lx, y1: h * 0.18, x2: lx, y2: 0, style: "ink" },
    { tag: "line", x1: e0.x, y1: e0.y, x2: e1.x, y2: e1.y, style: "ink" },
    { tag: "line", x1: lx, y1: e1.y, x2: lx, y2: h, style: "ink" },
    arrowHead(tip.x, tip.y, npn ? angle : angle + Math.PI, 7),
  ];
}

/** MOSFET de enriquecimiento: compuerta a la izquierda, drenador arriba,
    fuente abajo, canal partido en tres; la flecha del sustrato entra al
    canal (canal N) o sale de él (canal P). */
function mosfet(w: number, h: number, nChannel: boolean): SymbolPrimitive[] {
  const gx = w * 0.32;
  const cx = gx + 7;
  const lx = w * 0.75;
  const yd = h * 0.28;
  const ys = h * 0.72;
  const out: SymbolPrimitive[] = [
    { tag: "line", x1: 0, y1: h / 2, x2: gx, y2: h / 2, style: "ink" },
    { tag: "line", x1: gx, y1: h * 0.25, x2: gx, y2: h * 0.75, style: "ink" },
  ];
  for (const [y0, y1] of [
    [0.2, 0.36],
    [0.42, 0.58],
    [0.64, 0.8],
  ])
    out.push({ tag: "line", x1: cx, y1: h * y0, x2: cx, y2: h * y1, style: "ink" });
  out.push(
    { tag: "line", x1: cx, y1: yd, x2: lx, y2: yd, style: "ink" },
    { tag: "line", x1: lx, y1: yd, x2: lx, y2: 0, style: "ink" },
    { tag: "line", x1: cx, y1: ys, x2: lx, y2: ys, style: "ink" },
    { tag: "line", x1: lx, y1: ys, x2: lx, y2: h, style: "ink" },
    { tag: "line", x1: lx, y1: h / 2, x2: lx, y2: ys, style: "ink" },
  );
  if (nChannel) {
    out.push(
      { tag: "line", x1: cx + 6, y1: h / 2, x2: lx, y2: h / 2, style: "ink" },
      arrowHead(cx + 1, h / 2, Math.PI, 6),
    );
  } else {
    out.push(
      { tag: "line", x1: cx, y1: h / 2, x2: lx - 6, y2: h / 2, style: "ink" },
      arrowHead(lx - 1, h / 2, 0, 6),
    );
  }
  return out;
}

const THREE_TERMINAL = [
  { x: 0, y: 0.5 },
  { x: 0.75, y: 0 },
  { x: 0.75, y: 1 },
];

/** Bobina vertical de `y0` a `y1` en `x`; las vueltas hacia `+x` o `−x`. */
function coil(x: number, y0: number, y1: number, turns: number, toRight: boolean): string {
  const r = (y1 - y0) / turns / 2;
  let d = `M ${x} ${y0}`;
  for (let i = 0; i < turns; i++)
    d += ` A ${r} ${r} 0 0 ${toRight ? 1 : 0} ${x} ${y0 + 2 * r * (i + 1)}`;
  return d;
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
    id: "electrical.dependentVoltageSource",
    size: { width: 80, height: 40 },
    draw: (w, h) => {
      const { r, cx, cy, prims } = diamondBody(w, h);
      return [...prims, ...polarity(cx - r * 0.45, cx + r * 0.45, cy, r * 0.22)];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "\\mu v_x",
  },
  {
    id: "electrical.dependentCurrentSource",
    size: { width: 80, height: 40 },
    draw: (w, h) => {
      const { r, cx, cy, prims } = diamondBody(w, h);
      return [...prims, ...shortArrow(cx - r * 0.55, cy, cx + r * 0.55, cy, 6)];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "\\beta i_b",
  },
  {
    // Resistencia con cursor: la flecha de arriba es la tercera terminal.
    id: "electrical.potentiometer",
    size: { width: 80, height: 36 },
    draw: (w, h) => {
      const { a, b } = body(w);
      const y = h * 0.68;
      const amp = h * 0.24;
      const peaks = 6;
      const step = (b - a) / peaks;
      let d = `M ${a} ${y}`;
      for (let i = 0; i < peaks; i++) {
        const x = a + step * (i + 0.5);
        d += ` L ${x} ${y + (i % 2 === 0 ? -amp : amp)}`;
      }
      d += ` L ${b} ${y}`;
      return [
        { tag: "line", x1: 0, y1: y, x2: a, y2: y, style: "ink" },
        { tag: "line", x1: b, y1: y, x2: w, y2: y, style: "ink" },
        { tag: "path", d, style: "ink" },
        ...shortArrow(w / 2, 0, w / 2, y - amp - 1, 6),
      ];
    },
    ports: [
      { x: 0, y: 0.68 },
      { x: 1, y: 0.68 },
      { x: 0.5, y: 0 },
    ],
    labelAt: { x: 0.5, y: 1 },
    defaultLabel: "R",
  },
  {
    // Placa recta (+) a la izquierda, curva (−) a la derecha.
    id: "electrical.electrolyticCapacitor",
    size: { width: 80, height: 32 },
    draw: (w, h) => {
      const a = w / 2 - 4;
      const b = w / 2 + 4;
      return [
        ...leads(w, h, a, b),
        { tag: "line", x1: a, y1: 0, x2: a, y2: h, style: "ink" },
        { tag: "path", d: `M ${b + 4} 0 Q ${b - 2} ${h / 2} ${b + 4} ${h}`, style: "ink" },
        { tag: "line", x1: a - 9, y1: 4, x2: a - 3, y2: 4, style: "ink" },
        { tag: "line", x1: a - 6, y1: 1, x2: a - 6, y2: 7, style: "ink" },
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "C",
  },
  {
    id: "electrical.fuse",
    size: { width: 80, height: 20 },
    draw: (w, h) => {
      const { a, b } = body(w, 0.45);
      return [
        ...leads(w, h, a, b),
        { tag: "rect", x: a, y: h * 0.2, width: b - a, height: h * 0.6, style: "solid" },
        { tag: "line", x1: a, y1: h / 2, x2: b, y2: h / 2, style: "ink" },
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "F",
  },
  {
    id: "electrical.lamp",
    size: { width: 80, height: 40 },
    draw: (w, h) => {
      const { r, cx, cy, prims } = circleBody(w, h);
      const k = r * Math.SQRT1_2;
      return [
        ...prims,
        { tag: "line", x1: cx - k, y1: cy - k, x2: cx + k, y2: cy + k, style: "ink" },
        { tag: "line", x1: cx - k, y1: cy + k, x2: cx + k, y2: cy - k, style: "ink" },
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.led",
    size: { width: 80, height: 36 },
    draw: (w, h) => {
      const y = h * 0.66;
      const half = h * 0.3;
      const { b, prims } = diodeBody(w, y, half);
      return [
        ...prims,
        { tag: "line", x1: b, y1: y - half, x2: b, y2: y + half, style: "ink" },
        // Dos flechas de luz que salen hacia arriba a la derecha.
        ...shortArrow(w / 2 - 1, y - half - 1, w / 2 + 7, 1),
        ...shortArrow(w / 2 + 6, y - half + 2, w / 2 + 14, 4),
      ];
    },
    ports: [
      { x: 0, y: 0.66 },
      { x: 1, y: 0.66 },
    ],
    labelAt: { x: 0.5, y: 1 },
    defaultLabel: "D",
  },
  {
    // Diodo Zener: la barra del cátodo con las puntas dobladas.
    id: "electrical.zener",
    size: { width: 80, height: 24 },
    draw: (w, h) => {
      const half = h / 2 - 1;
      const { b, prims } = diodeBody(w, h / 2, half);
      const y0 = h / 2 - half;
      const y1 = h / 2 + half;
      return [
        ...prims,
        {
          tag: "path",
          d: `M ${b - 4} ${y0} L ${b} ${y0} L ${b} ${y1} L ${b + 4} ${y1}`,
          style: "ink",
        },
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "D_Z",
  },
  {
    // Dos bobinas con núcleo: primario a la izquierda, secundario a la
    // derecha, cada una con su terminal de arriba y de abajo.
    id: "electrical.transformer",
    size: { width: 80, height: 60 },
    draw: (w, h) => {
      const y0 = h * 0.15;
      const y1 = h * 0.85;
      const xl = w * 0.34;
      const xr = w * 0.66;
      return [
        { tag: "line", x1: 0, y1: y0, x2: xl, y2: y0, style: "ink" },
        { tag: "line", x1: 0, y1: y1, x2: xl, y2: y1, style: "ink" },
        { tag: "line", x1: xr, y1: y0, x2: w, y2: y0, style: "ink" },
        { tag: "line", x1: xr, y1: y1, x2: w, y2: y1, style: "ink" },
        { tag: "path", d: coil(xl, y0, y1, 4, true), style: "ink" },
        { tag: "path", d: coil(xr, y0, y1, 4, false), style: "ink" },
        { tag: "line", x1: w * 0.47, y1: y0, x2: w * 0.47, y2: y1, style: "ink" },
        { tag: "line", x1: w * 0.53, y1: y0, x2: w * 0.53, y2: y1, style: "ink" },
      ];
    },
    ports: [
      { x: 0, y: 0.15 },
      { x: 0, y: 0.85 },
      { x: 1, y: 0.15 },
      { x: 1, y: 0.85 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.motor",
    size: { width: 80, height: 40 },
    draw: (w, h) => {
      const { r, cx, cy, prims } = circleBody(w, h);
      return [...prims, { tag: "text", x: cx, y: cy, text: "M", size: r * 1.1, style: "fill" }];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.npn",
    size: { width: 60, height: 60 },
    draw: (w, h) => bjt(w, h, true),
    ports: THREE_TERMINAL,
    labelAt: { x: 1, y: 0.5 },
    defaultLabel: "Q",
  },
  {
    id: "electrical.pnp",
    size: { width: 60, height: 60 },
    draw: (w, h) => bjt(w, h, false),
    ports: THREE_TERMINAL,
    labelAt: { x: 1, y: 0.5 },
    defaultLabel: "Q",
  },
  {
    id: "electrical.nmos",
    size: { width: 60, height: 60 },
    draw: (w, h) => mosfet(w, h, true),
    ports: THREE_TERMINAL,
    labelAt: { x: 1, y: 0.5 },
    defaultLabel: "M",
  },
  {
    id: "electrical.pmos",
    size: { width: 60, height: 60 },
    draw: (w, h) => mosfet(w, h, false),
    ports: THREE_TERMINAL,
    labelAt: { x: 1, y: 0.5 },
    defaultLabel: "M",
  },
  {
    id: "electrical.andGate",
    size: { width: 80, height: 50 },
    draw: (w, h) => [...gateLeads(w, h, gateA(w), gateB(w)), andBody(w, h, gateB(w))],
    ports: GATE_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.orGate",
    size: { width: 80, height: 50 },
    draw: (w, h) => [...gateLeads(w, h, orBack(gateA(w)), gateB(w)), orBody(w, h, gateB(w))],
    ports: GATE_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.notGate",
    size: { width: 80, height: 50 },
    draw: (w, h) => {
      const a = gateA(w) + 6;
      const right = gateB(w) - 2 * BUBBLE - 6;
      return [
        { tag: "line", x1: 0, y1: h / 2, x2: a, y2: h / 2, style: "ink" },
        { tag: "line", x1: right + 2 * BUBBLE, y1: h / 2, x2: w, y2: h / 2, style: "ink" },
        {
          tag: "polygon",
          points: [
            { x: a, y: h * 0.1 },
            { x: a, y: h * 0.9 },
            { x: right, y: h / 2 },
          ],
          style: "solid",
        },
        bubble(right, h / 2),
      ];
    },
    ports: TWO_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.nandGate",
    size: { width: 80, height: 50 },
    draw: (w, h) => {
      const right = gateB(w) - 2 * BUBBLE;
      return [...gateLeads(w, h, gateA(w), gateB(w)), andBody(w, h, right), bubble(right, h / 2)];
    },
    ports: GATE_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "electrical.norGate",
    size: { width: 80, height: 50 },
    draw: (w, h) => {
      const right = gateB(w) - 2 * BUBBLE;
      return [
        ...gateLeads(w, h, orBack(gateA(w)), gateB(w)),
        orBody(w, h, right),
        bubble(right, h / 2),
      ];
    },
    ports: GATE_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    // XOR: un OR con una segunda curva atrás.
    id: "electrical.xorGate",
    size: { width: 80, height: 50 },
    draw: (w, h) => {
      const a = gateA(w);
      const back = a - 6;
      return [
        ...gateLeads(w, h, orBack(back), gateB(w)),
        orBody(w, h, gateB(w)),
        { tag: "path", d: `M ${back} 0 Q ${back + 12} ${h / 2} ${back} ${h}`, style: "ink" },
      ];
    },
    ports: GATE_PORTS,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    // Flip-flop D: D y reloj (triángulo) a la izquierda, Q y Q̄ a la derecha.
    id: "electrical.dFlipFlop",
    size: { width: 80, height: 70 },
    draw: (w, h) => {
      const x0 = w * 0.18;
      const x1 = w * 0.82;
      const yt = h * 0.3;
      const yb = h * 0.7;
      const size = h * 0.16;
      return [
        { tag: "line", x1: 0, y1: yt, x2: x0, y2: yt, style: "ink" },
        { tag: "line", x1: 0, y1: yb, x2: x0, y2: yb, style: "ink" },
        { tag: "line", x1: x1, y1: yt, x2: w, y2: yt, style: "ink" },
        { tag: "line", x1: x1, y1: yb, x2: w, y2: yb, style: "ink" },
        { tag: "rect", x: x0, y: h * 0.06, width: x1 - x0, height: h * 0.88, style: "solid" },
        { tag: "path", d: `M ${x0} ${yb - 6} L ${x0 + 9} ${yb} L ${x0} ${yb + 6}`, style: "ink" },
        { tag: "text", x: x0 + 9, y: yt, text: "D", size, style: "fill", canvasOnly: true },
        { tag: "text", x: x1 - 9, y: yt, text: "Q", size, style: "fill", canvasOnly: true },
        { tag: "text", x: x1 - 9, y: yb, text: "Q\u0304", size, style: "fill", canvasOnly: true },
      ];
    },
    ports: [
      { x: 0, y: 0.3 },
      { x: 0, y: 0.7 },
      { x: 1, y: 0.3 },
      { x: 1, y: 0.7 },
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
  "electrical.dependentVoltageSource",
  "electrical.dependentCurrentSource",
  "electrical.potentiometer",
  "electrical.electrolyticCapacitor",
  "electrical.fuse",
  "electrical.lamp",
  "electrical.led",
  "electrical.zener",
  "electrical.transformer",
  "electrical.motor",
  "electrical.npn",
  "electrical.pnp",
  "electrical.nmos",
  "electrical.pmos",
  "electrical.andGate",
  "electrical.orGate",
  "electrical.notGate",
  "electrical.nandGate",
  "electrical.norGate",
  "electrical.xorGate",
  "electrical.dFlipFlop",
  "electrical.node",
  "electrical.wire",
];
