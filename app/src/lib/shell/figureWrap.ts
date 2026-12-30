import type { Node as PMNode } from "@tiptap/pm/model";

/**
 * Figuras con el texto alrededor (ADR-0040). Una imagen o un diagrama
 * puede ir en línea (un bloque, como siempre) o flotar a la izquierda o a
 * la derecha del texto, que corre a su lado.
 *
 * Arriba o abajo de la página (ADR-0074): la figura va al principio o al
 * final del área de texto de la hoja donde cae su ancla (como `[t]` y
 * `[b]` en LaTeX), a todo el ancho; el texto sigue sin cortarse.
 *
 * En página aparte (ADR-0081): sola en la hoja que sigue a la de su ancla,
 * centrada (como `[p]` en LaTeX); el texto sigue en la hoja de después.
 */
export const FIGURE_WRAPS = ["none", "left", "right", "top", "bottom", "page"] as const;
export type FigureWrap = (typeof FIGURE_WRAPS)[number];

/** Nodos que pueden flotar. */
export const WRAPPABLE_NODES = new Set(["portableImage", "diagram"]);

export function validWrap(value: unknown): FigureWrap {
  return (FIGURE_WRAPS as readonly unknown[]).includes(value) ? (value as FigureWrap) : "none";
}

export function isFloatingFigure(node: PMNode): boolean {
  // El cuadro de texto (ADR-0069) siempre flota.
  if (node.type.name === "textBox") return true;
  if (!WRAPPABLE_NODES.has(node.type.name)) return false;
  const wrap = validWrap(node.attrs.wrap);
  return wrap === "left" || wrap === "right";
}

/** Texto alrededor a un lado (no arriba ni abajo de la página). */
export const isSideWrap = (wrap: FigureWrap) => wrap === "left" || wrap === "right";

export type PagePlacement = "top" | "bottom" | "page";

/** Figura arriba o abajo de la página (ADR-0074) o en página aparte
    (ADR-0081), o null. */
export function pagePlacement(node: PMNode): PagePlacement | null {
  if (!WRAPPABLE_NODES.has(node.type.name)) return null;
  const wrap = validWrap(node.attrs.wrap);
  return wrap === "top" || wrap === "bottom" || wrap === "page" ? wrap : null;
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
