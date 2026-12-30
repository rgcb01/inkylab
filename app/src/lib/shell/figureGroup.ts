import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { NodeSelection } from "@tiptap/pm/state";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Subfiguras (ADR-0060): de dos a cuatro figuras lado a lado bajo un solo
 * número («Figura 3.2»), cada una con su letra y su pie («(a) Vista
 * superior») y citable por separado («Figura 3.2b»).
 *
 * Es un contenedor que guarda las figuras tal cual (imagen, diagrama,
 * gráfica, circuito, cuerpo libre) y el pie del conjunto. Los números y
 * las letras los pone la numeración (`numbering.ts`).
 */

export const SUBFIGURE_TYPES = ["portableImage", "diagram", "plot", "circuit", "freeBody"];
export const MIN_SUBFIGURES = 2;
export const MAX_SUBFIGURES = 4;

/** Letra de la subfigura `k` (desde 0): a, b, c, d. */
export const subfigureLetter = (k: number) => String.fromCharCode(97 + k);

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    figureGroup: {
      /** Agrupa en subfiguras las figuras seguidas de la selección. */
      groupFigures: () => ReturnType;
      /** Deshace el grupo que contiene la selección. */
      ungroupFigures: () => ReturnType;
    };
  }
}

export const FigureGroup = Node.create({
  name: "figureGroup",
  group: "block",
  content: `(${SUBFIGURE_TYPES.join(" | ")}){${MIN_SUBFIGURES},${MAX_SUBFIGURES}}`,
  defining: true,
  isolating: true,

  addAttributes() {
    return {
      id: idAttribute("figure-group-id"),
      caption: {
        default: "",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-caption") ?? "",
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs.caption ? { "data-caption": String(attrs.caption) } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-figure-group]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-figure-group": "", class: "figure-group" }, HTMLAttributes),
      0,
    ];
  },

  addCommands() {
    return {
      groupFigures:
        () =>
        ({ state, dispatch }) => {
          const tr = groupFiguresTr(state);
          if (!tr) return false;
          dispatch?.(tr);
          return true;
        },
      ungroupFigures:
        () =>
        ({ state, dispatch }) => {
          const found = figureGroupAt(state);
          if (!found) return false;
          if (dispatch) {
            const kids: PMNode[] = [];
            found.node.forEach((child) => kids.push(child));
            const tr = state.tr.replaceWith(found.pos, found.pos + found.node.nodeSize, kids);
            tr.setSelection(NodeSelection.create(tr.doc, found.pos));
            dispatch(tr);
          }
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name)];
  },
});

/** El grupo de subfiguras que contiene la selección (o el seleccionado). */
export function figureGroupAt(state: EditorState): { node: PMNode; pos: number } | null {
  const sel = state.selection as NodeSelection;
  if (sel.node?.type.name === "figureGroup") return { node: sel.node, pos: sel.from };
  const $from = state.selection.$from;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "figureGroup") return { node, pos: $from.before(d) };
  }
  return null;
}

/**
 * Figuras seguidas que se agruparían: las de la selección (texto o
 * bloque), hermanas en el mismo contenedor; con una sola figura
 * seleccionada, ella y las que la siguen sin nada en medio (hasta cuatro).
 */
export function groupableFigures(state: EditorState): { from: number; nodes: PMNode[] } | null {
  const { selection } = state;
  const range = selection.$from.blockRange(selection.$to);
  if (!range || range.parent.type.name === "figureGroup") return null;
  const isFigure = (n: PMNode) => SUBFIGURE_TYPES.includes(n.type.name);
  const single = (selection as NodeSelection).node;
  // Una figura sola: ella y las que siguen. Un tramo: lo que abarca.
  const end = single ? range.parent.childCount : range.endIndex;
  const nodes: PMNode[] = [];
  let from = -1;
  let pos = range.start;
  for (let i = range.startIndex; i < end && nodes.length < MAX_SUBFIGURES; i++) {
    const child = range.parent.child(i);
    if (isFigure(child)) {
      if (from < 0) from = pos;
      nodes.push(child);
    } else if (single || nodes.length) break;
    pos += child.nodeSize;
  }
  return nodes.length >= MIN_SUBFIGURES ? { from, nodes } : null;
}

function groupFiguresTr(state: EditorState): Transaction | null {
  const found = groupableFigures(state);
  if (!found) return null;
  const type = state.schema.nodes.figureGroup;
  // Dentro del grupo nada flota (ADR-0040): van lado a lado.
  const kids = found.nodes.map((n) =>
    "wrap" in n.attrs && n.attrs.wrap !== "none"
      ? n.type.create({ ...n.attrs, wrap: "none" }, n.content, n.marks)
      : n,
  );
  const group = type.createChecked({ id: newId(), caption: "" }, kids);
  const size = found.nodes.reduce((s, n) => s + n.nodeSize, 0);
  const tr = state.tr.replaceWith(found.from, found.from + size, group);
  tr.setSelection(NodeSelection.create(tr.doc, found.from));
  return tr;
}
