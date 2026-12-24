import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import {
  NodeSelection,
  Plugin,
  PluginKey,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Notas al pie (ADR-0020). En el texto, un átomo en línea con el número
 * volado; su texto vive en el propio nodo (`text`) y se edita en el
 * Inspector. Se numeran en orden en todo el documento (1, 2, 3…; el número
 * no se guarda). El texto se muestra **al pie de la hoja donde cae su
 * número**: la paginación (pagination.ts) le reserva ese alto en la hoja,
 * y la hoja lo dibuja sobre su margen inferior (DocumentEditor.svelte), así
 * que también sale al imprimir.
 *
 * La paginación no conoce este nodo: busca en el DOM los elementos con
 * `data-footnote-text` y lee su número de `data-footnote-number`, que pone
 * aquí una decoración.
 */

export const FOOTNOTE_MAX = 1000;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    footnote: {
      /** Inserta una nota al pie en el cursor y la deja seleccionada. */
      insertFootnote: () => ReturnType;
    };
  }
}

/** Número de cada nota (por id), en orden del documento. */
export function footnoteNumbers(doc: PMNode): Map<string, number> {
  const out = new Map<string, number>();
  doc.descendants((node) => {
    if (node.type.name === "footnote") out.set(String(node.attrs.id ?? ""), out.size + 1);
    return true;
  });
  return out;
}

export const Footnote = Node.create({
  name: "footnote",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      id: idAttribute("footnote-id"),
      text: {
        default: "",
        parseHTML: (el: HTMLElement) =>
          (el.getAttribute("data-footnote-text") ?? "").slice(0, FOOTNOTE_MAX),
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-footnote-text": String(attrs.text ?? ""),
        }),
      },
    };
  },

  parseHTML() {
    // Antes que la marca de superíndice, que también reconoce un `<sup>`.
    return [{ tag: "sup[data-footnote-id]", priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["sup", mergeAttributes({ class: "footnote-ref" }, HTMLAttributes)];
  },

  renderText({ node }) {
    return `[${String(node.attrs.text ?? "")}]`;
  },

  addCommands() {
    return {
      insertFootnote:
        () =>
        ({ state, dispatch }) => {
          const { $from } = state.selection;
          if (!$from.parent.inlineContent) return false;
          if (!dispatch) return true;
          const node = state.schema.nodes.footnote.create({ id: newId(), text: "" });
          const from = state.selection.to;
          const tr = state.tr.insert(from, node);
          tr.setSelection(NodeSelection.create(tr.doc, from));
          dispatch(tr.scrollIntoView());
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      uniqueIdPlugin(this.name),
      new Plugin({
        key: new PluginKey("footnoteNumbers"),
        props: {
          decorations: (state) => {
            const numbers = footnoteNumbers(state.doc);
            const decos: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (node.type.name !== "footnote") return true;
              const n = numbers.get(String(node.attrs.id ?? "")) ?? 0;
              const text = String(node.attrs.text ?? "");
              decos.push(
                Decoration.node(pos, pos + node.nodeSize, {
                  "data-footnote-number": String(n),
                  "aria-label": m.footnotes.label(n, text || m.footnotes.empty),
                  // "note": contenido accesorio al texto (doc-noteref solo vale en un enlace).
                  role: "note",
                  class: text ? "footnote-ok" : "footnote-empty",
                }),
              );
              return false;
            });
            return DecorationSet.create(state.doc, decos);
          },
        },
      }),
    ];
  },
});

/** Nota al pie seleccionada (como nodo), si hay una. */
export function selectedFootnote(
  state: EditorState,
): { pos: number; node: PMNode; number: number } | null {
  const node = (state.selection as { node?: PMNode }).node;
  if (node?.type.name !== "footnote") return null;
  return {
    pos: state.selection.from,
    node,
    number: footnoteNumbers(state.doc).get(String(node.attrs.id ?? "")) ?? 0,
  };
}

/** Cambia el texto de la nota seleccionada, sin perder la selección. */
export function setFootnoteText(
  view: { state: EditorState; dispatch: (tr: Transaction) => void },
  text: string,
) {
  const found = selectedFootnote(view.state);
  if (!found) return;
  const tr = view.state.tr.setNodeMarkup(found.pos, undefined, {
    ...found.node.attrs,
    text: text.slice(0, FOOTNOTE_MAX),
  });
  tr.setSelection(NodeSelection.create(tr.doc, found.pos));
  view.dispatch(tr);
}
