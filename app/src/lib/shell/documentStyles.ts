/** Perfiles tipográficos portables: solo valores definidos por Inky.
 * El estilo de cada párrafo sigue siendo semántico (p, h1, h2, h3).
 * Las marcas y atributos de formato directo del documento prevalecen.
 */
export const STYLE_PROFILES = ["classic", "editorial", "technical"] as const;
export type StyleProfile = (typeof STYLE_PROFILES)[number];
export const DEFAULT_STYLE_PROFILE: StyleProfile = "classic";

export function isStyleProfile(value: unknown): value is StyleProfile {
  return typeof value === "string" && (STYLE_PROFILES as readonly string[]).includes(value);
}

export function normalizeStyleProfile(value: unknown): StyleProfile {
  return isStyleProfile(value) ? value : DEFAULT_STYLE_PROFILE;
}

/** Overrides dispersos por rol semántico. Ausencia = heredar del perfil.
 * Valores cerrados: los archivos nunca proporcionan CSS directamente.
 */
export const STYLE_ROLES = ["p", "h1", "h2", "h3"] as const;
export type StyleRole = (typeof STYLE_ROLES)[number];
export const STYLE_OPTIONS = {
  family: ["serif", "sans", "mono"],
  size: ["8", "10", "11", "12", "14", "16", "18", "20", "24", "28", "32", "36", "48"],
  weight: ["400", "600", "700"],
  color: ["text", "accent", "secondary"],
  align: ["left", "center", "right", "justify"],
  leading: ["1", "1.15", "1.25", "1.35", "1.5", "1.65", "2"],
  before: ["0", "3", "6", "9", "12", "18", "24"],
  after: ["0", "3", "6", "9", "12", "18", "24"],
} as const;
export type StyleField = keyof typeof STYLE_OPTIONS;
export const STYLE_FIELDS = Object.keys(STYLE_OPTIONS) as StyleField[];
export type StyleOverride = Partial<Record<StyleField, string>>;
export type DocumentStyleOverrides = Partial<Record<StyleRole, StyleOverride>>;

export function isStyleValue(field: StyleField, value: unknown): value is string {
  return typeof value === "string" && (STYLE_OPTIONS[field] as readonly string[]).includes(value);
}

export function normalizeStyleOverrides(value: unknown): DocumentStyleOverrides {
  const result: DocumentStyleOverrides = {};
  if (!value || typeof value !== "object") return result;
  const raw = value as Record<string, unknown>;
  for (const role of STYLE_ROLES) {
    const entry = raw[role];
    if (!entry || typeof entry !== "object") continue;
    const source = entry as Record<string, unknown>;
    const override: StyleOverride = {};
    for (const field of STYLE_FIELDS) {
      const v = source[field];
      if (isStyleValue(field, v)) override[field] = v;
    }
    if (Object.keys(override).length) result[role] = override;
  }
  return result;
}

const FAMILIES: Readonly<Record<string, string>> = {
  serif: '"STIX Two Text", Georgia, serif',
  sans: '"IBM Plex Sans", Arial, sans-serif',
  mono: '"IBM Plex Mono", monospace',
};
const COLORS: Readonly<Record<string, string>> = {
  text: "var(--document-text)",
  accent: "var(--document-accent)",
  secondary: "var(--document-text-secondary)",
};

export function styleOverrideVariables(value: unknown): string {
  const overrides = normalizeStyleOverrides(value);
  const variables: string[] = [];
  for (const role of STYLE_ROLES) {
    for (const field of STYLE_FIELDS) {
      const v = overrides[role]?.[field];
      if (!v) continue;
      const css =
        field === "family"
          ? FAMILIES[v]
          : field === "color"
            ? COLORS[v]
            : field === "size" || field === "before" || field === "after"
              ? `${v}pt`
              : v;
      variables.push(`--ink-style-${role}-${field}: ${css};`);
    }
  }
  return variables.join(" ");
}


/** Una única fuente de valores para la página y las muestras del ribbon. */
const PROFILE_METRICS = {
  classic: {
    family: "serif",
    bodyPx: 16,
    leading: 1.5,
    headings: { h1: 1.6, h2: 1.25, h3: 1.1 },
    paragraphSpacing: 0.65,
  },
  editorial: {
    family: "serif",
    bodyPx: 44 / 3,
    leading: 1.65,
    headings: { h1: 1.9, h2: 1.45, h3: 1.2 },
    paragraphSpacing: 0.85,
  },
  technical: {
    family: "sans",
    bodyPx: 40 / 3,
    leading: 1.35,
    headings: { h1: 1.55, h2: 1.3, h3: 1.15 },
    paragraphSpacing: 0.5,
  },
} as const;

export function styleProfileVariables(profile: unknown): string {
  const id = normalizeStyleProfile(profile);
  if (id === "classic") return "";
  const p = PROFILE_METRICS[id];
  return [
    `--ink-body-font: ${FAMILIES[p.family]};`,
    `--ink-body-size: ${p.bodyPx}px;`,
    `--ink-body-leading: ${p.leading};`,
    `--ink-h1-size: ${p.headings.h1}em;`,
    `--ink-h2-size: ${p.headings.h2}em;`,
    `--ink-h3-size: ${p.headings.h3}em;`,
    "--ink-heading-weight: 600;",
    `--ink-paragraph-spacing: ${p.paragraphSpacing}em;`,
  ].join(" ");
}

export function stylePreviewVariables(
  name: string,
  profile: unknown,
  rawOverrides: unknown,
): string {
  const p = PROFILE_METRICS[normalizeStyleProfile(profile)];
  const role: StyleRole =
    name === "heading1" ? "h1" : name === "heading2" ? "h2" : name === "heading3" ? "h3" : "p";
  const override = normalizeStyleOverrides(rawOverrides)[role] ?? {};
  const sizePx = override.size
    ? Number(override.size) * (4 / 3)
    : p.bodyPx * (role === "p" ? 1 : p.headings[role]);
  const family = FAMILIES[override.family ?? p.family];
  const color = override.color
    ? COLORS[override.color]
    : name === "blockquote"
      ? COLORS.secondary
      : COLORS.text;
  // Escala uniforme; los estilos extremos se limitan en la ficha, no en
  // el documento. El ancho y alto del ribbon nunca dependen de la fuente.
  const previewSize = Math.max(8, Math.min(28, sizePx * (11.5 / 16)));
  return [
    `--sample-font: ${family};`,
    `--sample-size: ${previewSize}px;`,
    `--sample-weight: ${override.weight ?? (role === "p" ? "400" : "600")};`,
    `--sample-color: ${color};`,
    `--sample-align: ${override.align ?? "left"};`,
  ].join(" ");
}
