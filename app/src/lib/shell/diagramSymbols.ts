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

/** Primitiva de dibujo. `style`: "ink" trazo sin relleno; "solid" trazo
    con relleno de papel (tapa lo que hay detrás); "fill" relleno de
    tinta (puntas de flecha); "hatch" rayado fino. */
export type SymbolPrimitive =
  | { tag: "line"; x1: number; y1: number; x2: number; y2: number; style: SymbolStyle }
  | { tag: "rect"; x: number; y: number; width: number; height: number; style: SymbolStyle }
  | { tag: "circle"; cx: number; cy: number; r: number; style: SymbolStyle }
  | { tag: "polygon"; points: { x: number; y: number }[]; style: SymbolStyle }
  | { tag: "path"; d: string; style: SymbolStyle };
export type SymbolStyle = "ink" | "solid" | "fill" | "hatch";

export type SymbolDef = {
  id: string;
  /** Tamaño con el que entra (unidades del diagrama, orientación natural). */
  size: { width: number; height: number };
  /** Tamaño para la muestra de la galería, si conviene otra proporción. */
  preview?: { width: number; height: number };
  draw: (w: number, h: number) => SymbolPrimitive[];
  /** Puntos de conexión, en fracciones del marco natural (0..1). */
  ports: { x: number; y: number }[];
  /** Dónde se ancla la etiqueta, en fracciones del marco natural; la
      etiqueta se aleja del centro en esa dirección y nunca gira. */
  labelAt: { x: number; y: number };
  defaultLabel?: string;
};

/** Ítems de línea de una biblioteca (fuerza, cota): son líneas con
    puntas de flecha, para tener cualquier ángulo y manijas en los
    extremos, no una caja que solo gira de a 90°. */
export type LinePreset = {
  id: string;
  dx: number;
  dy: number;
  arrowStart: boolean;
  arrowEnd: boolean;
  defaultLabel?: string;
};

const HATCH = 6;

/** Rayado de libro bajo (o junto a) una superficie: trazos cortos a 45°
    entre `y0` y `y0 + depth`, de `x0` a `x1`. */
function hatchBelow(x0: number, x1: number, y0: number, depth: number): SymbolPrimitive[] {
  const out: SymbolPrimitive[] = [];
  for (let x = x0 + depth; x <= x1 + 1e-9; x += HATCH) {
    out.push({ tag: "line", x1: x, y1: y0, x2: x - depth, y2: y0 + depth, style: "hatch" });
  }
  return out;
}

/** Punta de flecha rellena con la punta en (x, y), apuntando según
    `angle` (radianes, 0 = hacia +x). */
export function arrowHead(x: number, y: number, angle: number, size = 7): SymbolPrimitive {
  const back = (a: number) => ({
    x: x - size * Math.cos(angle + a),
    y: y - size * Math.sin(angle + a),
  });
  return { tag: "polygon", points: [{ x, y }, back(0.38), back(-0.38)], style: "fill" };
}

/** Flecha vertical hacia abajo con la punta en `yTip`. */
function downArrow(x: number, yTail: number, yTip: number): SymbolPrimitive[] {
  return [
    { tag: "line", x1: x, y1: yTail, x2: x, y2: yTip - 6, style: "ink" },
    arrowHead(x, yTip, Math.PI / 2, 6),
  ];
}

/** Posiciones equiespaciadas a lo largo de `w`, cerca de cada 20 unidades. */
function spread(w: number): number[] {
  const n = Math.max(2, Math.round(w / 20) + 1);
  return Array.from({ length: n }, (_, i) => (w * i) / (n - 1));
}

export const STATICS_SYMBOLS: SymbolDef[] = [
  {
    id: "statics.beam",
    size: { width: 200, height: 12 },
    preview: { width: 60, height: 10 },
    draw: (w, h) => [{ tag: "rect", x: 0, y: 0, width: w, height: h, style: "solid" }],
    ports: [
      { x: 0, y: 0.5 },
      { x: 1, y: 0.5 },
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 0.5, y: 0 },
      { x: 0.5, y: 1 },
    ],
    labelAt: { x: 0.5, y: 0 },
  },
  {
    id: "statics.pin",
    size: { width: 40, height: 36 },
    draw: (w, h) => {
      const base = h - 10;
      return [
        {
          tag: "polygon",
          points: [
            { x: w / 2, y: 4 },
            { x: w / 2 + 14, y: base },
            { x: w / 2 - 14, y: base },
          ],
          style: "solid",
        },
        { tag: "circle", cx: w / 2, cy: 4, r: 4, style: "solid" },
        { tag: "line", x1: 0, y1: base, x2: w, y2: base, style: "ink" },
        ...hatchBelow(0, w, base, 8),
      ];
    },
    ports: [{ x: 0.5, y: 0 }],
    labelAt: { x: 0, y: 0.5 },
  },
  {
    id: "statics.roller",
    size: { width: 40, height: 40 },
    draw: (w, h) => {
      const ground = h - 10;
      const base = ground - 9;
      return [
        {
          tag: "polygon",
          points: [
            { x: w / 2, y: 4 },
            { x: w / 2 + 14, y: base },
            { x: w / 2 - 14, y: base },
          ],
          style: "solid",
        },
        { tag: "circle", cx: w / 2, cy: 4, r: 4, style: "solid" },
        { tag: "circle", cx: w / 2 - 8, cy: base + 4.5, r: 4.5, style: "solid" },
        { tag: "circle", cx: w / 2 + 8, cy: base + 4.5, r: 4.5, style: "solid" },
        { tag: "line", x1: 0, y1: ground, x2: w, y2: ground, style: "ink" },
        ...hatchBelow(0, w, ground, 8),
      ];
    },
    ports: [{ x: 0.5, y: 0 }],
    labelAt: { x: 0, y: 0.5 },
  },
  {
    id: "statics.fixed",
    size: { width: 20, height: 80 },
    preview: { width: 14, height: 40 },
    draw: (w, h) => {
      const out: SymbolPrimitive[] = [{ tag: "line", x1: w, y1: 0, x2: w, y2: h, style: "ink" }];
      for (let y = 0; y + 8 <= h + 1e-9; y += HATCH) {
        out.push({ tag: "line", x1: w, y1: y, x2: w - 8, y2: y + 8, style: "hatch" });
      }
      return out;
    },
    ports: [
      { x: 1, y: 0.5 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ],
    labelAt: { x: 0.5, y: 1 },
  },
  {
    id: "statics.ground",
    size: { width: 120, height: 10 },
    preview: { width: 50, height: 10 },
    draw: (w) => [
      { tag: "line", x1: 0, y1: 0, x2: w, y2: 0, style: "ink" },
      ...hatchBelow(0, w, 0, 8),
    ],
    ports: [
      { x: 0, y: 0 },
      { x: 0.5, y: 0 },
      { x: 1, y: 0 },
    ],
    labelAt: { x: 1, y: 0.5 },
  },
  {
    id: "statics.joint",
    size: { width: 12, height: 12 },
    preview: { width: 14, height: 14 },
    draw: (w, h) => [
      { tag: "circle", cx: w / 2, cy: h / 2, r: Math.min(w, h) / 2 - 1, style: "solid" },
    ],
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 1, y: 0 },
  },
  {
    id: "statics.moment",
    size: { width: 40, height: 40 },
    draw: (w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) / 2 - 4;
      // Arco antihorario (como se ve) de 270°: de -45° a 225°, ángulos
      // matemáticos con y hacia arriba; `p` los lleva a pantalla.
      const a0 = (-45 * Math.PI) / 180;
      const a1 = (225 * Math.PI) / 180;
      const p = (a: number) => ({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) });
      const s = p(a0);
      const e = p(a1);
      // Tangente del recorrido antihorario en el final, en pantalla.
      const tangent = Math.atan2(-Math.cos(a1), -Math.sin(a1));
      return [
        // sweep-flag 0: sentido antihorario en pantalla (y hacia abajo).
        { tag: "path", d: `M ${s.x} ${s.y} A ${r} ${r} 0 1 0 ${e.x} ${e.y}`, style: "ink" },
        arrowHead(e.x, e.y, tangent, 7),
      ];
    },
    ports: [{ x: 0.5, y: 0.5 }],
    labelAt: { x: 1, y: 0 },
    defaultLabel: "M",
  },
  {
    id: "statics.distributed",
    size: { width: 160, height: 40 },
    preview: { width: 60, height: 30 },
    draw: (w, h) => [
      { tag: "line", x1: 0, y1: 0, x2: w, y2: 0, style: "ink" },
      ...spread(w).flatMap((x) => downArrow(x, 0, h)),
    ],
    ports: [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    labelAt: { x: 0.5, y: 0 },
    defaultLabel: "w",
  },
  {
    id: "statics.triangular",
    size: { width: 160, height: 40 },
    preview: { width: 60, height: 30 },
    draw: (w, h) => [
      { tag: "line", x1: 0, y1: h, x2: w, y2: 0, style: "ink" },
      ...spread(w).flatMap((x) => {
        const top = h * (1 - x / w);
        return h - top >= 8 ? downArrow(x, top, h) : [];
      }),
    ],
    ports: [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    labelAt: { x: 1, y: 0 },
    defaultLabel: "w_0",
  },
];

export const STATICS_LINES: LinePreset[] = [
  { id: "statics.force", dx: 0, dy: 60, arrowStart: false, arrowEnd: true, defaultLabel: "F" },
  { id: "statics.dimension", dx: 160, dy: 0, arrowStart: true, arrowEnd: true, defaultLabel: "L" },
];

/** Orden de la galería "Estática" de la cinta. */
export const STATICS_ITEMS: string[] = [
  "statics.beam",
  "statics.pin",
  "statics.roller",
  "statics.fixed",
  "statics.ground",
  "statics.joint",
  "statics.force",
  "statics.moment",
  "statics.distributed",
  "statics.triangular",
  "statics.dimension",
];

const SYMBOLS = new Map(STATICS_SYMBOLS.map((s) => [s.id, s]));
const LINES = new Map(STATICS_LINES.map((l) => [l.id, l]));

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
};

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
  return `translate(${cx} ${cy}) rotate(${box.rotation ?? 0}) scale(${flip} 1) translate(${-w / 2} ${-h / 2})`;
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
  return { x: box.x + box.width / 2 + px, y: box.y + box.height / 2 + py };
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
};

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
      .replace(/\\dot\{(.)\}/g, "$1\u0307")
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
export function primitiveElements(prims: SymbolPrimitive[], mode: "canvas" | "icon"): SVGElement[] {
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
    }
    if (mode === "canvas") {
      el.setAttribute("class", `diagram-sym-${p.style}`);
    } else {
      el.style.stroke = p.style === "fill" ? "none" : "currentColor";
      el.style.fill =
        p.style === "fill"
          ? "currentColor"
          : p.style === "solid"
            ? "var(--document-page-bg)"
            : "none";
      el.style.strokeWidth = p.style === "hatch" ? "0.75" : "1.25";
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
    icon.append(...primitiveElements(def.draw(w, h), "icon"));
    return icon;
  }
  if (line) {
    // Una fuerza vertical o una cota horizontal, a escala de miniatura.
    const len = 40;
    const ux = line.dx === 0 ? 0 : Math.sign(line.dx);
    const uy = line.dy === 0 ? 0 : Math.sign(line.dy);
    const x1 = ux ? 0 : len / 2;
    const y1 = uy ? 0 : len / 4;
    const x2 = x1 + ux * len;
    const y2 = y1 + uy * (len / 2);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const prims: SymbolPrimitive[] = [{ tag: "line", x1, y1, x2, y2, style: "ink" }];
    if (line.arrowEnd) prims.push(arrowHead(x2, y2, angle, 6));
    if (line.arrowStart) prims.push(arrowHead(x1, y1, angle + Math.PI, 6));
    icon.setAttribute("viewBox", `-4 -4 ${len + 8} ${len / 2 + 8}`);
    icon.append(...primitiveElements(prims, "icon"));
    return icon;
  }
  return null;
}
