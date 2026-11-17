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

export const MATH_STRUCTURES: MathTemplateGroup[] = [
  {
    id: "structures",
    label: "Estructuras",
    templates: [
      { id: "frac", label: "Fracción", latex: "\\frac{#@}{#?}", preview: "frac" },
      { id: "sup", label: "Superíndice", latex: "#@^{#?}", preview: "sup" },
      { id: "sub", label: "Subíndice", latex: "#@_{#?}", preview: "sub" },
      { id: "sqrt", label: "Raíz cuadrada", latex: "\\sqrt{#@}", preview: "sqrt" },
      { id: "root", label: "Raíz n-ésima", latex: "\\sqrt[#?]{#@}", preview: "root" },
      { id: "paren", label: "Paréntesis", latex: "\\left(#@\\right)", preview: "paren" },
      { id: "abs", label: "Valor absoluto", latex: "\\left|#@\\right|", preview: "abs" },
      {
        id: "cases",
        label: "Casos",
        latex: "\\begin{cases}#? & #? \\\\ #? & #?\\end{cases}",
        preview: "cases",
      },
    ],
  },
  {
    id: "calculus",
    label: "Cálculo infinitesimal",
    templates: [
      {
        id: "deriv",
        label: "Derivada",
        latex: "\\frac{\\mathrm{d}#?}{\\mathrm{d}#?}",
        preview: "deriv",
      },
      {
        id: "partial",
        label: "Derivada parcial",
        latex: "\\frac{\\partial #?}{\\partial #?}",
        preview: "partial",
      },
      { id: "int", label: "Integral", latex: "\\int #@\\,\\mathrm{d}#?", preview: "int" },
      {
        id: "defint",
        label: "Integral definida",
        latex: "\\int_{#?}^{#?} #@\\,\\mathrm{d}#?",
        preview: "defint",
      },
      {
        id: "iint",
        label: "Integral doble",
        latex: "\\iint_{#?} #@\\,\\mathrm{d}A",
        preview: "iint",
      },
      {
        id: "oint",
        label: "Integral de contorno",
        latex: "\\oint_{#?} #@\\,\\mathrm{d}s",
        preview: "oint",
      },
      { id: "lim", label: "Límite", latex: "\\lim_{#?\\to #?} #@", preview: "lim" },
      { id: "sum", label: "Sumatoria", latex: "\\sum_{#?}^{#?} #@", preview: "sum" },
      { id: "prod", label: "Productoria", latex: "\\prod_{#?}^{#?} #@", preview: "prod" },
    ],
  },
  {
    id: "algebra",
    label: "Álgebra lineal",
    templates: [
      { id: "vec", label: "Vector", latex: "\\vec{#@}", preview: "vec" },
      {
        id: "matrix",
        label: "Matriz 2 × 2",
        latex: "\\begin{pmatrix}#? & #? \\\\ #? & #?\\end{pmatrix}",
        preview: "matrix",
      },
      {
        id: "det",
        label: "Determinante 2 × 2",
        latex: "\\begin{vmatrix}#? & #? \\\\ #? & #?\\end{vmatrix}",
        preview: "det",
      },
      {
        id: "colvec",
        label: "Vector columna",
        latex: "\\begin{pmatrix}#? \\\\ #? \\\\ #?\\end{pmatrix}",
        preview: "colvec",
      },
    ],
  },
];

export type MathSymbol = { id: string; glyph: string; name: string; latex: string };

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
].map(([id, glyph, name]) => ({ id, glyph, name, latex: `\\${id}` }));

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
].map(([id, glyph, name, latex]) => ({ id, glyph, name, latex }));
