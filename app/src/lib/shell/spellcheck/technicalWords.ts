/**
 * Vocabulario técnico que el diccionario general (es-MX de LibreOffice)
 * no trae y que un libro de ingeniería usa todo el tiempo (ADR-0025).
 * Comprobado palabra por palabra contra el diccionario: aquí solo está lo
 * que marcaba como error. Los adjetivos se escriben en masculino singular
 * y se agregan sus cuatro formas; los sustantivos, con su plural.
 */

/** Adjetivos en -o: -o, -a, -os, -as. */
const ADJECTIVES = [
  "adiabático",
  "isentrópico",
  "isocórico",
  "isométrico",
  "politrópico",
  "estequiométrico",
  "viscoelástico",
  "hiperestático",
  "isostático",
  "criogénico",
  "supercrítico",
  "subenfriado",
  "sobrecalentado",
  "isotrópico",
  "anisotrópico",
  "ortotrópico",
  "elastoplástico",
  "hidrodinámico",
  "piezométrico",
  "subamortiguado",
  "sobreamortiguado",
  "trifásico",
  "monofásico",
  "bifásico",
  "polimérico",
  "jacobiano",
  "hessiano",
  "laplaciano",
];

/** Adjetivos invariables en género: singular y plural. */
const ADJECTIVES_PLAIN: [string, string][] = [
  ["fasorial", "fasoriales"],
  ["rotacional", "rotacionales"],
  ["traslacional", "traslacionales"],
  ["centroidal", "centroidales"],
  ["ortonormal", "ortonormales"],
  ["diagonalizable", "diagonalizables"],
  ["flector", "flectores"],
];

/** Sustantivos: singular y plural (o solo uno). */
const NOUNS: string[][] = [
  ["exergía", "exergías"],
  ["fasor", "fasores"],
  ["reactancia", "reactancias"],
  ["admitancia", "admitancias"],
  ["susceptancia", "susceptancias"],
  ["termofluido", "termofluidos"],
  ["autovalor", "autovalores"],
  ["eigenvalor", "eigenvalores"],
  ["autovector", "autovectores"],
  ["eigenvector", "eigenvectores"],
  ["centroide", "centroides"],
  ["baricentro", "baricentros"],
  ["sobreimpulso", "sobreimpulsos"],
  ["termistor", "termistores"],
  ["estator", "estatores"],
  ["entrehierro", "entrehierros"],
  ["torque", "torques"],
  ["elastómero", "elastómeros"],
  ["cavitación"],
  ["linealizar", "linealiza", "linealizado", "linealizada", "linealizando"],
];

/** Apellidos y nombres propios de leyes, números y ciclos. */
const NAMES = [
  "Reynolds",
  "Nusselt",
  "Prandtl",
  "Bernoulli",
  "Kirchhoff",
  "Thévenin",
  "Norton",
  "Laplace",
  "Fourier",
  "Carnot",
  "Rankine",
  "Brayton",
  "Kelvin",
  "Celsius",
  "Fahrenheit",
  "Joule",
  "Pascal",
  "Ohm",
  "Ampère",
  "Faraday",
  "Euler",
  "Navier",
  "Stokes",
  "Mohr",
  "Hooke",
  "Poisson",
  "Young",
  "Bode",
  "Nyquist",
  "Mach",
  "Biot",
  "Grashof",
  "Moody",
  "Darcy",
  "Weisbach",
  "Colebrook",
  "Clausius",
  "Clapeyron",
  "Gibbs",
  "Helmholtz",
  "Maxwell",
  "Boltzmann",
  "Planck",
  "Stefan",
  "Fick",
  "Gauss",
  "Lagrange",
  "Hamilton",
  "Castigliano",
  "Macaulay",
  "Runge",
  "Kutta",
];

/** Unidades que se escriben como palabra (minúsculas o con mayúscula). */
const UNITS = [
  "mm",
  "kmol",
  "rad",
  "min",
  "rpm",
  "atm",
  "kPa",
  "MPa",
  "GPa",
  "kJ",
  "MJ",
  "kW",
  "MW",
  "Pa",
  "Btu",
  "hp",
  "lbf",
  "lbm",
  "ft",
  "kN",
  "Hz",
  "kHz",
  "mA",
  "kV",
  "mV",
];

/** Todas las palabras que se agregan al diccionario. */
export function technicalWords(): string[] {
  const out: string[] = [];
  for (const w of ADJECTIVES) {
    const stem = w.slice(0, -1);
    out.push(w, `${stem}a`, `${stem}os`, `${stem}as`);
    // Adverbio: adiabáticamente.
    out.push(`${stem}amente`);
  }
  for (const forms of ADJECTIVES_PLAIN) out.push(...forms);
  for (const forms of NOUNS) out.push(...forms);
  out.push(...NAMES, ...UNITS);
  return out;
}
