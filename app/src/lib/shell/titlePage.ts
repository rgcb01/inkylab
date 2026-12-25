import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";

/**
 * Portada del libro (ADR-0024). Un contenedor que va siempre al principio
 * del documento, solo en su hoja: lo que sigue empieza en la hoja
 * siguiente (pagination.ts) y esa hoja no lleva encabezado ni pie.
 *
 * Adentro se escribe en la hoja, como cualquier texto: cada renglón tiene
 * su papel por su lugar, como en una plantilla de portada de Word. El
 * primero es el título; el segundo, el subtítulo; el tercero, el autor; el
 * resto (edición, editorial, año), texto al pie de la portada. Un renglón
 * vacío muestra en pantalla qué va ahí (decoración, no contenido). Puede
 * llevar una imagen (un logotipo) y una línea horizontal.
 *
 * Archivo: `<div data-title-page>` con sus párrafos.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    titlePage: {
      /** Pone la portada al principio del documento, si no tiene una. */
      insertTitlePage: () => ReturnType;
    };
  }
}

/** Cuántos renglones trae la portada nueva (uno por papel). */
const LINES = 5;

export const TitlePage = Node.create({
  name: "titlePage",
  group: "block",
  content: "(paragraph | portableImage | horizontalRule)+",
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: "div[data-title-page]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-title-page": "", class: "title-page" }, HTMLAttributes),
      0,
    ];
  },

  addCommands() {
    return {
      insertTitlePage:
        () =>
        ({ state, dispatch }) => {
          if (hasTitlePage(state.doc)) return false;
          if (!dispatch) return true;
          const { schema } = state;
          const lines = Array.from({ length: LINES }, () => schema.nodes.paragraph.create());
          const tr = state.tr.insert(0, schema.nodes.titlePage.create(null, lines));
          tr.setSelection(TextSelection.create(tr.doc, 2));
          dispatch(tr.scrollIntoView());
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("titlePageLines"),
        props: {
          decorations: (state) => lineDecorations(state),
        },
      }),
    ];
  },
});

/** El documento ya tiene portada (siempre su primer bloque). */
export function hasTitlePage(doc: PMNode): boolean {
  let found = false;
  doc.forEach((node) => {
    if (node.type.name === "titlePage") found = true;
  });
  return found;
}

/** Portada que contiene la selección, si la hay. */
export function titlePageAt(state: EditorState): { pos: number; node: PMNode } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--)
    if ($from.node(d).type.name === "titlePage")
      return { pos: $from.before(d), node: $from.node(d) };
  return null;
}

/** Quita la portada entera (un paso de deshacer). */
export function removeTitlePage(view: {
  state: EditorState;
  dispatch: (tr: EditorState["tr"]) => void;
}) {
  const found = titlePageAt(view.state);
  if (!found) return;
  const tr = view.state.tr.delete(found.pos, found.pos + found.node.nodeSize);
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(found.pos, tr.doc.content.size))));
  view.dispatch(tr.scrollIntoView());
}

/** El papel de cada renglón (por su lugar) y qué va en uno vacío. */
function lineDecorations(state: EditorState): DecorationSet {
  const decos: Decoration[] = [];
  const roles = ["title", "subtitle", "author"] as const;
  state.doc.forEach((node, offset) => {
    if (node.type.name !== "titlePage") return;
    let line = 0;
    node.forEach((child, childOffset) => {
      if (child.type.name !== "paragraph") return;
      const role: (typeof roles)[number] | "note" = line < roles.length ? roles[line] : "note";
      const key = role !== "note" ? role : line === roles.length ? "edition" : "publisher";
      const placeholder = m.titlePage.placeholder[key];
      const pos = offset + 1 + childOffset;
      decos.push(
        Decoration.node(pos, pos + child.nodeSize, {
          class:
            `title-page-line title-page-${role}` +
            (line === roles.length ? " title-page-first-note" : "") +
            (child.content.size === 0 ? " title-page-empty" : ""),
          "data-placeholder": placeholder,
        }),
      );
      line += 1;
    });
  });
  return DecorationSet.create(state.doc, decos);
}
