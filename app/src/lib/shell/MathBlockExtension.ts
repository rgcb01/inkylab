import { Node, mergeAttributes } from "@tiptap/core";
import { createMathNodeView } from "./mathNodeView";
import { insertBlockAtom } from "./insertBlockAtom";
import { m } from "../i18n/index.svelte";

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
      // Ver insertBlockAtom.ts: no se usa `commands.insertContent` a
      // propósito (bug real de NodeSelection encontrado en M08).
      insertMathBlock: () => (props) => insertBlockAtom(this.name, { latex: "" })(props),
    };
  },

  addNodeView() {
    return createMathNodeView("math-block-field", () => m.math.equationBlockName, true);
  },
});
