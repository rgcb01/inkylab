import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { insertContainer } from "./textbookBox";

/**
 * Dos columnas (ADR-0020): un bloque cuyo contenido se reparte en dos
 * columnas parejas, como un tramo de "sección continua a dos columnas" de
 * Word. Sirve para listas de problemas o texto corto a dos columnas.
 * Va entero en una hoja (no se parte entre hojas, ver el ADR).
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    columns: {
      /** Pone a dos columnas los bloques seleccionados, o un tramo nuevo. */
      insertColumns: () => ReturnType;
    };
  }
}

export const Columns = Node.create({
  name: "columns",
  group: "block",
  content: "block+",
  defining: true,

  parseHTML() {
    return [{ tag: "div[data-columns]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-columns": "2", class: "two-columns" }, HTMLAttributes),
      0,
    ];
  },

  addCommands() {
    return {
      insertColumns:
        () =>
        ({ state, dispatch }) => {
          const tr = insertContainer(
            state,
            "columns",
            {},
            [state.schema.nodes.paragraph.create()],
            ["columns"],
          );
          if (!tr) return false;
          if (dispatch) dispatch(tr.scrollIntoView());
          return true;
        },
    };
  },
});

/** Tramo a dos columnas que contiene la selección, si hay uno. */
export function columnsAt(state: EditorState): { pos: number; node: PMNode } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "columns") return { pos: $from.before(d), node };
  }
  return null;
}

/** Vuelve a una columna: deja el contenido donde estaba (un paso). */
export function unwrapColumns(view: { state: EditorState; dispatch: (tr: Transaction) => void }) {
  const found = columnsAt(view.state);
  if (!found) return;
  const tr = view.state.tr.replaceWith(
    found.pos,
    found.pos + found.node.nodeSize,
    found.node.content,
  );
  tr.setSelection(TextSelection.near(tr.doc.resolve(found.pos + 1)));
  view.dispatch(tr);
}
