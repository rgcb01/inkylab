/**
 * Bibliotecas de símbolos de diagrama (ADR-0016): un solo sistema de
 * dibujo para figuras de ingeniería "como en los libros" — estática hoy,
 * eléctrica, dinámica, control y termodinámica después. Dibujar está
 * separado de calcular: un símbolo es solo geometría y una etiqueta.
 *
 * Cada símbolo es DATOS, no código de interacción: un dibujo paramétrico
 * en su marco natural (`draw(w, h)`, sin escalar, así el trazo y el
 * rayado no se deforman al estirar una viga), puntos de conexión en
 * fracciones de ese marco y dónde va su etiqueta. Mover, redimensionar,
 * girar, voltear, enganchar y conectar los resuelve el editor una sola
 * vez para todos (DiagramExtension.ts).
 */

import {
  arrowHead,
  type LinePreset,
  type SymbolDef,
  type SymbolPrimitive,
} from "./diagramLibraries/primitives";
import { STATICS_ITEMS, STATICS_LINES, STATICS_SYMBOLS } from "./diagramLibraries/statics";
import {
  ELECTRICAL_ITEMS,
  ELECTRICAL_LINES,
  ELECTRICAL_SYMBOLS,
} from "./diagramLibraries/electrical";

export type { LinePreset, SymbolDef, SymbolPrimitive } from "./diagramLibraries/primitives";
import { DYNAMICS_ITEMS, DYNAMICS_LINES, DYNAMICS_SYMBOLS } from "./diagramLibraries/dynamics";
import { CONTROL_ITEMS, CONTROL_LINES, CONTROL_SYMBOLS } from "./diagramLibraries/control";
import { THERMO_ITEMS, THERMO_LINES, THERMO_SYMBOLS } from "./diagramLibraries/thermo";
import { FLUIDS_ITEMS, FLUIDS_SYMBOLS } from "./diagramLibraries/fluids";
import { MATERIALS_ITEMS, MATERIALS_SYMBOLS } from "./diagramLibraries/materials";
import { MECHANISMS_ITEMS, MECHANISMS_SYMBOLS } from "./diagramLibraries/mechanisms";
import { VECTORS3D_ITEMS, VECTORS3D_SYMBOLS } from "./diagramLibraries/vectors3d";
import { PHASORS_ITEMS, PHASORS_SYMBOLS } from "./diagramLibraries/phasors";
import { TRUSSES_ITEMS, TRUSSES_SYMBOLS } from "./diagramLibraries/trusses";
import { SIGNALS_ITEMS, SIGNALS_SYMBOLS } from "./diagramLibraries/signals";
import { HEAT_ITEMS, HEAT_SYMBOLS } from "./diagramLibraries/heat";
import { TECHDRAW_ITEMS, TECHDRAW_SYMBOLS } from "./diagramLibraries/techdraw";
import { PROCESS_ITEMS, PROCESS_SYMBOLS } from "./diagramLibraries/process";
import { ORGANIC_ITEMS, ORGANIC_SYMBOLS } from "./diagramLibraries/organic";
import {
  GRAPHS_LINES,
  GRAPHS_SHAPE_ITEMS,
  GRAPHS_SYMBOLS,
  GRAPHS_THERMO_ITEMS,
} from "./diagramLibraries/graphs";

/** Ítems de biblioteca que van al final de la galería "Formas". */
export const SHAPE_EXTRA_ITEMS = GRAPHS_SHAPE_ITEMS;
export { STATICS_ITEMS } from "./diagramLibraries/statics";

/** Bibliotecas en el orden de sus galerías en la cinta. */
export const LIBRARIES: {
  id: "statics" | "electrical" | "dynamics" | "control" | "thermo";
  items: string[];
}[] = [
  // Con resistencia de materiales al final (ADR-0100), como en los libros.
  // Y los vectores en el espacio (ADR-0103).
  // Y armaduras y marcos (ADR-0105).
  {
    id: "statics",
    items: [...STATICS_ITEMS, ...MATERIALS_ITEMS, ...VECTORS3D_ITEMS, ...TRUSSES_ITEMS],
  },
  // Con máquinas y mecanismos al final (ADR-0102), y el dibujo técnico
  // de esas piezas (ADR-0108).
  { id: "dynamics", items: [...DYNAMICS_ITEMS, ...MECHANISMS_ITEMS, ...TECHDRAW_ITEMS] },
  // Con fasores y potencia al final (ADR-0104).
  { id: "electrical", items: [...ELECTRICAL_ITEMS, ...PHASORS_ITEMS] },
  // Con señales y respuesta al final (ADR-0106).
  { id: "control", items: [...CONTROL_ITEMS, ...SIGNALS_ITEMS] },
  // Térmica y fluidos (ADR-0099): una sola galería, como en los libros de
  // ciencias térmicas; la pestaña Diagrama no tiene ancho para otra.
  // Con transferencia de calor al final (ADR-0107).
  {
    id: "thermo",
    // Y los equipos de procesos químicos (ADR-0109).
    items: [
      ...THERMO_ITEMS,
      ...GRAPHS_THERMO_ITEMS,
      ...FLUIDS_ITEMS,
      ...HEAT_ITEMS,
      ...PROCESS_ITEMS,
      // Y la química orgánica (ADR-0110).
      ...ORGANIC_ITEMS,
    ],
  },
];

const SYMBOLS = new Map(
  [
    ...STATICS_SYMBOLS,
    ...DYNAMICS_SYMBOLS,
    ...ELECTRICAL_SYMBOLS,
    ...CONTROL_SYMBOLS,
    ...THERMO_SYMBOLS,
    ...FLUIDS_SYMBOLS,
    ...MATERIALS_SYMBOLS,
    ...MECHANISMS_SYMBOLS,
    ...VECTORS3D_SYMBOLS,
    ...PHASORS_SYMBOLS,
    ...TRUSSES_SYMBOLS,
    ...SIGNALS_SYMBOLS,
    ...HEAT_SYMBOLS,
    ...TECHDRAW_SYMBOLS,
    ...PROCESS_SYMBOLS,
    ...ORGANIC_SYMBOLS,
    ...GRAPHS_SYMBOLS,
  ].map((s) => [s.id, s] as const),
);
const LINES = new Map(
  [
    ...STATICS_LINES,
    ...DYNAMICS_LINES,
    ...ELECTRICAL_LINES,
    ...CONTROL_LINES,
    ...THERMO_LINES,
    ...GRAPHS_LINES,
  ].map((l) => [l.id, l] as const),
);

export function symbolDef(id: string | undefined): SymbolDef | undefined {
  return id ? SYMBOLS.get(id) : undefined;
}
export function linePreset(id: string): LinePreset | undefined {
  return LINES.get(id);
}

export type Rotation = 0 | 90 | 180 | 270;

/** Caja colocada de un símbolo: la caja en el diagrama (siempre alineada
    a los ejes) más su giro y volteo. */
export type PlacedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: Rotation;
  flip?: boolean;
  /** Giro libre (ADR-0016 §Giro libre), en grados, entre −45 y 45,
      además de `rotation`; sobre el centro de la caja. */
  tilt?: number;
};

/** Ángulo total de un símbolo colocado, en grados, de 0 a 360. */
export function angleOf(box: PlacedBox): number {
  const a = ((box.rotation ?? 0) + (box.tilt ?? 0)) % 360;
  return Math.round((a < 0 ? a + 360 : a) * 10) / 10;
}

/** Reparte un ángulo cualquiera en el cuarto de vuelta más cercano y lo
    que sobra (entre −45 y 45), redondeado a décimas de grado. */
export function splitAngle(angle: number): { rotation: Rotation; tilt: number } {
  const a = ((angle % 360) + 360) % 360;
  const rotation = ((Math.round(a / 90) * 90) % 360) as Rotation;
  let tilt = a - rotation;
  if (tilt > 180) tilt -= 360;
  return { rotation, tilt: Math.round(tilt * 10) / 10 };
}

/** Un punto girado `deg` grados (horario, como SVG) alrededor de `c`. */
export function rotateAround(
  p: { x: number; y: number },
  c: { x: number; y: number },
  deg: number,
): { x: number; y: number } {
  if (!deg) return p;
  const r = (deg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
}

/** Caja alineada a los ejes que encierra la caja girada `tilt`. */
export function tiltedBounds(box: PlacedBox): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (!box.tilt) return { x: box.x, y: box.y, width: box.width, height: box.height };
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const corners = [
    { x: box.x, y: box.y },
    { x: box.x + box.width, y: box.y },
    { x: box.x, y: box.y + box.height },
    { x: box.x + box.width, y: box.y + box.height },
  ].map((p) => rotateAround(p, c, box.tilt!));
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Ancho y alto del marco natural (sin girar) para una caja colocada: a
    90° o 270° la caja tiene ancho y alto intercambiados. */
export function naturalSize(box: PlacedBox): { w: number; h: number } {
  const quarter = (box.rotation ?? 0) % 180 !== 0;
  return quarter ? { w: box.height, h: box.width } : { w: box.width, h: box.height };
}

/** Transformación SVG del marco natural a la caja colocada: centrar,
    voltear en x, girar y llevar al centro de la caja. */
export function symbolTransform(box: PlacedBox): string {
  const { w, h } = naturalSize(box);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const flip = box.flip ? -1 : 1;
  const angle = (box.rotation ?? 0) + (box.tilt ?? 0);
  return `translate(${cx} ${cy}) rotate(${angle}) scale(${flip} 1) translate(${-w / 2} ${-h / 2})`;
}

/** Un punto del marco natural (en fracciones) llevado al diagrama, con
    la misma transformación que `symbolTransform`. Exacto a 0/90/180/270°
    (sin `cos`/`sin` de coma flotante). */
export function placedPoint(box: PlacedBox, fx: number, fy: number): { x: number; y: number } {
  const { w, h } = naturalSize(box);
  let px = (fx - 0.5) * w * (box.flip ? -1 : 1);
  let py = (fy - 0.5) * h;
  switch (box.rotation ?? 0) {
    case 90:
      [px, py] = [-py, px];
      break;
    case 180:
      [px, py] = [-px, -py];
      break;
    case 270:
      [px, py] = [py, -px];
      break;
  }
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  if (!box.tilt) return { x: c.x + px, y: c.y + py };
  // Giro libre: con coma flotante, redondeado a milésimas para que dos
  // puntos que coinciden sigan coincidiendo.
  const p = rotateAround({ x: c.x + px, y: c.y + py }, c, box.tilt);
  return { x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 };
}

/** Un lado del marco natural ("above": hacia y menor) como dirección en
    el diagrama, con el giro y el volteo del símbolo (ADR-0105). */
export function sideDirection(
  side: "above" | "below" | "left" | "right",
  box: PlacedBox,
): { x: number; y: number } {
  const [dx, dy] = { above: [0, -1], below: [0, 1], left: [-1, 0], right: [1, 0] }[side];
  const c = placedPoint(box, 0.5, 0.5);
  const { w, h } = naturalSize(box);
  const p = placedPoint(box, 0.5 + dx / w, 0.5 + dy / h);
  const len = Math.hypot(p.x - c.x, p.y - c.y) || 1;
  return { x: (p.x - c.x) / len, y: (p.y - c.y) / len };
}

/** Puntos de conexión de un símbolo colocado, en el diagrama. */
export function placedPorts(def: SymbolDef, box: PlacedBox): { x: number; y: number }[] {
  return def.ports.map((p) => placedPoint(box, p.x, p.y));
}

// --- Etiquetas con notación de libro ---------------------------------

const GREEK: Record<string, string> = {
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  iota: "ι",
  kappa: "κ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  pi: "π",
  rho: "ρ",
  sigma: "σ",
  tau: "τ",
  upsilon: "υ",
  phi: "φ",
  // Las variantes de LaTeX que traen los libros (φ del factor de
  // potencia, ADR-0104).
  varphi: "φ",
  varepsilon: "ε",
  vartheta: "ϑ",
  chi: "χ",
  psi: "ψ",
  omega: "ω",
  Gamma: "Γ",
  Delta: "Δ",
  Theta: "Θ",
  Lambda: "Λ",
  Xi: "Ξ",
  Pi: "Π",
  Sigma: "Σ",
  Phi: "Φ",
  Psi: "Ψ",
  Omega: "Ω",
  // No son griegas, pero los libros las usan: T_∞ (ADR-0107) y la
  // tolerancia 50 ± 0.1 (ADR-0108).
  infty: "∞",
  pm: "±",
};

/** Una etiqueta como texto plano (griegas resueltas, sin sub/sup), para
    las miniaturas de la cinta. */
export function plainLabel(source: string): string {
  return parseLabel(source)
    .map((r) => r.text)
    .join("");
}

/** Letras con punto encima precompuestas en Unicode: se ven mejor que
    letra + punto combinable, que en cursiva queda corrido. */
const DOTTED: Record<string, string> = Object.fromEntries(
  [..."ABCDEFGHIMNOPRSTWXYZabcdefghmnoprstwxyz"].map((c) => [c, `${c}\u0307`.normalize("NFC")]),
);

export type LabelRun = { text: string; kind: "normal" | "sub" | "sup" };

/** Notación mínima de libro para etiquetas, al estilo de LaTeX pero sin
    necesitarlo: `F_1` o `F_{AB}` (subíndice), `x^2` o `e^{-t}`
    (superíndice), `\theta`, `\Delta` (letras griegas) y `\dot{Q}` (punto
    encima). Lo que no es notación queda tal cual. */
export function parseLabel(source: string): LabelRun[] {
  const runs: LabelRun[] = [];
  const push = (text: string, kind: LabelRun["kind"]) => {
    if (!text) return;
    const last = runs[runs.length - 1];
    if (last && last.kind === kind) last.text += text;
    else runs.push({ text, kind });
  };
  const symbols = (text: string) =>
    text
      .replace(/\\dot\{(.)\}/g, (_, c: string) => DOTTED[c] ?? `${c}\u0307`)
      .replace(/\\([A-Za-z]+)/g, (all, name: string) => GREEK[name] ?? all);
  let i = 0;
  let plain = "";
  while (i < source.length) {
    const c = source[i];
    if ((c === "_" || c === "^") && i + 1 < source.length) {
      push(symbols(plain), "normal");
      plain = "";
      let body: string;
      if (source[i + 1] === "{") {
        const close = source.indexOf("}", i + 2);
        const end = close === -1 ? source.length : close;
        body = source.slice(i + 2, end);
        i = end + 1;
      } else if (source[i + 1] === "\\") {
        const m = /^\\[A-Za-z]+/.exec(source.slice(i + 1));
        body = m ? m[0] : "\\";
        i += 1 + body.length;
      } else {
        body = source[i + 1];
        i += 2;
      }
      push(symbols(body), c === "_" ? "sub" : "sup");
      continue;
    }
    plain += c;
    i++;
  }
  push(symbols(plain), "normal");
  return runs;
}

// --- Construcción del SVG ---------------------------------------------

const SVG_NS = "http://www.w3.org/2000/svg";

/** Elementos SVG de unas primitivas. En el lienzo (`canvas`) llevan clase
    y el estilo sale del CSS del documento (temas, impresión). En una
    miniatura (`icon`: galería de la cinta, figura arrastrada) llevan
    estilo en línea, porque viven fuera del documento. */
export function primitiveElements(
  prims: SymbolPrimitive[],
  mode: "canvas" | "icon",
  placement?: { rotation?: Rotation; flip?: boolean },
): SVGElement[] {
  return prims.map((p) => {
    const el = document.createElementNS(SVG_NS, p.tag);
    switch (p.tag) {
      case "line":
        el.setAttribute("x1", String(p.x1));
        el.setAttribute("y1", String(p.y1));
        el.setAttribute("x2", String(p.x2));
        el.setAttribute("y2", String(p.y2));
        break;
      case "rect":
        el.setAttribute("x", String(p.x));
        el.setAttribute("y", String(p.y));
        el.setAttribute("width", String(p.width));
        el.setAttribute("height", String(p.height));
        break;
      case "circle":
        el.setAttribute("cx", String(p.cx));
        el.setAttribute("cy", String(p.cy));
        el.setAttribute("r", String(p.r));
        break;
      case "polygon":
        el.setAttribute("points", p.points.map((q) => `${q.x},${q.y}`).join(" "));
        break;
      case "path":
        el.setAttribute("d", p.d);
        break;
      case "text": {
        el.setAttribute("x", String(p.x));
        el.setAttribute("y", String(p.y));
        el.setAttribute("font-size", String(p.size));
        el.setAttribute("text-anchor", "middle");
        el.setAttribute("dominant-baseline", "central");
        el.textContent = p.text;
        if (p.italic) el.setAttribute("font-style", "italic");
        // Una letra de un libro siempre se lee derecha: se deshace el giro
        // y el volteo del símbolo alrededor de su propio punto.
        const r = placement?.rotation ?? 0;
        const f = placement?.flip ? -1 : 1;
        if (r || f < 0) {
          el.setAttribute(
            "transform",
            `translate(${p.x} ${p.y}) scale(${f} 1) rotate(${-r}) translate(${-p.x} ${-p.y})`,
          );
        }
        break;
      }
    }
    if (mode === "canvas") {
      el.setAttribute("class", `diagram-sym-${p.style}`);
    } else {
      el.style.stroke = p.style === "fill" ? "none" : "currentColor";
      if (p.style === "dash") el.style.strokeDasharray = "4 3";
      if (p.style === "center") el.style.strokeDasharray = "12 3 2 3";
      el.style.fill =
        p.style === "fill"
          ? "currentColor"
          : p.style === "solid"
            ? "var(--document-page-bg)"
            : "none";
      el.style.strokeWidth = p.style === "hatch" || p.style === "center" ? "0.75" : "1.25";
      if (p.tag === "text") el.style.fontFamily = "var(--font-family-document)";
      el.setAttribute("vector-effect", "non-scaling-stroke");
    }
    return el;
  });
}

/** Miniatura de un símbolo o de un ítem de línea (fuerza, cota), con
    margen para que el trazo no se corte. */
export function symbolIcon(id: string, width = 32, height = 24): SVGSVGElement | null {
  const icon = document.createElementNS(SVG_NS, "svg") as SVGSVGElement;
  icon.setAttribute("width", String(width));
  icon.setAttribute("height", String(height));
  icon.setAttribute("aria-hidden", "true");
  const def = symbolDef(id);
  const line = linePreset(id);
  if (def) {
    const { width: w, height: h } = def.preview ?? def.size;
    const pad = 4;
    icon.setAttribute("viewBox", `${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`);
    const prims = def.draw(w, h).filter((p) => !(p.tag === "text" && p.canvasOnly));
    // La etiqueta de adentro distingue miniaturas de igual forma
    // (G(s) e 1/s son el mismo rectángulo).
    if (def.labelInside && def.defaultLabel && !def.hideIconLabel) {
      prims.push({
        tag: "text",
        x: def.labelAt.x * w,
        y: def.labelAt.y * h,
        text: plainLabel(def.defaultLabel),
        size: h * 0.6,
        style: "fill",
        italic: true,
      });
    }
    icon.append(...primitiveElements(prims, "icon"));
    return icon;
  }
  if (line?.points) {
    // Polilínea o curva libre (ADR-0038): su trazo, con un punto en cada
    // vértice de en medio.
    const d = line.smooth
      ? "M 2 24 C 6 6, 14 2, 20 12 S 34 24, 40 6"
      : "M 2 24 L 12 6 L 28 6 L 40 22";
    const dots: [number, number][] = line.smooth
      ? [[20, 12]]
      : [
          [12, 6],
          [28, 6],
        ];
    const prims: SymbolPrimitive[] = [
      { tag: "path", d, style: "ink" },
      ...dots.map(([cx, cy]) => ({ tag: "circle" as const, cx, cy, r: 2, style: "fill" as const })),
    ];
    icon.setAttribute("viewBox", "-4 -4 50 34");
    icon.append(...primitiveElements(prims, "icon"));
    return icon;
  }
  if (line?.arc) {
    // Arco de círculo; con puntas y letra, la cota angular.
    const prims: SymbolPrimitive[] = line.arrowEnd
      ? [
          { tag: "line", x1: 4, y1: 26, x2: 40, y2: 26, style: "ink" },
          { tag: "line", x1: 4, y1: 26, x2: 30, y2: 2, style: "ink" },
          { tag: "path", d: "M 26 26 A 22 22 0 0 0 20 11", style: "ink" },
          arrowHead(26, 26, Math.PI / 2, 5),
          arrowHead(20, 11, (-3 * Math.PI) / 4 - 0.4, 5),
          { tag: "text", x: 34, y: 16, text: "θ", size: 12, style: "fill", italic: true },
        ]
      : [{ tag: "path", d: "M 4 24 A 18 18 0 0 1 40 24", style: "ink" }];
    icon.setAttribute("viewBox", "-4 -4 50 34");
    icon.append(...primitiveElements(prims, "icon"));
    return icon;
  }
  if (line?.bend) {
    // Una curva de proceso: un arco con su punta.
    const prims: SymbolPrimitive[] = [{ tag: "path", d: "M 2 22 Q 8 2 38 4", style: "ink" }];
    if (line.arrowEnd) prims.push(arrowHead(38, 4, Math.atan2(2 - 4, 8 - 38) + Math.PI, 6));
    icon.setAttribute("viewBox", "-4 -4 48 32");
    icon.append(...primitiveElements(prims, "icon"));
    return icon;
  }
  if (line) {
    // Una fuerza vertical o una cota horizontal, a escala de miniatura.
    const len = 40;
    const ux = line.dx === 0 ? 0 : Math.sign(line.dx);
    const uy = line.dy === 0 ? 0 : Math.sign(line.dy);
    // Con etiqueta (v, a, F, L) se la escribe al lado: distingue flechas
    // de igual forma, como velocidad y aceleración.
    const label = line.defaultLabel ? plainLabel(line.defaultLabel) : "";
    const x1 = ux ? 0 : len / 2;
    const y1 = uy ? 0 : label ? len / 2 - 4 : len / 4;
    const x2 = x1 + ux * len;
    const y2 = y1 + uy * (len / 2);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const prims: SymbolPrimitive[] = [{ tag: "line", x1, y1, x2, y2, style: "ink" }];
    if (line.arrowEnd) prims.push(arrowHead(x2, y2, angle, 6));
    if (line.arrowStart) prims.push(arrowHead(x1, y1, angle + Math.PI, 6));
    if (label) {
      const at = uy && !ux ? { x: x1 + 11, y: len / 4 } : { x: len / 2, y: 5 };
      prims.push({ tag: "text", ...at, text: label, size: 18, style: "fill", italic: true });
    }
    icon.setAttribute("viewBox", `-4 -4 ${len + 8} ${len / 2 + 8}`);
    icon.append(...primitiveElements(prims, "icon"));
    return icon;
  }
  return null;
}
