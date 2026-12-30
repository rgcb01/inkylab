/**
 * Símbolos para el texto normal (ADR-0070): Insertar › Símbolos ›
 * Símbolo. Los que un libro de ingeniería escribe fuera de una ecuación:
 * letras griegas, grados, ±, ×, relaciones y flechas. Se insertan como
 * texto (con el formato del cursor), no como ecuación.
 */
export type TextSymbol = { id: string; glyph: string; name: string };

const S = (id: string, glyph: string, name: string): TextSymbol => ({ id, glyph, name });

export const TEXT_SYMBOLS: TextSymbol[] = [
  S("degree", "°", "grado"),
  S("plusMinus", "±", "más o menos"),
  S("times", "×", "por"),
  S("divide", "÷", "entre"),
  S("middot", "·", "punto medio"),
  S("micro", "µ", "micro"),
  S("ohm", "Ω", "ohm"),
  S("approx", "≈", "aproximadamente"),
  S("neq", "≠", "distinto de"),
  S("leq", "≤", "menor o igual"),
  S("geq", "≥", "mayor o igual"),
  S("infinity", "∞", "infinito"),
  S("sqrt", "√", "raíz"),
  S("partial", "∂", "parcial"),
  S("nabla", "∇", "nabla"),
  S("integral", "∫", "integral"),
  S("sum", "∑", "suma"),
  S("propto", "∝", "proporcional a"),
  S("rarr", "→", "flecha a la derecha"),
  S("larr", "←", "flecha a la izquierda"),
  S("harr", "↔", "flecha doble"),
  S("rArr", "⇒", "implica"),
  S("hArr", "⇔", "si y solo si"),
  S("permil", "‰", "por mil"),
  S("alpha", "α", "alfa"),
  S("beta", "β", "beta"),
  S("gamma", "γ", "gamma"),
  S("delta", "δ", "delta"),
  S("epsilon", "ε", "épsilon"),
  S("eta", "η", "eta"),
  S("theta", "θ", "theta"),
  S("lambda", "λ", "lambda"),
  S("mu", "μ", "mu"),
  S("nu", "ν", "nu"),
  S("pi", "π", "pi"),
  S("rho", "ρ", "rho"),
  S("sigma", "σ", "sigma"),
  S("tau", "τ", "tau"),
  S("phi", "φ", "phi"),
  S("omega", "ω", "omega"),
  S("Gamma", "Γ", "Gamma"),
  S("Delta", "Δ", "Delta"),
  S("Theta", "Θ", "Theta"),
  S("Sigma", "Σ", "Sigma"),
  S("Phi", "Φ", "Phi"),
  S("Psi", "Ψ", "Psi"),
  S("prime", "′", "prima"),
  S("angstrom", "Å", "ångström"),
];

export const textSymbol = (id: string): TextSymbol | undefined =>
  TEXT_SYMBOLS.find((s) => s.id === id);
