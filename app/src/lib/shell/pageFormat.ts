import { m } from "../i18n/index.svelte";
/**
 * Formato de página real (M05, primera porción — ver docs/ROADMAP.md).
 *
 * Tamaños y márgenes como medidas físicas reales (mm), no px arbitrarios:
 * el lienzo del documento (ver DocumentEditor.svelte) se renderiza con estas
 * medidas directamente en CSS (`210mm`, etc.), así que una página A4 ocupa
 * en pantalla el ancho real de una A4 a 96 CSS-px/pulgada — igual que un
 * navegador imprimiendo. No hay todavía control de zoom (fuera de alcance
 * de esta porción) ni partición real en páginas cuando el contenido excede
 * una página (eso es paginación real, también fuera de esta porción).
 */

export type PageSize = "a4" | "letter";
export type MarginsPreset = "normal" | "narrow" | "wide";

export const DEFAULT_PAGE_SIZE: PageSize = "a4";
export const DEFAULT_MARGINS: MarginsPreset = "normal";

export const PAGE_SIZES: Record<PageSize, { label: string; widthMm: number; heightMm: number }> = {
  a4: {
    get label() {
      return m.page.sizes.a4;
    },
    widthMm: 210,
    heightMm: 297,
  },
  letter: {
    get label() {
      return m.page.sizes.letter;
    },
    widthMm: 215.9,
    heightMm: 279.4,
  },
};

export const MARGIN_PRESETS: Record<MarginsPreset, { label: string; mm: number }> = {
  narrow: {
    get label() {
      return m.page.margins.narrow;
    },
    mm: 12.7,
  },
  normal: {
    get label() {
      return m.page.margins.normal;
    },
    mm: 25.4,
  },
  wide: {
    get label() {
      return m.page.margins.wide;
    },
    mm: 38.1,
  },
};

/** Separación entre hojas en pantalla (px CSS sin zoom; escala con él). */
export const PAGE_GAP_PX = 16;
const PX_PER_MM = 96 / 25.4;

/** Geometría de página en px CSS sin zoom, para la paginación de vista. */
/** `gapPx`: separación entre hojas; 0 en la disposición de impresión. */
export function pageGeometry(size: PageSize, margins: MarginsPreset, gapPx = PAGE_GAP_PX) {
  const s = PAGE_SIZES[size];
  return {
    pageHeightPx: s.heightMm * PX_PER_MM,
    pageWidthPx: s.widthMm * PX_PER_MM,
    marginPx: MARGIN_PRESETS[margins].mm * PX_PER_MM,
    gapPx,
  };
}

export function isPageSize(value: string): value is PageSize {
  return value === "a4" || value === "letter";
}

export function isMarginsPreset(value: string): value is MarginsPreset {
  return value === "normal" || value === "narrow" || value === "wide";
}
