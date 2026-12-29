import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { m } from "$lib/i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Cajas de libro de texto (ADR-0018): **Ejemplo** (enunciado y solución,
 * numerado por capítulo, "Ejemplo 3.1", y citable) y **Problemas** (lista
 * numerada con el capítulo delante: 3.1, 3.2…). **Definición** y
 * **Teorema** (ADR-0026) se numeran y se citan como un Ejemplo, cada una
 * con su propio contador ("Definición 3.1", "Teorema 3.1 (de Bernoulli)"). Es un contenedor de
 * bloques comunes: adentro se escribe, se ponen ecuaciones, diagramas y
 * tablas como en cualquier lugar. El encabezado no es contenido: lo pone
 * una decoración (numbering.ts), como los números de figura.
 */

export type BoxKind =
  "example" | "problems" | "definition" | "theorem" | "note" | "warning" | "objectives" | "summary";
/**
 * Nota, Advertencia, Objetivos y Resumen (ADR-0042) no se numeran: llevan
 * su nombre de encabezado y, si se quiere, un título al lado.
 */
export const BOX_KINDS: BoxKind[] = [
  "example",
  "problems",
  "definition",
  "theorem",
  "note",
  "warning",
  "objectives",
  "summary",
];
const KINDS = BOX_KINDS;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    textbookBox: {
      /** Inserta una caja (o envuelve los párrafos seleccionados). */
      insertTextbookBox: (kind: BoxKind) => ReturnType;
    };
  }
}

export const TextbookBox = Node.create({
  name: "textbookBox",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      id: idAttribute("box-id"),
      kind: {
        default: "example" as BoxKind,
        parseHTML: (el: HTMLElement) => {
          const k = el.getAttribute("data-textbook-box") as BoxKind;
          return KINDS.includes(k) ? k : "example";
        },
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-textbook-box": String(attrs.kind),
        }),
      },
      title: {
        default: "",
        parseHTML: (el: HTMLElement) => (el.getAttribute("data-box-title") ?? "").slice(0, 200),
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs.title ? { "data-box-title": String(attrs.title) } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-textbook-box]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ class: `textbook-box textbook-box-${node.attrs.kind}` }, HTMLAttributes),
      0,
    ];
  },

  addCommands() {
    return {
      insertTextbookBox:
        (kind: BoxKind) =>
        ({ state, dispatch }) => {
          const tr = insertBox(state, kind);
          if (!tr) return false;
          if (dispatch) dispatch(tr.scrollIntoView());
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name)];
  },
});

/** Contenido inicial: el enunciado y "Solución" en negrita; o un problema. */
function initialContent(state: EditorState, kind: BoxKind): PMNode[] {
  const { schema } = state;
  const p = (text?: string) =>
    schema.nodes.paragraph.create(
      null,
      text ? schema.text(text, [schema.marks.bold.create()]) : null,
    );
  if (kind === "example") return [p(), p(m.boxes.solution), p()];
  if (kind === "objectives" || kind === "summary")
    return [schema.nodes.bulletList.create(null, schema.nodes.listItem.create(null, p()))];
  if (kind === "problems")
    return [schema.nodes.orderedList.create(null, schema.nodes.listItem.create(null, p()))];
  return [p()];
}

function insertBox(state: EditorState, kind: BoxKind): Transaction | null {
  // Ninguna caja dentro de otra caja.
  return insertContainer(
    state,
    "textbookBox",
    { kind, id: newId(), title: "" },
    initialContent(state, kind),
    ["textbookBox"],
  );
}

/**
 * Inserta un bloque contenedor (caja, columnas): con varios bloques
 * seleccionados, los envuelve; si no, va después del bloque del cursor (en
 * su lugar si es un párrafo vacío), con un párrafo después para seguir.
 * `blockedInside`: contenedores dentro de los que no puede ir.
 */
export function insertContainer(
  state: EditorState,
  typeName: string,
  attrs: Record<string, unknown>,
  initial: PMNode[],
  blockedInside: string[],
): Transaction | null {
  const type = state.schema.nodes[typeName];
  const { selection } = state;
  const { $from, $to } = selection;
  if (!type || $from.depth < 1) return null;
  for (let d = $from.depth; d > 0; d--)
    if (blockedInside.includes($from.node(d).type.name)) return null;
  const tr = state.tr;
  const range = $from.blockRange($to);
  if (!selection.empty && range && range.endIndex - range.startIndex >= 1) {
    const wrapped = state.doc.slice(range.start, range.end).content;
    // Marcas de capítulo, de página, saltos, la bibliografía y las notas
    // del capítulo son de primer nivel siempre.
    let structural = false;
    wrapped.forEach((n) => {
      if (
        [
          "chapterStart",
          "pageStart",
          "pageBreak",
          "bibliography",
          "chapterNotes",
          "termList",
          "titlePage",
          "answerList",
        ].includes(n.type.name)
      )
        structural = true;
    });
    if (structural || !range.parent.canReplaceWith(range.startIndex, range.endIndex, type))
      return null;
    tr.replaceWith(range.start, range.end, type.create(attrs, wrapped));
    tr.setSelection(TextSelection.near(tr.doc.resolve(range.start + 1)));
    return tr;
  }
  // El bloque del cursor dentro de su contenedor más cercano (una caja,
  // columnas) o del documento: el nuevo va a su lado.
  let depth = 1;
  for (let d = 1; d <= $from.depth; d++) {
    const parentName = $from.node(d - 1).type.name;
    if (d - 1 === 0 || parentName === "textbookBox" || parentName === "columns") depth = d;
  }
  const top = $from.node(depth);
  const start = $from.before(depth);
  const end = $from.after(depth);
  const parent = $from.node(depth - 1);
  const index = $from.index(depth - 1);
  if (!parent.canReplaceWith(index, index + 1, type)) return null;
  const node = type.create(attrs, initial);
  const emptyParagraph = top.type.name === "paragraph" && top.content.size === 0;
  const at = emptyParagraph ? start : end;
  if (emptyParagraph) tr.replaceWith(start, end, node);
  else tr.insert(end, node);
  const after = at + node.nodeSize;
  const $after = tr.doc.resolve(after);
  if ($after.nodeAfter?.type.name !== "paragraph")
    tr.insert(after, state.schema.nodes.paragraph.create());
  tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1)));
  return tr;
}

/** Caja que contiene la selección, si hay una. */
export function boxAt(state: EditorState): { pos: number; node: PMNode } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "textbookBox") return { pos: $from.before(d), node };
  }
  const node = (state.selection as { node?: PMNode }).node;
  if (node?.type.name === "textbookBox") return { pos: state.selection.from, node };
  return null;
}

/** Quita la caja y deja su contenido en el documento (un paso de deshacer). */
export function unwrapBox(view: { state: EditorState; dispatch: (tr: Transaction) => void }) {
  const box = boxAt(view.state);
  if (!box) return;
  const tr = view.state.tr.replaceWith(box.pos, box.pos + box.node.nodeSize, box.node.content);
  tr.setSelection(TextSelection.near(tr.doc.resolve(box.pos + 1)));
  view.dispatch(tr);
}

/** Cambia el título de la caja de la selección. */
export function setBoxTitle(
  view: { state: EditorState; dispatch: (tr: Transaction) => void },
  title: string,
) {
  const box = boxAt(view.state);
  if (!box) return;
  view.dispatch(
    view.state.tr.setNodeMarkup(box.pos, undefined, {
      ...box.node.attrs,
      title: title.slice(0, 200),
    }),
  );
}
