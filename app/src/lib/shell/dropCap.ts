import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";

/**
 * Letra capitular (ADR-0052): la primera letra de un párrafo, grande, ocupa
 * dos o tres renglones, como al empezar un capítulo de libro. Es un
 * atributo del párrafo (`data-drop-cap="2|3"`); en pantalla e impresa la
 * dibuja CSS (`initial-letter` sobre `::first-letter`), así que el texto no
 * cambia y la paginación la mide igual.
 */

export const DROP_CAP_LINES = [0, 2, 3] as const;
export type DropCapLines = (typeof DROP_CAP_LINES)[number];

export function validDropCap(value: unknown): DropCapLines {
  const n = Number(value);
  return n === 2 || n === 3 ? n : 0;
}

export const DropCap = Extension.create({
  name: "dropCap",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph"],
        attributes: {
          dropCap: {
            default: 0,
            parseHTML: (el: HTMLElement) => validDropCap(el.getAttribute("data-drop-cap")),
            renderHTML: (attrs: { dropCap?: number }) =>
              validDropCap(attrs.dropCap) ? { "data-drop-cap": String(attrs.dropCap) } : {},
          },
        },
      },
    ];
  },
});

/** El párrafo del cursor, si es un párrafo (no un título ni una celda vacía). */
export function dropCapParagraph(state: EditorState): { pos: number; node: PMNode } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "paragraph") return { pos: $from.before(d), node };
    if (node.isTextblock) return null;
  }
  return null;
}

export function setDropCap(state: EditorState, lines: DropCapLines): Transaction | null {
  const found = dropCapParagraph(state);
  if (!found || validDropCap(found.node.attrs.dropCap) === lines) return null;
  return state.tr.setNodeAttribute(found.pos, "dropCap", lines);
}

/** La letra que se agranda: el primer carácter (con su acento) del texto,
    si el párrafo empieza con texto. */
export function dropCapLetter(node: PMNode): string {
  const first = node.firstChild;
  if (!first?.isText || !first.text) return "";
  const match = /^\P{M}\p{M}*/u.exec(first.text);
  return match ? match[0] : "";
}
