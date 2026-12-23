/**
 * Plantillas de diagramas de libro (ADR-0016 §Plantillas): dibujos
 * típicos ya armados con las mismas piezas de la cinta, para empezar de
 * ahí y cambiar lo que haga falta. Solo dibujo. Las coordenadas son las
 * de un lienzo de 560 × 360; los `id` son locales a la plantilla (al
 * insertarla se cambian por nuevos).
 */
import type { DiagramShape } from "./DiagramExtension";

export type DiagramTemplate = { id: string; shapes: DiagramShape[] };

const AXES = {
  kind: "rect",
  figure: "graphs.axes",
  x: 60,
  y: 30,
  width: 420,
  height: 300,
} as const;

export const DIAGRAM_TEMPLATES: DiagramTemplate[] = [
  {
    // Expansión 1 → 2 con el trabajo de frontera sombreado bajo la curva.
    id: "pv",
    shapes: [
      { id: "axes", ...AXES, text: "P, v" },
      {
        id: "p1",
        kind: "rect",
        figure: "graphs.point",
        x: 155,
        y: 75,
        width: 10,
        height: 10,
        text: "1",
      },
      {
        id: "p2",
        kind: "rect",
        figure: "graphs.point",
        x: 395,
        y: 235,
        width: 10,
        height: 10,
        text: "2",
      },
      {
        id: "w",
        kind: "line",
        x1: 160,
        y1: 80,
        x2: 400,
        y2: 240,
        bend: -40,
        arrowEnd: true,
        shadeTo: 330,
        text: "W_b",
      },
    ],
  },
  {
    // Campana de saturación sobre el eje s, con su punto crítico.
    id: "ts",
    shapes: [
      { id: "axes", ...AXES, text: "T, s" },
      { id: "dome", kind: "rect", figure: "graphs.dome", x: 140, y: 80, width: 260, height: 250 },
    ],
  },
  {
    // Viga de largo L con un apoyo articulado, uno de rodillo y una carga F
    // en el medio; los apoyos van pegados a la viga.
    id: "beam",
    shapes: [
      { id: "beam", kind: "rect", figure: "statics.beam", x: 140, y: 140, width: 200, height: 12 },
      {
        id: "pin",
        kind: "rect",
        figure: "statics.pin",
        x: 120,
        y: 152,
        width: 40,
        height: 36,
        text: "A",
      },
      {
        id: "roller",
        kind: "rect",
        figure: "statics.roller",
        x: 320,
        y: 152,
        width: 40,
        height: 40,
        text: "B",
      },
      { id: "f", kind: "line", x1: 240, y1: 80, x2: 240, y2: 140, arrowEnd: true, text: "F" },
      {
        id: "l",
        kind: "line",
        x1: 140,
        y1: 220,
        x2: 340,
        y2: 220,
        arrowStart: true,
        arrowEnd: true,
        text: "L",
      },
    ],
  },
  {
    // Bloque sobre un plano inclinado a 30°, con su peso.
    id: "incline",
    shapes: [
      {
        id: "plane",
        kind: "rect",
        figure: "dynamics.incline",
        x: 100,
        y: 180,
        width: 240,
        height: 139,
      },
      {
        id: "block",
        kind: "rect",
        figure: "dynamics.mass",
        x: 192,
        y: 205,
        width: 60,
        height: 40,
        rotation: 0,
        tilt: -30,
        text: "m",
      },
      { id: "mg", kind: "line", x1: 222, y1: 248, x2: 222, y2: 318, arrowEnd: true, text: "mg" },
    ],
  },
  {
    // Fuente, resistencia y capacitor en serie, unidos por conectores
    // entre sus terminales.
    id: "rc",
    shapes: [
      {
        id: "v",
        kind: "rect",
        figure: "electrical.voltageSource",
        x: 100,
        y: 140,
        width: 40,
        height: 80,
        rotation: 90,
        text: "V",
      },
      {
        id: "r",
        kind: "rect",
        figure: "electrical.resistor",
        x: 200,
        y: 80,
        width: 80,
        height: 20,
        text: "R",
      },
      {
        id: "c",
        kind: "rect",
        figure: "electrical.capacitor",
        x: 364,
        y: 140,
        width: 32,
        height: 80,
        rotation: 90,
        text: "C",
      },
      {
        id: "w1",
        kind: "connector",
        fromId: "v",
        fromPort: 0,
        toId: "r",
        toPort: 0,
        route: "orthogonal",
        arrowEnd: false,
      },
      {
        id: "w2",
        kind: "connector",
        fromId: "r",
        fromPort: 1,
        toId: "c",
        toPort: 0,
        route: "orthogonal",
        arrowEnd: false,
      },
      {
        id: "w3",
        kind: "connector",
        fromId: "c",
        fromPort: 1,
        toId: "v",
        toPort: 1,
        route: "orthogonal",
        arrowEnd: false,
      },
    ],
  },
];
