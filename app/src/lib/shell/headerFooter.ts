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
 *
 * Principio del libro en romanos (ADR-0022, `frontMatterRoman`): las hojas
 * antes del primer capítulo se numeran i, ii, iii… y el primer capítulo
 * vuelve a empezar en 1, como en un libro (portada, prólogo y contenido
 * antes del capítulo 1). `{páginas}` cuenta entonces solo las de números
 * arábigos. Sin capítulos no cambia nada.
 */

export type HeaderFooterSlot = "left" | "center" | "right";
export type HeaderFooterBand = "header" | "footer";
export type HeaderFooterCells = Record<HeaderFooterSlot, string>;

export type HeaderFooter = {
  header: HeaderFooterCells;
  footer: HeaderFooterCells;
  differentFirstPage: boolean;
  frontMatterRoman: boolean;
};

/** Límite por celda: una línea de encabezado, no un párrafo. */
export const MAX_CELL_LENGTH = 200;

const emptyCells = (): HeaderFooterCells => ({ left: "", center: "", right: "" });

export function emptyHeaderFooter(): HeaderFooter {
  return {
    header: emptyCells(),
    footer: emptyCells(),
    differentFirstPage: false,
    frontMatterRoman: false,
  };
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
  hf.frontMatterRoman = r.frontMatterRoman === true;
  return hf;
}

/** Número romano en minúsculas (1 → i, 4 → iv, 14 → xiv). */
export function toRoman(n: number): string {
  const table: [number, string][] = [
    [1000, "m"],
    [900, "cm"],
    [500, "d"],
    [400, "cd"],
    [100, "c"],
    [90, "xc"],
    [50, "l"],
    [40, "xl"],
    [10, "x"],
    [9, "ix"],
    [5, "v"],
    [4, "iv"],
    [1, "i"],
  ];
  let out = "";
  let rest = Math.max(0, Math.floor(n));
  for (const [value, digits] of table)
    while (rest >= value) {
      out += digits;
      rest -= value;
    }
  return out;
}

/**
 * Número que muestra cada hoja y el total de `{páginas}`. Con
 * `frontMatterRoman`, las hojas del principio (`front`) van en romanos y
 * las demás empiezan en 1; si no, todas en orden desde 1.
 */
export function pageLabels(
  sheets: readonly { front: boolean }[],
  frontMatterRoman: boolean,
): { labels: string[]; total: number } {
  if (!frontMatterRoman || !sheets.some((s) => s.front))
    return { labels: sheets.map((_, i) => String(i + 1)), total: sheets.length };
  let front = 0;
  let body = 0;
  const labels = sheets.map((s) => (s.front ? toRoman(++front) : String(++body)));
  return { labels, total: body };
}

/** Campos en español (con o sin tilde) y en inglés: un documento creado en
    un idioma se dibuja igual con la interfaz en el otro. */
export const FIELD = /\{\s*(p[aá]ginas|p[aá]gina|t[ií]tulo|pages|page|title)\s*\}/gi;

/** Sustituye los campos de una celda para una hoja concreta. */
export function renderCell(
  text: string,
  ctx: { page: number | string; pages: number; title: string },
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
