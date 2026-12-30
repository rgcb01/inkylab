import type { Node as PMNode } from "@tiptap/pm/model";

/**
 * Figuras con el texto alrededor (ADR-0040). Una imagen o un diagrama
 * puede ir en línea (un bloque, como siempre) o flotar a la izquierda o a
 * la derecha del texto, que corre a su lado.
 */
export const FIGURE_WRAPS = ["none", "left", "right"] as const;
export type FigureWrap = (typeof FIGURE_WRAPS)[number];

/** Nodos que pueden flotar. */
export const WRAPPABLE_NODES = new Set(["portableImage", "diagram"]);

export function validWrap(value: unknown): FigureWrap {
  return value === "left" || value === "right" ? value : "none";
}

export function isFloatingFigure(node: PMNode): boolean {
  // El cuadro de texto (ADR-0069) siempre flota.
  if (node.type.name === "textBox") return true;
  return WRAPPABLE_NODES.has(node.type.name) && validWrap(node.attrs.wrap) !== "none";
}

/** Atributo `wrap` para Tiptap: se guarda como `data-ink-wrap` y solo
    cuando la figura flota (en línea no escribe nada, como antes). */
export const wrapAttribute = {
  default: "none",
  parseHTML: (element: HTMLElement) => validWrap(element.getAttribute("data-ink-wrap")),
  renderHTML: (attributes: { wrap?: string }) => {
    const wrap = validWrap(attributes.wrap);
    return wrap === "none" ? {} : { "data-ink-wrap": wrap };
  },
};
