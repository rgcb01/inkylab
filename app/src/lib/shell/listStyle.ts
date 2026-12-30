import { Extension } from "@tiptap/core";
import type { EditorState, Transaction } from "@tiptap/pm/state";

/**
 * Estilos de numeración de lista (ADR-0063): «1.», «1)», «a)», «i)»,
 * «A.», «I.», como en Word. Es un atributo de la lista numerada
 * (`data-list-style`); sin él, la numeración de siempre, que en una lista
 * dentro de otra sigue el ciclo de Word: 1. › a. › i.
 */
export const LIST_STYLES = [
  "decimal",
  "decimalParen",
  "lowerAlpha",
  "lowerRoman",
  "upperAlpha",
  "upperRoman",
] as const;
export type ListStyle = (typeof LIST_STYLES)[number];

export function validListStyle(value: unknown): ListStyle | null {
  return (LIST_STYLES as readonly unknown[]).includes(value) ? (value as ListStyle) : null;
}

/** Cómo se ve el número del primer renglón: «a)». */
export const LIST_STYLE_SAMPLE: Record<ListStyle, string> = {
  decimal: "1.",
  decimalParen: "1)",
  lowerAlpha: "a)",
  lowerRoman: "i)",
  upperAlpha: "A.",
  upperRoman: "I.",
};

/** Formato del número (como los de Word y de CSS) y lo que lo sigue. */
export const LIST_STYLE_PARTS: Record<
  ListStyle,
  {
    format: "decimal" | "lowerLetter" | "lowerRoman" | "upperLetter" | "upperRoman";
    suffix: string;
  }
> = {
  decimal: { format: "decimal", suffix: "." },
  decimalParen: { format: "decimal", suffix: ")" },
  lowerAlpha: { format: "lowerLetter", suffix: ")" },
  lowerRoman: { format: "lowerRoman", suffix: ")" },
  upperAlpha: { format: "upperLetter", suffix: "." },
  upperRoman: { format: "upperRoman", suffix: "." },
};

export const ListStyleExtension = Extension.create({
  name: "listStyle",
  addGlobalAttributes() {
    return [
      {
        types: ["orderedList"],
        attributes: {
          listStyle: {
            default: null,
            parseHTML: (el: HTMLElement) => validListStyle(el.getAttribute("data-list-style")),
            renderHTML: (attrs: Record<string, unknown>) => {
              const style = validListStyle(attrs.listStyle);
              return style ? { "data-list-style": style } : {};
            },
          },
        },
      },
    ];
  },
});

/** La lista numerada más cercana que contiene la selección. */
export function orderedListAt(state: EditorState): { pos: number; style: ListStyle | null } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "orderedList")
      return { pos: $from.before(d), style: validListStyle(node.attrs.listStyle) };
  }
  return null;
}

/** ¿La selección está en la lista de una caja de Problemas? Esa lista
    tiene su propia numeración por capítulo (ADR-0045). */
export function inProblemList(state: EditorState): boolean {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "textbookBox") return node.attrs.kind === "problems";
  }
  return false;
}

/** Pone el estilo a la lista numerada de la selección (o «decimal», el
    de siempre, lo quita). */
export function setListStyleTr(state: EditorState, style: ListStyle): Transaction | null {
  const list = orderedListAt(state);
  if (!list) return null;
  const node = state.doc.nodeAt(list.pos)!;
  return state.tr.setNodeMarkup(list.pos, undefined, {
    ...node.attrs,
    listStyle: style === "decimal" ? null : style,
  });
}
