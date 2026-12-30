import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { TableMap } from "@tiptap/pm/tables";
import { closeHistory } from "@tiptap/pm/history";
import { dispatchQuietly } from "./quietDispatch";

/**
 * Alinear al punto decimal (ADR-0065). Una columna de resultados (12.5,
 * 0.034, 1250) se alinea en el punto (o la coma), como en las tablas de
 * un libro de ingeniería. Es un atributo de cada celda del cuerpo de la
 * columna (`data-decimal-align`); el renglón de títulos no se toca.
 *
 * En la hoja, el texto va a la derecha y cada celda lleva a la derecha el
 * relleno que le falta a su parte decimal para igualar la más larga de su
 * columna: los puntos quedan uno bajo el otro. Ese relleno se mide en el
 * dibujo y va en una decoración, nunca en el documento.
 */

/** Parte entera y parte decimal (con su separador) de un número; un
    entero tiene la parte decimal vacía. Sin cifras, null. */
export function decimalParts(text: string): { int: string; frac: string } | null {
  if (!/\d/.test(text)) return null;
  const sep = /\d([.,])\d/.exec(text);
  if (!sep) {
    // Sin separador, el punto va después de la última cifra.
    const last = text.search(/\d(?!.*\d)/);
    return { int: text.slice(0, last + 1), frac: text.slice(last + 1) };
  }
  const at = sep.index + 1;
  return { int: text.slice(0, at), frac: text.slice(at) };
}

/** Columna (desde 0) de cada celda de una tabla, por su posición relativa
    al inicio del contenido de la tabla. */
function cellColumns(table: PMNode): Map<number, number> {
  const map = TableMap.get(table);
  const out = new Map<number, number>();
  for (const offset of map.map) {
    if (out.has(offset)) continue;
    out.set(offset, map.findCell(offset).left);
  }
  return out;
}

/** Celdas alineadas al punto de cada columna de la tabla: su posición
    relativa y su texto. */
export function decimalColumns(table: PMNode): Map<number, { offset: number; text: string }[]> {
  const columns = cellColumns(table);
  const out = new Map<number, { offset: number; text: string }[]>();
  for (const [offset, col] of columns) {
    const cell = table.nodeAt(offset);
    if (!cell?.attrs.decimalAlign) continue;
    if (!out.has(col)) out.set(col, []);
    out.get(col)!.push({ offset, text: cell.textContent });
  }
  return out;
}

const key = new PluginKey<DecorationSet>("decimalAlign");

/** Mide la parte decimal de cada celda y arma los rellenos. */
function measure(view: EditorView): DecorationSet {
  const decos: Decoration[] = [];
  view.state.doc.descendants((node, pos) => {
    if (node.type.name !== "table") return true;
    for (const cells of decimalColumns(node).values()) {
      const widths = cells.map(({ offset }) => {
        const dom = view.nodeDOM(pos + 1 + offset);
        if (!(dom instanceof HTMLElement)) return null;
        const p = dom.querySelector("p") ?? dom;
        const parts = decimalParts(p.textContent ?? "");
        if (!parts) return null;
        // La escala del zoom: el relleno va en px de la hoja.
        const scale = dom.getBoundingClientRect().width / Math.max(dom.offsetWidth, 1) || 1;
        return fracWidth(p, parts.int.length) / scale;
      });
      const max = Math.max(0, ...widths.filter((w): w is number => w !== null));
      cells.forEach(({ offset }, k) => {
        const cellPos = pos + 1 + offset;
        const cell = node.nodeAt(offset)!;
        const pad = widths[k] === null ? 0 : max - widths[k]!;
        decos.push(
          Decoration.node(cellPos, cellPos + cell.nodeSize, {
            style: `--decimal-pad: ${pad.toFixed(2)}px`,
          }),
        );
      });
    }
    return false;
  });
  return DecorationSet.create(view.state.doc, decos);
}

/** Ancho, en pantalla, del texto de `p` desde el carácter `from` hasta el
    final. */
function fracWidth(p: Element, from: number): number {
  const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  let seen = 0;
  const range = document.createRange();
  let started = false;
  let last: Text | null = null;
  for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
    const len = t.data.length;
    if (!started && seen + len >= from) {
      range.setStart(t, from - seen);
      started = true;
    }
    seen += len;
    last = t;
  }
  if (!started || !last) return 0;
  range.setEnd(last, last.data.length);
  return range.getBoundingClientRect().width;
}

const signature = (set: DecorationSet, state: EditorState) =>
  set
    .find(0, state.doc.content.size)
    .map(
      (d) =>
        `${d.from}:${(d as unknown as { type: { attrs: { style: string } } }).type.attrs.style}`,
    )
    .join("|");

export const DecimalAlignExtension = Extension.create({
  name: "decimalAlign",
  addGlobalAttributes() {
    return [
      {
        types: ["tableCell"],
        attributes: {
          decimalAlign: {
            default: false,
            parseHTML: (el: HTMLElement) => el.hasAttribute("data-decimal-align"),
            renderHTML: (attrs: Record<string, unknown>) =>
              attrs.decimalAlign ? { "data-decimal-align": "" } : {},
          },
        },
      },
    ];
  },
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, old) => tr.getMeta(key) ?? old.map(tr.mapping, tr.doc),
        },
        props: { decorations: (state) => key.getState(state) },
        view: (view) => {
          let frame = 0;
          const schedule = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
              if (view.isDestroyed) return;
              const next = measure(view);
              const current = key.getState(view.state)!;
              if (signature(next, view.state) === signature(current, view.state)) return;
              dispatchQuietly(view, (state) =>
                state.tr.setMeta(key, next).setMeta("addToHistory", false),
              );
            });
          };
          schedule();
          // Las fuentes cambian los anchos al terminar de cargar.
          void document.fonts?.ready.then(schedule);
          return {
            update: (_view, prev) => {
              if (prev.doc !== view.state.doc) schedule();
            },
            destroy: () => cancelAnimationFrame(frame),
          };
        },
      }),
    ];
  },
});

/** La celda de la selección y su tabla, o null. */
function cellAt(state: EditorState) {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name !== "tableCell" && node.type.name !== "tableHeader") continue;
    const tableDepth = d - 2;
    if (tableDepth < 1 || $from.node(tableDepth).type.name !== "table") return null;
    return {
      cell: node,
      cellPos: $from.before(d),
      table: $from.node(tableDepth),
      tableStart: $from.start(tableDepth),
    };
  }
  return null;
}

/** ¿La columna de la selección está alineada al punto? */
export function columnDecimalAligned(state: EditorState): boolean | null {
  const at = cellAt(state);
  if (!at) return null;
  const col = cellColumns(at.table).get(at.cellPos - at.tableStart);
  if (col === undefined) return null;
  return [...decimalColumns(at.table).keys()].includes(col);
}

/** Alinea (o deja de alinear) al punto las celdas del cuerpo de la
    columna de la selección, en un paso de deshacer. */
export function toggleDecimalColumnTr(state: EditorState): Transaction | null {
  const at = cellAt(state);
  if (!at) return null;
  const columns = cellColumns(at.table);
  const col = columns.get(at.cellPos - at.tableStart);
  if (col === undefined) return null;
  const on = !columnDecimalAligned(state);
  const tr = state.tr;
  for (const [offset, c] of columns) {
    if (c !== col) continue;
    const cell = at.table.nodeAt(offset);
    if (cell?.type.name !== "tableCell") continue;
    tr.setNodeMarkup(at.tableStart + offset, undefined, { ...cell.attrs, decimalAlign: on });
  }
  return closeHistory(tr);
}
