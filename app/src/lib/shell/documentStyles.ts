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
