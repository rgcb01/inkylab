import { blockChangeOf } from "../blockChanges";
import { edition } from "../edition.svelte";
import { validWatermark } from "../workspaceState.svelte";
import { dropCapLetter, validDropCap } from "../dropCap";
import { codeStyle, highlightSpans } from "../codeBlock";
import { unitPieces, valuePieces } from "../quantity";
import { problemInfos, type ProblemInfo } from "../problems";
import { strToU8, zipSync } from "fflate";
import type { Mark as PMMark, Node as PMNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import { m, i18n } from "../../i18n/index.svelte";
import { numberingOf, numbersRows, rowId, type Numbered } from "../numbering";
import { decimalColumns, decimalParts } from "../decimalAlign";
import { validBoxWidth, validSide } from "../textBox";
import { internalLinkTarget } from "../linkAddress";
import { validListStyle, type ListStyle } from "../listStyle";
import { alignedRows } from "../alignedMath";
import { citationStyleOf } from "../references";
import { bibtexKey } from "../bibtex";
import { validWrap } from "../figureWrap";
import { hasCrop, parseCrop } from "../portableImage";
import { FIELD, cellsFor, gutterMm, type HeaderFooterCells } from "../headerFooter";
import { CELL_FILLS, FILL_HEX, columnWidths, validCellFill, validTableStyle } from "../tableStyle";
import { MARGIN_PRESETS, resolveFormat, sheetSizeMm, type PageFormat } from "../pageFormat";
import { TEXT_COLORS } from "../TextFormatExtension";
import { diagramSvg, svgToPng } from "../diagramExport";
import plainnatEs from "./plainnat-es.bst?raw";
import { base64Bytes, domLines, domText, rasterize } from "../docx/exportShared";
import type { OpenDocument } from "../workspaceState.svelte";

/**
 * Exportar a LaTeX (ADR-0030): un `.zip` con `main.tex` y las figuras en
 * `figuras/`, listo para compilar con pdfLaTeX o subir a Overleaf.
 *
 * Se recorre el documento: los títulos, listas, tablas, notas al pie,
 * citas, referencias cruzadas, índices y cajas salen como sus comandos de
 * LaTeX (`\section`, `\footnote`, `\cite`, `\ref`, `\tableofcontents`,
 * `teorema`…), de modo que LaTeX los numera solo. Las ecuaciones ya son
 * LaTeX (MathLive). Los dibujos van como PNG nítido. Todo en el equipo.
 */

export type LatexResult = { bytes: Uint8Array; warnings: string[] };

type Ctx = {
  view: EditorView;
  numbers: Map<string, Numbered>;
  /** Destinos de una referencia a página (ADR-0066). */
  pageTargets: Set<string>;
  files: Record<string, Uint8Array>;
  figures: number;
  hasChapters: boolean;
  usesIndex: boolean;
  /** Hay un Índice de ejemplos (ADR-0101): cada ejemplo se anota en el
      archivo `.loe` y el preámbulo define `\listofexamples`. */
  exampleList: boolean;
  usesColor: boolean;
  /** Hay código con colores (ADR-0047): fancyvrb y xcolor. */
  usesCode: boolean;
  /** Algún párrafo con letra capitular (ADR-0052): lettrine. */
  usesDropCap: boolean;
  /** Alguna hoja con formato propio (ADR-0053): macro `\inkpageformat`. */
  usesPageFormat: boolean;
  /** Alguna figura con el texto alrededor (paquete wrapfig, ADR-0040). */
  usesWrap: boolean;
  /** Subfiguras (ADR-0060): paquete subcaption. */
  usesSubcaption: boolean;
  /** Listas con estilo de numeración (ADR-0063): enumitem. */
  usesEnumitem: boolean;
  /** Tabla que se parte entre hojas (ADR-0064): longtable. */
  usesLongtable: boolean;
  /** Tablas con reglas de libro (ADR-0055): booktabs. */
  usesBooktabs: boolean;
  /** Celdas sombreadas (ADR-0055): colortbl y sus colores. */
  usesCellColor: boolean;
  /** Ancho del texto del documento, en px a 96 ppp (anchos de columna). */
  textWidthPx: number;
  appendixStarted: boolean;
  /** Problemas de fin de capítulo por posición de su renglón (ADR-0045). */
  problems: Map<number, ProblemInfo>;
  /** Comentarios del párrafo en curso: van como `%` tras él. */
  pendingComments: Map<string, string>;
  warnings: Set<string>;
  /** Claves BibTeX de las referencias que vinieron de un `.bib`
      (ADR-0080), por id; `bibtexOnly`: todas tienen la suya, así que la
      bibliografía la arma BibTeX. */
  bibKeys: Map<string, string>;
  bibtexOnly: boolean;
  authorYear: boolean;
};

/** Claves BibTeX de las referencias y el `references.bib` (ADR-0080).
    Una clave repetida entre dos entradas distintas lleva sufijo. */
function bibtexOf(doc: PMNode): { keys: Map<string, string>; bib: string; all: boolean } {
  const keys = new Map<string, string>();
  const used = new Set<string>();
  const records: string[] = [];
  let total = 0;
  doc.descendants((node) => {
    if (node.type.name !== "bibEntry") return true;
    total++;
    const source = node.attrs.bibtex as string | null;
    let key = bibtexKey(source);
    if (!source || !key) return false;
    let record = source;
    if (used.has(key)) {
      let n = 2;
      while (used.has(`${key}-${n}`)) n++;
      const unique = `${key}-${n}`;
      record = source.replace(key, unique);
      key = unique;
    }
    used.add(key);
    keys.set(String(node.attrs.id ?? ""), key);
    records.push(record);
    return false;
  });
  return {
    keys,
    bib: records.join("\n\n") + (records.length ? "\n" : ""),
    all: total > 0 && keys.size === total,
  };
}

/** ¿El documento tiene un Índice de ejemplos (ADR-0101)? */
function hasExampleList(doc: EditorView["state"]["doc"]): boolean {
  let found = false;
  doc.descendants((node) => {
    if (found) return false;
    if (node.type.name === "documentIndex" && node.attrs.kind === "examples") found = true;
    return !found;
  });
  return found;
}

export async function documentToLatex(view: EditorView, doc: OpenDocument): Promise<LatexResult> {
  const state = view.state;
  const bibtex = bibtexOf(state.doc);
  const ctx: Ctx = {
    view,
    numbers: numberingOf(state),
    pageTargets: pageTargetsOf(state.doc),
    files: {},
    figures: 0,
    hasChapters: false,
    usesIndex: false,
    exampleList: hasExampleList(state.doc),
    usesColor: false,
    usesCode: false,
    usesDropCap: false,
    usesPageFormat: false,
    usesWrap: false,
    usesSubcaption: false,
    usesEnumitem: false,
    usesLongtable: false,
    usesBooktabs: false,
    usesCellColor: false,
    bibKeys: bibtex.keys,
    bibtexOnly: bibtex.all,
    authorYear: citationStyleOf(state.doc) !== "numeric",
    textWidthPx:
      (sheetSizeMm(doc.pageSize, doc.orientation).widthMm - 2 * MARGIN_PRESETS[doc.margins].mm) *
      (96 / 25.4),
    appendixStarted: false,
    problems: new Map(problemInfos(state.doc).map((p) => [p.pos, p])),
    pendingComments: new Map(),
    warnings: new Set(),
  };
  state.doc.forEach((n) => {
    if (n.type.name === "chapterStart") ctx.hasChapters = true;
  });

  const body: string[] = [];
  const kids: { node: PMNode; pos: number }[] = [];
  state.doc.forEach((node, offset) => kids.push({ node, pos: offset }));
  const roman = doc.headerFooter.frontMatterRoman && ctx.hasChapters;
  // Primer número (ADR-0043): con romanos, al empezar el primer capítulo.
  const start = doc.headerFooter.pageStart;
  const setStart = start !== 1 ? `\\setcounter{page}{${start}}` : "";
  if (roman) body.push("\\frontmatter");
  else if (setStart) body.push(setStart);
  let firstChapter = true;
  // Hojas con formato propio (ADR-0053): desde la marca hasta la siguiente;
  // un capítulo vuelve al formato del documento.
  const docFormat: PageFormat = {
    pageSize: doc.pageSize,
    margins: doc.margins,
    orientation: doc.orientation,
  };
  let format = docFormat;
  const switchTo = (next: PageFormat) => {
    format = next;
    ctx.usesPageFormat = true;
    body.push(pageFormatTex(next, gutterMm(doc.headerFooter)));
  };
  for (const k of kids) {
    if (k.node.type.name === "pageStart") {
      const next = resolveFormat(docFormat, {
        pageSize: k.node.attrs.pageSize ?? null,
        margins: k.node.attrs.margins ?? null,
        orientation: k.node.attrs.orientation ?? null,
      });
      if (sameFormat(next, format)) body.push("\\clearpage");
      else switchTo(next);
      continue;
    }
    if (k.node.type.name === "chapterStart" && !sameFormat(format, docFormat)) switchTo(docFormat);
    if (roman && firstChapter && k.node.type.name === "chapterStart") {
      body.push("\\mainmatter");
      if (setStart) body.push(setStart);
      firstChapter = false;
    }
    body.push(await block(k.node, k.pos, ctx));
  }

  // Autor-año sin BibTeX: LaTeX las numera (aviso). Con BibTeX, natbib.
  if (ctx.authorYear && !ctx.bibtexOnly) ctx.warnings.add("citations");
  if (bibtex.bib) ctx.files["references.bib"] = strToU8(bibtex.bib);
  const tex =
    preamble(doc, ctx) +
    "\n\\begin{document}\n\n" +
    // Todas las referencias, como en la hoja; las numéricas, en el orden
    // de `references.bib`, que es el de la hoja (ADR-0080).
    (ctx.bibtexOnly ? "\\nocite{*}\n\n" : "") +
    body.filter(Boolean).join("\n\n") +
    (ctx.usesIndex ? "\n\n\\printindex" : "") +
    "\n\n\\end{document}\n";
  ctx.files["main.tex"] = strToU8(tex);
  return { bytes: zipSync(ctx.files), warnings: [...ctx.warnings] };
}

// ─── Preámbulo ────────────────────────────────────────────────────────────

function sameFormat(a: PageFormat, b: PageFormat): boolean {
  return a.pageSize === b.pageSize && a.margins === b.margins && a.orientation === b.orientation;
}

/** Opciones de geometry de un formato de hoja (márgenes y notas al margen). */
function geometryOptions(format: PageFormat, gutter: number): string {
  const margin = MARGIN_PRESETS[format.margins].mm;
  return `margin=${round(margin)}mm${gutter ? `,bindingoffset=${round(gutter)}mm` : ""},marginparsep=3mm,marginparwidth=${round(Math.max(margin - 6, 5))}mm`;
}

/** Hoja nueva con otro papel y otros márgenes (ADR-0053). */
function pageFormatTex(format: PageFormat, gutter: number): string {
  const size = sheetSizeMm(format.pageSize, format.orientation);
  return `\\inkpageformat{${round(size.widthMm)}mm}{${round(size.heightMm)}mm}{${geometryOptions(format, gutter)}}`;
}

function preamble(doc: OpenDocument, ctx: Ctx): string {
  const size = sheetSizeMm(doc.pageSize, doc.orientation);
  const es = i18n.locale === "es";
  const within = ctx.hasChapters ? "[chapter]" : "";
  const hf = doc.headerFooter;
  // Libro a doble cara (ADR-0039). Las pares propias también piden
  // `twoside`: fancyhdr solo distingue pares e impares así.
  const twoside = hf.twoSided || hf.differentOddEven;
  const gutter = gutterMm(hf);
  const bands = [
    hf.header,
    hf.footer,
    ...(hf.differentOddEven ? [hf.even.header, hf.even.footer] : []),
  ];
  const hasHf = bands.some((c) => c.left || c.center || c.right);
  const usesTotal = bands.some((c) =>
    [c.left, c.center, c.right].some((t) => /\{\s*(p[aá]ginas|pages)\s*\}/i.test(t)),
  );
  const watermark = validWatermark(doc.watermark);
  const lines = [
    "% Exportado desde Engineering Notebook. Compila con pdfLaTeX (o súbelo a Overleaf).",
    ctx.hasChapters
      ? `\\documentclass[11pt,${twoside ? "twoside" : "oneside"},${hf.chaptersOnRight ? "openright" : "openany"}]{book}`
      : `\\documentclass[11pt${twoside ? ",twoside" : ""}]{article}`,
    "\\usepackage[T1]{fontenc}",
    "\\usepackage[utf8]{inputenc}",
    "\\usepackage{lmodern}",
    es ? "\\usepackage[spanish,es-tabla,es-nodecimaldot]{babel}" : "\\usepackage[english]{babel}",
    `\\usepackage[paperwidth=${round(size.widthMm)}mm,paperheight=${round(size.heightMm)}mm,${geometryOptions(doc, gutter)}]{geometry}`,
    // Hoja nueva con otro papel y otros márgenes (ADR-0053): el papel de
    // pdfTeX, XeTeX o LuaTeX, y geometry para el área de texto.
    // `\newgeometry` vuelve al papel del preámbulo para medir: con
    // `layoutwidth` y `layoutheight` mide sobre el de la hoja (ADR-0061);
    // si no, una hoja horizontal tenía el texto de una vertical y el pie
    // quedaba fuera del papel.
    ...(ctx.usesPageFormat
      ? [
          "\\newcommand{\\inkpageformat}[3]{\\clearpage",
          "  \\newgeometry{layoutwidth=#1,layoutheight=#2,#3}%",
          "  \\setlength{\\paperwidth}{#1}\\setlength{\\paperheight}{#2}%",
          "  \\ifdefined\\pdfpagewidth\\setlength{\\pdfpagewidth}{#1}\\setlength{\\pdfpageheight}{#2}\\fi",
          "  \\ifdefined\\pagewidth\\setlength{\\pagewidth}{#1}\\setlength{\\pageheight}{#2}\\fi",
          "  \\ifdefined\\fancyhfoffset\\fancyhfoffset{0pt}\\fi}",
        ]
      : []),
    "\\usepackage{amsmath,amssymb,amsthm}",
    // Títulos numerados como en la hoja (ADR-0054): 3 niveles o ninguno
    // (con capítulos, el capítulo sigue numerado).
    `\\setcounter{secnumdepth}{${doc.sectionNumbers ? 3 : 0}}`,
    // LaTeX parte palabras por omisión (babel). Sin guiones en el
    // documento (ADR-0048), igual que en pantalla, se le prohíbe.
    ...(doc.hyphenation ? [] : ["\\hyphenpenalty=10000", "\\exhyphenpenalty=10000"]),
    "\\usepackage{graphicx}",
    "\\usepackage[normalem]{ulem}",
    "\\usepackage{multicol}",
    ...(ctx.usesColor || ctx.usesCode || ctx.usesCellColor || watermark
      ? ["\\usepackage{xcolor}"]
      : []),
    // Números de renglón (ADR-0051).
    ...(doc.lineNumbers === "page"
      ? ["\\usepackage[pagewise]{lineno}", "\\linenumbers"]
      : doc.lineNumbers === "continuous"
        ? ["\\usepackage{lineno}", "\\linenumbers"]
        : []),
    ...(ctx.usesCode
      ? [
          "\\usepackage{fancyvrb}",
          // Barra y llaves literales dentro del código (commandchars).
          "\\newcommand{\\Cbs}{\\char92}",
          "\\newcommand{\\Clb}{\\char123}",
          "\\newcommand{\\Crb}{\\char125}",
        ]
      : []),
    ...(ctx.usesWrap ? ["\\usepackage{wrapfig}"] : []),
    ...(ctx.usesSubcaption ? ["\\usepackage{subcaption}"] : []),
    ...(ctx.usesEnumitem
      ? [
          "\\usepackage{enumitem}",
          "\\setlist[enumerate,1]{label=\\arabic*.}",
          "\\setlist[enumerate,2]{label=\\alph*.}",
          "\\setlist[enumerate,3]{label=\\roman*.}",
        ]
      : []),
    ...(ctx.usesLongtable ? ["\\usepackage{longtable}"] : []),
    // Tablas de libro y sombreado de celdas (ADR-0055).
    ...(ctx.usesBooktabs ? ["\\usepackage{booktabs}"] : []),
    ...(ctx.usesCellColor
      ? [
          "\\usepackage{colortbl}",
          ...CELL_FILLS.map((f) => `\\definecolor{ink${f}}{HTML}{${FILL_HEX[f]}}`),
        ]
      : []),
    ...(ctx.usesDropCap ? ["\\usepackage{lettrine}"] : []),
    ...(ctx.usesIndex ? ["\\usepackage{makeidx}", "\\makeindex"] : []),
    ...(ctx.bibtexOnly && ctx.authorYear ? ["\\usepackage[round]{natbib}"] : []),
    // Bibliografía de BibTeX en el idioma del documento (ADR-0082):
    // babelbib traduce «edición», «En», «páginas». Para autor-año, que
    // babelbib no tiene, `plainnat-es.bst` (ADR-0086).
    ...(ctx.bibtexOnly && !ctx.authorYear
      ? ["\\usepackage{babelbib}", `\\selectbiblanguage{${es ? "spanish" : "english"}}`]
      : []),
    ...(hasHf ? ["\\usepackage{fancyhdr}"] : []),
    ...(usesTotal ? ["\\usepackage{lastpage}"] : []),
    "\\usepackage[hidelinks]{hyperref}",
    // Marca de agua (ADR-0050): con el gancho del núcleo de LaTeX (2020 o
    // posterior), sin paquetes; en la diagonal de cada hoja.
    ...(watermark
      ? [
          `\\AddToHook{shipout/background}{\\put(0.5\\paperwidth,-0.5\\paperheight){\\makebox(0,0){\\rotatebox{${round((Math.atan2(size.heightMm, size.widthMm) * 180) / Math.PI)}}{\\resizebox{${round(Math.hypot(size.widthMm, size.heightMm) * 0.7)}mm}{!}{\\sffamily\\bfseries\\textcolor[gray]{0.86}{${escapeText(watermark)}}}}}}}`,
        ]
      : []),
    "",
    "% Cajas de libro (Ejemplo, Definición, Teorema).",
    "\\theoremstyle{definition}",
    `\\newtheorem{ejemplo}{${m.numbering.example}}${within}`,
    `\\newtheorem{definicion}{${m.numbering.definition}}${within}`,
    "\\theoremstyle{plain}",
    `\\newtheorem{teorema}{${m.numbering.theorem}}${within}`,
    // Índice de ejemplos (ADR-0101), como \\listoffigures: cada ejemplo
    // se anota en el archivo `.loe` y la lista lo lee, con el núcleo de
    // LaTeX (sin paquetes).
    ...(ctx.exampleList
      ? [
          "\\makeatletter",
          `\\newcommand\\listofexamples{\\${ctx.hasChapters ? "chapter" : "section"}*{${escapeText(m.documentIndex.examples)}}\\@starttoc{loe}}`,
          "\\newcommand*\\l@example{\\@dottedtocline{1}{0em}{2.3em}}",
          "\\makeatother",
        ]
      : []),
  ];
  if (hasHf) {
    const cell = (t: string) => fieldTex(t, doc.title, ctx.hasChapters);
    const put = (cmd: "fancyhead" | "fancyfoot", cells: HeaderFooterCells, side: string) =>
      (["left", "center", "right"] as const).map(
        (slot) => `\\${cmd}[${slot[0].toUpperCase()}${side}]{${cell(cells[slot])}}`,
      );
    lines.push(
      "",
      "\\pagestyle{fancy}",
      "\\fancyhf{}",
      ...(twoside
        ? [
            ...put("fancyhead", hf.header, "O"),
            ...put("fancyfoot", hf.footer, "O"),
            ...put("fancyhead", cellsFor(hf, "header", 1), "E"),
            ...put("fancyfoot", cellsFor(hf, "footer", 1), "E"),
          ]
        : [
            `\\lhead{${cell(hf.header.left)}}`,
            `\\chead{${cell(hf.header.center)}}`,
            `\\rhead{${cell(hf.header.right)}}`,
            `\\lfoot{${cell(hf.footer.left)}}`,
            `\\cfoot{${cell(hf.footer.center)}}`,
            `\\rfoot{${cell(hf.footer.right)}}`,
          ]),
      "\\renewcommand{\\headrulewidth}{0pt}",
    );
    // {capítulo}: «Capítulo 3 · Título» (o «Apéndice A · …») sin las
    // mayúsculas que pone el estilo de libro.
    if (ctx.hasChapters)
      lines.push(
        "\\renewcommand{\\chaptermark}[1]{\\markboth{\\chaptername\\ \\thechapter\\ \\textperiodcentered\\ #1}{}}",
      );
    if (hf.differentFirstPage) lines.push("\\AtBeginDocument{\\thispagestyle{empty}}");
  }
  // Capítulo en página impar (ADR-0039): la hoja en blanco de antes va
  // sin encabezado ni pie, y también a una sola cara, como en la app.
  if (ctx.hasChapters && hf.chaptersOnRight)
    lines.push(
      "",
      "\\makeatletter",
      "\\renewcommand{\\cleardoublepage}{\\clearpage\\ifodd\\c@page\\else\\hbox{}\\thispagestyle{empty}\\newpage\\fi}",
      "\\makeatother",
    );
  lines.push("", `\\hypersetup{pdftitle={${escapeText(doc.title)}}}`);
  return lines.join("\n") + "\n";
}

function round(v: number) {
  return Math.round(v * 10) / 10;
}

/** Celda de encabezado o pie: `{página}` → `\thepage`, `{páginas}` →
    `\pageref{LastPage}`, `{título}` → el título. */
function fieldTex(text: string, title: string, chapters = false): string {
  let out = "";
  let last = 0;
  for (const match of text.matchAll(new RegExp(FIELD.source, "gi"))) {
    out += escapeText(text.slice(last, match.index));
    const n = match[1].toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    out +=
      n === "paginas" || n === "pages"
        ? "\\pageref{LastPage}"
        : n === "pagina" || n === "page"
          ? "\\thepage"
          : n === "capitulo" || n === "chapter"
            ? chapters
              ? "\\leftmark"
              : ""
            : escapeText(title);
    last = match.index! + match[0].length;
  }
  return out + escapeText(text.slice(last));
}

/**
 * Bloque de código con colores (ADR-0047): `Verbatim` de fancyvrb con
 * `\textcolor` en cada tramo, los mismos colores que en pantalla. Dentro,
 * solo `\`, `{` y `}` son especiales: van como \Cbs, \Clb y \Crb. Un
 * comando no puede cruzar renglones, así que cada tramo se corta en cada
 * salto de línea.
 */
function codeTex(code: string, language: string | null): string {
  const esc = (t: string) =>
    t.replace(/[\\{}]/g, (c) => (c === "\\" ? "\\Cbs{}" : c === "{" ? "\\Clb{}" : "\\Crb{}"));
  const body = highlightSpans(code, language)
    .map(({ text, kind }) => {
      const style = codeStyle(kind);
      return text
        .split("\n")
        .map((piece) => {
          if (!piece || !style) return esc(piece);
          let out = esc(piece);
          if (style.bold) out = `\\textbf{${out}}`;
          if (style.italic) out = `\\textit{${out}}`;
          return `\\textcolor[HTML]{${style.color}}{${out}}`;
        })
        .join("\n");
    })
    // Con la barra escapada, ninguna línea puede cerrar el entorno.
    .join("");
  return `\\begin{Verbatim}[commandchars=\\\\\\{\\},fontsize=\\small,frame=leftline]\n${body}\n\\end{Verbatim}`;
}

/**
 * Cantidad con unidad (ADR-0046) en modo matemático, sin paquetes:
 * `\ensuremath{9.81\,\mathrm{m/s^{2}}}`. El espacio fino no se parte y la
 * unidad va en redonda; los mismos tramos que en pantalla.
 */
function quantityTex(value: string, unit: string): string {
  const SYMBOLS: Record<string, string> = {
    "\u202f": "\\,",
    "×": "\\times ",
    "·": "\\cdot ",
    "°": "^{\\circ}",
    µ: "\\mu ",
    μ: "\\mu ",
    Ω: "\\Omega ",
    "\u2212": "-",
    "%": "\\%",
    // En \mathrm un espacio no se ve: «kg m» sería «kgm».
    " ": "\\,",
  };
  const tex = (t: string) =>
    [...t]
      .map((c) => SYMBOLS[c] ?? (/[A-Za-z0-9.,/()+\-[\]']/.test(c) ? c : escapeText(c)))
      .join("");
  const valueTex = valuePieces(value)
    .map((p) => (p.sup ? `^{${tex(p.text)}}` : tex(p.text)))
    .join("");
  const u = unit.trim();
  if (!u) return `\\ensuremath{${valueTex}}`;
  const unitTex = unitPieces(u)
    .map((p) => (p.sup ? `^{${tex(p.text)}}` : `\\mathrm{${tex(p.text)}}`))
    .join("");
  const glued = /^(°|′|″|')$/.test(u);
  return `\\ensuremath{${valueTex}${glued ? "" : "\\,"}${unitTex}}`;
}

// ─── Texto ────────────────────────────────────────────────────────────────

/** Símbolos que pdfLaTeX no escribe sueltos en el texto. */
const TEXT_SYMBOLS: Record<string, string> = {
  "°": "\\textdegree{}",
  "×": "\\ensuremath{\\times}",
  "·": "\\ensuremath{\\cdot}",
  "−": "\\ensuremath{-}",
  "±": "\\ensuremath{\\pm}",
  "≤": "\\ensuremath{\\leq}",
  "≥": "\\ensuremath{\\geq}",
  "≠": "\\ensuremath{\\neq}",
  "≈": "\\ensuremath{\\approx}",
  "∞": "\\ensuremath{\\infty}",
  "→": "\\ensuremath{\\rightarrow}",
  "∆": "\\ensuremath{\\Delta}",
  µ: "\\ensuremath{\\mu}",
  Ω: "\\ensuremath{\\Omega}",
  "√": "\\ensuremath{\\surd}",
  "…": "\\ldots{}",
  // Símbolos de Insertar › Símbolo y de la autocorrección (ADR-0070).
  "÷": "\\ensuremath{\\div}",
  "∂": "\\ensuremath{\\partial}",
  "∇": "\\ensuremath{\\nabla}",
  "∫": "\\ensuremath{\\int}",
  "∑": "\\ensuremath{\\sum}",
  "∝": "\\ensuremath{\\propto}",
  "←": "\\ensuremath{\\leftarrow}",
  "↔": "\\ensuremath{\\leftrightarrow}",
  "⇒": "\\ensuremath{\\Rightarrow}",
  "⇔": "\\ensuremath{\\Leftrightarrow}",
  "′": "\\ensuremath{'}",
  "‰": "\\textperthousand{}",
  Å: "\\AA{}",
  "©": "\\textcopyright{}",
  "®": "\\textregistered{}",
  "\u00a0": "~",
};
const GREEK =
  "αalpha βbeta γgamma δdelta εepsilon ζzeta ηeta θtheta ιiota κkappa λlambda μmu νnu ξxi πpi ρrho σsigma τtau υupsilon φphi χchi ψpsi ωomega ΓGamma ΔDelta ΘTheta ΛLambda ΞXi ΠPi ΣSigma ΦPhi ΨPsi ΩOmega";
for (const g of GREEK.split(" ")) TEXT_SYMBOLS[g[0]] ??= `\\ensuremath{\\${g.slice(1)}}`;

export function escapeText(s: string): string {
  return s.replace(/[\\{}#$%&_^~]|[^\x20-\x7e\n]/g, (c) => {
    switch (c) {
      case "\\":
        return "\\textbackslash{}";
      case "^":
        return "\\textasciicircum{}";
      case "~":
        return "\\textasciitilde{}";
      case "{":
      case "}":
      case "#":
      case "$":
      case "%":
      case "&":
      case "_":
        return `\\${c}`;
      default:
        return TEXT_SYMBOLS[c] ?? c;
    }
  });
}

/** LaTeX de MathLive a LaTeX estándar (amsmath). */
export function mathLatex(latex: string): string {
  return latex
    .replace(/\\differentialD/g, "\\mathrm{d}")
    .replace(/\\exponentialE/g, "\\mathrm{e}")
    .replace(/\\imaginaryI/g, "\\mathrm{i}")
    .replace(/\\imaginaryJ/g, "\\mathrm{j}")
    .replace(/\\degree/g, "^{\\circ}")
    .replace(/\\placeholder(\[[^\]]*\])?\{\}/g, "{}")
    .replace(/\\mathstrut/g, "");
}

/** Ids citados por una referencia a página (ADR-0066). */
function pageTargetsOf(doc: PMNode): Set<string> {
  const out = new Set<string>();
  doc.descendants((node) => {
    if (node.type.name === "crossRef" && node.attrs.page) out.add(String(node.attrs.target ?? ""));
    // También los destinos de un vínculo interno (ADR-0071).
    for (const mk of node.marks) {
      const target =
        mk.type.name === "link" ? internalLinkTarget(String(mk.attrs.href ?? "")) : null;
      if (target) out.add(target);
    }
    return true;
  });
  return out;
}

const label = (prefix: string, id: unknown) =>
  `${prefix}:${String(id ?? "")
    // Renglón de ecuación (ADR-0058): «id#2» → «id-r2».
    .replace(/#(\d+)$/, "-r$1")
    .replace(/[^A-Za-z0-9-]/g, "")}`;

const PREFIX: Record<Numbered["kind"], string> = {
  figure: "fig",
  table: "tab",
  equation: "eq",
  example: "ej",
  definition: "def",
  theorem: "teo",
  section: "sec",
};

function wrapMarks(text: string, marks: readonly PMMark[], ctx: Ctx): string {
  let out = text;
  for (const mk of marks) {
    switch (mk.type.name) {
      case "bold":
        out = `\\textbf{${out}}`;
        break;
      case "italic":
        out = `\\emph{${out}}`;
        break;
      case "underline":
        out = `\\uline{${out}}`;
        break;
      case "strike":
        out = `\\sout{${out}}`;
        break;
      case "superscript":
        out = `\\textsuperscript{${out}}`;
        break;
      case "subscript":
        out = `\\textsubscript{${out}}`;
        break;
      case "code":
        out = `\\texttt{${out}}`;
        break;
      case "textFamily":
        if (mk.attrs.value === "mono") out = `\\texttt{${out}}`;
        else if (mk.attrs.value === "sans") out = `\\textsf{${out}}`;
        break;
      case "textColor": {
        const c = TEXT_COLORS[mk.attrs.value as keyof typeof TEXT_COLORS];
        if (c) {
          ctx.usesColor = true;
          out = `\\textcolor[HTML]{${c.slice(1).toUpperCase()}}{${out}}`;
        }
        break;
      }
      case "textHighlight":
      case "textSize":
        ctx.warnings.add("textStyle");
        break;
      case "link": {
        const href = String(mk.attrs.href ?? "");
        // Vínculo a un lugar del documento (ADR-0071): \hyperref a su
        // etiqueta (un título la lleva aunque no tenga número).
        const target = internalLinkTarget(href);
        if (target) {
          const n = ctx.numbers.get(target);
          out = `\\hyperref[${label(n ? PREFIX[n.kind] : "sec", n?.alias ? rowId(target, 1) : target)}]{${out}}`;
        } else if (/^(https?:|mailto:)/i.test(href))
          out = `\\href{${href.replace(/[\\{}%#]/g, (ch) => `\\${ch}`)}}{${out}}`;
        break;
      }
      case "indexTerm": {
        const term = String(mk.attrs.term ?? "").trim();
        if (term) {
          ctx.usesIndex = true;
          out = `${out}\\index{${escapeText(term).replace(/[!@|]/g, '"$&')}}`;
        }
        break;
      }
      case "comment": {
        const author = String(mk.attrs.author ?? "");
        const text = String(mk.attrs.text ?? "").replace(/\s+/g, " ");
        ctx.pendingComments.set(String(mk.attrs.id), `${author ? `${author}: ` : ""}${text}`);
        break;
      }
    }
  }
  return out;
}

function inlines(parent: PMNode, start: number, ctx: Ctx): string {
  let out = "";
  parent.forEach((node, offset) => {
    out += inline(node, start + offset, ctx);
  });
  return out;
}

function inline(node: PMNode, pos: number, ctx: Ctx): string {
  // Control de cambios (ADR-0031): sale el texto como si se aceptaran.
  if (node.marks.some((mk) => ["insertion", "deletion", "formatChange"].includes(mk.type.name))) {
    ctx.warnings.add("changes");
    if (node.marks.some((mk) => mk.type.name === "deletion")) return "";
  }
  switch (node.type.name) {
    case "text":
      return wrapMarks(escapeText(node.text ?? ""), node.marks, ctx);
    case "hardBreak":
      return "\\\\\n";
    case "mathInline":
      return `$${mathLatex(String(node.attrs.latex ?? ""))}$`;
    case "footnote":
      return `\\footnote{${inlines(node, pos + 1, ctx)}}`;
    // Fórmula de tabla (ADR-0096): su último resultado (con error, nada).
    case "tableFormula":
      return node.attrs.error ? "" : escapeText(String(node.attrs.result ?? ""));
    case "quantity":
      return quantityTex(String(node.attrs.value), String(node.attrs.unit));
    // Nota al margen (ADR-0044): a doble cara, LaTeX la pone en el
    // margen exterior.
    case "marginNote":
      return `\\marginpar{\\footnotesize\\raggedright ${inlines(node, pos + 1, ctx)}}`;
    case "crossRef": {
      const target = ctx.numbers.get(String(node.attrs.target ?? ""));
      // Referencia a página (ADR-0066): \pageref a su etiqueta; un título
      // sin número también la lleva (ver `pageTargets`).
      if (node.attrs.page) {
        const id = String(node.attrs.target ?? "");
        const prefix = target ? PREFIX[target.kind] : "sec";
        return `\\pageref{${label(prefix, target?.alias ? rowId(id, 1) : id)}}`;
      }
      if (!target) return "??";
      // El id de una ecuación por renglones apunta a su primer renglón.
      const id = String(node.attrs.target);
      const ref = label(PREFIX[target.kind], target.alias ? rowId(id, 1) : id);
      if (target.kind === "equation") return `\\eqref{${ref}}`;
      const word = {
        figure: m.numbering.figure,
        table: m.numbering.table,
        example: m.numbering.example,
        definition: m.numbering.definition,
        theorem: m.numbering.theorem,
        section: m.numbering.sectionWord,
      }[target.kind];
      return `${word}~\\ref{${ref}}`;
    }
    case "citation": {
      const key = ctx.bibKeys.get(String(node.attrs.target ?? ""));
      const ref = key ?? label("ref", node.attrs.target);
      return ctx.bibtexOnly && ctx.authorYear ? `\\citep{${ref}}` : `\\cite{${ref}}`;
    }
    case "problemAnswer":
      return "";
    default:
      return escapeText(domText(ctx.view.nodeDOM(pos)));
  }
}

/** Párrafo con sus comentarios (como `%`, que LaTeX no imprime). */
function withComments(text: string, ctx: Ctx): string {
  if (!ctx.pendingComments.size) return text;
  const notes = [...ctx.pendingComments.values()].map(
    (c) => `% ${m.comments.section}: ${c.replace(/\n/g, " ")}`,
  );
  ctx.pendingComments.clear();
  return `${text}\n${notes.join("\n")}`;
}

// ─── Bloques ──────────────────────────────────────────────────────────────

async function children(node: PMNode, pos: number, ctx: Ctx, sep = "\n\n"): Promise<string> {
  const out: string[] = [];
  const kids: { node: PMNode; pos: number }[] = [];
  node.forEach((child, offset) => kids.push({ node: child, pos: pos + 1 + offset }));
  for (const k of kids) out.push(await block(k.node, k.pos, ctx));
  return out.filter(Boolean).join(sep);
}

async function block(node: PMNode, pos: number, ctx: Ctx): Promise<string> {
  // Cambio de bloque (ADR-0091), como aceptado: lo quitado no sale.
  if (blockChangeOf(node)?.kind === "deletion") return "";
  const type = node.type.name;
  switch (type) {
    case "paragraph": {
      // Letra capitular (ADR-0052): lettrine.
      const lines = validDropCap(node.attrs.dropCap);
      const letter = lines ? dropCapLetter(node) : "";
      if (letter) ctx.usesDropCap = true;
      const text = letter
        ? `\\lettrine[lines=${lines}]{${escapeText(letter)}}{}${inlines(node.cut(letter.length), pos + 1 + letter.length, ctx)}`.trim()
        : inlines(node, pos + 1, ctx).trim();
      if (!text) return "";
      const align = node.attrs.inkAlign;
      const body =
        align === "center"
          ? `\\begin{center}\n${text}\n\\end{center}`
          : align === "right"
            ? `\\begin{flushright}\n${text}\n\\end{flushright}`
            : text;
      // Espacio antes/después y conservar con el siguiente (ADR-0057).
      const before = node.attrs.inkSpaceBefore;
      const after = node.attrs.inkSpaceAfter;
      const spaced = [
        before ? `\\vspace{${before}pt}` : "",
        body,
        after ? `\\par\\vspace{${after}pt}` : "",
        node.attrs.inkKeepNext === true ? "\\par\\nopagebreak" : "",
      ]
        .filter(Boolean)
        .join("\n");
      return withComments(spaced, ctx);
    }
    case "heading": {
      const level = Math.min(Math.max(Number(node.attrs.level) || 1, 1), 3);
      const cmd = ["\\section", "\\subsection", "\\subsubsection"][level - 1];
      // Título numerado (ADR-0054): su etiqueta, para `\ref`.
      const numbered = ctx.numbers.get(String(node.attrs.id ?? ""))?.kind === "section";
      const tag =
        numbered || ctx.pageTargets.has(String(node.attrs.id ?? ""))
          ? `\\label{${label("sec", node.attrs.id)}}`
          : "";
      return withComments(`${cmd}{${inlines(node, pos + 1, ctx)}}${tag}`, ctx);
    }
    case "chapterStart": {
      const title = escapeText(String(node.attrs.title ?? "").trim());
      const appendix = node.attrs.appendix && !ctx.appendixStarted;
      if (node.attrs.appendix) ctx.appendixStarted = true;
      return `${appendix ? "\\appendix\n" : ""}\\chapter{${title}}`;
    }
    case "bulletList":
      return `\\begin{itemize}\n${await children(node, pos, ctx, "\n")}\n\\end{itemize}`;
    case "orderedList": {
      const start = Number(node.attrs.start ?? 1);
      const set = start > 1 ? `\\setcounter{enumi}{${start - 1}}\n` : "";
      // Estilo de numeración (ADR-0063): la etiqueta de enumitem.
      const style = validListStyle(node.attrs.listStyle);
      // Con enumitem, las anidadas siguen como en la hoja: 1. › a. › i.
      ctx.usesEnumitem = true;
      const opt = style ? `[label=${ENUM_LABELS[style]}]` : "";
      return `\\begin{enumerate}${opt}\n${set}${await children(node, pos, ctx, "\n")}\n\\end{enumerate}`;
    }
    case "listItem": {
      // Problema (ADR-0045): su número del capítulo y sus estrellas.
      const problem = ctx.problems.get(pos);
      const mark = problem
        ? `[\\textbf{${problem.number}}${problem.difficulty ? `\\,$^{${"\\star".repeat(problem.difficulty)}}$` : ""}]`
        : "";
      return `\\item${mark} ${await children(node, pos, ctx)}`;
    }
    case "blockquote":
      return `\\begin{quote}\n${await children(node, pos, ctx)}\n\\end{quote}`;
    case "codeBlock":
      ctx.usesCode = true;
      return codeTex(node.textContent, node.attrs.language as string | null);
    case "horizontalRule":
      return "\\noindent\\rule{\\linewidth}{0.4pt}";
    case "pageBreak":
      return "\\newpage";
    case "pageStart":
      // La pone `documentToLatex` con su formato (ADR-0053).
      return "\\clearpage";
    // Cuadro de texto (ADR-0069): `wrapfigure` del ancho elegido, con un
    // recuadro adentro.
    case "textBox": {
      ctx.usesWrap = true;
      const frac = validBoxWidth(node.attrs.width) / 100;
      const side = validSide(node.attrs.wrap) === "left" ? "l" : "r";
      return [
        `\\begin{wrapfigure}{${side}}{${frac.toFixed(2)}\\linewidth}`,
        `\\fbox{\\begin{minipage}{\\dimexpr\\linewidth-2\\fboxsep-2\\fboxrule\\relax}`,
        await children(node, pos, ctx),
        "\\end{minipage}}",
        "\\end{wrapfigure}",
      ].join("\n");
    }
    // Salto de columna (ADR-0067).
    case "columnBreak":
      return "\\columnbreak";
    case "columns":
      return `\\begin{multicols}{2}\n${await children(node, pos, ctx)}\n\\end{multicols}`;
    case "titlePage":
      return `\\begin{titlepage}\n\\centering\n${await children(node, pos, ctx)}\n\\end{titlepage}`;
    case "mathBlock": {
      // Un número por renglón (ADR-0058): `align`, con la etiqueta de cada
      // renglón.
      if (node.attrs.id && numbersRows(node)) {
        const id = String(node.attrs.id);
        const rows = alignedRows(String(node.attrs.latex)).map(
          (row, k) => `${mathLatex(row)} \\label{${label("eq", rowId(id, k + 1))}}`,
        );
        return `\\begin{align}\n${rows.join(" \\\\\n")}\n\\end{align}`;
      }
      const latex = mathLatex(String(node.attrs.latex ?? ""));
      const n = node.attrs.id ? ctx.numbers.get(String(node.attrs.id)) : undefined;
      return n
        ? `\\begin{equation}\n${latex}\n\\label{${label("eq", node.attrs.id)}}\n\\end{equation}`
        : `\\begin{equation*}\n${latex}\n\\end{equation*}`;
    }
    // Solución de un problema (ADR-0088): solo en la edición del profesor.
    case "problemSolution":
      if (!edition.showSolutions) return "";
      return `\\par\\noindent\\textbf{${escapeText(m.problemSolution.label)}}\\par\n${await children(node, pos, ctx)}`;
    case "textbookBox": {
      const kind = String(node.attrs.kind);
      const title = escapeText(String(node.attrs.title ?? "").trim());
      const inner = await children(node, pos, ctx);
      if (kind === "problems") {
        // Lo que la hoja pone al número de cada problema (p. ej. «3.»).
        return `\\subsection*{${m.boxes.problems}}\n${inner}`;
      }
      if (kind === "note" || kind === "warning" || kind === "objectives" || kind === "summary") {
        // Sin número (ADR-0042): encabezado en negrita y el texto con
        // sangría a los dos lados, sin paquetes nuevos.
        const head = `${m.boxes[kind]}${title ? `: ${title}` : ""}`;
        return `\\begin{quote}\n\\textbf{${head}}\\par\n${inner}\n\\end{quote}`;
      }
      const env =
        { example: "ejemplo", definition: "definicion", theorem: "teorema" }[kind] ?? "ejemplo";
      const prefix = { example: "ej", definition: "def", theorem: "teo" }[kind] ?? "ej";
      // En el Índice de ejemplos (ADR-0101): número y título.
      const listed =
        kind === "example" && ctx.exampleList
          ? `\\addcontentsline{loe}{example}{\\protect\\numberline{\\theejemplo}${title}}\n`
          : "";
      return `\\begin{${env}}${title ? `[${title}]` : ""}\\label{${label(prefix, node.attrs.id)}}\n${listed}${inner}\n\\end{${env}}`;
    }
    case "table":
      return tableBlock(node, pos, ctx);
    case "portableImage":
    case "diagram":
    case "circuit":
    case "freeBody":
    case "plot":
      return figureBlock(node, pos, ctx);
    case "figureGroup":
      return figureGroupBlock(node, pos, ctx);
    case "documentIndex": {
      const kind = String(node.attrs.kind);
      if (kind === "contents") return "\\tableofcontents";
      if (kind === "figures") return "\\listoffigures";
      if (kind === "tables") return "\\listoftables";
      if (kind === "examples") return "\\listofexamples";
      // El índice alfabético va al final (\printindex), con las entradas
      // de las palabras marcadas.
      ctx.usesIndex = true;
      return "";
    }
    case "bibliography": {
      // Todas vinieron de un `.bib` (ADR-0080): la arma BibTeX con
      // `references.bib`. Numérica: en el orden de la hoja (\\nocite{*}
      // al principio y `babunsrt`, ADR-0082); autor-año: natbib, por apellido
      // (`plainnat-es` en español, ADR-0086).
      if (ctx.bibtexOnly) {
        // Autor-año en español: `plainnat-es.bst` va en el paquete
        // (ADR-0086).
        if (ctx.authorYear && i18n.locale === "es")
          ctx.files["plainnat-es.bst"] = strToU8(plainnatEs);
        return ctx.authorYear
          ? `\\bibliographystyle{${i18n.locale === "es" ? "plainnat-es" : "plainnat"}}\n\\bibliography{references}`
          : "\\bibliographystyle{babunsrt}\n\\bibliography{references}";
      }
      const items: string[] = [];
      node.forEach((entry, offset) => {
        const key = ctx.bibKeys.get(String(entry.attrs.id ?? ""));
        items.push(
          `\\bibitem{${key ?? label("ref", entry.attrs.id)}} ${inlines(entry, pos + 1 + offset + 1, ctx)}`,
        );
      });
      return `\\begin{thebibliography}{99}\n${items.join("\n")}\n\\end{thebibliography}`;
    }
    case "termList": {
      const items: string[] = [];
      node.forEach((entry, offset) => {
        items.push(`\\item ${inlines(entry, pos + 1 + offset + 1, ctx)}`);
      });
      return `\\begin{itemize}\n${items.join("\n")}\n\\end{itemize}`;
    }
    case "chapterNotes":
      // Las notas van como \footnote en su lugar.
      ctx.warnings.add("endnotes");
      return "";
    default: {
      // Lo que la hoja arma al dibujar (respuestas, cálculo): su texto.
      const lines = domLines(ctx.view.nodeDOM(pos));
      return lines.map((l) => escapeText(l)).join("\n\n");
    }
  }
}

async function tableBlock(node: PMNode, pos: number, ctx: Ctx): Promise<string> {
  // Estilo de tabla y sombreado (ADR-0055): cuadrícula con barras; con
  // renglones o de libro, reglas de booktabs sin barras.
  const style = validTableStyle(node.attrs.tableStyle);
  const grid = style === "grid";
  if (!grid) ctx.usesBooktabs = true;
  let cols = 0;
  node.firstChild?.forEach((cell) => (cols += Number(cell.attrs.colspan) || 1));
  const rowNodes: { node: PMNode; pos: number }[] = [];
  node.forEach((row, offset) => rowNodes.push({ node: row, pos: pos + 1 + offset }));
  const isHeaderRow = (row: PMNode) => {
    let all = row.childCount > 0;
    row.forEach((c) => (all &&= c.type.name === "tableHeader"));
    return all;
  };
  // Alinear al punto decimal (ADR-0065): a la derecha, con un \\phantom
  // de las cifras decimales que le faltan a cada celda para igualar la más
  // larga de su columna (las cifras de la fuente miden lo mismo).
  const decimal = new Map<number, number>();
  const decimalCols = new Set<number>();
  for (const [col, cells] of decimalColumns(node)) {
    decimalCols.add(col);
    const frac = Math.max(0, ...cells.map((c) => decimalParts(c.text)?.frac.length ?? 0));
    for (const c of cells)
      decimal.set(c.offset, frac - (decimalParts(c.text)?.frac.length ?? frac));
  }
  const rows: string[] = [];
  for (const [k, r] of rowNodes.entries()) {
    const cells: string[] = [];
    const cellNodes: { node: PMNode; pos: number }[] = [];
    r.node.forEach((cell, offset) => cellNodes.push({ node: cell, pos: r.pos + 1 + offset }));
    for (const c of cellNodes) {
      let text = (await children(c.node, c.pos, ctx, " \\newline ")).trim();
      if (c.node.type.name === "tableHeader" && text) text = `\\textbf{${text}}`;
      const missing = decimal.get(c.pos - pos - 1);
      if (missing !== undefined) {
        const parts = decimalParts(c.node.textContent);
        // Un entero en una columna con decimales: también el separador.
        const pad =
          parts && !parts.frac && missing > 0 ? `.${"0".repeat(missing - 1)}` : "0".repeat(missing);
        text = `\\hfill ${text}${pad ? `\\phantom{${pad}}` : ""}`;
      }
      const fill = validCellFill(c.node.attrs.background);
      if (fill) {
        ctx.usesCellColor = true;
        text = `\\cellcolor{ink${fill}}${text}`;
      }
      const span = Number(c.node.attrs.colspan) || 1;
      if (Number(c.node.attrs.rowspan) > 1) ctx.warnings.add("rowspan");
      cells.push(span > 1 ? `\\multicolumn{${span}}{${grid ? "|l|" : "l"}}{${text}}` : text);
    }
    const last = k === rowNodes.length - 1;
    const rule = grid
      ? "\\hline"
      : last
        ? "\\bottomrule"
        : isHeaderRow(r.node)
          ? "\\midrule"
          : style === "rows"
            ? "\\midrule"
            : "";
    rows.push(`${cells.join(" & ")} \\\\${rule ? ` ${rule}` : ""}`);
  }
  const caption = String(node.attrs.caption ?? "").trim();
  const n = node.attrs.id ? ctx.numbers.get(String(node.attrs.id)) : undefined;
  // Ancho de columna (ADR-0055): proporcional al de la hoja; si la tabla
  // es más ancha que el texto, se reduce para caber.
  const px = columnWidths(node);
  let specs: string[];
  if (px && px.length === cols) {
    const total = px.reduce((a, b) => a + b, 0);
    // Fracción del ancho del texto (lo que falta, para el relleno de celda).
    specs = px.map(
      (w) => `p{${((w / Math.max(total, ctx.textWidthPx)) * 0.94).toFixed(3)}\\linewidth}`,
    );
  } else
    specs = Array.from({ length: Math.max(cols, 1) }, (_, i) => (decimalCols.has(i) ? "r" : "l"));
  const width = grid ? `|${specs.join("|")}|` : specs.join("");
  const top = grid ? "\\hline" : "\\toprule";
  // Numerada y con renglón de títulos (ADR-0064): longtable, que se parte
  // entre hojas; arriba de cada parte que sigue, «Tabla 3.1
  // (continuación)» y otra vez los títulos, como en la hoja.
  if (n && caption && rowNodes.length > 1 && isHeaderRow(rowNodes[0].node)) {
    ctx.usesLongtable = true;
    return [
      `\\begin{longtable}{${width}}`,
      `\\caption{${escapeText(caption)}}\\label{${label("tab", node.attrs.id)}}\\\\`,
      top,
      rows[0],
      "\\endfirsthead",
      `\\multicolumn{${Math.max(cols, 1)}}{c}{\\tablename~\\thetable{} (${m.numbering.continued})}\\\\`,
      top,
      rows[0],
      "\\endhead",
      ...rows.slice(1),
      "\\end{longtable}",
    ].join("\n");
  }
  return [
    "\\begin{table}[htbp]",
    "\\centering",
    ...(caption ? [`\\caption{${escapeText(caption)}}`] : []),
    ...(n ? [`\\label{${label("tab", node.attrs.id)}}`] : []),
    `\\begin{tabular}{${width}}`,
    top,
    ...rows,
    "\\end{tabular}",
    "\\end{table}",
  ].join("\n");
}

/**
 * Subfiguras (ADR-0060): una `figure` con una `subfigure` por figura, del
 * ancho que tiene en la hoja, cada una con su pie y su etiqueta; `\ref` a
 * una subfigura da «3.2b» (subcaption).
 */
async function figureGroupBlock(node: PMNode, pos: number, ctx: Ctx): Promise<string> {
  const parts: string[] = [];
  const kids: { child: PMNode; childPos: number }[] = [];
  node.forEach((child, offset) => kids.push({ child, childPos: pos + 1 + offset }));
  const groupDom = ctx.view.nodeDOM(pos) as HTMLElement | null;
  const groupWidth = groupDom?.clientWidth || 0;
  for (const { child, childPos } of kids) {
    const got = await figureFile(child, childPos, ctx, true);
    if (!got) {
      ctx.warnings.add("drawing");
      continue;
    }
    const dom = ctx.view.nodeDOM(childPos) as HTMLElement | null;
    const share = groupWidth && dom ? dom.getBoundingClientRect().width / groupWidth : 0;
    const width = Math.min(0.98, Math.max(0.15, share || 0.96 / kids.length - 0.02));
    const caption = String(child.attrs.caption ?? "").trim();
    const n = child.attrs.id ? ctx.numbers.get(String(child.attrs.id)) : undefined;
    parts.push(
      [
        `\\begin{subfigure}[b]{${round(width * 100) / 100}\\linewidth}`,
        "\\centering",
        `\\includegraphics[width=${round(got.widthFrac * 100) / 100}\\linewidth]{${got.file}}`,
        `\\caption{${escapeText(caption)}}`,
        ...(n ? [`\\label{${label("fig", child.attrs.id)}}`] : []),
        "\\end{subfigure}",
      ].join("\n"),
    );
  }
  if (!parts.length) return "";
  ctx.usesSubcaption = true;
  const caption = String(node.attrs.caption ?? "").trim();
  const n = node.attrs.id ? ctx.numbers.get(String(node.attrs.id)) : undefined;
  return [
    "\\begin{figure}[htbp]",
    "\\centering",
    parts.join("\\hfill\n"),
    `\\caption{${escapeText(caption)}}`,
    ...(n ? [`\\label{${label("fig", node.attrs.id)}}`] : []),
    "\\end{figure}",
  ].join("\n");
}

/** El archivo de una imagen o un dibujo en `figuras/` y el ancho que
    ocupa: del texto, o de su lugar en un grupo de subfiguras. */
async function figureFile(
  node: PMNode,
  pos: number,
  ctx: Ctx,
  inGroup = false,
): Promise<{ file: string; widthFrac: number } | null> {
  let file = "";
  let widthFrac = 0.75;
  try {
    if (node.type.name === "portableImage") {
      const src = String(node.attrs.src ?? "");
      widthFrac = (Number(node.attrs.width) || 75) / 100;
      const n = ++ctx.figures;
      const crop = parseCrop(node.attrs.crop);
      if (hasCrop(crop)) {
        // Recorte (ADR-0041): solo la parte visible, como PNG.
        const img = new Image();
        img.src = src;
        await img.decode();
        file = `figuras/figura-${n}.png`;
        ctx.files[file] = await rasterize(img, crop);
      } else if (src.startsWith("data:image/jpeg")) {
        file = `figuras/figura-${n}.jpg`;
        ctx.files[file] = base64Bytes(src);
      } else if (src.startsWith("data:image/png")) {
        file = `figuras/figura-${n}.png`;
        ctx.files[file] = base64Bytes(src);
      } else {
        const img = new Image();
        img.src = src;
        await img.decode();
        file = `figuras/figura-${n}.png`;
        ctx.files[file] = await rasterize(img);
      }
    } else {
      const dom = ctx.view.nodeDOM(pos) as HTMLElement | null;
      const svg = dom?.querySelector<SVGSVGElement>("svg");
      if (svg) {
        const { svg: text, width, height } = diagramSvg(svg);
        const n = ++ctx.figures;
        file = `figuras/figura-${n}.png`;
        ctx.files[file] = await svgToPng(text, width, height, 3);
        const shown = svg.getBoundingClientRect().width;
        const sheet =
          (inGroup ? dom?.getBoundingClientRect().width : undefined) ||
          (dom?.closest(".tiptap") as HTMLElement | null)?.clientWidth ||
          shown;
        widthFrac = Math.min(1, Math.max(0.2, shown / Math.max(sheet, 1)));
      }
    }
  } catch {
    file = "";
  }
  return file ? { file, widthFrac } : null;
}

/** Etiqueta de enumitem de cada estilo de numeración (ADR-0063). */
const ENUM_LABELS: Record<ListStyle, string> = {
  decimal: "\\arabic*.",
  decimalParen: "\\arabic*)",
  lowerAlpha: "\\alph*)",
  lowerRoman: "\\roman*)",
  upperAlpha: "\\Alph*.",
  upperRoman: "\\Roman*.",
};

/** Imagen o dibujo: el archivo en `figuras/` y su `figure` con pie. */
async function figureBlock(node: PMNode, pos: number, ctx: Ctx): Promise<string> {
  const got = await figureFile(node, pos, ctx);
  if (!got) {
    ctx.warnings.add("drawing");
    return "";
  }
  const { file, widthFrac } = got;
  const caption = String(node.attrs.caption ?? "").trim();
  const n = node.attrs.id ? ctx.numbers.get(String(node.attrs.id)) : undefined;
  // Texto alrededor (ADR-0040): `wrapfigure`, del ancho de la figura.
  const wrap = validWrap(node.attrs.wrap);
  if (wrap === "left" || wrap === "right") {
    ctx.usesWrap = true;
    return [
      `\\begin{wrapfigure}{${wrap === "left" ? "l" : "r"}}{${round(widthFrac * 100) / 100}\\linewidth}`,
      "\\centering",
      `\\includegraphics[width=\\linewidth]{${file}}`,
      ...(caption ? [`\\caption{${escapeText(caption)}}`] : []),
      ...(n ? [`\\label{${label("fig", node.attrs.id)}}`] : []),
      "\\end{wrapfigure}",
    ].join("\n");
  }
  // Arriba o abajo de la página (ADR-0074): `[t]` o `[b]`; si no, donde
  // LaTeX vea mejor.
  // En página aparte (ADR-0081): `[p]`, una página de figuras.
  const where = { top: "t", bottom: "b", page: "p" }[wrap as string] ?? "htbp";
  return [
    `\\begin{figure}[${where}]`,
    "\\centering",
    `\\includegraphics[width=${round(widthFrac * 100) / 100}\\linewidth]{${file}}`,
    ...(caption ? [`\\caption{${escapeText(caption)}}`] : []),
    ...(n ? [`\\label{${label("fig", node.attrs.id)}}`] : []),
    "\\end{figure}",
  ].join("\n");
}
