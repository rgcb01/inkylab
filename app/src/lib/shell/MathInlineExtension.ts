import { Node, mergeAttributes } from "@tiptap/core";
import { MathfieldElement } from "./mathliveSetup";

/**
 * Nodo de ecuación en línea (M07, primera porción — ver
 * docs/adr/0004-math-input-library.md y docs/DOCUMENT_MODEL.md).
 *
 * Usa el web component real `<math-field>` de MathLive dentro de un
 * NodeView de Tiptap: entrada visual real de matemáticas (no un `<input>`
 * de texto plano simulando LaTeX). El LaTeX se guarda como atributo del
 * nodo (`latex`) y se serializa a `data-latex` en el HTML — eso es lo que
 * termina en `doc.content` y, de ahí, en el archivo `.engnb` (sin cambios
 * de esquema: sigue siendo HTML dentro de `content`).
 *
 * Todavía NO es el modelo de bloques científicos de DOCUMENT_MODEL.md
 * (una ecuación con identidad estable, referenciable desde fuera, con
 * evaluación real) — eso es M08+. Esta porción es solo autoría/edición
 * visual de la notación matemática en sí.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mathInline: {
      insertMathInline: () => ReturnType;
    };
  }
}

export const MathInline = Node.create({
  name: "mathInline",
  group: "inline",
  inline: true,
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
    return [{ tag: "span[data-math-inline]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes({ "data-math-inline": "" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      insertMathInline:
        () =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { latex: "" } }),
    };
  },

  addNodeView() {
    return ({ node: initialNode, getPos, editor }) => {
      let node = initialNode;
      const mf = new MathfieldElement();
      mf.setAttribute("data-math-inline-field", "");
      mf.setAttribute("aria-label", "Ecuación");
      mf.value = node.attrs.latex;

      const syncFromField = () => {
        const pos = getPos();
        if (typeof pos !== "number") return;
        if (mf.value === node.attrs.latex) return;
        editor.view.dispatch(
          editor.view.state.tr.setNodeMarkup(pos, undefined, {
            ...node.attrs,
            latex: mf.value,
          }),
        );
      };
      mf.addEventListener("input", syncFromField);

      return {
        dom: mf,
        update(updatedNode) {
          if (updatedNode.type.name !== "mathInline") return false;
          node = updatedNode;
          if (mf.value !== node.attrs.latex) mf.value = node.attrs.latex;
          return true;
        },
        destroy() {
          mf.removeEventListener("input", syncFromField);
        },
        // MathLive maneja su propio teclado/caret dentro del campo — dejar
        // que ProseMirror intercepte esos eventos rompería la edición de
        // la ecuación (flechas, backspace, etc. dejarían de funcionar
        // dentro del campo de matemáticas).
        stopEvent: () => true,
      };
    };
  },
});
