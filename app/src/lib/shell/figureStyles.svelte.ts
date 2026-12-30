import { FILL_COLORS, STROKE_WEIGHTS, TEXT_SIZES } from "./diagramContext.svelte";

/**
 * Estilos de figura (ADR-0037): una combinación con nombre de trazo,
 * relleno, letra y línea punteada que se aplica de una vez a lo
 * seleccionado de un diagrama, como los estilos de forma de Word o
 * Editar estilo de draw.io.
 *
 * Aplicar un estilo copia sus valores a las formas (no las deja
 * vinculadas): el documento no depende de nada de afuera. Hay estilos de
 * fábrica, pensados para figuras de libro, y los del usuario, que son del
 * equipo, como Mis figuras (ADR-0034): viven en `localStorage`.
 */

export type FigureStyle = {
  stroke?: (typeof STROKE_WEIGHTS)[number];
  /** Solo figuras (no símbolos ni líneas). */
  fill?: (typeof FILL_COLORS)[number];
  textSize?: (typeof TEXT_SIZES)[number];
  bold?: boolean;
  /** `null`: la de siempre (cursiva en etiquetas, derecho en figuras). */
  italic?: boolean | null;
  /** Solo líneas y conectores. */
  dashed?: boolean;
  /** Puntas de flecha (ADR-0072), solo líneas y conectores: una fuerza
      lleva punta al final; una cota, en los dos extremos. */
  arrows?: (typeof ARROW_ENDS)[number];
};

export const ARROW_ENDS = ["none", "end", "both"] as const;

export type SavedStyle = { id: string; name: string; style: FigureStyle };

/** Estilos de fábrica, en el orden de la galería. Sus nombres están en
    `m.diagram.styles.builtin`. */
export const BUILTIN_STYLES = [
  {
    id: "normal",
    style: {
      stroke: "normal",
      fill: "paper",
      textSize: "normal",
      bold: false,
      italic: null,
      dashed: false,
    },
  },
  { id: "body", style: { stroke: "thick", fill: "gray" } },
  { id: "highlight", style: { fill: "yellow", bold: true } },
  { id: "accent", style: { stroke: "thick", fill: "blue" } },
  { id: "auxiliary", style: { stroke: "thin", fill: "none", dashed: true } },
  { id: "title", style: { textSize: "large", bold: true } },
  // De libro (ADR-0072): como se dibuja en un texto de estática,
  // termodinámica o circuitos.
  { id: "ink", style: { stroke: "normal", fill: "none", bold: false, dashed: false } },
  { id: "force", style: { stroke: "thick", arrows: "end", dashed: false, bold: true } },
  {
    id: "dimension",
    style: { stroke: "thin", arrows: "both", dashed: false, textSize: "small", italic: true },
  },
  { id: "material", style: { fill: "hatch", stroke: "normal" } },
] as const satisfies readonly { id: string; style: FigureStyle }[];

export type BuiltinStyleId = (typeof BUILTIN_STYLES)[number]["id"];

export const STYLES_KEY = "scientific-ink.figureStyles";
export const MAX_STYLES = 50;
export const MAX_STYLE_NAME = 60;

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

/** Un estilo leído de afuera: solo los campos conocidos con valores
    válidos; `null` si no queda ninguno. */
export function validStyle(raw: unknown): FigureStyle | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const out: FigureStyle = {};
  if (oneOf(STROKE_WEIGHTS, r.stroke)) out.stroke = r.stroke;
  if (oneOf(FILL_COLORS, r.fill)) out.fill = r.fill;
  if (oneOf(TEXT_SIZES, r.textSize)) out.textSize = r.textSize;
  if (typeof r.bold === "boolean") out.bold = r.bold;
  if (typeof r.italic === "boolean" || r.italic === null) out.italic = r.italic;
  if (typeof r.dashed === "boolean") out.dashed = r.dashed;
  if (oneOf(ARROW_ENDS, r.arrows)) out.arrows = r.arrows;
  return Object.keys(out).length ? out : null;
}

type Styleable = {
  kind: string;
  stroke?: string;
  fill?: string;
  textSize?: string;
  bold?: boolean;
  italic?: boolean;
  dashed?: boolean;
  arrowStart?: boolean;
  arrowEnd?: boolean;
};

const hasEnds = (shape: Styleable) => shape.kind === "line" || shape.kind === "connector";

/** La forma con el estilo aplicado. Los valores de siempre ("normal",
    "paper", `false`, `null`) quitan el campo, para que el archivo quede
    como el de una forma sin estilo. `canFill`: la forma lleva relleno
    (una figura, no un símbolo ni una línea). */
export function withStyle<S extends Styleable>(shape: S, style: FigureStyle, canFill: boolean): S {
  const out: Record<string, unknown> = { ...shape };
  const set = (key: string, value: unknown, empty: unknown) => {
    if (value === undefined) return;
    if (value === empty || value === null) delete out[key];
    else out[key] = value;
  };
  set("stroke", style.stroke, "normal");
  if (canFill) set("fill", style.fill, "paper");
  set("textSize", style.textSize, "normal");
  set("bold", style.bold, false);
  if (style.italic !== undefined) {
    if (style.italic === null) delete out.italic;
    else out.italic = style.italic;
  }
  if (shape.kind !== "rect") set("dashed", style.dashed, false);
  if (style.arrows !== undefined && hasEnds(shape)) {
    // Un conector sin `arrowEnd` lleva punta al final (ADR-0011); una
    // línea sin el campo, no.
    const connector = shape.kind === "connector";
    delete out.arrowStart;
    delete out.arrowEnd;
    if (style.arrows === "none") {
      if (connector) out.arrowEnd = false;
    } else {
      if (!connector) out.arrowEnd = true;
      if (style.arrows === "both") out.arrowStart = true;
    }
  }
  return out as S;
}

/** El estilo de una forma, completo, para copiarlo o guardarlo. */
export function styleOfShape(shape: Styleable, canFill: boolean): FigureStyle {
  return {
    stroke: oneOf(STROKE_WEIGHTS, shape.stroke) ? shape.stroke : "normal",
    ...(canFill ? { fill: oneOf(FILL_COLORS, shape.fill) ? shape.fill : "paper" } : {}),
    textSize: oneOf(TEXT_SIZES, shape.textSize) ? shape.textSize : "normal",
    bold: !!shape.bold,
    italic: typeof shape.italic === "boolean" ? shape.italic : null,
    ...(shape.kind !== "rect" ? { dashed: !!shape.dashed } : {}),
    ...(hasEnds(shape) ? { arrows: arrowsOf(shape) } : {}),
  };
}

function arrowsOf(shape: Styleable): (typeof ARROW_ENDS)[number] {
  const end = shape.kind === "connector" ? shape.arrowEnd !== false : !!shape.arrowEnd;
  return end ? (shape.arrowStart ? "both" : "end") : "none";
}

function load(): SavedStyle[] {
  try {
    const raw = localStorage.getItem(STYLES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: unknown; styles?: unknown };
    if (parsed.version !== 1 || !Array.isArray(parsed.styles)) return [];
    const out: SavedStyle[] = [];
    for (const item of parsed.styles as unknown[]) {
      if (!item || typeof item !== "object") continue;
      const { id, name, style } = item as Record<string, unknown>;
      const valid = validStyle(style);
      if (typeof id !== "string" || typeof name !== "string" || !valid) continue;
      out.push({ id, name: name.trim().slice(0, MAX_STYLE_NAME) || "—", style: valid });
    }
    return out.slice(0, MAX_STYLES);
  } catch {
    return [];
  }
}

let saved = $state.raw<SavedStyle[]>(load());
/** Estilo copiado (Copiar estilo), de esta sesión. */
let copied = $state.raw<FigureStyle | null>(null);
// Oyentes, no estado de la interfaz.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const listeners = new Set<() => void>();

function persist(next: SavedStyle[]): boolean {
  try {
    localStorage.setItem(STYLES_KEY, JSON.stringify({ version: 1, styles: next }));
  } catch {
    return false;
  }
  saved = next;
  for (const listener of listeners) listener();
  return true;
}

export const figureStyles = {
  get saved(): readonly SavedStyle[] {
    return saved;
  },
  /** Un estilo de fábrica o del usuario. */
  get(id: string): FigureStyle | undefined {
    return BUILTIN_STYLES.find((b) => b.id === id)?.style ?? saved.find((s) => s.id === id)?.style;
  },
  suggestName(base: string): string {
    // Solo para buscar un nombre libre, en esta llamada.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    const names = new Set(saved.map((s) => s.name));
    if (!names.has(base)) return base;
    for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
  },
  /** `"full"`: ya hay `MAX_STYLES`; `"space"`: no cupo. */
  add(name: string, style: FigureStyle): SavedStyle | "full" | "space" {
    if (saved.length >= MAX_STYLES) return "full";
    const added = {
      id: `style-${crypto.randomUUID()}`,
      name: name.trim().slice(0, MAX_STYLE_NAME) || "—",
      style,
    };
    return persist([...saved, added]) ? added : "space";
  },
  rename(id: string, name: string): boolean {
    const clean = name.trim().slice(0, MAX_STYLE_NAME);
    if (!clean) return false;
    return persist(saved.map((s) => (s.id === id ? { ...s, name: clean } : s)));
  },
  remove(id: string): boolean {
    return persist(saved.filter((s) => s.id !== id));
  },
  get copied(): FigureStyle | null {
    return copied;
  },
  copy(style: FigureStyle) {
    copied = style;
  },
  onChange(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
