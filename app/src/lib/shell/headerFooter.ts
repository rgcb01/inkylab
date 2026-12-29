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
 *
 * Primer número (ADR-0043, `pageStart`): la numeración en arábigos empieza
 * en ese número (un segundo tomo que sigue en la 201). Con
 * `frontMatterRoman`, el principio sigue en i, ii… y el primer capítulo
 * empieza en `pageStart`. `{páginas}` es el número de la última hoja.
 *
 * Libro impreso a doble cara (ADR-0039):
 * - `twoSided`: páginas pares e impares. La impar (derecha) lleva el
 *   medianil (`gutter`) a la izquierda y la par, a la derecha: márgenes
 *   espejo. Sin encabezados propios de las pares, las celdas izquierda y
 *   derecha se intercambian en ellas, así el número queda siempre afuera.
 * - `differentOddEven`: las páginas pares tienen su propio encabezado y
 *   pie (`even`), como en Word.
 * - `chaptersOnRight`: cada capítulo empieza en página impar; si toca en
 *   par, queda una hoja en blanco antes (sin encabezado ni pie).
 * - El campo `{capítulo}` pone «Capítulo 3 · Título» del capítulo de esa
 *   hoja (vacío antes del primero).
 */

export type HeaderFooterSlot = "left" | "center" | "right";
export type HeaderFooterBand = "header" | "footer";
export type HeaderFooterCells = Record<HeaderFooterSlot, string>;

export type HeaderFooter = {
  header: HeaderFooterCells;
  footer: HeaderFooterCells;
  differentFirstPage: boolean;
  frontMatterRoman: boolean;
  /** Primer número en arábigos (ADR-0043), 1–9999. */
  pageStart: number;
  twoSided: boolean;
  gutter: Gutter;
  chaptersOnRight: boolean;
  differentOddEven: boolean;
  /** Encabezado y pie de las páginas pares, con `differentOddEven`. */
  even: { header: HeaderFooterCells; footer: HeaderFooterCells };
};

/** Medianil: margen extra del lado de la encuadernación, en mm. */
export const GUTTERS = { none: 0, small: 5, medium: 10, large: 15 } as const;
export type Gutter = keyof typeof GUTTERS;

/** Medianil en mm que se aplica (0 si no es a doble cara). */
export function gutterMm(hf: HeaderFooter): number {
  return hf.twoSided ? GUTTERS[hf.gutter] : 0;
}

/** Límite por celda: una línea de encabezado, no un párrafo. */
export const MAX_CELL_LENGTH = 200;

const emptyCells = (): HeaderFooterCells => ({ left: "", center: "", right: "" });

export function emptyHeaderFooter(): HeaderFooter {
  return {
    header: emptyCells(),
    footer: emptyCells(),
    differentFirstPage: false,
    frontMatterRoman: false,
    pageStart: 1,
    twoSided: false,
    gutter: "medium",
    chaptersOnRight: false,
    differentOddEven: false,
    even: { header: emptyCells(), footer: emptyCells() },
  };
}

export function isHeaderFooterEmpty(hf: HeaderFooter): boolean {
  const bands = [
    hf.header,
    hf.footer,
    ...(hf.differentOddEven ? [hf.even.header, hf.even.footer] : []),
  ];
  return bands.every((c) => !c.left && !c.center && !c.right);
}

/** Celdas de una banda para la hoja `index` (desde 0; la 0 es la página
    1, impar). En las pares: las suyas propias, o con doble cara las de
    siempre con izquierda y derecha intercambiadas (número afuera). */
export function cellsFor(
  hf: HeaderFooter,
  band: HeaderFooterBand,
  index: number,
): HeaderFooterCells {
  const evenPage = index % 2 === 1;
  if (!evenPage) return hf[band];
  if (hf.differentOddEven) return hf.even[band];
  if (hf.twoSided) return { left: hf[band].right, center: hf[band].center, right: hf[band].left };
  return hf[band];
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
  const readCells = (from: unknown, into: HeaderFooterCells) => {
    if (typeof from !== "object" || from === null) return;
    for (const slot of ["left", "center", "right"] as const) {
      const v = (from as Record<string, unknown>)[slot];
      if (typeof v === "string") into[slot] = v.slice(0, MAX_CELL_LENGTH);
    }
  };
  readCells(r.header, hf.header);
  readCells(r.footer, hf.footer);
  hf.differentFirstPage = r.differentFirstPage === true;
  hf.frontMatterRoman = r.frontMatterRoman === true;
  // Primer número (ADR-0043, esquema 33): ausente o inválido → 1.
  hf.pageStart = validPageStart(r.pageStart);
  // Libro a doble cara (ADR-0039, esquema 29): ausente → una cara.
  hf.twoSided = r.twoSided === true;
  if (typeof r.gutter === "string" && r.gutter in GUTTERS) hf.gutter = r.gutter as Gutter;
  hf.chaptersOnRight = r.chaptersOnRight === true;
  hf.differentOddEven = r.differentOddEven === true;
  if (typeof r.even === "object" && r.even !== null) {
    const even = r.even as Record<string, unknown>;
    readCells(even.header, hf.even.header);
    readCells(even.footer, hf.even.footer);
  }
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

export const MAX_PAGE_START = 9999;

/** Primer número válido: entero de 1 a 9999; si no, 1. */
export function validPageStart(value: unknown): number {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_PAGE_START
    ? value
    : 1;
}

/**
 * Número que muestra cada hoja y el total de `{páginas}` (el número de la
 * última hoja). Con `frontMatterRoman`, las hojas del principio (`front`)
 * van en romanos y las demás empiezan en `start`; si no, todas en orden
 * desde `start` (ADR-0043).
 */
export function pageLabels(
  sheets: readonly { front: boolean }[],
  frontMatterRoman: boolean,
  start = 1,
): { labels: string[]; total: number } {
  const first = validPageStart(start);
  if (!frontMatterRoman || !sheets.some((s) => s.front))
    return {
      labels: sheets.map((_, i) => String(first + i)),
      total: sheets.length ? first + sheets.length - 1 : 0,
    };
  let front = 0;
  let body = 0;
  const labels = sheets.map((s) => (s.front ? toRoman(++front) : String(first + body++)));
  return { labels, total: body ? first + body - 1 : 0 };
}

/** Campos en español (con o sin tilde) y en inglés: un documento creado en
    un idioma se dibuja igual con la interfaz en el otro. */
export const FIELD =
  /\{\s*(p[aá]ginas|p[aá]gina|t[ií]tulo|cap[ií]tulo|pages|page|title|chapter)\s*\}/gi;

/** Sustituye los campos de una celda para una hoja concreta. */
export function renderCell(
  text: string,
  ctx: { page: number | string; pages: number; title: string; chapter?: string },
): string {
  return text.replace(FIELD, (_, name: string) => {
    const n = name.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    if (n === "paginas" || n === "pages") return String(ctx.pages);
    if (n === "pagina" || n === "page") return String(ctx.page);
    if (n === "capitulo" || n === "chapter") return ctx.chapter ?? "";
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

/** Texto del campo `{capítulo}` de una hoja (ADR-0039): «Capítulo 3 ·
    Primera ley», «Apéndice A · Tablas», o solo «Capítulo 3» sin título;
    vacío antes del primer capítulo. */
export function chapterField(
  chapter: { label: string; title: string; appendix: boolean } | null | undefined,
): string {
  if (!chapter) return "";
  const caption = chapter.appendix
    ? m.chapter.appendixCaption(chapter.label)
    : m.chapter.numberedCaption(chapter.label);
  const title = chapter.title.trim();
  return title ? `${caption} · ${title}` : caption;
}
