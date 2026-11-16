import type { NodeViewRendererProps } from "@tiptap/core";
import { MathfieldElement } from "./mathliveSetup";

/**
 * Fábrica compartida del `NodeView` de un campo de matemáticas real
 * (MathLive) — usada tanto por la ecuación en línea (`MathInlineExtension`)
 * como por la ecuación en bloque (`MathBlockExtension`, M07 continuación).
 * La única diferencia real entre ambas es el tipo de nodo (inline vs
 * block), la etiqueta accesible y la clase CSS para el tamaño/layout —
 * toda la lógica de sincronización LaTeX↔nodo es idéntica, así que vive
 * una sola vez aquí en vez de duplicarse.
 */
export function createMathNodeView(cssClass: string, ariaLabel: string, block = false) {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;
    // Contenedor propio: ProseMirror marca con contenteditable="false" el
    // `dom` de todo nodo sin contenido editable, y MathLive 0.111 se vuelve
    // de SOLO LECTURA si su elemento tiene ese atributo (no se podía
    // escribir en ninguna ecuación; probado en
    // tests/e2e/math-equation.spec.ts). Con el contenedor, el atributo cae
    // en el contenedor y el <math-field> queda editable.
    const wrapper = document.createElement(block ? "div" : "span");
    wrapper.className = block ? "math-node math-node-block" : "math-node";
    const mf = new MathfieldElement();
    wrapper.appendChild(mf);
    mf.classList.add(cssClass);
    mf.setAttribute("aria-label", ariaLabel);
    mf.value = node.attrs.latex;
    // D05: una ecuación vacía no tiene cromo en reposo (D03) y quedaba
    // invisible (4 px de ancho). La clase `empty` la dibuja como un hueco
    // punteado hasta que tenga contenido (ver DocumentEditor.svelte).
    const markEmpty = () => mf.classList.toggle("empty", mf.value.trim() === "");
    markEmpty();

    const syncFromField = () => {
      markEmpty();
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
      dom: wrapper,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        if (mf.value !== node.attrs.latex) mf.value = node.attrs.latex;
        markEmpty();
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
}
