import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import { insertContainer } from "./textbookBox";

/**
 * Cuadro de texto (ADR-0069): un recuadro con texto que flota a la
 * izquierda o a la derecha y el texto lo rodea, como el cuadro de texto de
 * Word. Sirve para un dato, una nota lateral o una fórmula clave. Es un
 * bloque con contenido (párrafos, listas, ecuaciones), del ancho que se
 * elige (% de la columna). La paginación lo trata como una figura
 * flotante (ADR-0040): no se parte entre hojas.
 */

export const TEXT_BOX_SIDES = ["left", "right"] as const;
export type TextBoxSide = (typeof TEXT_BOX_SIDES)[number];
export const TEXT_BOX_WIDTHS = [30, 40, 50] as const;
export type TextBoxWidth = (typeof TEXT_BOX_WIDTHS)[number];

export const validSide = (v: unknown): TextBoxSide => (v === "left" ? "left" : "right");
export const validBoxWidth = (v: unknown): TextBoxWidth =>
  TEXT_BOX_WIDTHS.includes(Number(v) as TextBoxWidth) ? (Number(v) as TextBoxWidth) : 40;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    textBox: {
      /** Pone en un cuadro de texto los bloques seleccionados, o uno nuevo. */
      insertTextBox: () => ReturnType;
    };
  }
}

export const TextBox = Node.create({
  name: "textBox",
  group: "block",
  content: "(paragraph|bulletList|orderedList|mathBlock|heading)+",
  defining: true,
  isolating: true,

  addAttributes() {
    return {
      // Siempre flota (ADR-0040 lo cuenta como figura flotante).
      wrap: {
        default: "right",
        parseHTML: (el: HTMLElement) => validSide(el.getAttribute("data-ink-wrap")),
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-ink-wrap": validSide(attrs.wrap),
        }),
      },
      width: {
        default: 40,
        parseHTML: (el: HTMLElement) => validBoxWidth(el.getAttribute("data-width")),
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-width": String(validBoxWidth(attrs.width)),
          style: `--text-box-width: ${validBoxWidth(attrs.width)}%`,
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "aside[data-text-box]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "aside",
      mergeAttributes({ "data-text-box": "", class: "text-box" }, HTMLAttributes),
      0,
    ];
  },

  addCommands() {
    return {
      insertTextBox:
        () =>
        ({ state, dispatch }) => {
          const tr = insertContainer(
            state,
            "textBox",
            {},
            [state.schema.nodes.paragraph.create()],
            ["textBox", "columns", "textbookBox", "table"],
          );
          if (!tr) return false;
          if (dispatch) dispatch(closeHistory(tr).scrollIntoView());
          return true;
        },
    };
  },
});

/** Cuadro de texto que contiene la selección. */
export function textBoxAt(state: EditorState): { pos: number; node: PMNode } | null {
  const sel = state.selection as { node?: PMNode };
  if (sel.node?.type.name === "textBox") return { pos: state.selection.from, node: sel.node };
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "textBox") return { pos: $from.before(d), node };
  }
  return null;
}

/** Cambia un atributo del cuadro de la selección (un paso de deshacer). */
export function setTextBoxAttr(
  state: EditorState,
  attrs: { wrap?: TextBoxSide; width?: TextBoxWidth },
): Transaction | null {
  const found = textBoxAt(state);
  if (!found) return null;
  return closeHistory(
    state.tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, ...attrs }),
  );
}

/** Saca el texto del cuadro: queda donde estaba (un paso). */
export function removeTextBoxTr(state: EditorState): Transaction | null {
  const found = textBoxAt(state);
  if (!found) return null;
  const tr = state.tr.replaceWith(found.pos, found.pos + found.node.nodeSize, found.node.content);
  tr.setSelection(TextSelection.near(tr.doc.resolve(found.pos + 1)));
  return closeHistory(tr);
}
