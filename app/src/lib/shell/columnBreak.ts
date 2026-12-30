import { Node, mergeAttributes, type Command } from "@tiptap/core";
import { TextSelection, type EditorState } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import { m } from "$lib/i18n/index.svelte";

/**
 * Salto de columna (ADR-0067): en un tramo a dos columnas (ADR-0020), lo
 * que sigue empieza la columna derecha, como el salto de columna de Word.
 * Un salto en la columna derecha manda lo que sigue a la hoja siguiente.
 * La paginación lo respeta (`layoutColumns`); Word: `w:br w:type="column"`;
 * LaTeX: `\columnbreak`.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    columnBreak: {
      /** Salto de columna en el cursor, dentro de un tramo a dos columnas. */
      setColumnBreak: () => ReturnType;
    };
  }
}

/** ¿El cursor está en un párrafo de un tramo a dos columnas? */
export function canBreakColumn(state: EditorState): boolean {
  const { $from, empty } = state.selection;
  return (
    empty &&
    $from.depth >= 2 &&
    $from.parent.isTextblock &&
    $from.node($from.depth - 1).type.name === "columns"
  );
}

const insertColumnBreak: Command = ({ state, tr, dispatch }) => {
  if (!canBreakColumn(state)) return false;
  if (!dispatch) return true;
  const type = state.schema.nodes.columnBreak;
  const paragraph = state.schema.nodes.paragraph;
  const { $from } = state.selection;
  // Como el salto de página: en medio de un párrafo lo divide; el cursor
  // queda al principio de lo que pasa a la otra columna.
  if ($from.parentOffset === 0) {
    const before = $from.before();
    tr.insert(before, type.create());
    tr.setSelection(TextSelection.create(tr.doc, before + 2));
  } else {
    const pos = $from.pos;
    const atEnd = $from.parentOffset === $from.parent.content.size;
    tr.split(pos, 1, atEnd ? [{ type: paragraph }] : undefined);
    tr.insert(pos + 1, type.create());
    tr.setSelection(TextSelection.create(tr.doc, pos + 3));
  }
  // Su propio paso de deshacer, aparte de lo que se escribió antes.
  dispatch(closeHistory(tr).scrollIntoView());
  return true;
};

export const ColumnBreak = Node.create({
  name: "columnBreak",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  parseHTML() {
    return [{ tag: "div[data-column-break]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-column-break": "",
        class: "page-break column-break",
        role: "separator",
        "aria-label": m.columns.breakMark,
      }),
      m.columns.breakMark,
    ];
  },

  addCommands() {
    return { setColumnBreak: () => insertColumnBreak };
  },
});
