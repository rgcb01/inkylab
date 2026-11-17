import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";

/**
 * Paginación real (M05) — de VISTA, como el zoom: nunca cambia el
 * documento, su formato ni el archivo guardado.
 *
 * El contenido sigue siendo UN solo ProseMirror (selección, deshacer,
 * portapapeles y navegación intactos). Tras cada cambio se miden las
 * "unidades" de corte (bloques de primer nivel y, dentro de las listas,
 * cada elemento de primer nivel); a la primera que no cabe en el área útil
 * de su página se le da un relleno superior (`padding-top` vía decoración
 * de nodo) que lleva su contenido al inicio del área útil de la página
 * siguiente. Detrás del texto, DocumentEditor.svelte dibuja una hoja por
 * página con su separación; el editor es transparente.
 *
 * Relleno y no un elemento separador: así el borde superior de la unidad
 * no se mueve y su posición "natural" es la medida menos los rellenos
 * actuales, sin cálculos de márgenes colapsados.
 *
 * Límite conocido (DOCUMENT_DESIGN.md §Paginación): una unidad más alta
 * que el área útil (un párrafo de más de una página, una tabla larga) no
 * se parte por líneas ni filas: empieza en página nueva y sobresale.
 */

export type PageGeometry = {
  /** Alto de la hoja, px CSS sin zoom. */
  pageHeightPx: number;
  /** Margen superior = inferior, px CSS sin zoom. */
  marginPx: number;
  /** Separación entre hojas, px CSS sin zoom. */
  gapPx: number;
  /** Ancho de la hoja, px CSS sin zoom (para deducir la escala del zoom). */
  pageWidthPx: number;
};

/** `startsPage`: la unidad pasa a la hoja siguiente (corte real). Falso
    cuando solo se rellena hasta el margen superior de la hoja en la que ya
    está (tras una unidad que sobresale). Al imprimir, solo los cortes
    reales se vuelven saltos de página del papel (print.css). */
export type PageBreak = { pos: number; pad: number; startsPage: boolean };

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
};

export type PageLayout = { breaks: PageBreak[]; pageCount: number };

/** Tolerancia de subpíxel. */
const EPS = 0.5;

/**
 * Regla pura de corte. `units` en orden del documento, medidas con los
 * rellenos actuales; devuelve los rellenos que corresponden.
 */
export function computePageLayout(units: LayoutUnit[], g: PageGeometry): PageLayout {
  const pitch = g.pageHeightPx + g.gapPx;
  const contentTop = (p: number) => p * pitch + g.marginPx;
  const contentBottom = (p: number) => p * pitch + g.pageHeightPx - g.marginPx;
  const breaks: PageBreak[] = [];
  let removed = 0; // rellenos actuales por encima (se descuentan)
  let added = 0; // rellenos nuevos por encima
  let lastBottom = 0;
  let page = -1;
  let firstOnPage = true;

  for (const u of units) {
    const top = u.top - removed + added;
    const height = u.height - u.currentPad;
    removed += u.currentPad;
    const unitPage = Math.max(0, Math.floor((top + EPS) / (pitch || 1)));
    if (unitPage !== page) {
      page = unitPage;
      firstOnPage = true;
    }
    let pad = 0;
    let startsPage = false;
    if (top < contentTop(page) - EPS) {
      // Cayó en el margen superior (tras una unidad que sobresale).
      pad = contentTop(page) - top;
    } else if (top > contentTop(page) + EPS) {
      const bottom = top + height;
      const overflows = bottom > contentBottom(page) + EPS;
      const inBottomArea = top > contentBottom(page) - EPS;
      if (u.forced || inBottomArea || (overflows && !firstOnPage)) {
        page += 1;
        pad = contentTop(page) - top;
        startsPage = true;
      }
    }
    if (pad > 0) {
      breaks.push({ pos: u.pos, pad, startsPage });
      added += pad;
    }
    lastBottom = top + pad + height;
    firstOnPage = false;
  }
  const pageCount = Math.max(1, Math.floor((lastBottom + g.marginPx - EPS) / pitch) + 1);
  return { breaks, pageCount };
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

type PaginationState = { breaks: PageBreak[]; decorations: DecorationSet };

export const paginationKey = new PluginKey<PaginationState>("pagination");

function buildDecorations(doc: PMNode, breaks: PageBreak[]): DecorationSet {
  const decos: Decoration[] = [];
  for (const b of breaks) {
    const node = doc.nodeAt(b.pos);
    if (!node) continue;
    decos.push(
      Decoration.node(b.pos, b.pos + node.nodeSize, {
        class: b.startsPage ? "page-start page-start-break" : "page-start",
        style: `--page-break-pad: ${b.pad.toFixed(2)}px`,
      }),
    );
  }
  return DecorationSet.create(doc, decos);
}

/** Unidades de corte: bloques de primer nivel; en listas, sus elementos. */
function collectUnits(state: EditorState): { pos: number; forced: boolean }[] {
  const out: { pos: number; forced: boolean }[] = [];
  let forceNext = false;
  state.doc.forEach((node, offset) => {
    if (node.type.name === "bulletList" || node.type.name === "orderedList") {
      node.forEach((_item, itemOffset) => {
        out.push({ pos: offset + 1 + itemOffset, forced: forceNext });
        forceNext = false;
      });
      return;
    }
    out.push({ pos: offset, forced: forceNext });
    forceNext = node.type.name === "pageBreak";
  });
  return out;
}

function scaleOf(view: EditorView, g: PageGeometry): { rect: DOMRect; scale: number } | null {
  const rect = (view.dom as HTMLElement).getBoundingClientRect();
  if (rect.width === 0) return null; // pestaña oculta (display:none)
  return { rect, scale: rect.width / g.pageWidthPx };
}

function measure(view: EditorView, g: PageGeometry, breaks: PageBreak[]): PageLayout | null {
  const s = scaleOf(view, g);
  if (!s) return null;
  const pads = new Map(breaks.map((b) => [b.pos, b.pad]));
  const units: LayoutUnit[] = [];
  for (const u of collectUnits(view.state)) {
    const el = view.nodeDOM(u.pos);
    if (!(el instanceof HTMLElement)) continue;
    const r = el.getBoundingClientRect();
    units.push({
      pos: u.pos,
      top: (r.top - s.rect.top) / s.scale,
      height: r.height / s.scale,
      currentPad: pads.get(u.pos) ?? 0,
      forced: u.forced,
    });
  }
  return computePageLayout(units, g);
}

/** Página (desde 1) donde está el cursor. */
function caretPage(view: EditorView, g: PageGeometry): number {
  const s = scaleOf(view, g);
  if (!s) return 1;
  try {
    const c = view.coordsAtPos(view.state.selection.head);
    const y = (c.top - s.rect.top) / s.scale;
    return Math.max(1, Math.floor(y / (g.pageHeightPx + g.gapPx)) + 1);
  } catch {
    return 1;
  }
}

export type PaginationOptions = {
  geometry: () => PageGeometry;
  onLayout: (info: { pageCount: number; currentPage: number }) => void;
};

const relayoutHooks = new WeakMap<EditorView, () => void>();

/** Pide recalcular (p. ej. al cambiar el tamaño de página o los márgenes). */
export function requestRelayout(view: EditorView): void {
  relayoutHooks.get(view)?.();
}

export const Pagination = Extension.create<PaginationOptions>({
  name: "pagination",

  addOptions() {
    return {
      geometry: () => ({ pageHeightPx: 1122.52, marginPx: 96, gapPx: 16, pageWidthPx: 793.7 }),
      onLayout: () => {},
    };
  },

  addProseMirrorPlugins() {
    const options = this.options;
    return [
      new Plugin<PaginationState>({
        key: paginationKey,
        state: {
          init: (_, state) => ({ breaks: [], decorations: DecorationSet.create(state.doc, []) }),
          apply(tr, value, _old, newState) {
            const meta = tr.getMeta(paginationKey) as { breaks: PageBreak[] } | undefined;
            if (meta) {
              return {
                breaks: meta.breaks,
                decorations: buildDecorations(newState.doc, meta.breaks),
              };
            }
            if (!tr.docChanged) return value;
            // Hasta la próxima medición (un cuadro), cada corte sigue a su nodo.
            const breaks = value.breaks
              .map((b) => ({ ...b, pos: tr.mapping.map(b.pos, 1) }))
              .filter((b) => newState.doc.nodeAt(b.pos));
            return { breaks, decorations: buildDecorations(newState.doc, breaks) };
          },
        },
        props: {
          decorations: (state) => paginationKey.getState(state)?.decorations,
        },
        view(view) {
          let frame = 0;
          let unstablePasses = 0;
          let pageCount = 1;
          let reported = { pageCount: 0, currentPage: 0 };
          const report = () => {
            const currentPage = Math.min(caretPage(view, options.geometry()), pageCount);
            if (pageCount !== reported.pageCount || currentPage !== reported.currentPage) {
              reported = { pageCount, currentPage };
              options.onLayout(reported);
            }
          };
          const run = () => {
            frame = 0;
            if (view.isDestroyed) return;
            // Nunca medir con estilos de impresión (print.css cambia los
            // rellenos de corte por saltos de papel): reescribiría los cortes
            // en mitad de una impresión. Al volver a pantalla, el
            // ResizeObserver vuelve a programar una medición.
            if (printing.matches) return;
            const current = paginationKey.getState(view.state)?.breaks ?? [];
            const layout = measure(view, options.geometry(), current);
            if (!layout) return;
            pageCount = layout.pageCount;
            // Tope de seguridad: si una medición no se estabiliza (no
            // debería: cada corte solo depende de lo que hay encima), se
            // deja la última y no se entra en un ciclo de cuadros.
            if (!sameBreaks(layout.breaks, current) && unstablePasses < 6) {
              unstablePasses += 1;
              // El cambio de estado vuelve a programar una medición de control.
              view.dispatch(view.state.tr.setMeta(paginationKey, { breaks: layout.breaks }));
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
