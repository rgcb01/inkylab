import { Node, mergeAttributes } from "@tiptap/core";
import { createMathNodeView } from "./mathNodeView";

/**
 * Nodo de ecuación en bloque (M07, continuación — ver
 * docs/adr/0004-math-input-library.md). Igual que `MathInlineExtension`
 * (comparten la lógica de sincronización vía `createMathNodeView`), pero
 * es un nodo de bloque independiente, no inline: ocupa su propia línea,
 * centrada, con tipografía más grande — la convención visual habitual
 * para una ecuación destacada (`\[ ... \]`/`\displaystyle` en LaTeX),
 * aunque por ahora es una diferencia puramente visual/de layout (ver
 * "Pendiente" en docs/PROJECT_STATUS.md sobre el estilo TeX real
 * `\displaystyle` vs `\inlinestyle`).
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mathBlock: {
      insertMathBlock: () => ReturnType;
    };
  }
}

export const MathBlock = Node.create({
  name: "mathBlock",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      latex: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-latex") ?? "",
        renderHTML: (attributes: { latex: string }) => ({ "data-latex": attributes.latex }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-math-block]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-math-block": "" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      insertMathBlock:
        () =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { latex: "" } }),
    };
  },

  addNodeView() {
    return createMathNodeView("math-block-field", "Ecuación en bloque");
  },
});
