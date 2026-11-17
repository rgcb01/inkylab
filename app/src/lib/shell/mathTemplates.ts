import { m } from "../i18n/index.svelte";

/**
 * Estructuras y símbolos de la pestaña Matemáticas (y de la contextual
 * "Herramientas de ecuación"). Cada estructura es una plantilla LaTeX de
 * MathLive: `#?` es un hueco editable y `#@` toma la selección actual del
 * campo (como en Word: seleccionar `x` y pulsar Raíz da `√x`). Al
 * insertarla, el cursor queda en el primer hueco.
 *
 * `preview` es la clave de la muestra estática en
 * `$lib/previews/MathPreview.svelte` (sin instancias de MathLive).
 */

export type MathTemplate = {
  id: string;
  label: string;
  latex: string;
  preview: string;
  description?: string;
};

export type MathTemplateGroup = {
  id: string;
  label: string;
  templates: MathTemplate[];
};

type Raw<T> = Omit<T, "label">;
type RawGroup = Omit<MathTemplateGroup, "label" | "templates"> & { templates: Raw<MathTemplate>[] };

/** Añade un nombre que se lee del idioma actual cada vez (ADR-0009). */
function withLabel<T extends object>(obj: T, label: () => string): T & { label: string } {
  return Object.defineProperty(obj, "label", { enumerable: true, get: label }) as T & {
    label: string;
  };
}

const RAW_STRUCTURES: RawGroup[] = [
  {
    id: "structures",
    templates: [
      { id: "frac", latex: "\\frac{#@}{#?}", preview: "frac" },
      { id: "sup", latex: "#@^{#?}", preview: "sup" },
      { id: "sub", latex: "#@_{#?}", preview: "sub" },
      { id: "sqrt", latex: "\\sqrt{#@}", preview: "sqrt" },
      { id: "root", latex: "\\sqrt[#?]{#@}", preview: "root" },
      { id: "paren", latex: "\\left(#@\\right)", preview: "paren" },
      { id: "abs", latex: "\\left|#@\\right|", preview: "abs" },
      {
        id: "cases",
        latex: "\\begin{cases}#? & #? \\\\ #? & #?\\end{cases}",
        preview: "cases",
      },
    ],
  },
  {
    id: "calculus",
    templates: [
      {
        id: "deriv",
        latex: "\\frac{\\mathrm{d}#?}{\\mathrm{d}#?}",
        preview: "deriv",
      },
      {
        id: "partial",
        latex: "\\frac{\\partial #?}{\\partial #?}",
        preview: "partial",
      },
      { id: "int", latex: "\\int #@\\,\\mathrm{d}#?", preview: "int" },
      {
        id: "defint",
        latex: "\\int_{#?}^{#?} #@\\,\\mathrm{d}#?",
        preview: "defint",
      },
      {
        id: "iint",
        latex: "\\iint_{#?} #@\\,\\mathrm{d}A",
        preview: "iint",
      },
      {
        id: "oint",
        latex: "\\oint_{#?} #@\\,\\mathrm{d}s",
        preview: "oint",
      },
      { id: "lim", latex: "\\lim_{#?\\to #?} #@", preview: "lim" },
      { id: "sum", latex: "\\sum_{#?}^{#?} #@", preview: "sum" },
      { id: "prod", latex: "\\prod_{#?}^{#?} #@", preview: "prod" },
    ],
  },
  {
    id: "algebra",
    templates: [
      { id: "vec", latex: "\\vec{#@}", preview: "vec" },
      {
        id: "matrix",
        latex: "\\begin{pmatrix}#? & #? \\\\ #? & #?\\end{pmatrix}",
        preview: "matrix",
      },
      {
        id: "det",
        latex: "\\begin{vmatrix}#? & #? \\\\ #? & #?\\end{vmatrix}",
        preview: "det",
      },
      {
        id: "colvec",
        latex: "\\begin{pmatrix}#? \\\\ #? \\\\ #?\\end{pmatrix}",
        preview: "colvec",
      },
    ],
  },
];

export const MATH_STRUCTURES: MathTemplateGroup[] = RAW_STRUCTURES.map((g) =>
  withLabel(
    {
      ...g,
      templates: g.templates.map((t) =>
        withLabel(t, () => m.math.structures[t.id as keyof typeof m.math.structures]),
      ),
    },
    () => m.ribbon.groups[g.id as keyof typeof m.ribbon.groups],
  ),
);

export type MathSymbol = { id: string; glyph: string; name: string; latex: string };

/** Nombre del símbolo en el idioma actual. */
function symbol(id: string, glyph: string, latex: string): MathSymbol {
  return Object.defineProperty({ id, glyph, latex } as MathSymbol, "name", {
    enumerable: true,
    get: () => m.math.symbols[id as keyof typeof m.math.symbols],
  });
}

export const GREEK_LETTERS: MathSymbol[] = [
  ["alpha", "α", "alfa"],
  ["beta", "β", "beta"],
  ["gamma", "γ", "gamma"],
  ["delta", "δ", "delta"],
  ["epsilon", "ε", "épsilon"],
  ["theta", "θ", "theta"],
  ["lambda", "λ", "lambda"],
  ["mu", "μ", "mu"],
  ["pi", "π", "pi"],
  ["rho", "ρ", "rho"],
  ["sigma", "σ", "sigma"],
  ["tau", "τ", "tau"],
  ["phi", "φ", "phi"],
  ["omega", "ω", "omega"],
  ["Gamma", "Γ", "Gamma mayúscula"],
  ["Delta", "Δ", "Delta mayúscula"],
  ["Sigma", "Σ", "Sigma mayúscula"],
  ["Omega", "Ω", "Omega mayúscula"],
].map(([id, glyph]) => symbol(id, glyph, `\\${id}`));

export const OPERATORS: MathSymbol[] = [
  ["pm", "±", "más/menos", "\\pm"],
  ["times", "×", "por", "\\times"],
  ["cdot", "·", "producto punto", "\\cdot"],
  ["div", "÷", "división", "\\div"],
  ["le", "≤", "menor o igual", "\\le"],
  ["ge", "≥", "mayor o igual", "\\ge"],
  ["ne", "≠", "distinto", "\\ne"],
  ["approx", "≈", "aproximadamente", "\\approx"],
  ["propto", "∝", "proporcional a", "\\propto"],
  ["infty", "∞", "infinito", "\\infty"],
  ["partial", "∂", "parcial", "\\partial"],
  ["nabla", "∇", "nabla", "\\nabla"],
  ["to", "→", "tiende a", "\\to"],
  ["in", "∈", "pertenece a", "\\in"],
].map(([id, glyph, , latex]) => symbol(id, glyph, latex));
