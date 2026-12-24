import { Node, mergeAttributes } from "@tiptap/core";
import {
  DOMParser as PMDOMParser,
  DOMSerializer,
  Fragment,
  type Node as PMNode,
} from "@tiptap/pm/model";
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
 * Notas al pie (ADR-0020; texto con formato, ADR-0021). En el texto, un
 * átomo en línea que muestra solo su número volado. Su texto, con
 * negrita, cursiva, subíndices, superíndices y ecuaciones en línea, es el
 * contenido del propio nodo: se edita en el Inspector (un editor pequeño,
 * `FootnoteEditor.svelte`) y no se dibuja en el renglón (la vista del nodo
 * no tiene `contentDOM`). Se numeran en orden en todo el documento (el
 * número no se guarda). El texto se muestra **al pie de la hoja donde cae
 * su número**: la paginación (pagination.ts) le reserva ese alto con
 * `footnoteList` y la hoja lo dibuja sobre su margen inferior
 * (DocumentEditor.svelte), así que también sale al imprimir.
 *
 * Archivo: `<sup data-footnote-id><span class="footnote-body">…</span></sup>`.
 * El esquema 20 guardaba el texto plano en `data-footnote-text`: se lee
 * igual (como texto sin formato).
 */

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
    return node.type.name !== "footnote";
  });
  return out;
}

/** Texto plano de una nota, con cada ecuación como su LaTeX. */
export function footnotePlainText(node: PMNode): string {
  let out = "";
  node.content.forEach((child) => {
    out += child.isText ? (child.text ?? "") : String(child.attrs.latex ?? "");
  });
  return out.trim();
}

/**
 * HTML del texto de una nota tal como se dibuja al pie de la hoja: el
 * serializado del propio esquema (marcas incluidas), con cada ecuación en
 * línea como `<math-span>` de MathLive (solo lectura). No sale de nada que
 * no sea un nodo del documento: el texto llega escapado.
 */
export function footnoteHtml(node: PMNode): string {
  const holder = document.createElement("span");
  holder.append(DOMSerializer.fromSchema(node.type.schema).serializeFragment(node.content));
  holder.querySelectorAll("span[data-math-inline]").forEach((math) => {
    const span = document.createElement("math-span");
    span.textContent = math.getAttribute("data-latex") ?? "";
    math.replaceWith(span);
  });
  return holder.innerHTML;
}

/** Notas del documento en orden: posición, número y HTML de su texto. */
export function footnoteList(doc: PMNode): { pos: number; number: number; html: string }[] {
  const out: { pos: number; number: number; html: string }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== "footnote") return true;
    out.push({ pos, number: out.length + 1, html: footnoteHtml(node) });
    return false;
  });
  return out;
}

export const Footnote = Node.create({
  name: "footnote",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  // Texto con formato y ecuaciones en línea; nada de notas dentro de
  // notas, citas ni imágenes.
  content: "(text | mathInline)*",

  addAttributes() {
    return { id: idAttribute("footnote-id") };
  },

  parseHTML() {
    return [
      {
        tag: "sup[data-footnote-id]",
        // Antes que la marca de superíndice, que también reconoce un `<sup>`.
        priority: 60,
        getContent: (dom, schema) => {
          const el = dom as HTMLElement;
          const body = el.querySelector(":scope > .footnote-body");
          if (body)
            return PMDOMParser.fromSchema(schema).parseSlice(body, {
              topNode: schema.nodes.footnote.create(),
            }).content;
          // Esquema 20: texto plano en un atributo.
          const legacy = el.getAttribute("data-footnote-text") ?? "";
          return legacy ? Fragment.from(schema.text(legacy)) : Fragment.empty;
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "sup",
      mergeAttributes({ class: "footnote-ref" }, HTMLAttributes),
      ["span", { class: "footnote-body" }, 0],
    ];
  },

  renderText({ node }) {
    return `[${footnotePlainText(node)}]`;
  },

  // En el renglón, solo el número (lo pone la decoración en
  // `data-footnote-number`; CSS lo muestra). El texto no se dibuja aquí.
  addNodeView() {
    return () => {
      const dom = document.createElement("sup");
      dom.className = "footnote-ref";
      return { dom, ignoreMutation: () => true };
    };
  },

  addCommands() {
    return {
      insertFootnote:
        () =>
        ({ state, dispatch }) => {
          const { $from } = state.selection;
          if (!$from.parent.inlineContent || $from.parent.type.name === "footnote") return false;
          if (!dispatch) return true;
          const node = state.schema.nodes.footnote.create({ id: newId() });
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
              const text = footnotePlainText(node);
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

/**
 * Cambia el texto de la nota seleccionada por `content` (lo que escribe
 * el editor del Inspector, en JSON de ProseMirror), sin perder la
 * selección. Lo que el esquema de la nota no admite se descarta.
 */
export function setFootnoteContent(
  view: { state: EditorState; dispatch: (tr: Transaction) => void },
  content: unknown[],
) {
  const found = selectedFootnote(view.state);
  if (!found) return;
  const { schema } = view.state;
  let fragment: Fragment;
  try {
    fragment = Fragment.fromJSON(schema, content);
  } catch {
    return;
  }
  const allowed: PMNode[] = [];
  fragment.forEach((child) => {
    if (found.node.type.contentMatch.matchType(child.type)) allowed.push(child);
  });
  const next = Fragment.from(allowed);
  if (next.eq(found.node.content)) return;
  const tr = view.state.tr.replaceWith(found.pos + 1, found.pos + found.node.nodeSize - 1, next);
  tr.setSelection(NodeSelection.create(tr.doc, found.pos));
  view.dispatch(tr);
}
