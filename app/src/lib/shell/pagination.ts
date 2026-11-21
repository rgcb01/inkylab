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
 * (`tr.page-start > td/th`), heredando la misma variable CSS. Límite
 * conocido: no repite el encabezado de la tabla en la hoja siguiente.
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
 * por filas, pero una unidad más alta que el área útil por sí sola (un
 * párrafo de más de una página, o una sola fila de tabla más alta que una
 * hoja) no se parte por líneas: empieza en página nueva y sobresale.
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
};

/** `startsPage`: la unidad pasa a la hoja siguiente (corte real). Falso
    cuando solo se rellena hasta el margen superior de la hoja en la que ya
    está (tras una unidad que sobresale). Al imprimir, solo los cortes
    reales se vuelven saltos de página del papel (print.css). */
export type PageBreak = { pos: number; pad: number; startsPage: boolean };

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
};

export type PageLayout = { breaks: PageBreak[]; pageCount: number; sheets: SheetBox[] };

/** Tolerancia de subpíxel. */
const EPS = 0.5;

/**
 * Regla pura de corte. `units` en orden del documento, medidas con los
 * rellenos actuales; `sections[s]` es la geometría de la sección s (la 0,
 * la del documento). Devuelve los rellenos que corresponden y las hojas.
 */
export function computePageLayout(
  units: LayoutUnit[],
  sections: SheetGeometry[],
  gapPx: number,
): PageLayout {
  const sheets: SheetBox[] = [];
  const box = (sec: number, top: number, heightsBefore: number): SheetBox => {
    const g = sections[sec] ?? sections[0];
    return {
      top,
      heightsBefore,
      heightPx: g.pageHeightPx,
      widthPx: g.pageWidthPx,
      marginPx: g.marginPx,
      sec,
    };
  };
  const nextTop = (p: number) => sheets[p].top + sheets[p].heightPx + gapPx;
  const push = (sec: number) => {
    const prev = sheets[sheets.length - 1];
    sheets.push(
      prev
        ? box(sec, nextTop(sheets.length - 1), prev.heightsBefore + prev.heightPx)
        : box(sec, 0, 0),
    );
  };
  const contentTop = (p: number) => sheets[p].top + sheets[p].marginPx;
  const contentBottom = (p: number) => sheets[p].top + sheets[p].heightPx - sheets[p].marginPx;

  push(0);
  const breaks: PageBreak[] = [];
  let removed = 0; // rellenos actuales por encima (se descuentan)
  let added = 0; // rellenos nuevos por encima
  let lastBottom = 0;
  let page = 0;
  let placed = 0; // unidades ya colocadas en la hoja actual

  for (const u of units) {
    const sec = u.sec ?? 0;
    const top = u.top - removed + added;
    const height = u.height - u.currentPad;
    removed += u.currentPad;
    // Hoja en la que cae la unidad (las que sobresalen ocupan hojas de su
    // misma sección).
    while (top + EPS >= nextTop(page)) {
      if (page === sheets.length - 1) push(sheets[page].sec);
      page += 1;
      placed = 0;
    }
    let pad = 0;
    let startsPage = false;
    if (sec !== sheets[page].sec) {
      // Página conceptual nueva: siempre en hoja nueva con su formato,
      // salvo que la hoja actual siga vacía (p. ej. el documento empieza
      // con la marca): entonces esa hoja toma el formato.
      if (placed === 0 && page === sheets.length - 1) {
        sheets[page] = box(sec, sheets[page].top, sheets[page].heightsBefore);
      } else {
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
      const bottom = top + height;
      const overflows = bottom > contentBottom(page) + EPS;
      const inBottomArea = top > contentBottom(page) - EPS;
      if (u.forced || inBottomArea || (overflows && placed > 0)) {
        push(sheets[page].sec);
        page = sheets.length - 1;
        pad = contentTop(page) - top;
        startsPage = true;
      }
    }
    if (pad > EPS || startsPage) {
      breaks.push({ pos: u.pos, pad, startsPage });
      added += pad;
    }
    lastBottom = top + pad + height;
    placed += 1;
  }
  // Lo que sobresale de la última hoja ocupa hojas de su misma sección.
  for (
    let last = sheets.length - 1;
    lastBottom + sheets[last].marginPx - EPS >= nextTop(last);
    last++
  )
    push(sheets[last].sec);
  return { breaks, pageCount: sheets.length, sheets };
}

function sameBreaks(a: PageBreak[], b: PageBreak[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (x, i) =>
        x.pos === b[i].pos && x.startsPage === b[i].startsPage && Math.abs(x.pad - b[i].pad) < EPS,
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
  for (const b of breaks) {
    const e = at(b.pos);
    e.cls.push(b.startsPage ? "page-start page-start-break" : "page-start");
    e.style.push(`--page-break-pad: ${b.pad.toFixed(2)}px`);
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
  const decos: Decoration[] = [];
  for (const [pos, e] of byPos) {
    const node = doc.nodeAt(pos);
    if (!node) continue;
    decos.push(
      Decoration.node(pos, pos + node.nodeSize, {
        class: e.cls.join(" "),
        style: e.style.join("; "),
      }),
    );
  }
  return DecorationSet.create(doc, decos);
}

type Structure = {
  /** Unidades de corte: bloques de primer nivel; en listas, sus elementos. */
  units: { pos: number; forced: boolean; sec: number }[];
  /** Nodos de primer nivel con su sección. */
  blocks: { pos: number; sec: number }[];
  /** Formato propio de cada sección; la 0 (implícita) no fija nada. */
  sections: (PageFormatOverrides | null)[];
};

function collectStructure(state: EditorState): Structure {
  const units: Structure["units"] = [];
  const blocks: Structure["blocks"] = [];
  const sections: Structure["sections"] = [null];
  let forceNext = false;
  state.doc.forEach((node, offset) => {
    if (node.type.name === "pageStart") {
      sections.push({
        pageSize: node.attrs.pageSize ?? null,
        margins: node.attrs.margins ?? null,
        orientation: node.attrs.orientation ?? null,
      });
      forceNext = false;
    } else if (node.type.name === "chapterStart") {
      // Un capítulo también empieza hoja nueva (ADR-0008); hereda el
      // formato del documento salvo que una marca de página lo cambie.
      sections.push({ pageSize: null, margins: null, orientation: null });
      forceNext = false;
    }
    const sec = sections.length - 1;
    blocks.push({ pos: offset, sec });
    if (node.type.name === "bulletList" || node.type.name === "orderedList") {
      node.forEach((_item, itemOffset) => {
        units.push({ pos: offset + 1 + itemOffset, forced: forceNext, sec });
        forceNext = false;
      });
      return;
    }
    if (node.type.name === "table") {
      // Cada fila es su propia unidad (como cada elemento de una lista):
      // una tabla que no cabe entera se parte entre dos de sus filas, en
      // vez de pasar entera a la hoja siguiente. El relleno de corte va a
      // las celdas de la fila (ver el comentario de módulo): el `<tr>`
      // decorado es solo dónde vive, no dónde se ve.
      node.forEach((_row, rowOffset) => {
        units.push({ pos: offset + 1 + rowOffset, forced: forceNext, sec });
        forceNext = false;
      });
      return;
    }
    units.push({ pos: offset, forced: forceNext, sec });
    forceNext = node.type.name === "pageBreak";
  });
  return { units, blocks, sections };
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

function measure(
  view: EditorView,
  s: Structure,
  geos: SheetGeometry[],
  gapPx: number,
  breaks: PageBreak[],
): PageLayout | null {
  const sc = scaleOf(view);
  if (!sc) return null;
  const pads = new Map(breaks.map((b) => [b.pos, b.pad]));
  const units: LayoutUnit[] = [];
  for (const u of s.units) {
    const el = view.nodeDOM(u.pos);
    if (!(el instanceof HTMLElement)) continue;
    const r = el.getBoundingClientRect();
    units.push({
      pos: u.pos,
      top: (r.top - sc.rect.top) / sc.scale,
      height: r.height / sc.scale,
      currentPad: pads.get(u.pos) ?? 0,
      forced: u.forced,
      sec: u.sec,
    });
  }
  return computePageLayout(units, geos, gapPx);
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
};

const relayoutHooks = new WeakMap<EditorView, () => void>();

/** Pide recalcular (p. ej. al cambiar el tamaño de página o los márgenes). */
export function requestRelayout(view: EditorView): void {
  relayoutHooks.get(view)?.();
}

const sameSheets = (a: SheetBox[], b: SheetBox[]) =>
  a.length === b.length &&
  a.every(
    (x, i) =>
      x.sec === b[i].sec &&
      Math.abs(x.top - b[i].top) < EPS &&
      Math.abs(x.widthPx - b[i].widthPx) < EPS &&
      Math.abs(x.heightPx - b[i].heightPx) < EPS &&
      Math.abs(x.marginPx - b[i].marginPx) < EPS,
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
            // Hasta la próxima medición (un cuadro), cada corte y margen
            // sigue a su nodo.
            const breaks = value.breaks
              .map((b) => ({ ...b, pos: tr.mapping.map(b.pos, 1) }))
              .filter((b) => newState.doc.nodeAt(b.pos));
            const insets = value.insets
              .map((i) => ({ ...i, pos: tr.mapping.map(i.pos, 1) }))
              .filter((i) => newState.doc.nodeAt(i.pos));
            return { breaks, insets, decorations: buildDecorations(newState.doc, breaks, insets) };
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
          };
          const run = () => {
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
              view.dispatch(
                view.state.tr.setMeta(paginationKey, { breaks: current.breaks, insets }),
              );
              return;
            }
            const layout = measure(view, structure, geos, options.gapPx, current.breaks);
            if (!layout) return;
            sheets = layout.sheets;
            // Tope de seguridad: si una medición no se estabiliza (no
            // debería: cada corte solo depende de lo que hay encima), se
            // deja la última y no se entra en un ciclo de cuadros.
            if (!sameBreaks(layout.breaks, current.breaks) && unstablePasses < 6) {
              unstablePasses += 1;
              // El cambio de estado vuelve a programar una medición de control.
              view.dispatch(
                view.state.tr.setMeta(paginationKey, { breaks: layout.breaks, insets }),
              );
              return;
            }
            unstablePasses = 0;
            report();
          };
          const schedule = () => {
            if (!frame) frame = requestAnimationFrame(run);
          };
          relayoutHooks.set(view, schedule);
          const printing = window.matchMedia("print");
          printing.addEventListener("change", schedule);
          // Cambios de alto sin transacción: fuentes que terminan de cargar,
          // MathLive al montarse, pestaña que vuelve a mostrarse.
          const observer = new ResizeObserver(schedule);
          observer.observe(view.dom);
          schedule();
          return {
            update(view, prev) {
              if (view.state.doc !== prev.doc) unstablePasses = 0;
              if (paginationKey.getState(view.state) !== paginationKey.getState(prev)) schedule();
              else if (!view.state.selection.eq(prev.selection)) report();
            },
            destroy() {
              observer.disconnect();
              printing.removeEventListener("change", schedule);
              relayoutHooks.delete(view);
              if (frame) cancelAnimationFrame(frame);
            },
          };
        },
      }),
    ];
  },
});
