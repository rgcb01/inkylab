import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Bibliografía y citas (ADR-0020). La bibliografía es una lista de
 * referencias que se escriben en la hoja, como texto ("Çengel, Y. A.,
 * Termodinámica, McGraw-Hill, 2019"). Cada una se numera por su orden en
 * la lista: [1], [2]… (estilo numérico, como IEEE). Una cita es un átomo en
 * línea que apunta al id de una referencia y muestra su número vigente:
 * si la lista se reordena, la cita cambia sola; si la referencia se borra,
 * dice "[?]". Los números no se guardan.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    bibliography: {
      /** Inserta la bibliografía (una por documento) con una referencia vacía. */
      insertBibliography: () => ReturnType;
      /** Inserta en el cursor una cita a la referencia `target`. */
      insertCitation: (target: string) => ReturnType;
    };
  }
}

/** Referencias del documento, en orden, con su número. */
export function bibliographyEntries(
  doc: PMNode,
): { id: string; number: number; text: string; pos: number }[] {
  const out: { id: string; number: number; text: string; pos: number }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "bibEntry") {
      out.push({
        id: String(node.attrs.id ?? ""),
        number: out.length + 1,
        text: node.textContent.trim(),
        pos,
      });
      return false;
    }
    return true;
  });
  return out;
}

export const BibEntry = Node.create({
  name: "bibEntry",
  content: "inline*",
  defining: true,

  addAttributes() {
    return { id: idAttribute("ref-id") };
  },

  parseHTML() {
    // Antes que la regla del párrafo, que también reconoce un `<p>`.
    return [{ tag: "p[data-ref-id]", priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["p", mergeAttributes({ class: "bib-entry" }, HTMLAttributes), 0];
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name)];
  },
});

export const Bibliography = Node.create({
  name: "bibliography",
  group: "block",
  content: "bibEntry+",
  defining: true,

  parseHTML() {
    return [{ tag: "div[data-bibliography]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-bibliography": "", class: "bibliography" }, HTMLAttributes),
      0,
    ];
  },

  addCommands() {
    return {
      insertBibliography:
        () =>
        ({ state, dispatch }) => {
          let exists = false;
          state.doc.descendants((n) => {
            if (n.type.name === "bibliography") exists = true;
            return !exists;
          });
          const { $from } = state.selection;
          if (exists || $from.depth < 1) return false;
          // Solo en el primer nivel (no dentro de una caja ni de columnas).
          if ($from.depth > 1 && $from.node(1).type.name !== "paragraph") return false;
          if (!dispatch) return true;
          const { schema } = state;
          const bib = schema.nodes.bibliography.create(
            null,
            schema.nodes.bibEntry.create({ id: newId() }),
          );
          const top = $from.node(1);
          const start = $from.before(1);
          const end = $from.after(1);
          const empty = top.type.name === "paragraph" && top.content.size === 0;
          const tr = state.tr;
          const at = empty ? start : end;
          if (empty) tr.replaceWith(start, end, bib);
          else tr.insert(end, bib);
          const after = at + bib.nodeSize;
          if (after >= tr.doc.content.size) tr.insert(after, schema.nodes.paragraph.create());
          tr.setSelection(TextSelection.near(tr.doc.resolve(at + 2)));
          dispatch(tr.scrollIntoView());
          return true;
        },
      insertCitation:
        (target: string) =>
        ({ commands }) =>
          commands.insertContent({ type: "citation", attrs: { target } }),
    };
  },

  addKeyboardShortcuts() {
    return {
      // Enter en una referencia vacía al final sale de la bibliografía,
      // como en una lista.
      Enter: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        // Al principio de una referencia escrita: una vacía nueva antes, y
        // esta conserva su id (si se partiera, el id quedaría en la vacía
        // y las citas apuntarían a ella).
        if (
          empty &&
          $from.parent.type.name === "bibEntry" &&
          $from.parentOffset === 0 &&
          $from.parent.content.size > 0
        ) {
          const tr = editor.state.tr.insert(
            $from.before(),
            editor.schema.nodes.bibEntry.create({ id: newId() }),
          );
          tr.setSelection(TextSelection.near(tr.doc.resolve($from.before() + 1)));
          editor.view.dispatch(tr.scrollIntoView());
          return true;
        }
        if (!empty || $from.parent.type.name !== "bibEntry" || $from.parent.content.size > 0)
          return false;
        const bib = $from.node($from.depth - 1);
        if (bib.type.name !== "bibliography" || $from.index($from.depth - 1) !== bib.childCount - 1)
          return false;
        if (bib.childCount === 1) return false;
        const bibEnd = $from.after($from.depth - 1);
        const tr = editor.state.tr.delete($from.before(), $from.after());
        const after = bibEnd - $from.parent.nodeSize;
        tr.insert(after, editor.schema.nodes.paragraph.create());
        tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1)));
        editor.view.dispatch(tr.scrollIntoView());
        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("bibliographyNumbers"),
        props: {
          decorations: (state) => referenceDecorations(state),
        },
      }),
    ];
  },
});

export const Citation = Node.create({
  name: "citation",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      target: {
        default: "",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-cite") ?? "",
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-cite": String(attrs.target ?? ""),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-cite]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes({ class: "citation" }, HTMLAttributes)];
  },

  renderText({ node }) {
    return `[${String(node.attrs.target ?? "")}]`;
  },
});

function cssString(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\A ")}"`;
}

function referenceDecorations(state: EditorState): DecorationSet {
  const entries = bibliographyEntries(state.doc);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const decos: Decoration[] = [];
  state.doc.descendants((node, pos) => {
    const type = node.type.name;
    if (type === "bibliography") {
      decos.push(
        Decoration.node(pos, pos + node.nodeSize, {
          style: `--bib-title: ${cssString(m.references.title)}; --ref-empty: ${cssString(m.references.emptyEntry)}`,
        }),
      );
      return true;
    }
    if (type === "bibEntry") {
      const e = byId.get(String(node.attrs.id ?? ""));
      decos.push(
        Decoration.node(pos, pos + node.nodeSize, {
          style: `--ref-number: ${cssString(`[${e?.number ?? "?"}]`)}`,
        }),
      );
      return false;
    }
    if (type === "citation") {
      const e = byId.get(String(node.attrs.target ?? ""));
      decos.push(
        Decoration.node(pos, pos + node.nodeSize, {
          class: e ? "citation-ok" : "citation-broken",
          style: `--cite-label: ${cssString(e ? `[${e.number}]` : "[?]")}`,
          title: e ? e.text : m.references.brokenHint,
        }),
      );
      return false;
    }
    return true;
  });
  return DecorationSet.create(state.doc, decos);
}
