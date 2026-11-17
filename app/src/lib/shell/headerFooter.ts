import { m } from "../i18n/index.svelte";
/**
 * Encabezados, pies y numeración de páginas (M05, docs/DOCUMENT_DESIGN.md
 * §Encabezados y pies).
 *
 * Modelo: un encabezado y un pie, cada uno con tres celdas de texto
 * (izquierda, centro, derecha), y "primera página diferente" (la primera
 * hoja no los muestra, como una portada). Se guardan en el `.engnb`
 * (esquema 2). Hoy viven en el documento; por ADR-0008 son propiedades
 * HEREDABLES (cuaderno → sección → página), así que cuando existan páginas
 * conceptuales cada una podrá sobrescribirlos sin migrar este formato.
 *
 * Campos: `{página}`, `{páginas}` y `{título}` (también sin tilde) se
 * sustituyen al dibujar cada hoja. El texto es plano: sin formato.
 */

export type HeaderFooterSlot = "left" | "center" | "right";
export type HeaderFooterBand = "header" | "footer";
export type HeaderFooterCells = Record<HeaderFooterSlot, string>;

export type HeaderFooter = {
  header: HeaderFooterCells;
  footer: HeaderFooterCells;
  differentFirstPage: boolean;
};

/** Límite por celda: una línea de encabezado, no un párrafo. */
export const MAX_CELL_LENGTH = 200;

const emptyCells = (): HeaderFooterCells => ({ left: "", center: "", right: "" });

export function emptyHeaderFooter(): HeaderFooter {
  return { header: emptyCells(), footer: emptyCells(), differentFirstPage: false };
}

export function isHeaderFooterEmpty(hf: HeaderFooter): boolean {
  return [hf.header, hf.footer].every((c) => !c.left && !c.center && !c.right);
}

/**
 * Lee el campo de un archivo sin confiar en él: ausente (archivos de los
 * esquemas 0 y 1) o mal formado → vacío; celdas no textuales → vacías;
 * textos largos → recortados. Nunca falla la apertura por esto.
 */
export function normalizeHeaderFooter(raw: unknown): HeaderFooter {
  const hf = emptyHeaderFooter();
  if (typeof raw !== "object" || raw === null) return hf;
  const r = raw as Record<string, unknown>;
  for (const band of ["header", "footer"] as const) {
    const cells = r[band];
    if (typeof cells !== "object" || cells === null) continue;
    for (const slot of ["left", "center", "right"] as const) {
      const v = (cells as Record<string, unknown>)[slot];
      if (typeof v === "string") hf[band][slot] = v.slice(0, MAX_CELL_LENGTH);
    }
  }
  hf.differentFirstPage = r.differentFirstPage === true;
  return hf;
}

/** Campos en español (con o sin tilde) y en inglés: un documento creado en
    un idioma se dibuja igual con la interfaz en el otro. */
const FIELD = /\{\s*(p[aá]ginas|p[aá]gina|t[ií]tulo|pages|page|title)\s*\}/gi;

/** Sustituye los campos de una celda para una hoja concreta. */
export function renderCell(
  text: string,
  ctx: { page: number; pages: number; title: string },
): string {
  return text.replace(FIELD, (_, name: string) => {
    const n = name.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    if (n === "paginas" || n === "pages") return String(ctx.pages);
    if (n === "pagina" || n === "page") return String(ctx.page);
    return ctx.title;
  });
}

const hasPageNumber = (text: string) => /\{\s*(p[aá]gina|page)\s*\}/i.test(text);

/** Posiciones de número de página que ofrece la cinta (como Word). */
type PresetDef = {
  id: "top-right" | "bottom-center" | "bottom-right" | "bottom-center-of";
  band: HeaderFooterBand;
  slot: HeaderFooterSlot;
  /** "number": solo el número; "of": «Página X de N». */
  kind: "number" | "of";
};
const preset = (d: PresetDef) => ({
  ...d,
  /** Rótulo en el idioma actual. */
  get label() {
    return m.page.pageNumberPositions[d.id];
  },
  /** Texto que se escribe en la celda (campos en el idioma actual). */
  get text() {
    return d.kind === "of" ? m.page.pageOfPages : m.page.pageField;
  },
});

/** Posiciones de número de página que ofrece la cinta (como Word). */
export const PAGE_NUMBER_PRESETS = [
  preset({ id: "top-right", band: "header", slot: "right", kind: "number" }),
  preset({ id: "bottom-center", band: "footer", slot: "center", kind: "number" }),
  preset({ id: "bottom-right", band: "footer", slot: "right", kind: "number" }),
  preset({ id: "bottom-center-of", band: "footer", slot: "center", kind: "of" }),
];

export type PageNumberPreset = (typeof PAGE_NUMBER_PRESETS)[number];

/** Quita los números de página: vacía las celdas que tienen `{página}`. */
export function removePageNumbers(hf: HeaderFooter): void {
  for (const band of ["header", "footer"] as const)
    for (const slot of ["left", "center", "right"] as const)
      if (hasPageNumber(hf[band][slot])) hf[band][slot] = "";
}

/** Pone el número en una posición: primero quita los que hubiera (nunca
    dos números por hoja) y escribe la celda elegida. */
export function applyPageNumberPreset(hf: HeaderFooter, preset: PageNumberPreset): void {
  removePageNumbers(hf);
  hf[preset.band][preset.slot] = preset.text;
}

export function hasPageNumbers(hf: HeaderFooter): boolean {
  return [hf.header, hf.footer].some((c) => Object.values(c).some(hasPageNumber));
}

export function isPresetActive(hf: HeaderFooter, preset: PageNumberPreset): boolean {
  return hf[preset.band][preset.slot] === preset.text;
}
