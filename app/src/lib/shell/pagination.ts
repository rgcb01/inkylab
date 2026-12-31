import { documentChapters } from "./ChapterStartExtension";
import { isPlainTextEdit } from "./editScope";
import { m } from "$lib/i18n/index.svelte";
import { dispatchQuietly } from "./quietDispatch";
import { isFloatingFigure, pagePlacement, type PagePlacement } from "./figureWrap";
import { footnoteList } from "./footnote";
import { marginNoteList } from "./marginNote";
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import {
  PAGE_GAP_PX,
  formatGeometry,
  resolveFormat,
  type PageFormat,
  type PageFormatOverrides,
} from "./pageFormat";

/**
 * Paginación real (M05) — de VISTA, como el zoom: nunca cambia el
 * documento, su formato ni el archivo guardado.
 *
 * El contenido sigue siendo UN solo ProseMirror (selección, deshacer,
 * portapapeles y navegación intactos). Tras cada cambio se miden las
 * "unidades" de corte (bloques de primer nivel; dentro de una lista, cada
 * elemento de primer nivel; dentro de una tabla, cada fila — M05,
 * continuación: partir tablas entre hojas); a la primera que no cabe en
 * el área útil de su hoja se le da un relleno superior (`padding-top` vía
 * decoración de nodo) que lleva su contenido al inicio del área útil de
 * la hoja siguiente. Detrás del texto, DocumentEditor.svelte dibuja una
 * hoja por página con su separación; el editor es transparente.
 *
 * Fila de tabla: `padding-top` en el propio `<tr>` no tiene efecto visual
 * (las filas de tabla no admiten relleno, CSS2 §17.6.1.1 — comprobado: un
 * `<tr>` con 50px de relleno no cambia de alto). La decoración sigue yendo
 * en el `<tr>` (igual código que para un `<li>`); DocumentEditor.svelte y
 * print.css trasladan el relleno a sus celdas con un selector hijo
 * (`tr.page-start > td/th`), heredando la misma variable CSS.
 *
 * **Encabezado de tabla repetido** (M05, continuación): si la primera fila
 * de la tabla es de encabezado (`withHeaderRow`, celdas `tableHeader`), la
 * fila que empieza hoja nueva recibe además un widget (`Decoration.widget`)
 * con un clon de las celdas de esa fila de encabezado, insertado justo
 * antes como otro `<tr>` del mismo `<tbody>` (válido: `TableView` de
 * prosemirror-tables ya envuelve las filas en `<tbody>`). No es contenido
 * real (ProseMirror marca los widgets `contenteditable="false"`); se
 * reconstruye en cada medición desde el DOM real de la fila de encabezado.
 *
 * El relleno de corte de esta fila (`--page-break-pad`, clases
 * `page-start`/`page-start-break`) va en el CLON, no en la fila real (ver
 * el comentario de `buildDecorations`): la fila no tiene relleno propio, y
 * el alto que el clon agrega SÍ desplaza la posición medida de la fila
 * real (es un hermano anterior, a diferencia del propio relleno, que
 * nunca mueve el borde superior de quien lo lleva — por eso el truco del
 * relleno funciona para todo lo demás en este módulo). `measure()` mide
 * ese alto directamente del clon ya en el DOM (`LayoutUnit::widgetPad`) y
 * `computePageLayout` lo resta de la posición ANTES de decidir el corte de
 * esta fila (único caso que lo necesita) — sin eso, la fila real se vería
 * ya "dentro" de la hoja nueva en la segunda pasada y el corte
 * desaparecería, para reaparecer en la siguiente (oscilación sin fin,
 * comprobado antes de esta forma final).
 *
 * Esa resta debe "devolverse" también a las unidades SIGUIENTES (no solo a
 * esta fila), igual que ya hace `removed` con cualquier relleno — pero acá
 * lo que de verdad se agregó de forma permanente al documento no es solo
 * el relleno (`pad`): es el relleno MÁS el alto natural de la fila de
 * encabezado (lo que el propio clon ocupa). `added` suma ambos
 * (`heightByPos`, el alto ya medido de esa fila de encabezado, siempre
 * antes en el documento) solo cuando esta fila realmente empieza hoja con
 * un clon insertado — si no, suma solo `pad`, igual que cualquier otra
 * unidad (comprobado: sumar solo `pad` aquí deja a la unidad SIGUIENTE a
 * un corte de tabla con un alto de encabezado de más, reaparece entero en
 * el corte que sigue si hay otro).
 *
 * Páginas conceptuales (ADR-0008, PageStartExtension.ts): cada marca de
 * página nueva empieza una sección con su propio formato. Las hojas se
 * apilan con su propio alto, alineadas a la izquierda (así el mismo
 * desplazamiento sirve en pantalla y al imprimir); el texto de una sección
 * con otro ancho o margen se ajusta con márgenes laterales por nodo,
 * relativos al relleno del editor (que es el del formato del documento).
 *
 * Relleno y no un elemento separador: así el borde superior de la unidad
 * no se mueve y su posición "natural" es la medida menos los rellenos
 * actuales, sin cálculos de márgenes colapsados.
 *
 * Límite conocido (DOCUMENT_DESIGN.md §Paginación): una tabla se parte
 * por filas, pero una sola fila de tabla más alta que una hoja no se
 * parte por líneas: empieza en página nueva y sobresale.
 *
 * **Párrafos partidos por líneas** (M05, continuación): un párrafo de
 * primer nivel también se trata como varias unidades, una por línea
 * VISUAL — no hay nodo por línea (es solo ajuste del navegador), así que
 * `measureParagraphLines` las mide con un `Range` y ubica cada una con
 * búsqueda binaria por `getClientRects()` (nunca por coordenadas de
 * pantalla: `posAtCoords`/`elementFromPoint` solo resuelven lo que cae
 * dentro del viewport visible — defecto real encontrado con un párrafo de
 * varias páginas, casi toda fuera de vista en cada momento). El resto del
 * párrafo que no cabe se decora EN LÍNEA (`Decoration.inline`, clase
 * `page-start-line`, con el hueco del corte en su `::before` de bloque):
 * no hay nodo que cubra solo una parte de un párrafo.
 *
 * Esa decoración mide siempre sobre un CLON oculto del párrafo (mismo
 * ancho y tipografía; texto y marcas, y cada elemento no editable como un
 * hueco de su ancho, ver `copyLineContent`), nunca sobre el párrafo real
 * ya decorado. Defecto real
 * encontrado y por eso evitado: envolver el resto de un párrafo en un
 * `<span>` cambia cuántas palabras caben en las líneas anteriores al
 * corte (confirmado con una reproducción aislada fuera de la app), así que
 * medir sobre el párrafo real una vez decorado da un número de líneas
 * distinto cada vez y la paginación no converge nunca. El clon nunca se
 * decora, así que su ajuste de línea es siempre el mismo — estable por
 * construcción — y de ahí sale la posición "natural" de cada línea
 * (relativa al inicio del párrafo); el relleno ya aplicado se seguía
 * aparte, por índice de línea dentro del párrafo (no por posición exacta,
 * que puede correrse un carácter de una pasada a otra).
 */

/** Geometría de una hoja en px CSS sin zoom. */
export type SheetGeometry = {
  pageHeightPx: number;
  /** Margen (igual en los cuatro lados). */
  marginPx: number;
  pageWidthPx: number;
};

/** Una hoja física colocada. */
export type SheetBox = {
  /** Borde superior (px sin zoom) relativo a la hoja 1, con separaciones. */
  top: number;
  /** Suma de los altos de las hojas anteriores, SIN separaciones: la
      posición al imprimir (allí la separación es 0). */
  heightsBefore: number;
  heightPx: number;
  widthPx: number;
  marginPx: number;
  /** Sección (página conceptual) a la que pertenece; 0 = la implícita. */
  sec: number;
  /** Está antes del primer capítulo (el principio del libro, ADR-0022):
      puede numerarse con romanos. Falso si el documento no tiene
      capítulos. */
  front: boolean;
  /** Es la portada (ADR-0024): la primera hoja de un documento que empieza
      con `titlePage`. No lleva encabezado ni pie. */
  cover: boolean;
  /** Notas al pie de esta hoja (ADR-0020): las de los números que caen en
      ella, en orden. La hoja las dibuja sobre su margen inferior. */
  footnotes: SheetFootnote[];
  /** Notas al margen de esta hoja (ADR-0044): `top`, altura del renglón
      de su ancla desde el borde de arriba de la hoja, en px. */
  marginNotes?: SheetMarginNote[];
  /** Números de renglón de esta hoja (ADR-0051): `top` y `height` del
      renglón desde el borde de arriba de la hoja, en px. */
  lineNumbers?: SheetLineNumber[];
  /** Hoja en blanco antes de un capítulo que empieza en página impar
      (ADR-0039): sin texto, encabezado ni pie. */
  blank?: boolean;
  /** Capítulo al que pertenece la hoja (ADR-0039, campo `{capítulo}`):
      su número o letra y su título; `null` antes del primero. */
  chapter?: { label: string; title: string; appendix: boolean } | null;
};

/** Una nota al margen tal como la dibuja su hoja. */
export type SheetMarginNote = { id: string; top: number; html: string };
export type SheetLineNumber = { top: number; height: number; n: number };
export type LineNumberMode = "none" | "page" | "continuous";

/** Bloques de texto cuyos renglones se numeran (ADR-0051): párrafos,
    títulos y código, en cualquier contenedor menos tablas, portada y
    pies de figura. */
const NUMBERED_BLOCKS = new Set(["paragraph", "heading", "codeBlock"]);
const UNNUMBERED_CONTAINERS = new Set(["table", "titlePage"]);

/**
 * Números de renglón (ADR-0051). Mide los renglones reales del texto: los
 * rectángulos de cada nodo de texto agrupados por altura (dos rectángulos
 * que se enciman en vertical son el mismo renglón). Un párrafo vacío cuenta
 * como un renglón, como en Word. Solo se miden nodos de texto: los
 * espaciadores de la paginación no cuentan.
 */
function placeLineNumbers(view: EditorView, sheets: SheetBox[], mode: LineNumberMode) {
  for (const s of sheets) s.lineNumbers = [];
  if (mode === "none" || !sheets.length) return;
  const sc = scaleOf(view);
  if (!sc) return;
  const lines: { top: number; bottom: number }[] = [];
  const range = document.createRange();
  view.state.doc.descendants((node, pos) => {
    if (UNNUMBERED_CONTAINERS.has(node.type.name)) return false;
    if (!node.isTextblock) return true;
    if (!NUMBERED_BLOCKS.has(node.type.name)) return false;
    const dom = view.nodeDOM(pos);
    if (!(dom instanceof HTMLElement)) return false;
    const own: { top: number; bottom: number }[] = [];
    const walker = document.createTreeWalker(dom, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (!t.textContent) continue;
      range.selectNodeContents(t);
      for (const r of range.getClientRects()) {
        if (r.height <= 0) continue;
        const top = (r.top - sc.rect.top) / sc.scale;
        const bottom = (r.bottom - sc.rect.top) / sc.scale;
        const same = own.find((l) => top < l.bottom - 1 && bottom > l.top + 1);
        if (same) {
          same.top = Math.min(same.top, top);
          same.bottom = Math.max(same.bottom, bottom);
        } else own.push({ top, bottom });
      }
    }
    if (!own.length) {
      // Vacío: un renglón con el alto de la línea del párrafo.
      const r = dom.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(dom).lineHeight) || r.height;
      const top = (r.top - sc.rect.top) / sc.scale;
      own.push({ top, bottom: top + Math.min(lh, r.height / sc.scale || lh) });
    }
    own.sort((a, b) => a.top - b.top);
    lines.push(...own);
    return false;
  });
  let n = 0;
  let lastPage = -1;
  for (const line of lines) {
    let page = 0;
    sheets.forEach((s, i) => {
      if (s.top <= line.top + EPS) page = i;
    });
    if (mode === "page" && page !== lastPage) n = 0;
    lastPage = page;
    n += 1;
    sheets[page].lineNumbers!.push({
      top: Math.round(line.top - sheets[page].top),
      height: Math.round(line.bottom - line.top),
      n,
    });
  }
}

/**
 * Pone cada nota al margen en la hoja donde cae su ancla, a la altura del
 * renglón (ADR-0044). Se mide en el DOM ya paginado, en las mismas
 * coordenadas que `SheetBox.top` (el editor, sin zoom).
 */
function placeMarginNotes(view: EditorView, sheets: SheetBox[]) {
  for (const s of sheets) s.marginNotes = [];
  const notes = marginNoteList(view.state.doc);
  if (!notes.length || !sheets.length) return;
  const sc = scaleOf(view);
  if (!sc) return;
  for (const n of notes) {
    let y: number;
    try {
      y = (view.coordsAtPos(n.pos, 1).top - sc.rect.top) / sc.scale;
    } catch {
      continue;
    }
    let page = 0;
    sheets.forEach((s, i) => {
      if (s.top <= y + EPS) page = i;
    });
    sheets[page].marginNotes!.push({
      id: n.id,
      top: Math.max(0, Math.round(y - sheets[page].top)),
      html: n.html,
    });
  }
}

/** Una nota al pie tal como la dibuja su hoja. */
export type SheetFootnote = { number: number; html: string };

/** `startsPage`: la unidad pasa a la hoja siguiente (corte real). Falso
    cuando solo se rellena hasta el margen superior de la hoja en la que ya
    está (tras una unidad que sobresale). Al imprimir, solo los cortes
    reales se vuelven saltos de página del papel (print.css). `line`: esta
    unidad es una línea dentro de un párrafo (ver `LayoutUnit::line`); si
    rompe aquí, la decoración es en línea (`Decoration.inline`), no de nodo. */
export type PageBreak = {
  pos: number;
  pad: number;
  startsPage: boolean;
  /** Antes de esta unidad (un capítulo) queda una hoja en blanco
      (ADR-0039): al imprimir hace falta un salto de papel más. */
  blank?: boolean;
  /** Figura flotante (ADR-0040): el relleno va en un espaciador antes. */
  float?: boolean;
  /** Parte interna (desde 1) de un nodo que se parte por dentro, como las
      entradas de un índice (ver `SubBreak`). Ausente: el nodo mismo. */
  sub?: number;
  /** Bloque dentro de un tramo a dos columnas (ADR-0021): en qué columna
      va y cuánto margen lleva (ver `layoutColumns`). Una entrada con solo
      esto (sin relleno) no es un corte. */
  col?: ColumnPlacement;
  line?: LineInfo;
  /** Fila de encabezado a repetir (clon visual) justo antes de esta, si
      rompe aquí (ver `Structure::units::tableHeaderPos`). */
  tableHeaderPos?: number;
  /** El encabezado repetido lleva «Tabla 3.1 (continuación)» arriba
      (ADR-0064). */
  tableContinued?: boolean;
  /** Figura arriba o abajo de la página (ADR-0074): no es un corte; dónde
      se dibuja (px sin zoom desde el borde de arriba de la hoja 1, en
      pantalla y al imprimir, donde las hojas van sin separación). */
  place?: { top: number; print: number };
  /** Hojas de figura en página aparte (ADR-0081) antes de la que empieza
      aquí: al imprimir, un salto de papel más por cada una. */
  figurePages?: number;
  /** Las mismas hojas, pero al final del documento (después del bloque de
      primer nivel en `pos`). */
  trailingFigurePages?: number;
};

/** Aire entre una figura arriba o abajo de la página y el texto (5 mm). */
export const PLACE_GAP_PX = (5 * 96) / 25.4;

/** Alto del renglón «Tabla 3.1 (continuación)» (ADR-0064), en px de la
    hoja: la paginación lo cuenta y el CSS lo usa. */
export const TABLE_CONTINUED_PX = 22;

/**
 * Corte dentro de un nodo átomo que se parte por dentro (ADR-0021): su
 * vista marca cada parte con `data-page-unit` y recibe los cortes en el
 * `spec.subBreaks` de una decoración de nodo; aplica a la parte `index`
 * (contada entre las marcadas, desde 0) las mismas clases y relleno que
 * cualquier unidad (`applySubBreaks`).
 */
export type SubBreak = { index: number; pad: number; startsPage: boolean };

/** Aplica a las partes marcadas de `root` los cortes que le tocan. */
export function applySubBreaks(root: HTMLElement, breaks: readonly SubBreak[]) {
  const parts = root.querySelectorAll<HTMLElement>("[data-page-unit]");
  const byIndex = new Map(breaks.map((b) => [b.index, b]));
  parts.forEach((part, i) => {
    const b = byIndex.get(i);
    part.classList.toggle("page-start", !!b);
    part.classList.toggle("page-start-break", !!b?.startsPage);
    if (b) part.style.setProperty("--page-break-pad", `${b.pad.toFixed(2)}px`);
    else part.style.removeProperty("--page-break-pad");
  });
}

/** Cortes internos que lleva una lista de decoraciones de un nodo. */
export function subBreaksOf(decorations: readonly Decoration[]): SubBreak[] {
  for (const d of decorations) {
    const spec = d.spec as { subBreaks?: SubBreak[] };
    if (spec.subBreaks) return spec.subBreaks;
  }
  return [];
}

/**
 * Lugar de un bloque dentro de un tramo a dos columnas (ADR-0021). Todos
 * miden media columna de ancho y van uno debajo del otro (columna
 * izquierda); los de la columna derecha llevan `right` y el primero de
 * ellos sube con un margen negativo (`marginTop`) hasta la altura del
 * primero de la izquierda. `extra`: margen de más debajo del último bloque
 * de un tramo de hoja, para que lo que sigue quede debajo de la columna
 * más alta.
 */
export type ColumnPlacement = { right: boolean; marginTop: number; extra: number };

/** Metadatos de una unidad que es una línea dentro de un párrafo más largo
    que una línea (M05, partir párrafos). `index`/`count`: posición dentro
    del párrafo — para agrupar, al construir la decoración, todas las
    líneas seguidas que no rompen con la que sí (una decoración por tramo
    que empieza hoja, no una por línea: una franja de una sola línea entre
    dos de texto corrido reflowaba distinto, ver el comentario del módulo).
    `paraEnd`: posición de contenido del final del párrafo, por si esta es
    la última línea con ruptura. La primera línea (`index === 0`) nunca
    decora en línea: si rompe, es una unidad normal (el párrafo entero pasa
    a la hoja siguiente, como un párrafo corto cualquiera). */
export type LineInfo = { paraPos: number; paraEnd: number; index: number; count: number };

/** Margen lateral extra (px, puede ser negativo) del texto de un nodo de
    primer nivel cuya sección tiene otro ancho o margen que el documento. */
export type NodeInset = { pos: number; left: number; right: number; sec: number };

export type LayoutUnit = {
  pos: number;
  /** Borde superior medido (px sin zoom) relativo al borde superior de la hoja 1. */
  top: number;
  /** Alto exterior medido, incluido el relleno de corte actual. */
  height: number;
  /** Relleno de corte aplicado al medir. */
  currentPad: number;
  /** Va justo después de un salto de página manual. */
  forced: boolean;
  /** Sección a la que pertenece (0 si no se indica). */
  sec?: number;
  /** Esta unidad es una línea dentro de un párrafo (M05, partir párrafos
      largos) — ver `LineInfo`. Ausente: unidad normal (nodo completo). */
  line?: LineInfo;
  /** Ver `Structure::units::tableHeaderPos`. */
  tableHeaderPos?: number;
  /** Ver `PageBreak::tableContinued`. */
  tableContinued?: boolean;
  /** Ver `PageBreak::sub`. */
  sub?: number;
  /** Tramo a dos columnas (ADR-0021): posición y alto natural (sin
      relleno de corte) de cada bloque, y el espacio entre bloques. Con
      esto, `height - currentPad` es el alto de los bloques apilados. */
  columns?: {
    childPos: number[];
    heights: number[];
    gap: number;
    /** Bloques que empiezan la columna derecha (tras un salto de columna,
        ADR-0067), por su índice. */
    starts?: number[];
  };
  /** Alto (px sin zoom) del clon del encabezado YA renderizado justo antes
      de esta unidad (si lo hay esta pasada) — no es el relleno de ESTA
      unidad (no tiene relleno propio, ver el comentario de módulo), es
      alto de un HERMANO anterior, así que sí desplaza su propia posición
      medida (a diferencia del propio relleno, que nunca mueve el borde
      superior de la unidad que lo lleva). Se resta de `top` antes de
      decidir el corte de ESTA unidad (único caso que lo necesita) y se
      suma a `removed` igual que `currentPad`, para las unidades
      siguientes. */
  widgetPad?: number;
  /** Notas al pie cuyo número está en esta unidad (ADR-0020), con el alto
      (px sin zoom) que ocupa su texto al pie de la hoja. */
  notes?: (SheetFootnote & { height: number })[];
  /** Va en la misma hoja que la unidad siguiente (ADR-0025): un título
      no se queda solo al pie de una hoja, y un párrafo no deja una línea
      sola al pie (huérfana) ni al principio de la hoja siguiente (viuda). */
  keepWithNext?: boolean;
  /** Empieza un capítulo (ADR-0039: con `chaptersOnRight`, en impar). */
  chapter?: boolean;
  /** Figura flotante (ADR-0040): su corte es un espaciador antes de ella,
      que baja también el texto de al lado. */
  float?: boolean;
  /** Figura arriba o abajo de la página (ADR-0074) o en página aparte
      (ADR-0081): fuera del flujo (va en posición absoluta); `height` es
      su alto. */
  place?: PagePlacement;
};

export type PageLayout = { breaks: PageBreak[]; pageCount: number; sheets: SheetBox[] };

/** Tolerancia de subpíxel. */
const EPS = 0.5;

/**
 * Regla pura de corte. `units` en orden del documento, medidas con los
 * rellenos actuales; `sections[s]` es la geometría de la sección s (la 0,
 * la del documento). Devuelve los rellenos que corresponden y las hojas.
 *
 * Viudas, huérfanas y títulos (ADR-0025): una unidad con `keepWithNext`
 * va en la hoja de la siguiente. Si la siguiente empieza hoja porque no
 * cabe, el corte se adelanta al principio de la cadena de unidades que
 * se mantienen juntas (un título y las dos primeras líneas de su párrafo,
 * por ejemplo) y se vuelve a repartir desde ahí. Nunca se adelanta hasta
 * la primera unidad de una hoja: una cadena que no cabe en una hoja
 * entera se parte donde caiga, como antes.
 */
export function computePageLayout(
  units: LayoutUnit[],
  sections: SheetGeometry[],
  gapPx: number,
  /** Alto de la raya que separa las notas al pie del texto (ADR-0020). */
  footnoteSepPx = 0,
  /** Cada capítulo empieza en página impar (ADR-0039). */
  chaptersOnRight = false,
): PageLayout {
  const early = new Set<number>();
  // Figuras arriba de la página (ADR-0074) que llegan cuando su hoja ya
  // tiene texto: se les reserva el principio de esa hoja y se reparte otra
  // vez desde el principio. Una vez asignada, la hoja no cambia (así no
  // oscila aunque su ancla pase a la siguiente).
  const topAssign = new Map<number, number>();
  const layout = resumableLayout(units, sections, gapPx, footnoteSepPx, chaptersOnRight);
  /** `from`: la primera unidad que cambia; lo de antes se retoma de lo ya
      repartido (ADR-0087). Sin ella, desde el principio. */
  // Viudas y huérfanas: cada corrección retoma solo desde su hoja, así
  // que el tope es alto (antes, 50 repartos enteros: en un libro largo las
  // de las últimas hojas quedaban sin corregir). Solo es de seguridad.
  const run = (from = 0) => layout(early, topAssign, from, units.length);
  let result = run();
  // Cada vuelta adelanta al menos un corte; el tope es de seguridad.
  for (let pass = 0; pass < 50; pass++) {
    if (result.wantTop.length) {
      for (const [i, p] of result.wantTop) topAssign.set(i, p);
      result = run(); // reserva al principio de una hoja: todo de nuevo
      continue;
    }
    const fix: number[] = [];
    for (let k = 1; k < units.length; k++) {
      if (!result.overflowStart[k] || !units[k - 1].keepWithNext) continue;
      if (result.pageOf[k - 1] === result.pageOf[k]) continue;
      // Principio de la cadena, en la hoja anterior.
      let j = k - 1;
      while (
        j > 0 &&
        units[j - 1].keepWithNext &&
        result.pageOf[j - 1] === result.pageOf[k - 1] &&
        !result.firstOnPage[j]
      )
        j -= 1;
      if (!result.firstOnPage[j] && !early.has(j)) fix.push(j);
    }
    if (!fix.length) break;
    // De a uno, el primero: adelantarlo mueve todo lo que sigue, y nada
    // de lo anterior.
    early.add(fix[0]);
    result = run(fix[0]);
  }
  return { breaks: result.breaks, pageCount: result.pageCount, sheets: result.sheets };
}

type LayoutPass = PageLayout & {
  pageOf: number[];
  overflowStart: boolean[];
  firstOnPage: boolean[];
  wantTop: [number, number][];
};

/**
 * Reparto que se puede retomar (ADR-0087). Cada llamada es un reparto
 * con `early` (unidades, por índice, que empiezan hoja si no son ya la
 * primera de la suya) y `topAssign`. Al empezar cada hoja se guarda el
 * estado; con `from`, se retoma desde la última hoja que empezó antes de
 * esa unidad, porque `early` solo cambia lo que pasa desde ella. Corregir
 * viudas y huérfanas repetía el reparto entero hasta 50 veces: en un libro
 * de 300 páginas, más de un segundo tras cada Enter.
 */
function resumableLayout(
  units: LayoutUnit[],
  sections: SheetGeometry[],
  gapPx: number,
  footnoteSepPx: number,
  chaptersOnRight = false,
): (
  early: Set<number>,
  topAssign: ReadonlyMap<number, number>,
  from: number,
  fixes?: number,
) => LayoutPass {
  let early = new Set<number>();
  let pageOf: number[] = [];
  let overflowStart: boolean[] = [];
  let firstOnPage: boolean[] = [];
  let sheets: SheetBox[] = [];
  const box = (sec: number, top: number, heightsBefore: number): SheetBox => {
    const g = sections[sec] ?? sections[0];
    return {
      top,
      heightsBefore,
      heightPx: g.pageHeightPx,
      widthPx: g.pageWidthPx,
      marginPx: g.marginPx,
      sec,
      front: false,
      cover: false,
      footnotes: [],
    };
  };
  const nextTop = (p: number) => sheets[p].top + sheets[p].heightPx + gapPx;
  // Figuras arriba / abajo de la página (ADR-0074): lo que ocupan en cada
  // hoja, y las que esperan hoja (abajo, si en la suya ya no cabían).
  let topReserve: number[] = [];
  let bottomReserve: number[] = [];
  let figures: { index: number; page: number; where: PagePlacement }[] = [];
  let pendingBottom: number[] = [];
  // En página aparte (ADR-0081): esperan el siguiente salto de hoja.
  let pendingPage: number[] = [];
  let wantTop: [number, number][] = [];
  let topAssign: ReadonlyMap<number, number> = new Map();
  const push = (sec: number, figurePage = false) => {
    const prev = sheets[sheets.length - 1];
    sheets.push(
      prev
        ? box(sec, nextTop(sheets.length - 1), prev.heightsBefore + prev.heightPx)
        : box(sec, 0, 0),
    );
    const p = sheets.length - 1;
    if (figurePage) return;
    for (const i of pendingBottom) {
      bottomReserve[p] = (bottomReserve[p] ?? 0) + units[i].height + PLACE_GAP_PX;
      figures.push({ index: i, page: p, where: "bottom" });
    }
    pendingBottom = [];
  };
  /** Una hoja por cada figura en página aparte que espera, antes de la
      hoja a la que pasa el texto. */
  const flushPage = (sec: number): number => {
    const count = pendingPage.length;
    for (const index of pendingPage) {
      push(sec, true);
      figures.push({ index, page: sheets.length - 1, where: "page" });
      pageOf[index] = sheets.length - 1;
    }
    pendingPage = [];
    return count;
  };
  const contentTop = (p: number) => sheets[p].top + sheets[p].marginPx + (topReserve[p] ?? 0);
  // Alto de notas al pie ya asignado a cada hoja: se le resta al área de
  // texto (con la raya), más el de la unidad que se está colocando.
  let noteHeight: number[] = [];
  const contentBottom = (p: number, extraNotes = 0) => {
    const notes = (noteHeight[p] ?? 0) + extraNotes;
    return (
      sheets[p].top +
      sheets[p].heightPx -
      sheets[p].marginPx -
      (notes > 0 ? notes + footnoteSepPx : 0) -
      (bottomReserve[p] ?? 0)
    );
  };

  let breaks: PageBreak[] = [];
  let removed = 0; // rellenos actuales por encima (se descuentan)
  let added = 0; // rellenos nuevos por encima
  let lastBottom = 0;
  let page = 0;
  let placed = 0; // unidades ya colocadas en la hoja actual
  // Alto de cada unidad ya procesada, por posición: para una fila que
  // empieza hoja y repite encabezado, el widget insertado antes agrega su
  // relleno MÁS el alto natural de la fila de encabezado (ya medida, va
  // antes en el documento) — no solo el relleno, a diferencia de toda
  // otra unidad (ver `widgetPad` más abajo). Solo depende de las unidades:
  // vale entre repartos.
  const heightByPos = new Map<number, number>();

  /** Estado justo antes de la unidad `index`, la primera que se procesa
      en una hoja nueva. Las hojas anteriores ya no cambian: se comparten;
      de la actual en adelante, copias. */
  type Snapshot = {
    index: number;
    page: number;
    placed: number;
    removed: number;
    added: number;
    lastBottom: number;
    /** `pageOf` de las figuras en página aparte que esperan hoja: lo único
        anterior a `index` que cambia después (`flushPage`). */
    pendingPageOf: number[];
    sheetTail: SheetBox[];
    topReserve: number[];
    bottomReserve: number[];
    noteHeight: number[];
    pendingBottom: number[];
    pendingPage: number[];
    figures: number;
    wantTop: number;
    breaks: number;
  };
  const copySheet = (b: SheetBox): SheetBox => ({ ...b, footnotes: b.footnotes.slice() });
  let snaps: Snapshot[] = [];
  let assigned = -1; // tamaño de `topAssign` con el que se guardaron
  const take = (index: number): Snapshot => ({
    index,
    page,
    placed,
    removed,
    added,
    lastBottom,
    pendingPageOf: pendingPage.map((i) => pageOf[i]),
    sheetTail: sheets.slice(page).map(copySheet),
    topReserve: topReserve.slice(),
    bottomReserve: bottomReserve.slice(),
    noteHeight: noteHeight.slice(),
    pendingBottom: pendingBottom.slice(),
    pendingPage: pendingPage.slice(),
    figures: figures.length,
    wantTop: wantTop.length,
    breaks: breaks.length,
  });
  const restore = (sn: Snapshot) => {
    page = sn.page;
    placed = sn.placed;
    removed = sn.removed;
    added = sn.added;
    lastBottom = sn.lastBottom;
    // Lo de antes de `index` no cambia: se recorta lo demás.
    pageOf.length = sn.index;
    overflowStart.length = sn.index;
    firstOnPage.length = sn.index;
    sn.pendingPage.forEach((i, j) => (pageOf[i] = sn.pendingPageOf[j]));
    sheets = sheets.slice(0, sn.page).concat(sn.sheetTail.map(copySheet));
    topReserve = sn.topReserve.slice();
    bottomReserve = sn.bottomReserve.slice();
    noteHeight = sn.noteHeight.slice();
    pendingBottom = sn.pendingBottom.slice();
    pendingPage = sn.pendingPage.slice();
    figures = figures.slice(0, sn.figures);
    wantTop = wantTop.slice(0, sn.wantTop);
    breaks = breaks.slice(0, sn.breaks);
  };
  const fresh = () => {
    pageOf = [];
    overflowStart = [];
    firstOnPage = [];
    sheets = [];
    topReserve = [];
    bottomReserve = [];
    figures = [];
    pendingBottom = [];
    pendingPage = [];
    wantTop = [];
    noteHeight = [];
    breaks = [];
    removed = 0;
    added = 0;
    lastBottom = 0;
    page = 0;
    placed = 0;
    for (const [i, p] of topAssign) {
      topReserve[p] = (topReserve[p] ?? 0) + units[i].height + PLACE_GAP_PX;
      figures.push({ index: i, page: p, where: "top" });
    }
    push(0);
  };

  return (earlyNow, topAssignNow, from, fixes = 0) => {
    early = earlyNow;
    topAssign = topAssignNow;
    let start = 0;
    let snapPage = -1;
    let resumed = false;
    /** Retoma desde la última hoja que empezó en o antes de `at` (con las
        mismas figuras arriba de la página; si cambiaron, todo de nuevo). */
    const resume = (at: number) => {
      let k = -1;
      if (at > 0 && assigned === topAssign.size) {
        for (let i = snaps.length - 1; i >= 0; i--)
          if (snaps[i].index <= at) {
            k = i;
            break;
          }
      }
      resumed = k >= 0;
      if (resumed) {
        snaps = snaps.slice(0, k + 1);
        restore(snaps[k]);
        start = snaps[k].index;
        snapPage = page;
      } else {
        snaps = [];
        assigned = topAssign.size;
        fresh();
        start = 0;
        snapPage = -1;
      }
    };
    resume(from);

    for (let index = start; index <= units.length; index++) {
      // Viudas y huérfanas (ADR-0025) en el momento: si la unidad anterior
      // empezó hoja por no caber y su cadena (`keepWithNext`) quedó partida,
      // el principio de la cadena empieza hoja y se retoma desde la hoja
      // donde estaba. Antes se repartía hasta el final del libro y se
      // buscaba la primera, de a una (hasta 50 repartos enteros por
      // pasada). `fixes`: cuántas se corrigen así; con figuras que piden
      // otra vuelta (`wantTop`), las corrige `computePageLayout` después.
      const prev = index - 1;
      if (
        fixes > 0 &&
        !wantTop.length &&
        index !== start &&
        prev >= 1 &&
        overflowStart[prev] &&
        units[prev - 1].keepWithNext &&
        pageOf[prev - 1] !== pageOf[prev]
      ) {
        let j = prev - 1;
        while (
          j > 0 &&
          units[j - 1].keepWithNext &&
          pageOf[j - 1] === pageOf[prev - 1] &&
          !firstOnPage[j]
        )
          j -= 1;
        if (!firstOnPage[j] && !early.has(j)) {
          early.add(j);
          fixes -= 1;
          resume(j);
          index = start - 1;
          continue;
        }
      }
      if (index === units.length) break;
      const u = units[index];
      if (page !== snapPage) {
        if (index !== start || !resumed) snaps.push(take(index));
        snapPage = page;
      }
      if (u.place) {
        // Fuera del flujo: no mueve nada; reserva su lugar en una hoja.
        pageOf[index] = page;
        firstOnPage[index] = false;
        if (u.place === "page") {
          pendingPage.push(index);
          continue;
        }
        const need = u.height + PLACE_GAP_PX;
        if (u.place === "top") {
          if (topAssign.has(index)) continue;
          if (placed === 0) {
            // La hoja sigue vacía: su principio está libre.
            topReserve[page] = (topReserve[page] ?? 0) + need;
            figures.push({ index, page, where: "top" });
          } else wantTop.push([index, page]);
          continue;
        }
        const used = Math.max(lastBottom, contentTop(page));
        if (placed === 0 || used + need <= contentBottom(page) + EPS) {
          bottomReserve[page] = (bottomReserve[page] ?? 0) + need;
          figures.push({ index, page, where: "bottom" });
        } else pendingBottom.push(index);
        continue;
      }
      const sec = u.sec ?? 0;
      const widgetPad = u.widgetPad ?? 0;
      const top = u.top - removed + added - widgetPad;
      const height = u.height - u.currentPad;
      const notesHere = (u.notes ?? []).reduce((sum, n) => sum + n.height, 0);
      heightByPos.set(u.pos, height);
      removed += u.currentPad + widgetPad;
      // Hoja en la que cae la unidad (las que sobresalen ocupan hojas de su
      // misma sección).
      while (top + EPS >= nextTop(page)) {
        if (page === sheets.length - 1) push(sheets[page].sec);
        page += 1;
        placed = 0;
      }
      let pad = 0;
      let startsPage = false;
      let blank = false;
      let figurePages = 0;
      // Una hoja de figura solo antes de un bloque (no a media tabla ni a
      // medio párrafo partido): al imprimir es un salto de papel antes de él.
      const canFlush = !(u.line && u.line.index > 0) && u.tableHeaderPos === undefined && !u.sub;
      if (sec !== sheets[page].sec) {
        // Página conceptual nueva: siempre en hoja nueva con su formato,
        // salvo que la hoja actual siga vacía (p. ej. el documento empieza
        // con la marca): entonces esa hoja toma el formato.
        if (placed === 0 && page === sheets.length - 1) {
          sheets[page] = box(sec, sheets[page].top, sheets[page].heightsBefore);
        } else {
          figurePages = flushPage(sheets[page].sec);
          push(sec);
          page = sheets.length - 1;
          startsPage = true;
        }
        // Capítulo en página impar (ADR-0039): la hoja de índice impar es
        // una página par y el capítulo pasa a la siguiente. Si la hoja era
        // nueva, queda en blanco (en papel, un salto más). Si se
        // reaprovechó, ya tiene en papel lo que sobresale de la anterior:
        // no es blanca ni hace falta otro salto. (Un salto de página antes
        // del capítulo no la reaprovecha: el cambio de sección abre hoja.)
        if (chaptersOnRight && u.chapter && page % 2 === 1) {
          if (startsPage) {
            sheets[page].blank = true;
            blank = true;
          }
          push(sec);
          page = sheets.length - 1;
          startsPage = true;
        }
        // Un relleno negativo no existe: si la hoja reconvertida tiene menos
        // margen, el texto queda un poco más abajo (como mucho la diferencia).
        pad = Math.max(0, contentTop(page) - top);
      } else if (top < contentTop(page) - EPS) {
        // Cayó en el margen superior (tras una unidad que sobresale).
        pad = contentTop(page) - top;
      } else if (top > contentTop(page) + EPS) {
        // Un tramo a dos columnas se parte entre sus bloques: basta con que
        // quepa el primero para empezar en esta hoja.
        const bottom = top + (u.columns ? (u.columns.heights[0] ?? 0) : height);
        // Con sus notas al pie: si el renglón y sus notas no caben en esta
        // hoja, pasan juntos a la siguiente.
        const overflows = bottom > contentBottom(page, notesHere) + EPS;
        const inBottomArea = top > contentBottom(page, notesHere) - EPS;
        const keep = early.has(index) && placed > 0;
        if (u.forced || inBottomArea || (overflows && placed > 0) || keep) {
          if (canFlush) figurePages = flushPage(sheets[page].sec);
          push(sheets[page].sec);
          page = sheets.length - 1;
          pad = contentTop(page) - top;
          startsPage = true;
          overflowStart[index] = !u.forced && !keep;
        }
      }
      firstOnPage[index] = startsPage || placed === 0;
      if (pad > EPS || startsPage) {
        breaks.push({
          pos: u.pos,
          pad,
          startsPage,
          ...(blank ? { blank: true } : {}),
          ...(figurePages ? { figurePages } : {}),
          ...(u.float ? { float: true } : {}),
          line: u.line,
          tableHeaderPos: u.tableHeaderPos,
          ...(u.tableContinued ? { tableContinued: true } : {}),
          sub: u.sub,
        });
        const insertsHeaderWidget = startsPage && u.tableHeaderPos !== undefined;
        added += insertsHeaderWidget
          ? pad +
            (heightByPos.get(u.tableHeaderPos!) ?? 0) +
            (u.tableContinued ? TABLE_CONTINUED_PX : 0)
          : pad;
      }
      if (u.columns) {
        const total = layoutColumns(
          u.columns,
          top + pad,
          () => {
            push(sheets[page].sec);
            page = sheets.length - 1;
            return contentTop(page);
          },
          (first) => contentBottom(page, first ? notesHere : 0),
          breaks,
        );
        added += total - height;
        lastBottom = top + pad + total;
        placed += 1;
        pageOf[index] = page;
        if (u.notes?.length) {
          noteHeight[page] = (noteHeight[page] ?? 0) + notesHere;
          sheets[page].footnotes.push(...u.notes.map(({ number, html }) => ({ number, html })));
        }
        continue;
      }
      lastBottom = top + pad + height;
      placed += 1;
      pageOf[index] = page;
      if (u.notes?.length) {
        noteHeight[page] = (noteHeight[page] ?? 0) + notesHere;
        sheets[page].footnotes.push(...u.notes.map(({ number, html }) => ({ number, html })));
      }
    }
    // Lo que sobresale de la última hoja ocupa hojas de su misma sección.
    for (
      let last = sheets.length - 1;
      lastBottom + sheets[last].marginPx - EPS >= nextTop(last);
      last++
    )
      push(sheets[last].sec);
    // Una figura de abajo que no cupo en la última hoja: una hoja más.
    if (pendingBottom.length) push(sheets[sheets.length - 1].sec);
    // Las de página aparte que quedan: una hoja cada una, al final.
    const trailing = flushPage(sheets[sheets.length - 1].sec);
    if (trailing && units.length) {
      // `pos`: una unidad cualquiera que existe (el corte sigue a su nodo);
      // los saltos van al final del documento.
      const pos = units[units.length - 1].pos;
      breaks.push({ pos, pad: 0, startsPage: false, trailingFigurePages: trailing });
    }
    // Dónde va cada figura arriba / abajo de su hoja, en el orden del
    // documento: las de arriba desde el margen, las de abajo hasta las notas.
    const printTops: number[] = [];
    sheets.forEach((s, i) => {
      printTops[i] = i === 0 ? 0 : printTops[i - 1] + Math.ceil(sheets[i - 1].heightPx);
    });
    const nextAt = new Map<string, number>();
    for (const f of [...figures].sort((a, z) => a.index - z.index)) {
      const s = sheets[f.page];
      if (!s) continue;
      const key = `${f.page}:${f.where}`;
      let y = nextAt.get(key);
      if (f.where === "page") {
        // Sola en su hoja, centrada en el área de texto (`[p]` de LaTeX).
        const free = s.heightPx - 2 * s.marginPx - units[f.index].height;
        y = s.top + s.marginPx + Math.max(0, free / 2);
      } else if (y === undefined) {
        if (f.where === "top") y = s.top + s.marginPx;
        else {
          const notes = noteHeight[f.page] ?? 0;
          y =
            s.top +
            s.heightPx -
            s.marginPx -
            (notes > 0 ? notes + footnoteSepPx : 0) -
            (bottomReserve[f.page] ?? 0) +
            PLACE_GAP_PX;
        }
      }
      nextAt.set(key, y + units[f.index].height + PLACE_GAP_PX);
      breaks.push({
        pos: units[f.index].pos,
        pad: 0,
        startsPage: false,
        place: { top: y, print: printTops[f.page] + (y - s.top) },
      });
    }
    return {
      breaks,
      pageCount: sheets.length,
      sheets,
      pageOf,
      overflowStart,
      firstOnPage,
      wantTop,
    };
  };
}

/**
 * Reparte un tramo a dos columnas (ADR-0021) desde `y`: en cada hoja, la
 * mayor cantidad de bloques que quepan en dos columnas parejas (la
 * izquierda igual o más alta); lo que no cabe sigue en la hoja siguiente
 * (`nextPage` la crea y devuelve dónde empieza el texto). Un bloque no se
 * parte. Escribe en `breaks` el lugar de cada bloque y los cortes; devuelve
 * el alto total del tramo, cortes incluidos.
 */
function layoutColumns(
  c: NonNullable<LayoutUnit["columns"]>,
  y: number,
  nextPage: () => number,
  bottomOf: (first: boolean) => number,
  breaks: PageBreak[],
): number {
  const n = c.heights.length;
  const outer = c.heights.map((h) => h + c.gap);
  const sum = (a: number, b: number) => outer.slice(a, b).reduce((acc, h) => acc + h, 0);
  // División pareja de los bloques [a, b): dónde empieza la derecha (b si
  // va todo a la izquierda) y el alto de la columna más alta.
  // Salto de columna (ADR-0067): el bloque que sigue a uno empieza la
  // columna derecha. Con dos en un tramo, el segundo empieza hoja.
  const starts = c.starts ?? [];
  const balance = (a: number, b: number) => {
    const forced = starts.filter((s) => s > a && s < b);
    if (forced.length > 1) return { m: b, h: Infinity };
    if (forced.length === 1) {
      const m = forced[0];
      return { m, h: Math.max(sum(a, m), sum(m, b)) };
    }
    let best = { m: b, h: sum(a, b) };
    for (let m = b - 1; m > a; m--) {
      const left = sum(a, m);
      const right = sum(m, b);
      if (left + EPS < right) break;
      const h = Math.max(left, right);
      if (h < best.h - EPS) best = { m, h };
    }
    return best;
  };
  const place: { pad: number; startsPage: boolean; col: ColumnPlacement }[] = c.heights.map(() => ({
    pad: 0,
    startsPage: false,
    col: { right: false, marginTop: 0, extra: 0 },
  }));
  let total = 0;
  let i = 0;
  let first = true;
  while (i < n) {
    const avail = bottomOf(first) - y;
    let k = i + 1;
    while (k < n && balance(i, k + 1).h <= avail + EPS) k++;
    const { m, h } = balance(i, k);
    for (let j = m; j < k; j++) place[j].col.right = true;
    if (m < k) place[m].col.marginTop = -sum(i, m);
    place[k - 1].col.extra = h - (m < k ? sum(m, k) : sum(i, m));
    y += h;
    total += h;
    i = k;
    first = false;
    if (i < n) {
      const pad = nextPage() - y;
      place[i].pad = pad;
      place[i].startsPage = true;
      y += pad;
      total += pad;
    }
  }
  place.forEach((p, j) => breaks.push({ pos: c.childPos[j], ...p }));
  return total;
}

function sameBreaks(a: PageBreak[], b: PageBreak[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (x, i) =>
        x.pos === b[i].pos &&
        x.sub === b[i].sub &&
        JSON.stringify(x.col) === JSON.stringify(b[i].col) &&
        x.startsPage === b[i].startsPage &&
        (x.figurePages ?? 0) === (b[i].figurePages ?? 0) &&
        (x.trailingFigurePages ?? 0) === (b[i].trailingFigurePages ?? 0) &&
        !!x.blank === !!b[i].blank &&
        !!x.float === !!b[i].float &&
        Math.abs(x.pad - b[i].pad) < EPS &&
        Math.abs((x.place?.top ?? 0) - (b[i].place?.top ?? 0)) < EPS &&
        Math.abs((x.place?.print ?? 0) - (b[i].place?.print ?? 0)) < EPS,
    )
  );
}

function sameInsets(a: NodeInset[], b: NodeInset[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (x, i) =>
        x.pos === b[i].pos &&
        x.sec === b[i].sec &&
        Math.abs(x.left - b[i].left) < EPS &&
        Math.abs(x.right - b[i].right) < EPS,
    )
  );
}

type PaginationState = { breaks: PageBreak[]; insets: NodeInset[]; decorations: DecorationSet };

export const paginationKey = new PluginKey<PaginationState>("pagination");

function buildDecorations(doc: PMNode, breaks: PageBreak[], insets: NodeInset[]): DecorationSet {
  const byPos = new Map<number, { cls: string[]; style: string[] }>();
  const at = (pos: number) => {
    let e = byPos.get(pos);
    if (!e) byPos.set(pos, (e = { cls: [], style: [] }));
    return e;
  };
  // Líneas dentro de un párrafo que rompen, agrupadas por párrafo y en
  // orden: la decoración de cada una llega hasta la SIGUIENTE que rompe en
  // el mismo párrafo (o el final del párrafo si es la última) — nunca solo
  // hasta la línea inmediatamente siguiente (ver el comentario del
  // módulo: una franja de una sola línea entre dos de texto corrido
  // reflowaba distinto; agrupando todo el tramo hasta la siguiente
  // ruptura en una sola decoración, el patrón vuelve a ser "texto, luego
  // un solo bloque", que sí es estable).
  const inlineDecos: Decoration[] = [];
  const byParagraph = new Map<number, PageBreak[]>();
  for (const b of breaks) {
    if (!b.line || b.line.index === 0) continue;
    const arr = byParagraph.get(b.line.paraPos) ?? [];
    arr.push(b);
    byParagraph.set(b.line.paraPos, arr);
  }
  for (const group of byParagraph.values()) {
    group.sort((a, z) => (a.line?.index ?? 0) - (z.line?.index ?? 0));
    group.forEach((b, j) => {
      const endPos = group[j + 1]?.pos ?? b.line!.paraEnd;
      inlineDecos.push(
        Decoration.inline(b.pos, endPos, {
          class: b.startsPage ? "page-start-line page-start-line-break" : "page-start-line",
          style: `--page-break-pad: ${b.pad.toFixed(2)}px`,
        }),
      );
    });
  }
  // Encabezado de tabla repetido (M05, continuación): un clon visual de la
  // fila de encabezado, insertado como widget justo antes de la primera
  // fila de la tabla en la hoja nueva. No es contenido real del documento
  // (ProseMirror marca un widget como no editable) — se reconstruye en
  // cada medición a partir del DOM real de la fila de encabezado, así que
  // si esa fila cambia (texto, columnas), el clon la sigue.
  //
  // El relleno de corte (`--page-break-pad`) y las clases `page-start` /
  // `page-start-break` van en el CLON, no en la fila real que sigue: una
  // fila (`<tr>`) ignora su propio relleno (ver el comentario de módulo),
  // así que lo que de verdad baja el contenido hasta la hoja siguiente es
  // el relleno aplicado a las celdas del elemento que esté PRIMERO en el
  // flujo — y eso es ahora el clon, no la fila real (que ya no necesita
  // relleno propio: queda justo debajo del clon, a su alto natural). Al
  // imprimir, `break-before: page` también debe caer ahí (print.css): el
  // salto de papel tiene que ocurrir ANTES del encabezado repetido, no
  // entre el encabezado y su primera fila.
  const tableHeaderDecos: Decoration[] = [];
  const subByPos = new Map<number, SubBreak[]>();
  for (const b of breaks) {
    if (b.sub) {
      const arr = subByPos.get(b.pos) ?? [];
      arr.push({ index: b.sub, pad: b.pad, startsPage: b.startsPage });
      subByPos.set(b.pos, arr);
      continue;
    }
    // Las de línea ya se decoraron arriba, agrupadas; la primera línea de
    // un párrafo (sin `line`, o índice 0) es una unidad normal: el párrafo
    // entero pasa a la hoja siguiente, igual que un párrafo corto.
    if (b.line && b.line.index > 0) continue;
    // Hojas de figura en página aparte (ADR-0081): al imprimir, un salto
    // de papel por cada una (como la hoja en blanco de un capítulo).
    const sheetWidgets = (pos: number, count: number, side: number, key: string) => {
      for (let n = 0; n < count; n++) {
        tableHeaderDecos.push(
          Decoration.widget(
            pos,
            () => {
              const el = document.createElement("div");
              el.className = "page-blank-sheet page-figure-sheet";
              el.setAttribute("aria-hidden", "true");
              return el;
            },
            { side, key: `${key}-${pos}-${n}` },
          ),
        );
      }
    };
    if (b.trailingFigurePages) {
      sheetWidgets(doc.content.size, b.trailingFigurePages, 1, "page-fig-end");
      continue;
    }
    if (b.figurePages) sheetWidgets(b.pos, b.figurePages, -2, "page-fig");
    if (b.place) {
      // Figura arriba o abajo de la página (ADR-0074): su lugar en la hoja.
      at(b.pos).style.push(
        `--page-place-top: ${b.place.top.toFixed(2)}px`,
        `--page-place-print-top: ${b.place.print.toFixed(2)}px`,
      );
      continue;
    }
    if (b.col) {
      const e = at(b.pos);
      if (b.col.right) e.cls.push("col-right");
      e.style.push(
        `--col-mt: ${b.col.marginTop.toFixed(2)}px`,
        `--col-extra: ${b.col.extra.toFixed(2)}px`,
      );
      if (b.pad <= EPS && !b.startsPage) continue;
    }
    if (b.blank) {
      // Hoja en blanco antes del capítulo (ADR-0039): en pantalla no ocupa
      // nada (el relleno del capítulo ya la incluye); al imprimir es un
      // salto de papel más (print.css).
      tableHeaderDecos.push(
        Decoration.widget(
          b.pos,
          () => {
            const el = document.createElement("div");
            el.className = "page-blank-sheet";
            el.setAttribute("aria-hidden", "true");
            return el;
          },
          { side: -1, key: `page-blank-${b.pos}` },
        ),
      );
    }
    if (b.float) {
      // Figura con el texto alrededor (ADR-0040): un relleno dentro de la
      // figura flotante no bajaría el texto de al lado. Un espaciador en
      // el flujo, justo antes, baja la figura y el texto juntos: los dos
      // pasan a la hoja siguiente, como cualquier bloque que no cabe.
      const pad = b.pad;
      const breaks = b.startsPage;
      tableHeaderDecos.push(
        Decoration.widget(
          b.pos,
          () => {
            const el = document.createElement("div");
            el.className = breaks ? "page-float-spacer page-float-break" : "page-float-spacer";
            el.style.height = `${pad.toFixed(2)}px`;
            el.setAttribute("aria-hidden", "true");
            return el;
          },
          { side: -1, key: `page-float-${b.pos}-${pad.toFixed(2)}-${breaks}` },
        ),
      );
      continue;
    }
    const isTableContinuation = b.startsPage && b.tableHeaderPos !== undefined;
    if (!isTableContinuation) {
      const e = at(b.pos);
      e.cls.push(b.startsPage ? "page-start page-start-break" : "page-start");
      e.style.push(`--page-break-pad: ${b.pad.toFixed(2)}px`);
      continue;
    }
    const headerPos = b.tableHeaderPos!;
    const pad = b.pad;
    const continued = !!b.tableContinued;
    tableHeaderDecos.push(
      Decoration.widget(
        b.pos,
        (view) => {
          const headerRow = view.nodeDOM(headerPos);
          const row = document.createElement("tr");
          row.className = "page-table-header-repeat page-start page-start-break";
          // «Tabla 3.1 (continuación)» (ADR-0064): arriba del encabezado,
          // en un alto que la paginación ya contó.
          const extra = continued ? TABLE_CONTINUED_PX : 0;
          row.style.setProperty("--page-break-pad", `${(pad + extra).toFixed(2)}px`);
          row.style.setProperty("--continued-top", `${pad.toFixed(2)}px`);
          if (headerRow instanceof HTMLElement && headerRow.tagName === "TR") {
            for (const cell of Array.from(headerRow.children)) {
              row.appendChild(cell.cloneNode(true));
            }
          }
          const first = row.firstElementChild as HTMLElement | null;
          const table = headerRow instanceof HTMLElement ? headerRow.closest("table") : null;
          const wrapper = table?.closest(".tableWrapper") as HTMLElement | null;
          const label = wrapper
            ? getComputedStyle(wrapper)
                .getPropertyValue("--number-label")
                .trim()
                .replace(/^"|"$/g, "")
                .replace(/\.\s*$/, "")
            : "";
          if (continued && first && label) {
            first.dataset.continued = `${label} (${m.numbering.continued})`;
            row.style.setProperty("--continued-width", `${table!.offsetWidth}px`);
          }
          return row;
        },
        { side: -1, key: `table-header-repeat-${headerPos}-${b.pos}-${continued}` },
      ),
    );
  }
  for (const i of insets) {
    const e = at(i.pos);
    e.cls.push("page-section");
    // `page`: página con nombre de CSS para imprimir cada sección en su
    // papel (printPage.ts escribe las reglas @page correspondientes).
    e.style.push(
      `--section-inset-left: ${i.left.toFixed(2)}px`,
      `--section-inset-right: ${i.right.toFixed(2)}px`,
      `page: ink-sec-${i.sec}`,
    );
  }
  const decos: Decoration[] = [...inlineDecos, ...tableHeaderDecos];
  for (const [pos, e] of byPos) {
    const node = doc.nodeAt(pos);
    if (!node) continue;
    const subBreaks = subByPos.get(pos);
    subByPos.delete(pos);
    decos.push(
      Decoration.node(
        pos,
        pos + node.nodeSize,
        { class: e.cls.join(" "), style: e.style.join("; ") },
        subBreaks ? { subBreaks } : undefined,
      ),
    );
  }
  for (const [pos, subBreaks] of subByPos) {
    const node = doc.nodeAt(pos);
    if (node) decos.push(Decoration.node(pos, pos + node.nodeSize, {}, { subBreaks }));
  }
  return DecorationSet.create(doc, decos);
}

type Structure = {
  /** Unidades de corte: bloques de primer nivel; en listas, sus elementos.
      `paragraph`: es un párrafo de primer nivel — candidato a partirse por
      líneas si no cabe entero (M05); las unidades de lista/tabla no (fuera
      de esta porción). */
  units: {
    pos: number;
    forced: boolean;
    sec: number;
    paragraph: boolean;
    /** Esta unidad es una fila de tabla DESPUÉS de la de encabezado (si la
        tabla tiene una, M05 continuación): posición de esa fila de
        encabezado, para repetirla cuando esta fila empiece hoja. */
    tableHeaderPos?: number;
    /** Ver `PageBreak::tableContinued`: la tabla está numerada. */
    tableContinued?: boolean;
    /** Esta unidad es el comienzo de una caja (ADR-0018): su alto es el
        del encabezado más el primer bloque (o problema), no el de la
        caja entera, cuyo resto son unidades propias. */
    boxHead?: boolean;
    /** Nodo átomo que se parte por dentro (ver `SubBreak`): un índice. */
    inner?: boolean;
    /** Tramo a dos columnas (ADR-0021). */
    columns?: boolean;
    /** Un título: va en la hoja de lo que sigue (ADR-0025). */
    keepNext?: boolean;
    /** La marca de un capítulo (ADR-0039). */
    chapter?: boolean;
    /** Figura con el texto alrededor (ADR-0040). */
    float?: boolean;
    /** Figura arriba / abajo de la página o en página aparte. */
    place?: PagePlacement;
  }[];
  /** Índice del capítulo de cada sección (en orden del documento), o
      `null` antes del primero (ADR-0039). */
  chapterOfSec: (number | null)[];
  /** Nodos de primer nivel con su sección. */
  blocks: { pos: number; sec: number }[];
  /** Formato propio de cada sección; la 0 (implícita) no fija nada. */
  sections: (PageFormatOverrides | null)[];
  /** Sección donde empieza el primer capítulo (null: sin capítulos). */
  firstChapterSec: number | null;
  /** El documento empieza con su portada (ADR-0024). */
  cover: boolean;
};

/** Átomos que se parten por dentro (ADR-0021). */
const INNER_UNIT_NODES = new Set(["documentIndex", "chapterNotes", "answerList"]);

function collectStructure(state: EditorState): Structure {
  const units: Structure["units"] = [];
  const blocks: Structure["blocks"] = [];
  const sections: Structure["sections"] = [null];
  const chapterOfSec: Structure["chapterOfSec"] = [null];
  let chapterIndex = -1;
  let firstChapterSec: number | null = null;
  let forceNext = false;
  state.doc.forEach((node, offset) => {
    if (node.type.name === "pageStart") {
      sections.push({
        pageSize: node.attrs.pageSize ?? null,
        margins: node.attrs.margins ?? null,
        orientation: node.attrs.orientation ?? null,
      });
      chapterOfSec.push(chapterIndex < 0 ? null : chapterIndex);
      forceNext = false;
    } else if (node.type.name === "chapterStart") {
      chapterIndex += 1;
      chapterOfSec.push(chapterIndex);
      // Un capítulo también empieza hoja nueva (ADR-0008); hereda el
      // formato del documento salvo que una marca de página lo cambie.
      sections.push({ pageSize: null, margins: null, orientation: null });
      firstChapterSec ??= sections.length - 1;
      forceNext = false;
    }
    const sec = sections.length - 1;
    blocks.push({ pos: offset, sec });
    if (node.type.name === "bulletList" || node.type.name === "orderedList") {
      node.forEach((_item, itemOffset) => {
        units.push({ pos: offset + 1 + itemOffset, forced: forceNext, sec, paragraph: false });
        forceNext = false;
      });
      return;
    }
    // Caja de Ejemplo o Problemas (ADR-0018): cada bloque de adentro es su
    // propia unidad (y cada problema de una lista), para que una caja
    // larga siga en la hoja siguiente en vez de saltar entera. La primera
    // unidad es la caja misma: su encabezado no se separa de lo primero.
    if (node.type.name === "textbookBox") {
      node.forEach((child, childOffset) => {
        const pos = offset + 1 + childOffset;
        const isList = child.type.name === "bulletList" || child.type.name === "orderedList";
        if (childOffset === 0) {
          units.push({ pos: offset, forced: forceNext, sec, paragraph: false, boxHead: true });
          forceNext = false;
          if (!isList) return;
          child.forEach((_item, itemOffset) => {
            if (itemOffset > 0)
              units.push({ pos: pos + 1 + itemOffset, forced: false, sec, paragraph: false });
          });
          return;
        }
        if (isList) {
          child.forEach((_item, itemOffset) => {
            units.push({ pos: pos + 1 + itemOffset, forced: false, sec, paragraph: false });
          });
          return;
        }
        units.push({
          pos,
          forced: false,
          sec,
          paragraph: child.type.name === "paragraph",
          // Títulos, y párrafos con «Conservar con el siguiente» (ADR-0057).
          keepNext: child.type.name === "heading" || child.attrs.inkKeepNext === true || undefined,
        });
      });
      return;
    }
    if (node.type.name === "table") {
      // Cada fila es su propia unidad (como cada elemento de una lista):
      // una tabla que no cabe entera se parte entre dos de sus filas, en
      // vez de pasar entera a la hoja siguiente. El relleno de corte va a
      // las celdas de la fila (ver el comentario de módulo): el `<tr>`
      // decorado es solo dónde vive, no dónde se ve.
      const firstRow = node.firstChild;
      const hasHeaderRow = firstRow?.firstChild?.type.name === "tableHeader";
      const headerPos = hasHeaderRow ? offset + 1 : undefined;
      // Numerada (con pie, ADR-0017): su continuación lo dice (ADR-0064).
      const numbered = !!node.attrs.id && !!String(node.attrs.caption ?? "").trim();
      node.forEach((_row, rowOffset) => {
        units.push({
          pos: offset + 1 + rowOffset,
          forced: forceNext,
          sec,
          paragraph: false,
          tableHeaderPos: rowOffset > 0 ? headerPos : undefined,
          ...(rowOffset > 0 && headerPos !== undefined && numbered ? { tableContinued: true } : {}),
        });
        forceNext = false;
      });
      return;
    }
    const place = pagePlacement(node);
    if (place) {
      // Fuera del flujo (ADR-0074): no toma el salto pendiente.
      units.push({ pos: offset, forced: false, sec, paragraph: false, place });
      return;
    }
    units.push({
      pos: offset,
      forced: forceNext,
      sec,
      paragraph: node.type.name === "paragraph",
      inner: INNER_UNIT_NODES.has(node.type.name) || undefined,
      columns: node.type.name === "columns" || undefined,
      keepNext: node.type.name === "heading" || node.attrs.inkKeepNext === true || undefined,
      chapter: node.type.name === "chapterStart" || undefined,
      float: isFloatingFigure(node) || undefined,
    });
    // Después de un salto, o de la portada (sola en su hoja, ADR-0024),
    // lo que sigue empieza hoja.
    forceNext = node.type.name === "pageBreak" || node.type.name === "titlePage";
  });
  return {
    units,
    blocks,
    sections,
    chapterOfSec,
    firstChapterSec,
    cover: state.doc.firstChild?.type.name === "titlePage",
  };
}

/** Márgenes laterales extra de los nodos de secciones con otro ancho o
    margen. Las hojas se alinean a la izquierda, así que no dependen del
    ancho total. */
function computeInsets(s: Structure, geos: SheetGeometry[]): NodeInset[] {
  const base = geos[0];
  const out: NodeInset[] = [];
  for (const b of s.blocks) {
    if (b.sec === 0) continue;
    const g = geos[b.sec];
    out.push({
      pos: b.pos,
      sec: b.sec,
      left: g.marginPx - base.marginPx,
      right: base.pageWidthPx - g.pageWidthPx + (g.marginPx - base.marginPx),
    });
  }
  return out;
}

/** Ancho de maquetación exacto (sin zoom). `offsetWidth` no sirve: se
    redondea a px enteros y el error de escala se acumula hoja a hoja. */
function layoutWidth(dom: HTMLElement): number {
  const cs = getComputedStyle(dom);
  const w = parseFloat(cs.width);
  if (cs.boxSizing === "border-box") return w;
  const n = (v: string) => parseFloat(v) || 0;
  return (
    w + n(cs.paddingLeft) + n(cs.paddingRight) + n(cs.borderLeftWidth) + n(cs.borderRightWidth)
  );
}

/** Escala del zoom de CSS: ancho pintado frente a ancho de maquetación. */
function scaleOf(view: EditorView): { rect: DOMRect; scale: number } | null {
  const dom = view.dom as HTMLElement;
  const rect = dom.getBoundingClientRect();
  const width = rect.width === 0 ? 0 : layoutWidth(dom);
  if (!width) return null; // pestaña oculta
  return { rect, scale: rect.width / width };
}

/** Líneas visuales de un párrafo (ver el comentario del módulo): mide
    SIEMPRE sobre un clon oculto de solo texto plano (nunca sobre el
    párrafo real, que puede ya tener decoraciones de una pasada anterior).
    El clon es hijo del mismo contenedor (hereda la tipografía por
    cascada) con el mismo ancho exacto; se mide y se quita en el momento.
    Devuelve, por línea, su posición ProseMirror (hallada en el párrafo
    REAL, por estructura de nodos de texto — nunca por coordenadas) y su
    borde superior relativo al inicio del párrafo. Menos de dos líneas (o
    sin texto): nada que partir.

    Defecto real encontrado con zoom distinto de 100 %: el clon es hijo
    del mismo contenedor, así que CUALQUIER transform de zoom en un
    ancestro lo escala a él también — darle como ancho el `rect.width` ya
    pintado (post-zoom) lo escala DOS veces (la propia declaración más el
    transform heredado), quedando más angosto de lo real a menos de 100 %
    y más ancho a más de 100 %, con líneas de más o de menos que no
    existen en el párrafo real. Se corrige dividiendo por `scale` para
    declarar el ancho SIN zoom, igual que ya se hace con cada medida que
    sale de este módulo (`measure`, más abajo). */
/**
 * Renglones ya medidos de cada párrafo (ADR-0087). Un nodo de ProseMirror
 * que no cambió es el mismo objeto en el documento siguiente, así que se
 * guardan por nodo, con lo que más decide dónde corta cada renglón (ancho,
 * escala, clase y tipografía del párrafo). Sin esto, cada pasada medía
 * todos los párrafos del libro con un clon que, al entrar y salir del DOM,
 * obligaba a recalcular el layout del documento entero: con cada tecla,
 * segundos en un libro de 300 páginas.
 */
/** `rel`: posición de la línea desde el principio del párrafo (el nodo no
    cambió, así que vale aunque el párrafo se mueva). */
type CachedLine = { k: number; rel?: number; offsetTop: number; height: number };
type CachedLines = { sig: string; lines: CachedLine[] | null };
const lineCache = new WeakMap<PMNode, CachedLines>();

function lineSignature(el: HTMLElement, width: number, scale: number): string {
  const cs = getComputedStyle(el);
  return [
    width.toFixed(2),
    scale.toFixed(4),
    // Sin las clases del párrafo: las de corte de página cambian en cada
    // pasada y el clon no las lleva (mide con el CSS del contenedor).
    cs.fontFamily,
    cs.fontSize,
    cs.fontWeight,
    cs.fontStyle,
    cs.lineHeight,
    cs.letterSpacing,
    cs.wordSpacing,
    cs.textIndent,
    cs.hyphens,
    cs.paddingLeft,
    cs.paddingRight,
    // El ancho de citas, referencias y llamadas de nota: al renumerar
    // cambia sin que cambie el nodo del párrafo.
    ...Array.from(el.querySelectorAll<HTMLElement>('[contenteditable="false"]'), (a) =>
      a.getBoundingClientRect().width.toFixed(1),
    ),
  ].join("|");
}

/** Renglones del clon de un párrafo (ya en el DOM): el carácter donde
    empieza cada uno, su `top` desde el primero y su alto. `null`: menos de
    tres renglones (no se parte). Solo lee el layout. */
/** Un solo rango para medir todos los párrafos (ADR-0087): cada `Range`
    vivo se actualiza con cada cambio del DOM hasta que lo recoge la
    basura, y crear miles (uno por paso de la búsqueda binaria) volvía
    lenta cualquier alta o baja de nodos después: abrir un libro de 300
    páginas tardaba más de un segundo extra solo en eso. */
let sharedRange: Range | null = null;

function cloneLines(clone: HTMLElement, fullText: string): CachedLine[] | null {
  const r = (sharedRange ??= document.createRange());
  try {
    return cloneLinesWith(r, clone, fullText);
  } finally {
    // Que no retenga el clon ya fuera del documento.
    r.selectNodeContents(document.body);
    r.collapse(true);
  }
}

/** Nodos de texto de `root` que cuentan para los renglones: fuera de los
    elementos no editables (citas, referencias, notas, fórmulas en línea),
    que el clon reemplaza por un hueco de su ancho. El mismo orden y largo
    en el párrafo real y en su clon. */
function lineTextNodes(root: HTMLElement): Text[] {
  const out: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n instanceof HTMLElement && n !== root && n.contentEditable === "false"
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n instanceof Text) out.push(n);
  return out;
}

/** El texto que cuenta para los renglones (ver `lineTextNodes`). */
function lineText(el: HTMLElement): string {
  return lineTextNodes(el)
    .map((t) => t.data)
    .join("");
}

function cloneLinesWith(r: Range, clone: HTMLElement, fullText: string): CachedLine[] | null {
  const texts = lineTextNodes(clone);
  if (!texts.length) return null;
  // Renglones: los rectángulos del texto agrupados por altura (dos que se
  // enciman en vertical son el mismo renglón). Cada uno toma el `top` y el
  // alto del más alto (el texto normal, no un superíndice).
  type Line = { top: number; bottom: number; repTop: number; repHeight: number };
  const lines: Line[] = [];
  const rects: DOMRect[] = [];
  for (const t of texts) {
    if (!t.data) continue;
    r.selectNodeContents(t);
    for (const rc of r.getClientRects()) if (rc.width > 0 && rc.height > 0) rects.push(rc);
  }
  rects.sort((a, b) => a.top - b.top);
  for (const rc of rects) {
    const mid = rc.top + rc.height / 2;
    const line = lines.find((l) => mid > l.top && mid < l.bottom);
    if (!line) {
      lines.push({ top: rc.top, bottom: rc.bottom, repTop: rc.top, repHeight: rc.height });
      continue;
    }
    line.top = Math.min(line.top, rc.top);
    line.bottom = Math.max(line.bottom, rc.bottom);
    if (rc.height > line.repHeight) {
      line.repTop = rc.top;
      line.repHeight = rc.height;
    }
  }
  lines.sort((a, b) => a.top - b.top);
  // Menos de 3 líneas: no se parte. Con exactamente 2, la única forma de
  // partir es 1 línea de cada lado — la huérfana/viuda exacta que esto
  // todavía no evita (fuera de esta porción, ver el comentario del
  // módulo); con 3+ siempre hay al menos 2 juntas de un lado al menos.
  // Defecto real encontrado así: con 2 líneas, una se queda en su hoja
  // sin decoración y la otra se decora sola — esa única línea envuelta
  // entre el borde del párrafo y nada más reflowaba distinto (mismo
  // defecto de fondo que motivó medir con el clon, aquí en un caso que
  // el clon no cubre: ya no hay "antes" en texto corrido que comparar).
  if (lines.length < 3) return null;
  const lengths = texts.map((t) => t.data.length);
  /** Renglón del carácter `c` (0-based, en `fullText`): el que contiene
      el centro de su rectángulo. -1 si no se dibuja (un espacio que el
      navegador colgó al final). */
  const lineOf = (c: number): number => {
    let rem = c;
    let i = 0;
    while (i < texts.length - 1 && rem >= lengths[i]) rem -= lengths[i++];
    const t = texts[i];
    r.setStart(t, Math.min(rem, t.data.length));
    r.setEnd(t, Math.min(rem + 1, t.data.length));
    const rs = r.getClientRects();
    const rc = rs[rs.length - 1];
    if (!rc) return -1;
    const mid = rc.top + rc.height / 2;
    const at = lines.findIndex((l) => mid >= l.top - EPS && mid <= l.bottom + EPS);
    if (at >= 0) return at;
    return mid < lines[0].top ? 0 : lines.length - 1;
  };
  // Tope de cuánto se retrocede buscando un espacio: una "palabra" más
  // larga que esto (sin espacios) se corta donde la encontró el
  // binario, no en su inicio — no debería pasar en texto normal.
  const MAX_WORD_SCAN = 200;
  const baseTop = lines[0].repTop;
  const out: CachedLine[] = [];
  for (let i = 0; i < lines.length; i++) {
    let posK = 0;
    if (i > 0) {
      // El primer carácter cuyo renglón es `i` o uno posterior.
      let lo = 0;
      let hi = fullText.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        // Un espacio colgado cuenta con el carácter anterior.
        let li = lineOf(mid);
        for (let back = mid - 1; li < 0 && back >= 0; back--) li = lineOf(back);
        if (li >= i) hi = mid;
        else lo = mid + 1;
      }
      posK = lo;
      // Ajustar al inicio de la palabra: partir a mitad de una (en vez
      // de justo tras un espacio, donde el navegador ya ajustaba la
      // línea por su cuenta) desalinearía la decoración del ajuste real.
      let scanned = 0;
      while (posK > 0 && !/\s/.test(fullText[posK - 1]) && scanned < MAX_WORD_SCAN) {
        posK--;
        scanned++;
      }
    }
    out.push({
      k: posK,
      offsetTop: lines[i].repTop - baseTop,
      height: lines[i].repHeight,
    });
  }
  return out;
}

/** El clon con el que se miden los renglones de `el` (ver el comentario de
    `measureParagraphLines`). */
function lineClone(width: number, el: HTMLElement, scale: number): HTMLElement {
  const clone = document.createElement("p");
  clone.style.cssText =
    "position:fixed;visibility:hidden;pointer-events:none;" +
    `left:-99999px;top:0;margin:0;padding:0;border:0;width:${width}px;`;
  // Lo que decide dónde corta cada renglón, copiado del párrafo: así el
  // clon mide igual aunque no esté junto a él (ver `prefillLineCache`).
  const cs = getComputedStyle(el);
  for (const prop of LINE_PROPS) clone.style.setProperty(prop, cs.getPropertyValue(prop));
  const lang = el.closest<HTMLElement>("[lang]")?.lang;
  if (lang) clone.lang = lang;
  copyLineContent(el, clone, scale);
  return clone;
}

/**
 * El contenido del párrafo, para el clon: texto y marcas (negrita, código,
 * enlaces…) tal cual, sin las decoraciones de corte; cada elemento no
 * editable (cita, referencia, llamada de nota, fórmula en línea) es un
 * hueco de su ancho real. Medir solo el texto plano (antes) no contaba el
 * ancho de «(3.2)» o «[1]», y los renglones del clon no eran los del
 * párrafo (ADR-0087).
 */
function copyLineContent(from: Node, to: Node, scale: number) {
  for (const n of Array.from(from.childNodes)) {
    if (n instanceof Text) {
      to.appendChild(document.createTextNode(n.data));
    } else if (n instanceof HTMLElement) {
      if (n.classList.contains("page-start-line")) {
        copyLineContent(n, to, scale);
      } else if (n.contentEditable === "false") {
        const gap = document.createElement("span");
        gap.style.cssText = `display:inline-block;height:0;width:${n.getBoundingClientRect().width / scale}px;`;
        to.appendChild(gap);
      } else if (
        !n.classList.contains("ProseMirror-separator") &&
        !n.classList.contains("ProseMirror-trailingBreak")
      ) {
        const copy = n.cloneNode(false) as HTMLElement;
        copy.removeAttribute("id");
        to.appendChild(copy);
        copyLineContent(n, copy, scale);
      }
    }
  }
}

const LINE_PROPS = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "font-stretch",
  "font-variant",
  "font-feature-settings",
  "font-kerning",
  "line-height",
  "letter-spacing",
  "word-spacing",
  "text-indent",
  "text-transform",
  "hyphens",
  "white-space",
  "word-break",
  "overflow-wrap",
  "tab-size",
];

/**
 * Mide de una vez los párrafos que todavía no están en `lineCache`
 * (ADR-0087): primero lee todo, luego mete todos los clones, mide y los
 * saca. Medir uno por uno alternaba escribir y leer el DOM, y cada lectura
 * recalculaba el layout del libro entero (abrir un libro de 300 páginas
 * tardaba segundos solo en esto).
 */
/** Nodo y DOM de un bloque, por posición. */
type BlockLookup = { node(pos: number): PMNode | null; dom(pos: number): Node | null };

/**
 * Nodo y DOM de cada bloque de primer nivel, en una sola pasada (ADR-0087).
 * `doc.nodeAt` y `view.nodeDOM` buscan el bloque recorriendo los hijos
 * desde el principio: con 1,700 bloques y una llamada por bloque, cada
 * pasada de paginación era cuadrática (~0.3 s por Enter en 277 páginas).
 * Los hijos de `view.dom` se emparejan en orden con los del documento por
 * `pmViewDesc` (el enlace del DOM a su vista que pone ProseMirror; no es
 * API pública, por eso todo lo que no empareja sigue el camino normal).
 * Lo anidado (filas, elementos de lista) también.
 */
function blockLookup(view: EditorView): BlockLookup {
  const top = new Map<number, { node: PMNode; dom: Node | null }>();
  const kids = view.dom.children;
  let k = 0;
  view.state.doc.forEach((node, offset) => {
    let dom: Node | null = null;
    for (; k < kids.length; k++) {
      const desc = (kids[k] as { pmViewDesc?: { node?: PMNode; nodeDOM?: Node } }).pmViewDesc;
      if (!desc?.node) continue; // widgets (cortes, encabezados repetidos)
      if (desc.node === node) {
        dom = desc.nodeDOM ?? kids[k];
        k++;
      }
      break;
    }
    top.set(offset, { node, dom });
  });
  return {
    node: (pos) => top.get(pos)?.node ?? view.state.doc.nodeAt(pos),
    dom: (pos) => top.get(pos)?.dom ?? view.nodeDOM(pos),
  };
}

function prefillLineCache(
  view: EditorView,
  units: Structure["units"],
  scale: number,
  blocks: BlockLookup,
): Map<HTMLElement, string> {
  /** Firma de cada párrafo en esta pasada: `measureParagraphLines` no la
      vuelve a calcular (`getComputedStyle` por párrafo y pasada). */
  const sigs = new Map<HTMLElement, string>();
  const todo: { el: HTMLElement; node: PMNode; sig: string; width: number; text: string }[] = [];
  for (const u of units) {
    if (!u.paragraph) continue;
    const el = blocks.dom(u.pos);
    if (!(el instanceof HTMLElement)) continue;
    const node = blocks.node(u.pos);
    if (!node) continue;
    const text = lineText(el);
    if (!text.trim()) continue;
    const width = el.getBoundingClientRect().width / scale;
    const sig = lineSignature(el, width, scale);
    sigs.set(el, sig);
    if (lineCache.get(node)?.sig === sig) continue;
    todo.push({ el, node, sig, width, text });
  }
  if (todo.length < 2) return sigs;
  const observer = (view as unknown as { domObserver?: { stop(): void; start(): void } })
    .domObserver;
  observer?.stop();
  // Todos en un solo contenedor: una alta y una baja. Una por clon
  // recalculaba estilos del editor con cada una (selectores `:has`).
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;left:-99999px;top:0;";
  const clones = todo.map((t) => {
    const clone = lineClone(t.width, t.el, scale);
    clone.style.position = "static";
    box.appendChild(clone);
    return clone;
  });
  view.dom.appendChild(box);
  try {
    todo.forEach((t, i) =>
      lineCache.set(t.node, { sig: t.sig, lines: cloneLines(clones[i], t.text) }),
    );
  } finally {
    box.remove();
    observer?.start();
  }
  return sigs;
}

function measureParagraphLines(
  view: EditorView,
  el: HTMLElement,
  scale: number,
  node?: PMNode | null,
  paraPos = 0,
  knownSig?: string,
): { pos: number; offsetTop: number; height: number }[] | undefined {
  const fullText = lineText(el);
  if (!fullText.trim()) return undefined;

  // Los nodos de texto solo hacen falta para convertir un renglón nuevo
  // a posición (`at`): se recorren cuando se piden.
  let nodes: Text[] | null = null;
  let lengths: number[] = [];
  const textNodes = (): Text[] => {
    if (nodes) return nodes;
    nodes = lineTextNodes(el);
    lengths = nodes.map((n) => n.data.length);
    return nodes;
  };
  /** Nodo de texto real y desplazamiento local para el carácter `k`
      (0-based, contando todos los nodos de texto del párrafo como uno
      solo — igual orden y longitud total que `fullText`). */
  const at = (k: number): { node: Text; offset: number } => {
    const nodes = textNodes();
    let rem = k;
    for (let i = 0; i < nodes.length; i++) {
      if (rem <= lengths[i]) return { node: nodes[i], offset: rem };
      rem -= lengths[i];
    }
    return { node: nodes[nodes.length - 1], offset: lengths[lengths.length - 1] };
  };

  const rect = el.getBoundingClientRect();
  const sig = node ? (knownSig ?? lineSignature(el, rect.width / scale, scale)) : "";
  // `posAtDOM` suma los tamaños de todo lo anterior: en un libro largo es
  // caro, así que se calcula una vez y se guarda relativo al párrafo.
  const toPos = (lines: CachedLine[]) =>
    lines.map((ln) => {
      if (ln.rel === undefined) {
        const { node: textNode, offset } = at(ln.k);
        ln.rel = view.posAtDOM(textNode, offset) - paraPos;
      }
      return { pos: paraPos + ln.rel, offsetTop: ln.offsetTop, height: ln.height };
    });
  const cached = node ? lineCache.get(node) : undefined;
  if (cached && cached.sig === sig) return cached.lines ? toPos(cached.lines) : undefined;
  const remember = (lines: CachedLine[] | null) => {
    if (node) lineCache.set(node, { sig, lines });
    return lines ? toPos(lines) : undefined;
  };
  const clone = lineClone(rect.width / scale, el, scale);
  // El clon va junto al párrafo (hereda su CSS), dentro del DOM del
  // editor. Sin pausar el observador de ProseMirror, su alta y baja
  // quedarían como mutaciones pendientes; al leerlas junto con un cambio
  // de selección del teclado (Mayús+Fin), ProseMirror redibuja y tira esa
  // selección. Se pausa como hace él con sus propios cambios.
  const observer = (view as unknown as { domObserver?: { stop(): void; start(): void } })
    .domObserver;
  observer?.stop();
  el.parentElement?.appendChild(clone);
  try {
    return remember(cloneLines(clone, fullText));
  } finally {
    clone.remove();
    observer?.start();
  }
}

/**
 * Notas al pie (ADR-0020): alto de cada texto tal como lo dibuja la hoja
 * (`.page-footnotes` de DocumentEditor.svelte, mismas reglas), medido en
 * un clon fuera de la vista con el ancho de texto de la hoja. `sep` es el
 * alto de la raya y su espacio, que se suma una vez por hoja con notas.
 */
/** Altos de notas al pie ya medidos, entre pasadas (ADR-0087): medir
    cada nota en cada pasada costaba medio segundo por tecla en un libro de
    300 páginas. La clave lleva la escala y la tipografía de la hoja. */
const footnoteHeights = new Map<string, number>();

function footnoteMeter(view: EditorView, scale: number) {
  const host = view.dom.parentElement;
  let box: HTMLDivElement | null = null;
  const cache = footnoteHeights;
  if (cache.size > 5000) cache.clear();
  const hostStyle = host ? getComputedStyle(host) : null;
  const styleKey = hostStyle
    ? `${scale.toFixed(4)}|${hostStyle.fontFamily}|${hostStyle.fontSize}|${hostStyle.lineHeight}`
    : String(scale);
  const ensure = () => {
    if (box || !host) return box;
    box = document.createElement("div");
    box.className = "page-footnotes page-footnotes-measure";
    box.setAttribute("aria-hidden", "true");
    box.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;";
    host.append(box);
    return box;
  };
  return {
    sep(widthPx: number): number {
      const b = ensure();
      if (!b) return 0;
      b.style.width = `${widthPx}px`;
      b.replaceChildren();
      return b.getBoundingClientRect().height / scale;
    },
    height(note: SheetFootnote, widthPx: number): number {
      const key = `${styleKey}|${widthPx}|${note.number}|${note.html}`;
      const known = cache.get(key);
      if (known !== undefined) return known;
      const b = ensure();
      if (!b) return 0;
      b.style.width = `${widthPx}px`;
      const empty = b.getBoundingClientRect().height;
      const item = document.createElement("div");
      item.className = "page-footnote";
      const sup = document.createElement("sup");
      sup.textContent = String(note.number);
      const body = document.createElement("span");
      // HTML que sale de `footnoteHtml` (serializado del esquema).
      body.innerHTML = note.html;
      item.append(sup, " ", body);
      b.replaceChildren(item);
      const h = (b.getBoundingClientRect().height - empty) / scale;
      b.replaceChildren();
      cache.set(key, h);
      return h;
    },
    destroy() {
      box?.remove();
    },
  };
}

/**
 * Reparte las notas entre las unidades: cada una va con la última unidad
 * que empieza antes que ella (la que contiene su número; una caja o una
 * lista no se queda con las notas de sus hijos, que son unidades propias).
 */
function assignNotes(
  units: LayoutUnit[],
  marks: (SheetFootnote & { pos: number })[],
  heightOf: (note: SheetFootnote, sec: number) => number,
) {
  if (!marks.length) return;
  const order = units.map((_, i) => i).sort((a, z) => units[a].pos - units[z].pos);
  let k = 0;
  for (let j = 0; j < order.length; j++) {
    const u = units[order[j]];
    const end = j + 1 < order.length ? units[order[j + 1]].pos : Infinity;
    while (k < marks.length && marks[k].pos < u.pos) k++;
    const mine: NonNullable<LayoutUnit["notes"]> = [];
    while (k < marks.length && marks[k].pos < end) {
      const { number, html } = marks[k++];
      mine.push({ number, html, height: heightOf({ number, html }, u.sec ?? 0) });
    }
    if (mine.length) u.notes = mine;
  }
}

/** Libro impreso a doble cara (ADR-0039). */
type BookLayout = { chaptersOnRight: boolean; gutterPx: number };
const NO_BOOK: BookLayout = { chaptersOnRight: false, gutterPx: 0 };

function measure(
  view: EditorView,
  s: Structure,
  geos: SheetGeometry[],
  gapPx: number,
  breaks: PageBreak[],
  book: BookLayout = NO_BOOK,
): PageLayout | null {
  const sc = scaleOf(view);
  if (!sc) return null;
  const meter = footnoteMeter(view, sc.scale);
  try {
    return measureWith(view, s, geos, gapPx, breaks, sc, meter, book);
  } finally {
    meter.destroy();
  }
}

function measureWith(
  view: EditorView,
  s: Structure,
  geos: SheetGeometry[],
  gapPx: number,
  breaks: PageBreak[],
  sc: NonNullable<ReturnType<typeof scaleOf>>,
  meter: ReturnType<typeof footnoteMeter>,
  book: BookLayout = NO_BOOK,
): PageLayout | null {
  const padKey = (pos: number, sub?: number) => `${pos}|${sub ?? 0}`;
  const pads = new Map(breaks.map((b) => [padKey(b.pos, b.sub), b.pad]));
  const linePads = new Map(
    breaks
      .filter((b) => b.line && b.line.index > 0)
      .map((b) => [`${b.line!.paraPos}#${b.line!.index}`, b.pad]),
  );
  const units: LayoutUnit[] = [];
  const textWidth = (sec: number) => {
    const g = geos[sec] ?? geos[0];
    return g.pageWidthPx - 2 * g.marginPx - book.gutterPx;
  };
  const marks = footnoteList(view.state.doc);
  const blocks = blockLookup(view);
  const sigs = prefillLineCache(view, s.units, sc.scale, blocks);
  for (const u of s.units) {
    const el = blocks.dom(u.pos);
    if (!(el instanceof HTMLElement)) continue;
    const r = el.getBoundingClientRect();
    if (u.paragraph) {
      const node = blocks.node(u.pos);
      const lines = measureParagraphLines(view, el, sc.scale, node, u.pos, sigs.get(el));
      if (lines) {
        const paraEnd = node ? u.pos + node.nodeSize - 1 : u.pos;
        // Rellenos ya aplicados en este párrafo: el de la primera línea
        // (del nodo) y el de cada tramo en línea, por índice de línea. Las
        // líneas se miden sobre el clon limpio (sin rellenos, ver el
        // comentario del módulo), así que cada una se corre por lo que ya
        // hay encima en el párrafo real, y declara su propio relleno como
        // cualquier unidad: `computePageLayout` lo descuenta de lo que
        // sigue (antes no se descontaba y los cortes después de un párrafo
        // partido no se estabilizaban).
        let shift = 0;
        lines.forEach((ln, i) => {
          const isFirst = i === 0;
          const pos = isFirst ? u.pos : ln.pos;
          const line: LineInfo = { paraPos: u.pos, paraEnd, index: i, count: lines.length };
          const pad = isFirst ? (pads.get(padKey(pos)) ?? 0) : (linePads.get(`${u.pos}#${i}`) ?? 0);
          units.push({
            pos,
            top: (r.top - sc.rect.top) / sc.scale + (ln.offsetTop + shift) / sc.scale,
            height: ln.height / sc.scale + pad,
            currentPad: pad,
            forced: isFirst ? u.forced : false,
            sec: u.sec,
            line,
            // Viudas y huérfanas (ADR-0025): la primera línea va con la
            // segunda y la penúltima con la última, así que un corte deja
            // al menos dos líneas a cada lado (o pasa el párrafo entero).
            keepWithNext: lines.length >= 2 && (i === 0 || i === lines.length - 2),
          });
          shift += pad * sc.scale;
        });
        continue;
      }
    }
    // Fila de tabla después del encabezado: su propio relleno vive en el
    // clon que la precede (widget), no en ella (ver el comentario de
    // `buildDecorations`) — no tiene relleno propio que buscar en `pads`,
    // pero si ese clon ya está en el DOM esta pasada, su alto SÍ desplaza
    // la posición medida de esta fila (es un hermano anterior, no su
    // propio relleno) y hay que decírselo a `computePageLayout` aparte
    // (`widgetPad`, nunca como `currentPad`: no es el alto de ESTA fila).
    let widgetPad: number | undefined;
    if (u.tableHeaderPos !== undefined) {
      const prev = el.previousElementSibling;
      widgetPad =
        prev instanceof HTMLElement && prev.classList.contains("page-table-header-repeat")
          ? prev.getBoundingClientRect().height / sc.scale
          : 0;
    }
    // Tramo a dos columnas: el alto natural de cada bloque (sin su relleno
    // de corte); `layoutColumns` los reparte.
    if (u.columns) {
      const node = blocks.node(u.pos);
      const childPos: number[] = [];
      const heights: number[] = [];
      const starts: number[] = [];
      let afterBreak = false;
      node?.forEach((child, offset) => {
        const p = u.pos + 1 + offset;
        const ce = view.nodeDOM(p);
        if (!(ce instanceof HTMLElement)) return;
        if (afterBreak) starts.push(childPos.length);
        afterBreak = child.type.name === "columnBreak";
        childPos.push(p);
        heights.push(ce.getBoundingClientRect().height / sc.scale - (pads.get(padKey(p)) ?? 0));
      });
      // El espacio entre bloques: `row-gap` del tramo (lo usa su CSS).
      const gap = parseFloat(getComputedStyle(el).rowGap) || 0;
      const stacked = heights.reduce((acc, h) => acc + h + gap, 0);
      if (childPos.length) {
        units.push({
          pos: u.pos,
          top: (r.top - sc.rect.top) / sc.scale,
          height: r.height / sc.scale,
          currentPad: r.height / sc.scale - stacked,
          forced: u.forced,
          sec: u.sec,
          columns: { childPos, heights, gap, ...(starts.length ? { starts } : {}) },
        });
        continue;
      }
    }
    // Átomo que se parte por dentro: la primera unidad es el nodo hasta el
    // final de su primera parte (el título no se separa de lo primero);
    // cada parte siguiente es su propia unidad.
    const parts = u.inner ? el.querySelectorAll<HTMLElement>("[data-page-unit]") : null;
    if (parts && parts.length > 1) {
      units.push({
        pos: u.pos,
        top: (r.top - sc.rect.top) / sc.scale,
        height: (parts[0].getBoundingClientRect().bottom - r.top) / sc.scale,
        currentPad: pads.get(padKey(u.pos)) ?? 0,
        forced: u.forced,
        sec: u.sec,
      });
      for (let i = 1; i < parts.length; i++) {
        const pr = parts[i].getBoundingClientRect();
        units.push({
          pos: u.pos,
          sub: i,
          top: (pr.top - sc.rect.top) / sc.scale,
          height: pr.height / sc.scale,
          currentPad: pads.get(padKey(u.pos, i)) ?? 0,
          forced: false,
          sec: u.sec,
        });
      }
      continue;
    }
    if (u.place) {
      units.push({
        pos: u.pos,
        top: (r.top - sc.rect.top) / sc.scale,
        height: r.height / sc.scale,
        currentPad: 0,
        forced: false,
        sec: u.sec,
        place: u.place,
      });
      continue;
    }
    let height = r.height;
    if (u.boxHead) {
      let first = el.firstElementChild;
      if (first && (first.tagName === "OL" || first.tagName === "UL"))
        first = first.firstElementChild ?? first;
      if (first) height = first.getBoundingClientRect().bottom - r.top;
    }
    units.push({
      pos: u.pos,
      top: (r.top - sc.rect.top) / sc.scale,
      height: height / sc.scale,
      currentPad: u.tableHeaderPos !== undefined || u.float ? 0 : (pads.get(padKey(u.pos)) ?? 0),
      forced: u.forced,
      sec: u.sec,
      tableHeaderPos: u.tableHeaderPos,
      tableContinued: u.tableContinued,
      widgetPad: u.float ? (pads.get(padKey(u.pos)) ?? 0) : widgetPad,
      keepWithNext: u.keepNext,
      chapter: u.chapter,
      float: u.float,
    });
  }
  assignNotes(units, marks, (note, sec) => meter.height(note, textWidth(sec)));
  return computePageLayout(
    units,
    geos,
    gapPx,
    marks.length ? meter.sep(textWidth(0)) : 0,
    book.chaptersOnRight,
  );
}

/** Página (desde 1) donde está el cursor. */
function caretPage(view: EditorView, sheets: SheetBox[]): number {
  const sc = scaleOf(view);
  if (!sc) return 1;
  try {
    const c = view.coordsAtPos(view.state.selection.head);
    const y = (c.top - sc.rect.top) / sc.scale;
    let page = 1;
    sheets.forEach((s, i) => {
      if (s.top <= y + EPS) page = i + 1;
    });
    return page;
  } catch {
    return 1;
  }
}

export type LayoutInfo = {
  pageCount: number;
  currentPage: number;
  sheets: SheetBox[];
  /** Ancho de la hoja más ancha (px sin zoom): el ancho del lienzo. */
  widthPx: number;
};

export type PaginationOptions = {
  /** Formato del documento (lo que hereda cada página que no fija nada). */
  format: () => PageFormat;
  /** Separación entre hojas (px sin zoom). */
  gapPx: number;
  onLayout: (info: LayoutInfo) => void;
  /** Libro a doble cara (ADR-0039): capítulos en impar y medianil (px). */
  book?: () => BookLayout;
  /** Números de renglón (ADR-0051). */
  lineNumbers?: () => LineNumberMode;
};

const relayoutHooks = new WeakMap<EditorView, () => void>();

/** Pide recalcular (p. ej. al cambiar el tamaño de página o los márgenes). */
const layoutListeners = new WeakMap<EditorView, Set<() => void>>();

/**
 * Avisa cada vez que cambian las hojas (cantidad, tamaño): lo que depende
 * de en qué hoja cae algo (índices, ADR-0019) se rehace. Ese cambio llega
 * sin transacción, y las hojas se dibujan en el cuadro siguiente. Devuelve
 * cómo darse de baja.
 */
export function onLayoutChange(view: EditorView, listener: () => void): () => void {
  let set = layoutListeners.get(view);
  if (!set) layoutListeners.set(view, (set = new Set()));
  set.add(listener);
  return () => set.delete(listener);
}

/** Medir más que esto se considera caro (un libro largo): se repagina en
    la pausa de escritura, no con cada tecla (ADR-0087). */
const SLOW_MS = 16;
const TYPING_PAUSE_MS = 400;

export function requestRelayout(view: EditorView): void {
  relayoutHooks.get(view)?.();
}

const sameSheets = (a: SheetBox[], b: SheetBox[]) =>
  a.length === b.length &&
  a.every(
    (x, i) =>
      x.sec === b[i].sec &&
      x.front === b[i].front &&
      x.cover === b[i].cover &&
      !!x.blank === !!b[i].blank &&
      JSON.stringify(x.chapter ?? null) === JSON.stringify(b[i].chapter ?? null) &&
      Math.abs(x.top - b[i].top) < EPS &&
      Math.abs(x.widthPx - b[i].widthPx) < EPS &&
      Math.abs(x.heightPx - b[i].heightPx) < EPS &&
      Math.abs(x.marginPx - b[i].marginPx) < EPS &&
      JSON.stringify(x.footnotes) === JSON.stringify(b[i].footnotes) &&
      JSON.stringify(x.marginNotes ?? []) === JSON.stringify(b[i].marginNotes ?? []) &&
      JSON.stringify(x.lineNumbers ?? []) === JSON.stringify(b[i].lineNumbers ?? []),
  );

export const Pagination = Extension.create<PaginationOptions>({
  name: "pagination",

  addOptions() {
    return {
      format: () => ({ pageSize: "a4", margins: "normal", orientation: "portrait" }),
      gapPx: PAGE_GAP_PX,
      onLayout: () => {},
    };
  },

  addProseMirrorPlugins() {
    const options = this.options;
    return [
      new Plugin<PaginationState>({
        key: paginationKey,
        state: {
          init: (_, state) => ({
            breaks: [],
            insets: [],
            decorations: DecorationSet.create(state.doc, []),
          }),
          apply(tr, value, _old, newState) {
            const meta = tr.getMeta(paginationKey) as
              { breaks: PageBreak[]; insets: NodeInset[] } | undefined;
            if (meta) {
              return {
                ...meta,
                decorations: buildDecorations(newState.doc, meta.breaks, meta.insets),
              };
            }
            if (!tr.docChanged) return value;
            // Hasta la próxima medición, cada corte y margen sigue a su
            // nodo. Las decoraciones se TRASLADAN, no se rehacen
            // (ADR-0087): rehacerlas costaba recorrer el libro entero en
            // cada tecla, y un conjunto nuevo obligaba a ProseMirror a
            // compararlo bloque por bloque con el anterior.
            const map = (pos: number) => tr.mapping.map(pos, 1);
            // Escribir texto no borra nodos: no hace falta buscar cada uno
            // (`nodeAt` recorre los bloques del libro).
            const plain = isPlainTextEdit(tr);
            const breaks = value.breaks
              .map((b) => ({
                ...b,
                pos: map(b.pos),
                ...(b.line
                  ? {
                      line: {
                        ...b.line,
                        paraPos: map(b.line.paraPos),
                        paraEnd: tr.mapping.map(b.line.paraEnd, -1),
                      },
                    }
                  : {}),
              }))
              .filter((b) => plain || newState.doc.nodeAt(b.pos));
            const insets = value.insets
              .map((i) => ({ ...i, pos: map(i.pos) }))
              .filter((i) => plain || newState.doc.nodeAt(i.pos));
            return { breaks, insets, decorations: value.decorations.map(tr.mapping, tr.doc) };
          },
        },
        props: {
          decorations: (state) => paginationKey.getState(state)?.decorations,
        },
        view(view) {
          let frame = 0;
          let unstablePasses = 0;
          let sheets: SheetBox[] = [];
          let reported: LayoutInfo | null = null;
          const report = () => {
            const currentPage = Math.min(caretPage(view, sheets), Math.max(1, sheets.length));
            const widthPx = Math.max(...sheets.map((s) => s.widthPx));
            if (
              reported &&
              reported.currentPage === currentPage &&
              reported.widthPx === widthPx &&
              sameSheets(reported.sheets, sheets)
            )
              return;
            reported = { pageCount: sheets.length, currentPage, sheets, widthPx };
            options.onLayout(reported);
            layoutListeners.get(view)?.forEach((listener) => listener());
          };
          // Repaginar en segundo plano (ADR-0087): si medir tarda (un libro
          // largo), mientras se escribe se espera una pausa en vez de medir
          // con cada tecla; los cortes anteriores se quedan donde estaban.
          // En un documento corto (medir < SLOW_MS) es inmediato, como antes.
          let lastCost = 0;
          let lastEdit = 0;
          let idleTimer = 0;
          // Solo cuenta lo que tarda una pasada que mide: una que se sale
          // antes (anchos de sección, impresión) es barata y haría creer
          // que medir ya no cuesta.
          let measured = false;
          const run = () => {
            const started = performance.now();
            measured = false;
            try {
              runInner();
            } finally {
              // La pasada de control (sin cambios) es barata aunque el ciclo
              // entero no lo sea: el costo recordado baja de a poco.
              if (measured) lastCost = Math.max(performance.now() - started, lastCost * 0.8);
            }
          };
          const runInner = () => {
            frame = 0;
            if (view.isDestroyed) return;
            // Nunca medir con estilos de impresión (print.css cambia los
            // rellenos de corte por saltos de papel): reescribiría los cortes
            // en mitad de una impresión. Al volver a pantalla, el
            // ResizeObserver vuelve a programar una medición.
            if (printing.matches) return;
            const current = paginationKey.getState(view.state);
            if (!current) return;
            const structure = collectStructure(view.state);
            const docFormat = options.format();
            const geos = structure.sections.map((o) =>
              formatGeometry(resolveFormat(docFormat, o), options.gapPx),
            );
            // Primero los anchos de texto de cada sección (cambian el alto de
            // lo que se mide); luego los cortes.
            const insets = computeInsets(structure, geos);
            if (!sameInsets(insets, current.insets)) {
              dispatchQuietly(view, (state) =>
                state.tr.setMeta(paginationKey, { breaks: current.breaks, insets }),
              );
              return;
            }
            measured = true;
            const layout = measure(
              view,
              structure,
              geos,
              options.gapPx,
              current.breaks,
              options.book?.() ?? NO_BOOK,
            );
            if (!layout) return;
            sheets = layout.sheets;
            const first = structure.firstChapterSec;
            for (const s of sheets) s.front = first !== null && s.sec < first;
            // Capítulo de cada hoja, para el campo `{capítulo}`.
            const chapters = documentChapters(view.state.doc);
            for (const s of sheets) {
              const c = chapters[structure.chapterOfSec[s.sec] ?? -1];
              s.chapter = c ? { label: c.label, title: c.title, appendix: c.appendix } : null;
            }
            sheets.forEach((s, i) => (s.cover = structure.cover && i === 0));
            placeMarginNotes(view, sheets);
            placeLineNumbers(view, sheets, options.lineNumbers?.() ?? "none");
            // Tope de seguridad: si una medición no se estabiliza (no
            // debería: cada corte solo depende de lo que hay encima), se
            // deja la última y no se entra en un ciclo de cuadros.
            if (!sameBreaks(layout.breaks, current.breaks) && unstablePasses < 6) {
              unstablePasses += 1;
              // El cambio de estado vuelve a programar una medición de control.
              dispatchQuietly(view, (state) =>
                state.tr.setMeta(paginationKey, { breaks: layout.breaks, insets }),
              );
              return;
            }
            unstablePasses = 0;
            report();
          };
          const schedule = () => {
            if (idleTimer) {
              clearTimeout(idleTimer);
              idleTimer = 0;
            }
            if (!frame) frame = requestAnimationFrame(run);
          };
          /** Lo que sigue a una edición o a un cambio de alto: si medir es
              caro y se está escribiendo, espera la pausa. */
          const request = () => {
            const typing = performance.now() - lastEdit < TYPING_PAUSE_MS;
            if (lastCost < SLOW_MS || !typing) return schedule();
            if (idleTimer) clearTimeout(idleTimer);
            idleTimer = window.setTimeout(() => {
              idleTimer = 0;
              schedule();
            }, TYPING_PAUSE_MS);
          };
          relayoutHooks.set(view, schedule);
          const printing = window.matchMedia("print");
          printing.addEventListener("change", schedule);
          // Cambios de alto sin transacción: fuentes que terminan de cargar,
          // MathLive al montarse, pestaña que vuelve a mostrarse.
          const observer = new ResizeObserver(request);
          observer.observe(view.dom);
          schedule();
          return {
            update(view, prev) {
              const edited = view.state.doc !== prev.doc;
              if (edited) {
                unstablePasses = 0;
                lastEdit = performance.now();
              }
              if (paginationKey.getState(view.state) !== paginationKey.getState(prev)) {
                if (edited) request();
                else schedule();
              } else if (!view.state.selection.eq(prev.selection)) report();
            },
            destroy() {
              observer.disconnect();
              printing.removeEventListener("change", schedule);
              relayoutHooks.delete(view);
              if (frame) cancelAnimationFrame(frame);
              if (idleTimer) clearTimeout(idleTimer);
            },
          };
        },
      }),
    ];
  },
});
