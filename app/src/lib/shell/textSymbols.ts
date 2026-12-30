/**
 * Símbolos para el texto normal (ADR-0070): Insertar › Símbolos ›
 * Símbolo. Los que un libro de ingeniería escribe fuera de una ecuación:
 * letras griegas, grados, ±, ×, relaciones y flechas. Se insertan como
 * texto (con el formato del cursor), no como ecuación.
 */
/** El nombre de cada uno está en `m.textSymbols.names`. */
export type TextSymbol = { id: string; glyph: string };

const S = (id: string, glyph: string): TextSymbol => ({ id, glyph });

export const TEXT_SYMBOLS: TextSymbol[] = [
  S("degree", "°"),
  S("plusMinus", "±"),
  S("times", "×"),
  S("divide", "÷"),
  S("middot", "·"),
  S("micro", "µ"),
  S("ohm", "Ω"),
  S("approx", "≈"),
  S("neq", "≠"),
  S("leq", "≤"),
  S("geq", "≥"),
  S("infinity", "∞"),
  S("sqrt", "√"),
  S("partial", "∂"),
  S("nabla", "∇"),
  S("integral", "∫"),
  S("sum", "∑"),
  S("propto", "∝"),
  S("rarr", "→"),
  S("larr", "←"),
  S("harr", "↔"),
  S("rArr", "⇒"),
  S("hArr", "⇔"),
  S("permil", "‰"),
  S("alpha", "α"),
  S("beta", "β"),
  S("gamma", "γ"),
  S("delta", "δ"),
  S("epsilon", "ε"),
  S("eta", "η"),
  S("theta", "θ"),
  S("lambda", "λ"),
  S("mu", "μ"),
  S("nu", "ν"),
  S("pi", "π"),
  S("rho", "ρ"),
  S("sigma", "σ"),
  S("tau", "τ"),
  S("phi", "φ"),
  S("omega", "ω"),
  S("Gamma", "Γ"),
  S("Delta", "Δ"),
  S("Theta", "Θ"),
  S("Sigma", "Σ"),
  S("Phi", "Φ"),
  S("Psi", "Ψ"),
  S("prime", "′"),
  S("angstrom", "Å"),
];

export const textSymbol = (id: string): TextSymbol | undefined =>
  TEXT_SYMBOLS.find((s) => s.id === id);
