import { Node, mergeAttributes } from "@tiptap/core";
import { DOMParser as PMDOMParser, Fragment, type Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection, Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { footnoteHtml, footnotePlainText } from "./footnote";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Notas al margen (ADR-0044): «Recuerda que…», una definición corta o
 * «ver la Sección 2.3», en la columna exterior de la hoja, a la altura del
 * renglón donde está su ancla. Como la nota al pie (ADR-0020/0021): en el
 * texto es un átomo en línea con el texto de la nota como contenido; se
 * edita en el Inspector (`FootnoteEditor.svelte`) y no se dibuja en el
 * renglón: ahí solo queda una marca pequeña, que no se imprime. La
 * paginación (pagination.ts) dice en qué hoja y a qué altura cae cada
 * ancla, y la hoja la dibuja en su margen exterior (DocumentEditor.svelte):
 * el derecho, o a doble cara (ADR-0039) el izquierdo en las pares. No se
 * numera.
 *
 * Archivo: `<span data-margin-note-id><span class="margin-note-body">…</span></span>`.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    marginNote: {
      /** Inserta una nota al margen en el cursor y la deja seleccionada. */
      insertMarginNote: () => ReturnType;
    };
  }
}

export type MarginNoteInfo = { pos: number; id: string; node: PMNode };

/** Todas las notas al margen, en orden del documento. */
export function marginNoteInfos(doc: PMNode): MarginNoteInfo[] {
  const out: MarginNoteInfo[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== "marginNote") return true;
    out.push({ pos, id: String(node.attrs.id ?? ""), node });
    return false;
  });
  return out;
}

/** Notas al margen con el HTML de su texto, para dibujarlas en la hoja. */
export function marginNoteList(doc: PMNode): { pos: number; id: string; html: string }[] {
  return marginNoteInfos(doc).map((n) => ({ pos: n.pos, id: n.id, html: footnoteHtml(n.node) }));
}

export const MarginNote = Node.create({
  name: "marginNote",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  // Como la nota al pie: texto con formato y ecuaciones en línea.
  content: "(text | mathInline)*",

  addAttributes() {
    return { id: idAttribute("margin-note-id") };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-margin-note-id]",
        getContent: (dom, schema) => {
          const body = (dom as HTMLElement).querySelector(":scope > .margin-note-body");
          return body
            ? PMDOMParser.fromSchema(schema).parseSlice(body, {
                topNode: schema.nodes.marginNote.create(),
              }).content
            : Fragment.empty;
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes({ class: "margin-note-ref" }, HTMLAttributes),
      ["span", { class: "margin-note-body" }, 0],
    ];
  },

  renderText({ node }) {
    return `[${footnotePlainText(node)}]`;
  },

  // En el renglón, solo la marca (CSS). El texto lo dibuja la hoja.
  addNodeView() {
    return () => {
      const dom = document.createElement("span");
      dom.className = "margin-note-ref";
      return { dom, ignoreMutation: () => true };
    };
  },

  addCommands() {
    return {
      insertMarginNote:
        () =>
        ({ state, dispatch }) => {
          const { $from } = state.selection;
          if (
            !$from.parent.inlineContent ||
            ["footnote", "marginNote", "problemAnswer"].includes($from.parent.type.name)
          )
            return false;
          if (!dispatch) return true;
          const node = state.schema.nodes.marginNote.create({ id: newId() });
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
        key: new PluginKey("marginNoteLabels"),
        props: {
          decorations: (state) =>
            DecorationSet.create(
              state.doc,
              marginNoteInfos(state.doc).map(({ pos, node }) => {
                const text = footnotePlainText(node);
                return Decoration.node(pos, pos + node.nodeSize, {
                  "aria-label": m.marginNotes.label(text || m.footnotes.empty),
                  role: "note",
                  class: text ? "margin-note-ok" : "margin-note-empty",
                });
              }),
            ),
        },
      }),
    ];
  },
});

/** Nota al margen seleccionada (como nodo), si hay una. */
export function selectedMarginNote(state: EditorState): { pos: number; node: PMNode } | null {
  const node = (state.selection as { node?: PMNode }).node;
  return node?.type.name === "marginNote" ? { pos: state.selection.from, node } : null;
}
