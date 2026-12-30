/**
 * Biblioteca Termodinámica (ADR-0016): figuras de libro de
 * termodinámica (Çengel–Boles, Moran–Shapiro), solo dibujo. Los equipos
 * de flujo estable tienen la entrada a la izquierda y la salida a la
 * derecha en su marco natural.
 */
import type { LinePreset, SymbolDef } from "./primitives";

/** Rectángulo de esquinas redondeadas como trayecto. */
function roundedRect(w: number, h: number, r: number): string {
  return (
    `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} ` +
    `A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} ` +
    `V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`
  );
}

const SIDES = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.5 },
  { x: 0.5, y: 0 },
  { x: 0.5, y: 1 },
];

export const THERMO_SYMBOLS: SymbolDef[] = [
  {
    id: "thermo.pistonCylinder",
    size: { width: 60, height: 90 },
    preview: { width: 20, height: 30 },
    draw: (w, h) => {
      // Cilindro abierto arriba, pistón a un tercio y su vástago.
      const top = h * 0.12;
      const piston = h * 0.38;
      const pistonH = Math.max(6, h * 0.08);
      return [
        { tag: "path", d: `M 0 ${top} V ${h} H ${w} V ${top}`, style: "ink" },
        { tag: "rect", x: 2, y: piston, width: w - 4, height: pistonH, style: "solid" },
        { tag: "line", x1: w / 2, y1: 0, x2: w / 2, y2: piston, style: "ink" },
      ];
    },
    ports: [
      { x: 0.5, y: 0 },
      { x: 0.5, y: 1 },
      { x: 0, y: 0.7 },
      { x: 1, y: 0.7 },
    ],
    // El gas, debajo del pistón.
    labelAt: { x: 0.5, y: 0.72 },
    labelInside: true,
  },
  {
    id: "thermo.boundary",
    size: { width: 140, height: 100 },
    preview: { width: 30, height: 22 },
    draw: (w, h) => [{ tag: "rect", x: 0, y: 0, width: w, height: h, style: "dash" }],
    ports: SIDES,
    labelAt: { x: 0, y: 0 },
  },
  {
    id: "thermo.tank",
    size: { width: 80, height: 60 },
    preview: { width: 30, height: 22 },
    draw: (w, h) => [{ tag: "path", d: roundedRect(w, h, Math.min(10, h * 0.2)), style: "solid" }],
    ports: SIDES,
    labelAt: { x: 0.5, y: 0.5 },
    labelInside: true,
  },
  {
    id: "thermo.turbine",
    size: { width: 70, height: 60 },
    draw: (w, h) => {
      // Se abre hacia la salida (el vapor se expande); eje de trabajo a
      // la derecha.
      const b = w * 0.78;
      return [
        {
          tag: "polygon",
          points: [
            { x: 0, y: h * 0.3 },
            { x: b, y: 0 },
            { x: b, y: h },
            { x: 0, y: h * 0.7 },
          ],
          style: "solid",
        },
        { tag: "line", x1: b, y1: h / 2, x2: w, y2: h / 2, style: "ink" },
      ];
    },
    ports: [
      { x: 0, y: 0.5 },
      { x: 0.78, y: 0.85 },
      { x: 1, y: 0.5 },
      { x: 0.78, y: 0.15 },
    ],
    labelAt: { x: 0.4, y: 0 },
  },
  {
    id: "thermo.compressor",
    size: { width: 70, height: 60 },
    draw: (w, h) => {
      // Se cierra hacia la salida; eje de trabajo a la izquierda.
      const a = w * 0.22;
      return [
        { tag: "line", x1: 0, y1: h / 2, x2: a, y2: h / 2, style: "ink" },
        {
          tag: "polygon",
          points: [
            { x: a, y: 0 },
            { x: w, y: h * 0.3 },
            { x: w, y: h * 0.7 },
            { x: a, y: h },
          ],
          style: "solid",
        },
      ];
    },
    ports: [
      { x: 0.22, y: 0.85 },
      { x: 1, y: 0.5 },
      { x: 0, y: 0.5 },
      { x: 0.22, y: 0.15 },
    ],
    labelAt: { x: 0.6, y: 0 },
  },
  {
    id: "thermo.pump",
    size: { width: 48, height: 40 },
    draw: (w, h) => {
      const r = Math.min(h / 2 - 1, w * 0.4);
      const cx = r + 1;
      const cy = h / 2;
      // Boquilla de salida tangente arriba, hacia la derecha; el círculo
      // va encima y tapa su arranque.
      const nozzle = Math.max(6, r * 0.45);
      return [
        { tag: "rect", x: cx, y: cy - r, width: w - cx, height: nozzle, style: "solid" },
        { tag: "circle", cx, cy, r, style: "solid" },
      ];
    },
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.18 },
    ],
    labelAt: { x: 0.4, y: 1 },
  },
  {
    id: "thermo.heatExchanger",
    size: { width: 100, height: 40 },
    preview: { width: 40, height: 18 },
    draw: (w, h) => {
      // Carcasa con un tubo en zigzag adentro (calderas, condensadores,
      // evaporadores).
      const n = 6;
      const step = (w - 16) / n;
      let d = `M 0 ${h / 2} H 8`;
      for (let i = 0; i < n; i++) d += ` L ${8 + step * (i + 0.5)} ${i % 2 === 0 ? 5 : h - 5}`;
      d += ` L ${w - 8} ${h / 2} H ${w}`;
      return [
        { tag: "rect", x: 0, y: 0, width: w, height: h, style: "solid" },
        { tag: "path", d, style: "ink" },
      ];
    },
    ports: SIDES,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "thermo.valve",
    size: { width: 40, height: 24 },
    draw: (w, h) => [
      {
        tag: "polygon",
        points: [
          { x: 0, y: 0 },
          { x: w / 2, y: h / 2 },
          { x: 0, y: h },
        ],
        style: "solid",
      },
      {
        tag: "polygon",
        points: [
          { x: w, y: 0 },
          { x: w / 2, y: h / 2 },
          { x: w, y: h },
        ],
        style: "solid",
      },
    ],
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    // Tobera: se angosta hacia la salida (la velocidad sube).
    id: "thermo.nozzle",
    size: { width: 70, height: 40 },
    preview: { width: 30, height: 18 },
    draw: (w, h) => [
      {
        tag: "path",
        d: `M 0 0 C ${w * 0.5} 0 ${w * 0.55} ${h * 0.3} ${w} ${h * 0.3}`,
        style: "ink",
      },
      {
        tag: "path",
        d: `M 0 ${h} C ${w * 0.5} ${h} ${w * 0.55} ${h * 0.7} ${w} ${h * 0.7}`,
        style: "ink",
      },
    ],
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    // Difusor: se abre hacia la salida (la velocidad baja).
    id: "thermo.diffuser",
    size: { width: 70, height: 40 },
    preview: { width: 30, height: 18 },
    draw: (w, h) => [
      {
        tag: "path",
        d: `M 0 ${h * 0.3} C ${w * 0.45} ${h * 0.3} ${w * 0.5} 0 ${w} 0`,
        style: "ink",
      },
      {
        tag: "path",
        d: `M 0 ${h * 0.7} C ${w * 0.45} ${h * 0.7} ${w * 0.5} ${h} ${w} ${h}`,
        style: "ink",
      },
    ],
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    // Cámara de mezcla (calentador abierto de agua de alimentación): dos
    // entradas, una salida.
    id: "thermo.mixingChamber",
    size: { width: 70, height: 50 },
    preview: { width: 28, height: 20 },
    draw: (w, h) => [{ tag: "path", d: roundedRect(w, h, Math.min(8, h * 0.2)), style: "solid" }],
    ports: [
      { x: 0, y: 0.5 },
      { x: 0.5, y: 0 },
      { x: 1, y: 0.5 },
      { x: 0.5, y: 1 },
    ],
    labelAt: { x: 0.5, y: 0.5 },
    labelInside: true,
  },
  {
    // Cámara de combustión: recipiente con la llama adentro.
    id: "thermo.combustionChamber",
    size: { width: 60, height: 60 },
    draw: (w, h) => {
      const fx = w / 2;
      const flame =
        `M ${fx} ${h * 0.25} C ${fx + w * 0.2} ${h * 0.45} ${fx + w * 0.18} ${h * 0.75} ${fx} ${h * 0.78} ` +
        `C ${fx - w * 0.18} ${h * 0.75} ${fx - w * 0.2} ${h * 0.45} ${fx} ${h * 0.25} Z`;
      return [
        { tag: "path", d: roundedRect(w, h, Math.min(10, h * 0.2)), style: "solid" },
        { tag: "path", d: flame, style: "ink" },
      ];
    },
    ports: SIDES,
    labelAt: { x: 0.5, y: 0 },
  },
  {
    // Cámara de evaporación instantánea (separador): tanque vertical,
    // entra mezcla por un lado, sale vapor arriba y líquido abajo.
    id: "thermo.flashChamber",
    size: { width: 44, height: 80 },
    preview: { width: 16, height: 30 },
    draw: (w, h) => [
      { tag: "path", d: roundedRect(w, h, Math.min(w / 2, 14)), style: "solid" },
      { tag: "line", x1: 4, y1: h * 0.62, x2: w - 4, y2: h * 0.62, style: "dash" },
    ],
    ports: [
      { x: 0, y: 0.45 },
      { x: 0.5, y: 0 },
      { x: 0.5, y: 1 },
      { x: 1, y: 0.45 },
    ],
    labelAt: { x: 1, y: 0.2 },
  },
  {
    // Ventilador: círculo con aspas.
    id: "thermo.fan",
    size: { width: 48, height: 48 },
    draw: (w, h) => {
      const r = Math.min(w, h) / 2 - 1;
      const cx = w / 2;
      const cy = h / 2;
      const blades = [0, 120, 240].map((deg) => {
        const a = (deg * Math.PI) / 180;
        const b = a + 0.7;
        const tip = { x: cx + Math.cos(a) * r * 0.8, y: cy + Math.sin(a) * r * 0.8 };
        const side = { x: cx + Math.cos(b) * r * 0.55, y: cy + Math.sin(b) * r * 0.55 };
        return `M ${cx} ${cy} Q ${tip.x} ${tip.y} ${side.x} ${side.y} Z`;
      });
      return [
        { tag: "circle", cx, cy, r, style: "solid" },
        ...blades.map((d) => ({ tag: "path" as const, d, style: "ink" as const })),
      ];
    },
    ports: SIDES,
    labelAt: { x: 0.5, y: 1 },
  },
  {
    id: "thermo.reservoir",
    size: { width: 120, height: 44 },
    preview: { width: 36, height: 16 },
    draw: (w, h) => [
      { tag: "rect", x: 0, y: 0, width: w, height: h, style: "solid" },
      { tag: "rect", x: 3, y: 3, width: w - 6, height: h - 6, style: "ink" },
    ],
    ports: SIDES,
    labelAt: { x: 0.5, y: 0.5 },
    labelInside: true,
    hideIconLabel: true,
    defaultLabel: "T_H",
  },
  {
    id: "thermo.engine",
    size: { width: 52, height: 52 },
    draw: (w, h) => [
      { tag: "circle", cx: w / 2, cy: h / 2, r: Math.min(w, h) / 2 - 1, style: "solid" },
    ],
    ports: SIDES,
    labelAt: { x: 0.5, y: 0.5 },
    labelInside: true,
    hideIconLabel: true,
    defaultLabel: "MT",
  },
];

export const THERMO_LINES: LinePreset[] = [
  {
    id: "thermo.heat",
    dx: 0,
    dy: 60,
    arrowStart: false,
    arrowEnd: true,
    defaultLabel: "\\dot{Q}",
  },
  {
    id: "thermo.work",
    dx: 60,
    dy: 0,
    arrowStart: false,
    arrowEnd: true,
    defaultLabel: "\\dot{W}",
  },
  {
    id: "thermo.flow",
    dx: 60,
    dy: 0,
    arrowStart: false,
    arrowEnd: true,
    defaultLabel: "\\dot{m}",
  },
];

/** Orden de la galería "Termodinámica" de la cinta. */
export const THERMO_ITEMS: string[] = [
  "thermo.pistonCylinder",
  "thermo.boundary",
  "thermo.tank",
  "thermo.turbine",
  "thermo.compressor",
  "thermo.pump",
  "thermo.heatExchanger",
  "thermo.valve",
  "thermo.nozzle",
  "thermo.diffuser",
  "thermo.mixingChamber",
  "thermo.combustionChamber",
  "thermo.flashChamber",
  "thermo.fan",
  "thermo.reservoir",
  "thermo.engine",
  "thermo.heat",
  "thermo.work",
  "thermo.flow",
];
