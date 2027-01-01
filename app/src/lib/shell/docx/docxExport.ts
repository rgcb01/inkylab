import { blockChangeOf } from "../blockChanges";
import { edition } from "../edition.svelte";
import { TextWatermark } from "docx/watermarks";
import { validWatermark } from "../workspaceState.svelte";
import { codeStyle, highlightSpans } from "../codeBlock";
import { quantityPieces } from "../quantity";
import { dropCapLetter, validDropCap } from "../dropCap";
import { FILL_HEX, columnWidths, validCellFill, validTableStyle } from "../tableStyle";
import { problemInfos, stars, type ProblemInfo } from "../problems";
import {
  AlignmentType,
  Bookmark,
  LeaderType,
  PageReference,
  StyleLevel,
  TableOfContents,
  BorderStyle,
  CommentRangeEnd,
  CommentRangeStart,
  CommentReference,
  Document,
  ExternalHyperlink,
  InternalHyperlink,
  Footer,
  FootnoteReferenceRun,
  FrameAnchorType,
  FrameWrap,
  DropCapType,
  VerticalPositionAlign,
  HorizontalPositionAlign,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  LineRuleType,
  Math as DocxMath,
  MathRun,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  MultiplePagesType,
  Paragraph,
  SectionType,
  ColumnBreak,
  SimpleField,
  TableAnchorType,
  TableBorders,
  TableLayoutType,
  VerticalAlignTable,
  RelativeHorizontalPosition,
  RelativeVerticalPosition,
  ShadingType,
  TabStopType,
  LineNumberRestartFormat,
  LevelSuffix,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ICommentOptions,
  type IParagraphOptions,
  type ParagraphChild,
  InsertedTextRun,
  DeletedTextRun,
} from "docx";
import { convertLatexToMathMl } from "mathlive";
import type { Mark as PMMark, Node as PMNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import { mathMlToDocx } from "./mathToDocx";
import { base64Bytes, cssVar, domLines, domText, rasterize } from "./exportShared";
import { numberingOf, numbersRows, referenceLabel, rowId, type Numbered } from "../numbering";
import { alignedRows } from "../alignedMath";
import { documentChapters } from "../ChapterStartExtension";
import { citationLabels } from "../references";
import { decimalColumns, decimalParts } from "../decimalAlign";
import { validBoxWidth, validSide } from "../textBox";
import { internalLinkTarget } from "../linkAddress";
import { LIST_STYLES, LIST_STYLE_PARTS, validListStyle } from "../listStyle";
import { indexEntries, pageOf, sheetLabels, type IndexKind } from "../documentIndex";
import { m } from "$lib/i18n/index.svelte";
import { listComments, type CommentInfo } from "../comments";
import { validWrap } from "../figureWrap";
import { cropVisible, hasCrop, parseCrop } from "../portableImage";
import { FIELD, cellsFor, gutterMm, type HeaderFooterCells } from "../headerFooter";
import { sheetSizeMm, MARGIN_PRESETS, resolveFormat, type PageFormat } from "../pageFormat";
import { FONT_FAMILIES, HIGHLIGHT_COLORS, TEXT_COLORS } from "../TextFormatExtension";
import { diagramSvg, svgToPng } from "../diagramExport";
import type { OpenDocument } from "../workspaceState.svelte";

/**
 * Exportar a Word (`.docx`, ADR-0028).
 *
 * Se recorre el documento (no el HTML): párrafos, títulos, listas,
 * tablas, notas al pie, comentarios y ecuaciones salen como lo que son en
 * Word (ecuaciones editables, notas al pie de Word, comentarios de
 * Revisar). Lo que en la hoja se calcula al dibujar (números de figura,
 * citas, índices, listas de respuestas) se toma ya calculado. Los dibujos
 * (diagramas, circuitos, cuerpos libres, gráficas) van como imagen PNG
 * nítida, igual que en «Exportar imagen».
 *
 * Todo ocurre en el equipo: la librería `docx` arma el archivo sin red.
 */

type Block = Paragraph | Table | TableOfContents;

const TWIP_PER_MM = 1440 / 25.4;
const PX_PER_MM = 96 / 25.4;

/** Fuentes que trae Office: las de la app (STIX, Plex) casi nunca están
    instaladas donde se abre el `.docx`. */
const WORD_FONTS: Record<keyof typeof FONT_FAMILIES, string> = {
  serif: "Cambria",
  sans: "Calibri",
  mono: "Consolas",
};

type Ctx = {
  view: EditorView;
  numbers: Map<string, Numbered>;
  citations: ReturnType<typeof citationLabels>;
  comments: Map<
    string,
    CommentInfo & { wordId: number; replyIds: number[]; started: boolean; ended: boolean }
  >;
  footnotes: Record<number, { children: Paragraph[] }>;
  nextFootnote: number;
  /** Notas al margen (ADR-0044) del párrafo en curso: cada una, un
      párrafo en un marco que va justo antes de él. */
  marginNotes: Paragraph[];
  /** Dónde va el marco de una nota al margen, en twips desde el borde
      izquierdo de la hoja, y su ancho. */
  marginNoteX: number;
  marginNoteWidth: number;
  /** Ids de Word de los cambios (ADR-0031), aparte de los comentarios. */
  changeIds: Map<string, number>;
  /** Ancho del texto, en px a 96 ppp (para imágenes). */
  textWidthPx: number;
  /** Lista numerada en curso: cada lista empieza en 1 (`instance`). */
  listInstance: number;
  /** Problemas de fin de capítulo por posición de su renglón (ADR-0045). */
  problems: Map<number, ProblemInfo>;
  warnings: Set<string>;
  /** Cada capítulo en su sección «página impar» (ADR-0039): sin salto
      de página propio, que lo pone la sección. */
  chaptersOnRight: boolean;
  /** El bloque en curso abre su propia sección de Word (ADR-0053): el
      salto lo pone la sección, no el párrafo. */
  startsSection: boolean;
  /** Salto de columna pendiente para el párrafo siguiente (ADR-0067). */
  columnBreakNext: boolean;
  /** Títulos numerados con la numeración de Word (ADR-0059): la lista
      multinivel de los capítulos y la de los apéndices, o null (sin
      títulos numerados, o un caso que Word no puede contar igual). */
  sectionLists: { hasChapters: boolean } | null;
  /** El capítulo en curso es un apéndice (su lista va con letras). */
  inAppendix: boolean;
  /** Marcadores de Word (ADR-0062): la hoja de cada uno, como la muestra
      la hoja de la app, para los números de página del índice. */
  bookmarkPages: Map<string, string>;
  /** Hojas de la app: dónde empieza cada una y su número. */
  sheets: { top: number; label: string }[];
};

/**
 * Nombre del marcador de Word de un destino (ADR-0062): «_ink» y su id sin
 * guiones (un marcador que empieza con «_» no sale en la lista de Word;
 * a lo más 40 caracteres).
 */
export function bookmarkName(id: string): string {
  return ("_ink" + id.replace(/-/g, "").replace(/[^A-Za-z0-9]/g, "_")).slice(0, 40);
}

/** Toma el salto de columna pendiente, si hay (ADR-0067). */
function takeColumnBreak(ctx: Ctx): boolean {
  const pending = ctx.columnBreakNext;
  ctx.columnBreakNext = false;
  return pending;
}

/** El contenido de un párrafo dentro del marcador de su destino, que
    anota su hoja. Sin id, igual. */
function marked(id: unknown, pos: number, ctx: Ctx, children: ParagraphChild[]): ParagraphChild[] {
  if (!id || !children.length) return children;
  const name = bookmarkName(String(id));
  if (ctx.bookmarkPages.has(name)) return children;
  ctx.bookmarkPages.set(name, pageOf(ctx.view, pos, ctx.sheets) ?? "");
  return [new Bookmark({ id: name, children })];
}

/** Listas de Word de los títulos numerados (ADR-0059). */
const SECTION_LIST = "ink-sections";
const APPENDIX_SECTION_LIST = "ink-sections-appendix";

/**
 * Niveles de la lista de títulos. Con capítulos, el nivel 0 es el párrafo
 * del capítulo: no escribe nada («Capítulo 3» ya está en su texto) pero
 * cuenta, así el Título 1 es «3.1» (`%1.%2`). Sin capítulos, el Título 1
 * es el nivel 0.
 */
function sectionLevels(
  hasChapters: boolean,
  chapterFormat: (typeof LevelFormat)[keyof typeof LevelFormat],
) {
  const heading = (level: number, depth: number) => ({
    level,
    format: LevelFormat.DECIMAL,
    text: Array.from({ length: depth }, (_, k) => `%${k + 1}`).join("."),
    alignment: AlignmentType.LEFT,
    suffix: LevelSuffix.TAB,
  });
  if (!hasChapters) return [1, 2, 3].map((d) => heading(d - 1, d));
  return [
    {
      level: 0,
      format: chapterFormat,
      text: "",
      alignment: AlignmentType.LEFT,
      suffix: LevelSuffix.NOTHING,
    },
    // `%1` es el número del capítulo, o la letra del apéndice.
    ...[1, 2, 3].map((l) => heading(l, l + 1)),
  ];
}

/** Estilo de párrafo de los capítulos en Word (ADR-0039). */
const CHAPTER_STYLE = "Chapter";
/** Estilo de párrafo de las notas al margen (ADR-0044). */
const MARGIN_NOTE_STYLE = "MarginNote";

export type DocxResult = { bytes: Uint8Array; warnings: string[] };

export async function documentToDocx(view: EditorView, doc: OpenDocument): Promise<DocxResult> {
  const size = sheetSizeMm(doc.pageSize, doc.orientation);
  const marginMm = MARGIN_PRESETS[doc.margins].mm;
  const state = view.state;
  // Cada respuesta (ADR-0092) es otro comentario de Word con `parentId`,
  // sobre el mismo texto: Word arma el hilo.
  let nextWordId = 0;
  const comments = new Map(
    listComments(state.doc).map((c) => {
      const wordId = nextWordId++;
      const replyIds = c.replies.map(() => nextWordId++);
      return [c.id, { ...c, wordId, replyIds, started: false, ended: false }];
    }),
  );
  const ctx: Ctx = {
    view,
    numbers: numberingOf(state),
    citations: citationLabels(state.doc),
    comments,
    footnotes: {},
    nextFootnote: 1,
    marginNotes: [],
    marginNoteX: Math.round((size.widthMm - marginMm + 3) * TWIP_PER_MM),
    marginNoteWidth: Math.round(Math.max(marginMm - 6, 5) * TWIP_PER_MM),
    changeIds: new Map(),
    textWidthPx: (size.widthMm - 2 * marginMm) * PX_PER_MM,
    listInstance: 0,
    problems: new Map(problemInfos(state.doc).map((p) => [p.pos, p])),
    warnings: new Set(),
    chaptersOnRight: doc.headerFooter.chaptersOnRight,
    startsSection: false,
    columnBreakNext: false,
    sectionLists: null,
    inAppendix: false,
    bookmarkPages: new Map(),
    sheets: sheetLabels(view),
  };
  // Títulos numerados (ADR-0059): con la lista multinivel de Word si Word
  // los cuenta igual que la hoja (capítulos seguidos y a lo más 26
  // apéndices: después de la Z, Word pone «AA, BB»).
  if (doc.sectionNumbers) {
    const chapters = documentChapters(state.doc);
    if (chapters.filter((c) => c.appendix).length <= 26)
      ctx.sectionLists = { hasChapters: chapters.length > 0 };
  }

  // Marca de agua (ADR-0050): la de Word (Diseño › Marca de agua), en el
  // encabezado de cada clase de página, para que Word la reconozca.
  const watermark = validWatermark(doc.watermark);
  const watermarkParagraph = (): Paragraph[] =>
    watermark
      ? [
          new Paragraph({
            // Sin número de renglón (ADR-0051): es del encabezado.
            suppressLineNumbers: true,
            children: [
              new TextWatermark({
                text: watermark,
                font: WORD_FONTS.sans,
                color: "C0C0C0",
                opacity: 0.5,
              }),
            ],
          }),
        ]
      : [];

  // Con capítulos en impar (ADR-0039), cada capítulo abre una sección de
  // Word que empieza en página impar; si no, todo va en una.
  // Secciones de Word (ADR-0053): una hoja con formato propio abre una
  // sección con su tamaño, orientación y márgenes, que dura hasta la
  // siguiente marca; un capítulo vuelve al formato del documento.
  const docFormat: PageFormat = {
    pageSize: doc.pageSize,
    margins: doc.margins,
    orientation: doc.orientation,
  };
  const sameFormat = (a: PageFormat, b: PageFormat) =>
    a.pageSize === b.pageSize && a.margins === b.margins && a.orientation === b.orientation;
  type Part = {
    children: Block[];
    format: PageFormat;
    type?: (typeof SectionType)[keyof typeof SectionType];
    /** Tramo a dos columnas (ADR-0067): sección continua de dos. */
    columns?: number;
  };
  const parts: Part[] = [{ children: [], format: docFormat }];
  const children: { node: PMNode; pos: number }[] = [];
  state.doc.forEach((node, offset) => children.push({ node, pos: offset }));
  for (const { node, pos } of children) {
    const current = parts.at(-1)!;
    let next: Part | null = null;
    if (node.type.name === "pageStart") {
      next = {
        children: [],
        format: resolveFormat(docFormat, {
          pageSize: node.attrs.pageSize ?? null,
          margins: node.attrs.margins ?? null,
          orientation: node.attrs.orientation ?? null,
        }),
        type: SectionType.NEXT_PAGE,
      };
    } else if (node.type.name === "chapterStart") {
      if (ctx.chaptersOnRight)
        next = { children: [], format: docFormat, type: SectionType.ODD_PAGE };
      else if (!sameFormat(current.format, docFormat))
        next = { children: [], format: docFormat, type: SectionType.NEXT_PAGE };
    }
    if (next && !current.children.length && parts.length === 1) {
      // Al principio del documento: la primera sección toma el formato.
      current.format = next.format;
      ctx.startsSection = true;
    } else if (next && !current.children.length) {
      // Dos marcas seguidas: la segunda manda (no queda hoja en blanco).
      current.format = next.format;
      ctx.startsSection = true;
    } else if (next) {
      parts.push(next);
      ctx.startsSection = true;
    }
    // Dos columnas de primer nivel (ADR-0067): una sección continua a dos
    // columnas, y otra continua para lo que sigue, a una. Word equilibra
    // las columnas al final de la sección, como la hoja.
    if (node.type.name === "columns") {
      const here = parts.at(-1)!;
      const twoCols: Part = {
        children: [],
        format: here.format,
        type: SectionType.CONTINUOUS,
        columns: 2,
      };
      if (here.children.length) parts.push(twoCols);
      // Sección recién abierta (hoja nueva, capítulo): conserva su salto.
      else here.columns = 2;
      const kids: { node: PMNode; pos: number }[] = [];
      node.forEach((child, offset) => kids.push({ node: child, pos: pos + 1 + offset }));
      for (const k of kids) parts.at(-1)!.children.push(...(await block(k.node, k.pos, ctx)));
      parts.push({ children: [], format: here.format, type: SectionType.CONTINUOUS });
      ctx.startsSection = false;
      continue;
    }
    parts.at(-1)!.children.push(...(await block(node, pos, ctx)));
    ctx.startsSection = false;
  }
  // Una sección sin nada (tras un tramo a dos columnas al final) lleva un
  // párrafo vacío, que Word pide.
  for (const part of parts) if (!part.children.length) part.children.push(new Paragraph(""));
  if (!parts[0].children.length) parts[0].children.push(new Paragraph(""));

  const wordDate = (d: string) => (d && !Number.isNaN(Date.parse(d)) ? new Date(d) : undefined);
  const commentList: ICommentOptions[] = [...comments.values()].flatMap((c) => [
    {
      id: c.wordId,
      author: c.author || undefined,
      date: wordDate(c.date),
      resolved: c.resolved || undefined,
      children: (c.text || " ").split("\n").map((line) => new Paragraph(line)),
    },
    ...c.replies.map((r, i) => ({
      id: c.replyIds[i],
      parentId: c.wordId,
      author: r.author || undefined,
      date: wordDate(r.date),
      resolved: c.resolved || undefined,
      children: (r.text || " ").split("\n").map((line) => new Paragraph(line)),
    })),
  ]);

  const hf = doc.headerFooter;
  const gutter = gutterMm(hf);
  // Ancho del texto de una sección (ADR-0061): el tabulador del centro y
  // el de la derecha del encabezado y el pie van a su medida.
  const textWidthOf = (format: PageFormat) => {
    const sheet = sheetSizeMm(format.pageSize, format.orientation);
    const margin = MARGIN_PRESETS[format.margins].mm;
    return Math.round((sheet.widthMm - 2 * margin - gutter) * TWIP_PER_MM);
  };
  const band = (cells: HeaderFooterCells, textWidthTw: number) =>
    cells.left || cells.center || cells.right
      ? [
          new Paragraph({
            tabStops: [
              { type: TabStopType.CENTER, position: Math.round(textWidthTw / 2) },
              { type: TabStopType.RIGHT, position: textWidthTw },
            ],
            children: [
              ...fieldRuns(cells.left, doc.title),
              new TextRun({ text: "\t" }),
              ...fieldRuns(cells.center, doc.title),
              new TextRun({ text: "\t" }),
              ...fieldRuns(cells.right, doc.title),
            ],
          }),
        ]
      : null;
  // Pares propias, o a doble cara las de siempre con izquierda y derecha
  // intercambiadas (número afuera): Word las lleva como «pares».
  const evenPages = hf.differentOddEven || hf.twoSided;
  /**
   * Encabezado y pie de una sección, a la medida de su texto. La primera
   * lleva los suyos; las demás heredan los de la anterior (así es Word),
   * salvo si cambia el ancho del texto (ADR-0061): una hoja horizontal
   * lleva los suyos, y la vuelta al formato del documento, otra vez los
   * del documento. La primera hoja distinta es solo la del libro.
   */
  const bands = (textWidthTw: number, first: boolean) => {
    const header = band(hf.header, textWidthTw);
    const footer = band(hf.footer, textWidthTw);
    const evenHeader = evenPages ? band(cellsFor(hf, "header", 1), textWidthTw) : null;
    const evenFooter = evenPages ? band(cellsFor(hf, "footer", 1), textWidthTw) : null;
    const titleFirst = first && hf.differentFirstPage;
    return {
      headers:
        header || evenHeader || watermark
          ? {
              default: new Header({ children: [...(header ?? []), ...watermarkParagraph()] }),
              ...(evenHeader
                ? { even: new Header({ children: [...evenHeader, ...watermarkParagraph()] }) }
                : {}),
              ...(titleFirst ? { first: new Header({ children: watermarkParagraph() }) } : {}),
            }
          : undefined,
      footers:
        footer || evenFooter
          ? {
              default: new Footer({ children: footer ?? [] }),
              ...(evenFooter ? { even: new Footer({ children: evenFooter }) } : {}),
              ...(titleFirst ? { first: new Footer({ children: [] }) } : {}),
            }
          : undefined,
    };
  };

  // Los estilos Título 1 a 3 van en la lista de títulos (ADR-0059): un
  // título nuevo que se escriba en Word también se numera.
  const headingNumbering = (level: number) =>
    ctx.sectionLists
      ? {
          numbering: {
            reference: SECTION_LIST,
            level: level - (ctx.sectionLists.hasChapters ? 0 : 1),
          },
        }
      : {};
  const file = new Document({
    title: doc.title,
    creator: "Engineering Notebook",
    styles: {
      default: {
        document: {
          run: { font: WORD_FONTS.serif, size: 22 },
          paragraph: { spacing: { after: 120, line: 276, lineRule: LineRuleType.AUTO } },
        },
        heading1: {
          run: { color: "1C2427", size: 32, bold: true },
          paragraph: { spacing: { before: 240, after: 120 }, ...headingNumbering(1) },
        },
        heading2: {
          run: { color: "1C2427", size: 26, bold: true },
          paragraph: { spacing: { before: 200, after: 100 }, ...headingNumbering(2) },
        },
        heading3: {
          run: { color: "1C2427", size: 23, bold: true },
          paragraph: { spacing: { before: 160, after: 80 }, ...headingNumbering(3) },
        },
      },
      paragraphStyles: [
        // Renglones del índice (ADR-0062), con la sangría de su nivel; Word
        // los usa también al actualizar la tabla de contenido.
        ...[1, 2, 3, 4].map((level) => ({
          id: `TOC${level}`,
          name: `toc ${level}`,
          basedOn: "Normal",
          next: "Normal",
          paragraph: { indent: { left: 360 * (level - 1) }, spacing: { after: 60 } },
          ...(level === 1 ? { run: { bold: true } } : {}),
        })),
        // Índice de figuras o de tablas (ADR-0062): el estilo de Word para
        // ellos, sin negritas.
        {
          id: "TableofFigures",
          name: "table of figures",
          basedOn: "Normal",
          next: "Normal",
          paragraph: { spacing: { after: 60 } },
        },
        {
          id: CHAPTER_STYLE,
          name: CHAPTER_STYLE,
          basedOn: "Heading1",
          next: "Normal",
          quickFormat: true,
          // El capítulo no hereda el número del Título 1 (su nivel lo pone
          // cada párrafo de capítulo, ADR-0059).
          paragraph: {
            outlineLevel: 0,
            ...(ctx.sectionLists ? { numbering: false as const } : {}),
          },
        },
        {
          id: MARGIN_NOTE_STYLE,
          name: "Margin Note",
          basedOn: "Normal",
          run: { size: 16, color: "555555" },
          paragraph: { spacing: { before: 0, after: 0 } },
        },
      ],
    },
    numbering: {
      config: [
        ...(ctx.sectionLists
          ? [
              {
                reference: SECTION_LIST,
                levels: sectionLevels(ctx.sectionLists.hasChapters, LevelFormat.DECIMAL),
              },
              {
                reference: APPENDIX_SECTION_LIST,
                levels: sectionLevels(ctx.sectionLists.hasChapters, LevelFormat.UPPER_LETTER),
              },
            ]
          : []),
        {
          reference: "ink-bullet",
          levels: Array.from({ length: 6 }, (_, level) => ({
            level,
            format: LevelFormat.BULLET,
            text: ["•", "◦", "▪"][level % 3],
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 360 * (level + 1), hanging: 260 } } },
          })),
        },
        // Un estilo de numeración elegido (ADR-0063): una lista de Word
        // por estilo, con ese formato en todos los niveles.
        ...LIST_STYLES.map((style) => ({
          reference: `ink-ordered-${style}`,
          levels: Array.from({ length: 6 }, (_, level) => ({
            level,
            format:
              LevelFormat[
                (
                  {
                    decimal: "DECIMAL",
                    lowerLetter: "LOWER_LETTER",
                    lowerRoman: "LOWER_ROMAN",
                    upperLetter: "UPPER_LETTER",
                    upperRoman: "UPPER_ROMAN",
                  } as const
                )[LIST_STYLE_PARTS[style].format]
              ],
            text: `%${level + 1}${LIST_STYLE_PARTS[style].suffix}`,
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 360 * (level + 1), hanging: 360 } } },
          })),
        })),
        {
          reference: "ink-ordered",
          levels: Array.from({ length: 6 }, (_, level) => ({
            level,
            format: [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN][
              level % 3
            ],
            text: `%${level + 1}.`,
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 360 * (level + 1), hanging: 300 } } },
          })),
        },
      ],
    },
    // Hoja de cada marcador (ADR-0062), como la cuenta la app: los
    // números de página del índice y de sus referencias quedan escritos.
    pageNumbers: () => ({
      bookmarks: ctx.bookmarkPages,
      pageCount: ctx.sheets.length || undefined,
    }),
    footnotes: ctx.footnotes,
    comments: { children: commentList },
    evenAndOddHeaderAndFooters: evenPages,
    // Separación con guion (ADR-0048): la de Word, en el idioma del texto.
    ...(doc.hyphenation ? { hyphenation: { autoHyphenation: true } } : {}),
    // Márgenes simétricos (ADR-0039): el izquierdo es el interior.
    ...(hf.twoSided ? { multiplePages: { type: MultiplePagesType.MIRROR_MARGINS } } : {}),
    sections: parts.map(({ children, format, type, columns }, k) => {
      const portrait = sheetSizeMm(format.pageSize);
      const marginMm = MARGIN_PRESETS[format.margins].mm;
      return {
        properties: {
          // Las secciones siguientes heredan encabezado y pie de la
          // primera; la primera página distinta es solo la del libro.
          titlePage: k === 0 && hf.differentFirstPage,
          // Números de renglón (ADR-0051), a 4 mm del texto.
          ...(doc.lineNumbers !== "none"
            ? {
                lineNumbers: {
                  countBy: 1,
                  restart:
                    doc.lineNumbers === "page"
                      ? LineNumberRestartFormat.NEW_PAGE
                      : LineNumberRestartFormat.CONTINUOUS,
                  distance: Math.round(4 * TWIP_PER_MM),
                },
              }
            : {}),
          ...(k > 0 && type ? { type } : {}),
          ...(columns ? { column: { count: columns, space: Math.round(8 * TWIP_PER_MM) } } : {}),
          page: {
            // Primer número (ADR-0043). Word no numera el principio en
            // romanos aparte: el número cuenta desde la primera hoja.
            ...(k === 0 && hf.pageStart !== 1 ? { pageNumbers: { start: hf.pageStart } } : {}),
            size: {
              // `docx` pide las medidas en vertical y las voltea él mismo
              // con la orientación horizontal.
              width: Math.round(portrait.widthMm * TWIP_PER_MM),
              height: Math.round(portrait.heightMm * TWIP_PER_MM),
              orientation:
                format.orientation === "landscape"
                  ? PageOrientation.LANDSCAPE
                  : PageOrientation.PORTRAIT,
            },
            margin: {
              top: Math.round(marginMm * TWIP_PER_MM),
              bottom: Math.round(marginMm * TWIP_PER_MM),
              left: Math.round(marginMm * TWIP_PER_MM),
              right: Math.round(marginMm * TWIP_PER_MM),
              gutter: Math.round(gutter * TWIP_PER_MM),
            },
          },
        },
        ...(k === 0 || textWidthOf(format) !== textWidthOf(parts[k - 1].format)
          ? bands(textWidthOf(format), k === 0)
          : {}),
        children,
      };
    }),
  });
  const blob = await Packer.toBlob(file);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), warnings: [...ctx.warnings] };
}

/** Celda de encabezado o pie con sus campos: número de página y total
    como campos de Word, el título como texto. */
function fieldRuns(text: string, title: string): (TextRun | SimpleField)[] {
  if (!text) return [];
  const out: (TextRun | SimpleField)[] = [];
  let last = 0;
  for (const match of text.matchAll(new RegExp(FIELD.source, "gi"))) {
    if (match.index! > last) out.push(new TextRun(text.slice(last, match.index)));
    const n = match[1].toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    if (n === "paginas" || n === "pages")
      out.push(new TextRun({ children: [PageNumber.TOTAL_PAGES] }));
    else if (n === "pagina" || n === "page")
      out.push(new TextRun({ children: [PageNumber.CURRENT] }));
    else if (n === "capitulo" || n === "chapter")
      // El capítulo de la página: el último párrafo con estilo Capítulo
      // (ADR-0039), como lo hace Word con STYLEREF.
      out.push(new SimpleField(`STYLEREF "${CHAPTER_STYLE}"`, ""));
    else out.push(new TextRun(title));
    last = match.index! + match[0].length;
  }
  if (last < text.length) out.push(new TextRun(text.slice(last)));
  return out;
}

// ─── Bloques ──────────────────────────────────────────────────────────────

const ALIGN = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
  justify: AlignmentType.JUSTIFIED,
} as const;

function paragraphFormat(node: PMNode): Partial<IParagraphOptions> {
  const a = node.attrs;
  const alignment = ALIGN[a.inkAlign as keyof typeof ALIGN];
  const indentMm = Number(a.inkIndent) || 0;
  const firstMm = Number(a.inkFirstLine) || 0;
  // Espacio antes/después (pt → veinteavos de punto) y conservar con el
  // siguiente (ADR-0057).
  const before = a.inkSpaceBefore == null ? null : Number(a.inkSpaceBefore);
  const after = a.inkSpaceAfter == null ? null : Number(a.inkSpaceAfter);
  return {
    ...(alignment ? { alignment } : {}),
    ...(before !== null || after !== null
      ? {
          spacing: {
            ...(before !== null ? { before: before * 20 } : {}),
            ...(after !== null ? { after: after * 20 } : {}),
          },
        }
      : {}),
    ...(a.inkKeepNext === true ? { keepNext: true } : {}),
    ...(indentMm || firstMm
      ? {
          indent: {
            ...(indentMm ? { left: Math.round(indentMm * TWIP_PER_MM) } : {}),
            ...(firstMm ? { firstLine: Math.round(firstMm * TWIP_PER_MM) } : {}),
          },
        }
      : {}),
  };
}

type BlockOpts = {
  list?: { reference: string; level: number; instance?: number };
  /** Sangría extra (cita, o lo que sigue al primer párrafo de un punto). */
  indentTw?: number;
  /** Problema (ADR-0045): su número y estrellas, en negrita, con sangría
      francesa, en lugar de la numeración de lista de Word. */
  problem?: { number: string; stars: string };
};

/** Sangría de los problemas: el número cabe a la izquierda del enunciado. */
const PROBLEM_INDENT_TW = 964;

/** Un bloque con las notas al margen de su texto delante (ADR-0044). */
async function block(node: PMNode, pos: number, ctx: Ctx, opts: BlockOpts = {}): Promise<Block[]> {
  // Cambio de bloque (ADR-0091), como aceptado: lo quitado no sale.
  if (blockChangeOf(node)?.kind === "deletion") return [];
  const out = await blockBody(node, pos, ctx, opts);
  return ctx.marginNotes.length ? [...ctx.marginNotes.splice(0), ...out] : out;
}

async function blockBody(
  node: PMNode,
  pos: number,
  ctx: Ctx,
  opts: BlockOpts = {},
): Promise<Block[]> {
  const type = node.type.name;
  const inner = async (o: BlockOpts = {}) => {
    const out: Block[] = [];
    const kids: { node: PMNode; pos: number }[] = [];
    node.forEach((child, offset) => kids.push({ node: child, pos: pos + 1 + offset }));
    for (const k of kids) out.push(...(await block(k.node, k.pos, ctx, o)));
    return out;
  };
  switch (type) {
    case "paragraph": {
      const format = paragraphFormat(node);
      // Letra capitular (ADR-0052): la de Word, un marco con la letra
      // (w:framePr w:dropCap) antes del párrafo con el resto del texto.
      const lines = validDropCap(node.attrs.dropCap);
      const letter = lines && !opts.list && !opts.problem ? dropCapLetter(node) : "";
      if (letter) {
        return [
          new Paragraph({
            frame: {
              type: "alignment",
              alignment: { x: HorizontalPositionAlign.LEFT, y: VerticalPositionAlign.TOP },
              anchor: { horizontal: FrameAnchorType.TEXT, vertical: FrameAnchorType.TEXT },
              dropCap: DropCapType.DROP,
              lines,
              wrap: FrameWrap.AROUND,
            },
            spacing: { after: 0, line: 276 * lines, lineRule: LineRuleType.EXACT },
            children: [new TextRun({ text: letter, size: Math.round(22 * lines * 1.38) })],
          }),
          new Paragraph({
            ...format,
            children: inlines(node.cut(letter.length), pos + 1 + letter.length, ctx),
          }),
        ];
      }
      return [
        new Paragraph({
          ...format,
          ...(opts.indentTw && !opts.list
            ? { indent: { ...format.indent, left: opts.indentTw } }
            : {}),
          ...(opts.list && !opts.problem ? { numbering: opts.list } : {}),
          ...(opts.problem
            ? {
                indent: { left: PROBLEM_INDENT_TW, hanging: PROBLEM_INDENT_TW },
                tabStops: [{ type: TabStopType.LEFT, position: PROBLEM_INDENT_TW }],
              }
            : {}),
          children: [
            // Salto de columna justo antes (ADR-0067): al principio de este
            // párrafo, como lo pone Word.
            ...(takeColumnBreak(ctx) ? [new ColumnBreak()] : []),
            ...(opts.problem
              ? [
                  new TextRun({ text: opts.problem.number, bold: true, color: "1C2427" }),
                  ...(opts.problem.stars
                    ? [new TextRun({ text: ` ${opts.problem.stars}`, size: 16 })]
                    : []),
                  new TextRun({ text: "\t" }),
                ]
              : []),
            ...inlines(node, pos + 1, ctx),
          ],
        }),
      ];
    }
    case "heading": {
      const level = Math.min(Math.max(Number(node.attrs.level) || 1, 1), 3);
      const numbered = ctx.numbers.get(String(node.attrs.id ?? ""));
      const section = numbered?.kind === "section" ? numbered : null;
      return [
        new Paragraph({
          ...paragraphFormat(node),
          heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][
            level - 1
          ],
          // Título numerado: con la lista de Word (ADR-0059), que Word
          // renumera si se mueve o se agrega un título; si no, «3.1» y un
          // tabulador como texto (ADR-0054). Un título que no se numera
          // (en una caja) se sale de la lista de su estilo.
          ...(ctx.sectionLists
            ? {
                numbering: section
                  ? {
                      reference: ctx.inAppendix ? APPENDIX_SECTION_LIST : SECTION_LIST,
                      level: level - (ctx.sectionLists.hasChapters ? 0 : 1),
                    }
                  : (false as const),
              }
            : {}),
          // Marcador (ADR-0062): destino del índice y de las referencias.
          children: marked(node.attrs.id, pos, ctx, [
            ...(section && !ctx.sectionLists ? [new TextRun({ text: `${section.number}\t` })] : []),
            ...inlines(node, pos + 1, ctx),
          ]),
        }),
      ];
    }
    case "bulletList":
    case "orderedList": {
      const level = opts.list ? opts.list.level + 1 : 0;
      const listStyle = validListStyle(node.attrs.listStyle);
      const reference =
        type === "bulletList"
          ? "ink-bullet"
          : listStyle
            ? `ink-ordered-${listStyle}`
            : "ink-ordered";
      // Una lista de adentro con otro estilo es otra lista de Word, que
      // empieza en 1.
      const instance =
        type === "orderedList"
          ? level === 0 || reference !== opts.list?.reference
            ? ++ctx.listInstance
            : opts.list?.instance
          : undefined;
      if (type === "orderedList" && Number(node.attrs.start ?? 1) !== 1)
        ctx.warnings.add("listStart");
      return inner({ list: { reference, level: Math.min(level, 5), instance } });
    }
    case "listItem": {
      // El primer párrafo lleva la viñeta; lo demás va sangrado (sub-listas
      // incluidas, con su nivel).
      const out: Block[] = [];
      let first = true;
      const kids: { node: PMNode; pos: number }[] = [];
      node.forEach((child, offset) => kids.push({ node: child, pos: pos + 1 + offset }));
      const problem = ctx.problems.get(pos);
      for (const k of kids) {
        if (first && k.node.type.name === "paragraph") {
          out.push(
            ...(await block(k.node, k.pos, ctx, {
              ...opts,
              ...(problem
                ? { problem: { number: problem.number, stars: stars(problem.difficulty) } }
                : {}),
            })),
          );
          first = false;
        } else if (k.node.type.name === "bulletList" || k.node.type.name === "orderedList") {
          out.push(...(await block(k.node, k.pos, ctx, opts)));
        } else {
          const level = opts.list?.level ?? 0;
          out.push(
            ...(await block(k.node, k.pos, ctx, {
              indentTw: problem ? PROBLEM_INDENT_TW : 360 * (level + 1),
            })),
          );
        }
      }
      return out;
    }
    case "blockquote":
      return inner({ indentTw: (opts.indentTw ?? 0) + 567 });
    case "codeBlock": {
      // Con colores (ADR-0047): un párrafo por línea y un tramo por color.
      const lines: TextRun[][] = [[]];
      for (const { text, kind } of highlightSpans(
        node.textContent,
        node.attrs.language as string | null,
      )) {
        const style = codeStyle(kind);
        text.split("\n").forEach((piece, i) => {
          if (i > 0) lines.push([]);
          if (piece)
            lines[lines.length - 1].push(
              new TextRun({
                text: piece,
                font: WORD_FONTS.mono,
                size: 18,
                ...(style ? { color: style.color, bold: style.bold, italics: style.italic } : {}),
              }),
            );
        });
      }
      return lines.map(
        (children) =>
          new Paragraph({
            children,
            spacing: { before: 0, after: 0 },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: "F6F5F1" },
          }),
      );
    }
    case "horizontalRule":
      return [
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "999999", space: 1 } },
          children: [],
        }),
      ];
    case "pageBreak":
      return [new Paragraph({ children: [new PageBreak()] })];
    case "pageStart":
      // Una hoja con su propio formato (ADR-0053): la abre su sección.
      return [];
    case "chapterStart": {
      // «Capítulo 3» (o «Apéndice A») como se ve en la hoja, y el título.
      const title = String(node.attrs.title ?? "").trim();
      const label = domLines(ctx.view.nodeDOM(pos)).find((l) => l !== title) ?? "";
      const lines = [label, title].filter(Boolean);
      ctx.inAppendix = !!node.attrs.appendix;
      return [
        new Paragraph({
          pageBreakBefore: !ctx.chaptersOnRight && !ctx.startsSection,
          // Cuenta en la lista de títulos (ADR-0059) sin escribir nada.
          ...(ctx.sectionLists?.hasChapters
            ? {
                numbering: {
                  reference: ctx.inAppendix ? APPENDIX_SECTION_LIST : SECTION_LIST,
                  level: 0,
                },
              }
            : {}),
          // Estilo propio basado en Título 1 (ADR-0039): el campo del
          // encabezado {capítulo} lo busca a él y no a cualquier título.
          style: CHAPTER_STYLE,
          children: marked(
            node.attrs.id,
            pos,
            ctx,
            lines.map((text, k) => new TextRun({ text, break: k ? 1 : 0 })),
          ),
        }),
      ];
    }
    case "titlePage": {
      const out = await inner();
      out.push(new Paragraph({ children: [new PageBreak()] }));
      return out;
    }
    case "columns":
      // Dentro de una caja o una lista Word no puede abrir una sección de
      // columnas: el texto va en una (el tramo de primer nivel sí es una
      // sección a dos columnas, ver `parts`).
      ctx.warnings.add("columns");
      return inner();
    // Salto de columna (ADR-0067): el de Word. Va al principio del
    // párrafo que sigue: en un párrafo propio, su renglón vacío pasaría a
    // la otra columna y la bajaría un renglón.
    case "columnBreak":
      if (ctx.view.state.doc.nodeAt(pos + node.nodeSize)?.type.name === "paragraph") {
        ctx.columnBreakNext = true;
        return [];
      }
      return [new Paragraph({ children: [new ColumnBreak()] })];
    case "textbookBox":
      return [await boxTable(node, pos, ctx, await inner())];
    // Solución de un problema (ADR-0088): solo en la edición del profesor,
    // con su nombre en negrita encima.
    case "problemSolution":
      if (!edition.showSolutions) return [];
      return [
        new Paragraph({
          keepNext: true,
          children: [new TextRun({ text: m.problemSolution.label, bold: true })],
        }),
        ...(await inner()),
      ];
    // Cuadro de texto (ADR-0069): una tabla flotante de una celda con
    // borde, como las figuras flotantes (ADR-0040); el texto la rodea.
    case "textBox":
      return [textBoxTable(node, await inner(), ctx)];
    case "table":
      return tableBlock(node, pos, ctx);
    case "mathBlock": {
      // Un número por renglón (ADR-0058): un párrafo por renglón. Lo de
      // antes del «&» termina en una tabulación derecha al centro, así los
      // «=» quedan alineados; el número va a la tabulación del margen.
      if (node.attrs.id && numbersRows(node)) {
        const id = String(node.attrs.id);
        const center = Math.round((ctx.textWidthPx * 15) / 2);
        const right = Math.round(ctx.textWidthPx * 15);
        return alignedRows(String(node.attrs.latex)).map((row, k) => {
          const amp = row.search(/(^|[^\\])&/);
          const cut = amp < 0 ? -1 : row.indexOf("&", amp);
          const lhs = cut < 0 ? "" : row.slice(0, cut).trim();
          const rhs = (cut < 0 ? row : row.slice(cut + 1)).replace(/(^|[^\\])&/g, "$1").trim();
          const n = ctx.numbers.get(rowId(id, k + 1));
          return new Paragraph({
            tabStops: [
              { type: TabStopType.RIGHT, position: center },
              { type: TabStopType.RIGHT, position: right },
            ],
            children: marked(n ? rowId(id, k + 1) : null, pos, ctx, [
              new TextRun({ text: "\t" }),
              ...(lhs ? [equation(lhs, ctx)] : []),
              ...(rhs ? [equation(rhs, ctx)] : []),
              ...(n ? [new TextRun({ text: `\t${referenceLabel(n)}` })] : []),
            ]),
          });
        });
      }
      const n = node.attrs.id ? ctx.numbers.get(String(node.attrs.id)) : undefined;
      return [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: marked(n ? node.attrs.id : null, pos, ctx, [
            equation(String(node.attrs.latex ?? ""), ctx),
            ...(n ? [new TextRun({ text: `\t${referenceLabel(n)}` })] : []),
          ]),
        }),
      ];
    }
    case "portableImage":
      return imageBlock(node, pos, ctx);
    case "diagram":
    case "circuit":
    case "freeBody":
    case "plot":
      return drawingBlock(node, pos, ctx);
    case "figureGroup":
      return figureGroupBlock(node, pos, ctx);
    case "documentIndex":
      return indexBlock(node, pos, ctx);
    default: {
      // Lo que la hoja arma al dibujar (índice, notas del capítulo,
      // respuestas, glosario, bibliografía, cálculo): su texto tal como se
      // ve, renglón por renglón.
      const lines = domLines(ctx.view.nodeDOM(pos));
      return lines.map((line) => new Paragraph({ children: [new TextRun(line)] }));
    }
  }
}

/** Cuadro de texto (ADR-0069): tabla flotante de una celda, con borde
    fino y aire adentro, del ancho elegido; 5 mm hacia el texto. */
function textBoxTable(node: PMNode, blocks: Block[], ctx: Ctx): Table {
  const side = validSide(node.attrs.wrap);
  const widthTw = Math.round((ctx.textWidthPx * 15 * validBoxWidth(node.attrs.width)) / 100);
  const gap = Math.round(5 * TWIP_PER_MM);
  const line = { style: BorderStyle.SINGLE, size: 6, color: "1C2427" };
  const pad = Math.round(2 * TWIP_PER_MM);
  return new Table({
    width: { size: widthTw, type: WidthType.DXA },
    columnWidths: [widthTw],
    float: {
      horizontalAnchor: TableAnchorType.MARGIN,
      relativeHorizontalPosition:
        side === "left" ? RelativeHorizontalPosition.LEFT : RelativeHorizontalPosition.RIGHT,
      verticalAnchor: TableAnchorType.TEXT,
      absoluteVerticalPosition: 0,
      ...(side === "left" ? { rightFromText: gap } : { leftFromText: gap }),
      bottomFromText: Math.round(2 * TWIP_PER_MM),
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: widthTw, type: WidthType.DXA },
            borders: { top: line, bottom: line, left: line, right: line },
            margins: {
              top: pad,
              bottom: pad,
              left: Math.round(pad * 1.5),
              right: Math.round(pad * 1.5),
            },
            children: (blocks.length ? blocks : [new Paragraph("")]) as (Paragraph | Table)[],
          }),
        ],
      }),
    ],
  });
}

/** Figura con el texto alrededor (ADR-0040): imagen y pie en una tabla
    flotante de una celda, sin bordes, a la izquierda o a la derecha del
    margen, con 5 mm de aire hacia el texto. En línea, tal cual. */
function wrapFigure(node: PMNode, blocks: Block[], widthPx: number, textWidthPx: number): Block[] {
  const wrap = validWrap(node.attrs.wrap);
  if (wrap === "none" || !blocks.length) return blocks;
  if (wrap === "page") {
    // En página aparte (ADR-0081): Word no mueve figuras a la hoja
    // siguiente; va sola en una hoja, con un salto antes y otro después,
    // donde está su ancla.
    return [
      new Paragraph({ children: [new PageBreak()] }),
      ...blocks,
      new Paragraph({ children: [new PageBreak()] }),
    ];
  }
  const gap = Math.round(5 * TWIP_PER_MM);
  const none = { style: BorderStyle.NONE, size: 0, color: "auto" };
  if (wrap === "top" || wrap === "bottom") {
    // Arriba o abajo de la página (ADR-0074): la tabla flotante mide el
    // ancho del texto (nada corre a su lado) y se ancla al margen de
    // arriba o de abajo de su página.
    const fullTw = Math.round(textWidthPx * 15);
    return [
      new Table({
        width: { size: fullTw, type: WidthType.DXA },
        columnWidths: [fullTw],
        borders: TableBorders.NONE,
        float: {
          horizontalAnchor: TableAnchorType.MARGIN,
          relativeHorizontalPosition: RelativeHorizontalPosition.CENTER,
          verticalAnchor: TableAnchorType.MARGIN,
          relativeVerticalPosition:
            wrap === "top" ? RelativeVerticalPosition.TOP : RelativeVerticalPosition.BOTTOM,
          ...(wrap === "top" ? { bottomFromText: gap } : { topFromText: gap }),
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: fullTw, type: WidthType.DXA },
                borders: { top: none, bottom: none, left: none, right: none },
                margins: { top: 0, bottom: 0, left: 0, right: 0 },
                children: blocks as (Paragraph | Table)[],
              }),
            ],
          }),
        ],
      }),
    ];
  }
  const widthTw = Math.round(widthPx * 15);
  return [
    new Table({
      width: { size: widthTw, type: WidthType.DXA },
      columnWidths: [widthTw],
      borders: TableBorders.NONE,
      float: {
        horizontalAnchor: TableAnchorType.MARGIN,
        relativeHorizontalPosition:
          wrap === "left" ? RelativeHorizontalPosition.LEFT : RelativeHorizontalPosition.RIGHT,
        verticalAnchor: TableAnchorType.TEXT,
        absoluteVerticalPosition: 0,
        ...(wrap === "left" ? { rightFromText: gap } : { leftFromText: gap }),
        bottomFromText: Math.round(2 * TWIP_PER_MM),
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: widthTw, type: WidthType.DXA },
              borders: { top: none, bottom: none, left: none, right: none },
              margins: { top: 0, bottom: 0, left: 0, right: 0 },
              children: blocks as (Paragraph | Table)[],
            }),
          ],
        }),
      ],
    }),
  ];
}

/** Caja de libro como tabla de una celda con fondo y filete, con su
    encabezado («Ejemplo 1.2  Título»). */
async function boxTable(node: PMNode, pos: number, ctx: Ctx, content: Block[]) {
  const dom = ctx.view.nodeDOM(pos) as HTMLElement | null;
  const label = dom ? cssVar(dom, "--box-label") : "";
  const title = dom ? cssVar(dom, "--box-title").trim() : "";
  const heading = [label, title].filter(Boolean).join("  ");
  // Advertencia (ADR-0042): ámbar, como en la hoja.
  const warning = node.attrs.kind === "warning";
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: {
              type: ShadingType.CLEAR,
              color: "auto",
              fill: warning ? "FBF3E8" : "F3F2EE",
            },
            borders: {
              left: { style: BorderStyle.SINGLE, size: 18, color: warning ? "8A4510" : "315D70" },
              top: { style: BorderStyle.NONE, size: 0, color: "auto" },
              bottom: { style: BorderStyle.NONE, size: 0, color: "auto" },
              right: { style: BorderStyle.NONE, size: 0, color: "auto" },
            },
            children: [
              ...(heading
                ? [
                    new Paragraph({
                      children: marked(node.attrs.id, pos, ctx, [
                        new TextRun({ text: heading, bold: true }),
                      ]),
                    }),
                  ]
                : []),
              ...((content.length ? content : [new Paragraph("")]) as (Paragraph | Table)[]),
            ],
          }),
        ],
      }),
    ],
  });
}

/** Líneas de Word para cada estilo de tabla (ADR-0055). */
function tableBorders(style: ReturnType<typeof validTableStyle>) {
  const none = { style: BorderStyle.NONE, size: 0, color: "auto" };
  const thick = { style: BorderStyle.SINGLE, size: 12, color: "000000" };
  const thin = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
  const rule = { style: BorderStyle.SINGLE, size: 4, color: "B4B2AA" };
  if (style === "grid")
    return {
      top: thin,
      bottom: thin,
      left: thin,
      right: thin,
      insideHorizontal: thin,
      insideVertical: thin,
    };
  return {
    top: thick,
    bottom: thick,
    left: none,
    right: none,
    insideHorizontal: style === "book" ? none : rule,
    insideVertical: none,
  };
}

async function tableBlock(node: PMNode, pos: number, ctx: Ctx): Promise<Block[]> {
  const style = validTableStyle(node.attrs.tableStyle);
  // Ancho de columna (ADR-0055): el de la hoja, en px a 96 ppp (1 px =
  // 15 twips); si no cabe en el ancho del texto, se reduce en proporción.
  const px = columnWidths(node);
  const textTw = Math.round(ctx.textWidthPx * 15);
  const fit = px ? Math.min(1, textTw / (px.reduce((a, b) => a + b, 0) * 15)) : 1;
  const widths = px?.map((w) => Math.round(w * 15 * fit));
  // Alinear al punto decimal (ADR-0065): un tabulador decimal de Word en
  // cada celda de la columna, donde cabe la parte decimal más larga.
  const decimalAt = new Map<number, number>();
  let cols = 0;
  node.firstChild?.forEach((cell) => (cols += Number(cell.attrs.colspan) || 1));
  for (const [col, cells] of decimalColumns(node)) {
    const frac = Math.max(0, ...cells.map((c) => decimalParts(c.text)?.frac.length ?? 0));
    const width = widths?.[col] ?? textTw / Math.max(cols, 1);
    // Márgenes de celda de Word (108 twips por lado) y una cifra de 11 pt
    // (≈ 120 twips) por carácter decimal.
    const stop = Math.max(240, Math.round(width - 216 - frac * 120));
    for (const c of cells) decimalAt.set(c.offset, stop);
  }
  const rows: TableRow[] = [];
  const rowNodes: { node: PMNode; pos: number }[] = [];
  node.forEach((row, offset) => rowNodes.push({ node: row, pos: pos + 1 + offset }));
  for (const r of rowNodes) {
    const cells: TableCell[] = [];
    const cellNodes: { node: PMNode; pos: number }[] = [];
    r.node.forEach((cell, offset) => cellNodes.push({ node: cell, pos: r.pos + 1 + offset }));
    for (const c of cellNodes) {
      const content: Block[] = [];
      const kids: { node: PMNode; pos: number }[] = [];
      c.node.forEach((child, offset) => kids.push({ node: child, pos: c.pos + 1 + offset }));
      const stop = decimalAt.get(c.pos - pos - 1);
      for (const k of kids) {
        if (stop !== undefined && k.node.type.name === "paragraph") {
          content.push(
            new Paragraph({
              tabStops: [{ type: TabStopType.DECIMAL, position: stop }],
              // Sin tabulador: en una celda, Word alinea al tabulador
              // decimal el texto del párrafo solo (con un tabulador, el
              // número baja de renglón en LibreOffice).
              children: inlines(k.node, k.pos + 1, ctx),
            }),
          );
        } else content.push(...(await block(k.node, k.pos, ctx)));
      }
      const header = c.node.type.name === "tableHeader";
      // Sombreado propio (ADR-0055); si no, el título en gris claro solo en
      // la cuadrícula (la tabla de libro no sombrea).
      const fill = validCellFill(c.node.attrs.background);
      const shade = fill ? FILL_HEX[fill] : header && style === "grid" ? "F3F2EE" : null;
      cells.push(
        new TableCell({
          columnSpan: Number(c.node.attrs.colspan) > 1 ? Number(c.node.attrs.colspan) : undefined,
          rowSpan: Number(c.node.attrs.rowspan) > 1 ? Number(c.node.attrs.rowspan) : undefined,
          shading: shade ? { type: ShadingType.CLEAR, color: "auto", fill: shade } : undefined,
          // Bajo los títulos, una línea fina (también en la de libro).
          ...(header && style !== "grid"
            ? {
                borders: {
                  bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
                },
              }
            : {}),
          children: (content.length ? content : [new Paragraph("")]) as (Paragraph | Table)[],
        }),
      );
    }
    rows.push(new TableRow({ children: cells, tableHeader: r.pos === rowNodes[0].pos }));
  }
  const out: Block[] = [];
  const caption = captionParagraph(node, pos, ctx);
  if (caption) out.push(caption);
  out.push(
    new Table({
      rows,
      borders: tableBorders(style),
      ...(widths
        ? {
            columnWidths: widths,
            layout: TableLayoutType.FIXED,
            width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
          }
        : { width: { size: 100, type: WidthType.PERCENTAGE } }),
    }),
  );
  return out;
}

/** Pie numerado («Figura 2. …», «Tabla 1. …») como en la hoja. */
function captionParagraph(node: PMNode, pos: number, ctx: Ctx): Paragraph | null {
  const caption = String(node.attrs.caption ?? "").trim();
  const n = node.attrs.id ? ctx.numbers.get(String(node.attrs.id)) : undefined;
  // Una subfigura lleva su letra aunque no tenga pie, como en la hoja.
  if (!caption && !n?.sub) return null;
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    // Marcador (ADR-0062): destino del índice de figuras o tablas y de
    // las referencias.
    children: marked(n ? node.attrs.id : null, pos, ctx, [
      // Subfigura (ADR-0060): «(b) » delante de su pie.
      ...(n
        ? [new TextRun({ text: n.sub ? `(${n.sub}) ` : `${referenceLabel(n)}. `, bold: true })]
        : []),
      new TextRun({ text: caption, italics: false }),
    ]),
  });
}

/**
 * Índices (ADR-0062). **Contenido**: la tabla de contenido de Word, con
 * los renglones que muestra la hoja ya escritos (vínculo al marcador de
 * cada título y su hoja como referencia de página), así Word la enseña
 * tal cual y la rehace con «Actualizar tabla». Capítulo, Título 1, 2 y 3
 * son sus niveles. **Figuras** y **tablas**: un renglón por entrada, con
 * vínculo y referencia de página (que Word también actualiza).
 * **Alfabético**: su texto, como antes.
 */
function indexBlock(node: PMNode, pos: number, ctx: Ctx): Block[] {
  const kind = String(node.attrs.kind) as IndexKind;
  if (kind === "terms") {
    const lines = domLines(ctx.view.nodeDOM(pos));
    return lines.map((line) => new Paragraph({ children: [new TextRun(line)] }));
  }
  const entries = indexEntries(ctx.view.state, kind);
  const hasChapters = entries.some((e) => e.level === 0) && kind === "contents";
  const width = Math.round(ctx.textWidthPx * 15);
  const line = (level: number, text: string, anchor: string | null) =>
    new Paragraph({
      style: kind === "contents" ? `TOC${Math.min(level, 4)}` : "TableofFigures",
      tabStops: [{ type: TabStopType.RIGHT, position: width, leader: LeaderType.DOT }],
      children: anchor
        ? [
            new InternalHyperlink({ anchor, children: [new TextRun(text)] }),
            new TextRun({ text: "\t" }),
            new PageReference(anchor, { hyperlink: true }),
          ]
        : [new TextRun(text)],
    });
  const anchorOf = (entryPos: number) => {
    const target = ctx.view.state.doc.nodeAt(entryPos);
    return target?.attrs.id ? bookmarkName(String(target.attrs.id)) : null;
  };
  const title = new Paragraph({
    spacing: { after: 120 },
    children: [
      new TextRun({
        text:
          kind === "contents"
            ? m.documentIndex.contents
            : kind === "figures"
              ? m.documentIndex.figures
              : m.documentIndex.tables,
        bold: true,
        size: 28,
      }),
    ],
  });
  const rows = entries.map((e) =>
    line(
      kind === "contents" ? (hasChapters ? e.level + 1 : Math.max(e.level, 1)) : 1,
      kind === "contents" ? [e.label, e.text].filter(Boolean).join("  ") : `${e.label}. ${e.text}`,
      anchorOf(e.pos),
    ),
  );
  if (kind !== "contents") return [title, ...rows];
  const levels = hasChapters
    ? [
        new StyleLevel(CHAPTER_STYLE, 1),
        ...[1, 2, 3].map((l) => new StyleLevel(`heading ${l}`, l + 1)),
      ]
    : [1, 2, 3].map((l) => new StyleLevel(`heading ${l}`, l));
  return [
    title,
    new TableOfContents(m.documentIndex.contents, {
      hyperlink: true,
      stylesWithLevels: levels,
      contentChildren: rows.length ? rows : [new Paragraph("")],
      beginDirty: false,
    }),
  ];
}

/**
 * Subfiguras (ADR-0060): una tabla sin bordes con una celda por figura,
 * del ancho que tiene en la hoja, cada una con su imagen y su «(a) pie»;
 * debajo, el pie del conjunto. Cada figura se exporta como sola, con el
 * ancho de su celda como ancho del texto.
 */
async function figureGroupBlock(node: PMNode, pos: number, ctx: Ctx): Promise<Block[]> {
  const kids: { child: PMNode; childPos: number }[] = [];
  node.forEach((child, offset) => kids.push({ child, childPos: pos + 1 + offset }));
  const groupDom = ctx.view.nodeDOM(pos) as HTMLElement | null;
  const groupWidth = groupDom?.clientWidth || 0;
  const textWidth = ctx.textWidthPx;
  const shares = kids.map(({ childPos }) => {
    const dom = ctx.view.nodeDOM(childPos) as HTMLElement | null;
    return groupWidth && dom ? dom.getBoundingClientRect().width / groupWidth : 1 / kids.length;
  });
  const total = shares.reduce((a, b) => a + b, 0) || 1;
  const widthsTw = shares.map((s) => Math.round(((textWidth * s) / total) * 15));
  const none = { style: BorderStyle.NONE, size: 0, color: "auto" };
  const cells: TableCell[] = [];
  for (const [k, { child, childPos }] of kids.entries()) {
    ctx.textWidthPx = widthsTw[k] / 15 - 8;
    let blocks: Block[];
    try {
      blocks =
        child.type.name === "portableImage"
          ? await imageBlock(child, childPos, ctx)
          : await drawingBlock(child, childPos, ctx);
    } finally {
      ctx.textWidthPx = textWidth;
    }
    cells.push(
      new TableCell({
        width: { size: widthsTw[k], type: WidthType.DXA },
        borders: { top: none, bottom: none, left: none, right: none },
        verticalAlign: VerticalAlignTable.BOTTOM,
        children: (blocks.length ? blocks : [new Paragraph({})]) as (Paragraph | Table)[],
      }),
    );
  }
  const out: Block[] = [
    new Table({
      width: { size: widthsTw.reduce((a, b) => a + b, 0), type: WidthType.DXA },
      columnWidths: widthsTw,
      layout: TableLayoutType.FIXED,
      borders: TableBorders.NONE,
      alignment: AlignmentType.CENTER,
      rows: [new TableRow({ cantSplit: true, children: cells })],
    }),
  ];
  const caption = captionParagraph(node, pos, ctx);
  if (caption) out.push(caption);
  else {
    // Sin pie, el número del conjunto igual se ve.
    const n = node.attrs.id ? ctx.numbers.get(String(node.attrs.id)) : undefined;
    if (n)
      out.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: referenceLabel(n), bold: true })],
        }),
      );
  }
  return out;
}

async function imageBlock(node: PMNode, pos: number, ctx: Ctx): Promise<Block[]> {
  const src = String(node.attrs.src ?? "");
  const width = (Number(node.attrs.width) || 75) / 100;
  const out: Block[] = [];
  let shownWidth = ctx.textWidthPx * width;
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    let data: Uint8Array;
    let type: "png" | "jpg";
    // Recorte (ADR-0041): solo la parte visible, como PNG.
    const crop = parseCrop(node.attrs.crop);
    const visible = cropVisible(crop);
    if (hasCrop(crop)) {
      data = await rasterize(img, crop);
      type = "png";
    } else if (src.startsWith("data:image/jpeg")) {
      data = base64Bytes(src);
      type = "jpg";
    } else if (src.startsWith("data:image/png")) {
      data = base64Bytes(src);
      type = "png";
    } else {
      // WebP: Word no lo abre; se pasa a PNG.
      data = await rasterize(img);
      type = "png";
    }
    const w = ctx.textWidthPx * width;
    shownWidth = w;
    const h = (w * img.naturalHeight * visible.y) / Math.max(img.naturalWidth * visible.x, 1);
    out.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new ImageRun({
            type,
            data,
            transformation: { width: Math.round(w), height: Math.round(h) },
            altText: node.attrs.alt
              ? {
                  name: "image",
                  description: String(node.attrs.alt),
                  title: String(node.attrs.alt),
                }
              : undefined,
          }),
        ],
      }),
    );
  } catch {
    ctx.warnings.add("image");
  }
  const caption = captionParagraph(node, pos, ctx);
  if (caption) out.push(caption);
  return wrapFigure(node, out, shownWidth, ctx.textWidthPx);
}

/** Diagrama, circuito, cuerpo libre o gráfica: el dibujo de la hoja como
    PNG nítido (tres veces su tamaño), con su pie. */
async function drawingBlock(node: PMNode, pos: number, ctx: Ctx): Promise<Block[]> {
  const out: Block[] = [];
  let shownWidth = ctx.textWidthPx;
  const dom = ctx.view.nodeDOM(pos) as HTMLElement | null;
  const svg = dom?.querySelector<SVGSVGElement>("svg");
  if (svg) {
    try {
      const { svg: text, width, height } = diagramSvg(svg);
      const png = await svgToPng(text, width, height, 3);
      // Tamaño como en la hoja, sin pasar del ancho del texto.
      const shown = svg.getBoundingClientRect();
      const zoom =
        shown.width && svg.viewBox.baseVal.width ? shown.width / svg.viewBox.baseVal.width : 1;
      let w = width * zoom;
      let h = height * zoom;
      if (w > ctx.textWidthPx) {
        h *= ctx.textWidthPx / w;
        w = ctx.textWidthPx;
      }
      shownWidth = w;
      out.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              type: "png",
              data: png,
              transformation: { width: Math.round(w), height: Math.round(h) },
            }),
          ],
        }),
      );
    } catch {
      ctx.warnings.add("drawing");
    }
  } else ctx.warnings.add("drawing");
  const caption = captionParagraph(node, pos, ctx);
  if (caption) out.push(caption);
  return wrapFigure(node, out, shownWidth, ctx.textWidthPx);
}

// ─── Texto ────────────────────────────────────────────────────────────────

function runStyle(marks: readonly PMMark[]) {
  const style: Record<string, unknown> = {};
  for (const mk of marks) {
    switch (mk.type.name) {
      case "bold":
        style.bold = true;
        break;
      case "italic":
        style.italics = true;
        break;
      case "underline":
        style.underline = {};
        break;
      case "strike":
        style.strike = true;
        break;
      case "superscript":
        style.superScript = true;
        break;
      case "subscript":
        style.subScript = true;
        break;
      case "code":
        style.font = WORD_FONTS.mono;
        break;
      case "textFamily": {
        const f = WORD_FONTS[mk.attrs.value as keyof typeof WORD_FONTS];
        if (f) style.font = f;
        break;
      }
      case "textSize": {
        const pt = Number(mk.attrs.value);
        if (pt) style.size = pt * 2;
        break;
      }
      case "textColor": {
        const c = TEXT_COLORS[mk.attrs.value as keyof typeof TEXT_COLORS];
        if (c) style.color = c.slice(1);
        break;
      }
      case "textHighlight": {
        const c = HIGHLIGHT_COLORS[mk.attrs.value as keyof typeof HIGHLIGHT_COLORS];
        if (c) style.shading = { type: ShadingType.CLEAR, color: "auto", fill: c.slice(1) };
        break;
      }
    }
  }
  return style;
}

function inlines(parent: PMNode, start: number, ctx: Ctx): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  parent.forEach((node, offset) => {
    const pos = start + offset;
    const end = pos + node.nodeSize;
    // Comentarios que empiezan aquí.
    for (const mk of node.marks) {
      if (mk.type.name !== "comment") continue;
      const c = ctx.comments.get(String(mk.attrs.id));
      if (c && !c.started) {
        c.started = true;
        for (const id of [c.wordId, ...c.replyIds]) out.push(new CommentRangeStart(id));
      }
    }
    out.push(...inline(node, pos, ctx));
    // …y los que terminan aquí.
    for (const mk of node.marks) {
      if (mk.type.name !== "comment") continue;
      const c = ctx.comments.get(String(mk.attrs.id));
      if (c && c.started && !c.ended && end >= c.to) {
        c.ended = true;
        for (const id of [c.wordId, ...c.replyIds])
          out.push(new CommentRangeEnd(id), commentRef(id));
      }
    }
  });
  return out;
}

function commentRef(id: number) {
  return new TextRun({ children: [new CommentReference(id)] });
}

/** El formato de antes de un cambio de formato, para `w:rPrChange`. */
function formatRevision(fc: PMMark, ctx: Ctx) {
  const key = `format:${String(fc.attrs.id)}`;
  if (!ctx.changeIds.has(key)) ctx.changeIds.set(key, 10000 + ctx.changeIds.size);
  let before: PMMark[];
  try {
    const schema = ctx.view.state.schema;
    before = (JSON.parse(String(fc.attrs.before ?? "[]")) as Record<string, unknown>[]).map((j) =>
      schema.markFromJSON(j),
    );
  } catch {
    before = [];
  }
  const date = String(fc.attrs.date ?? "");
  return {
    ...runStyle(before),
    id: ctx.changeIds.get(key)!,
    author: String(fc.attrs.author ?? "") || "?",
    date: Number.isNaN(Date.parse(date)) ? new Date().toISOString() : date,
  };
}

function inline(node: PMNode, pos: number, ctx: Ctx): ParagraphChild[] {
  const style = runStyle(node.marks);
  const link = node.marks.find((mk) => mk.type.name === "link");
  const wrap = (runs: TextRun[]): ParagraphChild[] => {
    const href = link ? String(link.attrs.href ?? "") : "";
    // Vínculo a un lugar del documento (ADR-0071): al marcador del destino.
    const target = internalLinkTarget(href);
    if (target)
      return [
        new InternalHyperlink({ anchor: bookmarkName(target), children: runs.map((r) => r) }),
      ];
    return href && /^(https?:|mailto:)/i.test(href)
      ? [new ExternalHyperlink({ link: href, children: runs.map((r) => r) })]
      : runs;
  };
  switch (node.type.name) {
    case "text": {
      // Control de cambios (ADR-0031): el de Word, con su autor y fecha.
      const change = node.marks.find(
        (mk) => mk.type.name === "insertion" || mk.type.name === "deletion",
      );
      if (change) {
        const key = `${change.type.name}:${String(change.attrs.id)}`;
        if (!ctx.changeIds.has(key)) ctx.changeIds.set(key, 10000 + ctx.changeIds.size);
        const date = String(change.attrs.date ?? "");
        const meta = {
          id: ctx.changeIds.get(key)!,
          author: String(change.attrs.author ?? "") || "?",
          date: Number.isNaN(Date.parse(date)) ? new Date().toISOString() : date,
        };
        const options = { ...style, ...meta, text: node.text ?? "" };
        return [
          change.type.name === "insertion"
            ? new InsertedTextRun(options)
            : new DeletedTextRun(options),
        ];
      }
      // Cambio de formato: Word guarda el formato de antes (`w:rPrChange`).
      const fc = node.marks.find((mk) => mk.type.name === "formatChange");
      const revision = fc ? formatRevision(fc, ctx) : undefined;
      return wrap([
        new TextRun({
          text: node.text ?? "",
          ...style,
          ...(link ? { style: "Hyperlink" } : {}),
          ...(revision ? { revision } : {}),
        }),
      ]);
    }
    case "hardBreak":
      return [new TextRun({ text: "", break: 1 })];
    case "mathInline":
      return [equation(String(node.attrs.latex ?? ""), ctx)];
    case "footnote": {
      const id = ctx.nextFootnote++;
      ctx.footnotes[id] = { children: [new Paragraph({ children: inlines(node, pos + 1, ctx) })] };
      return [new FootnoteReferenceRun(id)];
    }
    case "tableFormula": {
      // Fórmula de tabla (ADR-0096): un campo de Word con el código que dio
      // el núcleo y el último resultado (Word lo actualiza con F9).
      const result = node.attrs.error ? "" : String(node.attrs.result ?? "");
      const code = String(node.attrs.wordCode ?? "");
      if (!code) return [new TextRun({ text: result, ...style })];
      return [new SimpleField(code, { text: result, ...style })];
    }
    case "quantity":
      // Cantidad con unidad (ADR-0046): exponentes volados; el espacio
      // fino que no se parte va dentro del texto.
      return quantityPieces(String(node.attrs.value), String(node.attrs.unit)).map(
        (p) => new TextRun({ text: p.text, ...style, ...(p.sup ? { superScript: true } : {}) }),
      );
    case "marginNote":
      // Un párrafo en un marco, en el margen derecho, a la altura del
      // párrafo de su ancla (va justo antes de él, ver `block`).
      ctx.marginNotes.push(
        new Paragraph({
          frame: {
            type: "absolute",
            position: { x: ctx.marginNoteX, y: 0 },
            width: ctx.marginNoteWidth,
            anchor: { horizontal: FrameAnchorType.PAGE, vertical: FrameAnchorType.TEXT },
            wrap: FrameWrap.AROUND,
          },
          style: MARGIN_NOTE_STYLE,
          children: inlines(node, pos + 1, ctx),
        }),
      );
      return [];
    case "crossRef": {
      // Vínculo al marcador de su destino (ADR-0062): un clic lleva a él.
      const id = String(node.attrs.target ?? "");
      const target = ctx.numbers.get(id);
      // Referencia a página (ADR-0066): el campo PAGEREF de Word, con la
      // hoja de la app ya escrita (opción `pageNumbers`).
      if (node.attrs.page) {
        const name = bookmarkName(target?.alias ? rowId(id, 1) : id);
        return [new PageReference(name, { hyperlink: true })];
      }
      if (!target) return [new TextRun({ text: "??", ...style })];
      return [
        new InternalHyperlink({
          anchor: bookmarkName(target.alias ? rowId(id, 1) : id),
          children: [new TextRun({ text: referenceLabel(target), ...style })],
        }),
      ];
    }
    case "citation": {
      const label = ctx.citations.get(String(node.attrs.target ?? ""));
      const text = label ? (node.attrs.narrative ? label.narrative : label.paren) : "[?]";
      return [new TextRun({ text, ...style })];
    }
    case "problemAnswer":
      // Va en la lista de respuestas, no en el enunciado.
      return [];
    default: {
      const text = domText(ctx.view.nodeDOM(pos));
      return text ? [new TextRun({ text, ...style })] : [];
    }
  }
}

function equation(latex: string, ctx: Ctx): DocxMath {
  try {
    return new DocxMath({ children: mathMlToDocx(convertLatexToMathMl(latex)) });
  } catch {
    ctx.warnings.add("math");
    return new DocxMath({ children: [new MathRun(latex)] });
  }
}
