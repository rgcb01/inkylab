/**
 * Marca de agua (ADR-0050) y números de renglón (ADR-0051): opciones del
 * documento entero, como la separación con guion.
 */

export const WATERMARK_PRESETS = ["none", "draft", "confidential", "sample", "custom"] as const;
export type WatermarkPreset = (typeof WATERMARK_PRESETS)[number];
type FixedPreset = Exclude<WatermarkPreset, "none" | "custom">;

export const LINE_NUMBERING = ["none", "page", "continuous"] as const;

/** Qué marca de las de siempre es `text` (null si es una propia). */
export function watermarkPresetOf(
  text: string,
  texts: Record<FixedPreset, string>,
): WatermarkPreset | null {
  if (!text) return "none";
  for (const key of Object.keys(texts) as FixedPreset[]) if (texts[key] === text) return key;
  return null;
}

/**
 * Tamaño y giro de la marca para que vaya en la diagonal de la hoja, de
 * la esquina de abajo a la izquierda a la de arriba a la derecha, sin
 * salirse: `fontPx` para letra de caja alta de ~0.62 em de ancho.
 */
export function watermarkGeometry(
  widthPx: number,
  heightPx: number,
  text: string,
): { fontPx: number; angleDeg: number } {
  const diagonal = Math.hypot(widthPx, heightPx);
  const chars = Math.max(text.length, 4);
  const fontPx = Math.min((diagonal * 0.7) / (chars * 0.62), widthPx * 0.22);
  return {
    fontPx: Math.round(fontPx),
    angleDeg: -Math.round((Math.atan2(heightPx, widthPx) * 180) / Math.PI),
  };
}
