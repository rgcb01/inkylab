import { Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { m } from "../i18n/index.svelte";
import { insertBlockMarker } from "./PageBreakExtension";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Capítulo (ADR-0008, esquema 5; resto del punto 1 del roadmap). Marca de
 * bloque, como la página con formato propio (PageStartExtension): el
 * contenido desde la marca hasta la siguiente (de cualquier tipo) o el
 * final es UN capítulo. Un capítulo:
 *
 * - Tiene identidad propia (`id` estable) y un título editable (texto
 *   libre, mostrado y guardado como atributo — igual que la expresión de
 *   un cálculo; nunca aparece como contenido editable normal del párrafo).
 * - Empieza siempre en hoja nueva: para la paginación (pagination.ts)
 *   cuenta igual que una página con formato propio sin overrides (hereda
 *   el formato del documento, salvo que una marca de página dentro del
 *   capítulo lo cambie).
 * - Delimita el ALCANCE de las variables de cálculo (ADR-0007 §3,
 *   CalculationExtension.ts): una definición es privada a su capítulo por
 *   defecto. Un documento sin capítulos es un único capítulo implícito
 *   (`scope` 0) — exactamente el comportamiento de antes.
 *
 * Se guarda en el HTML como `<div data-chapter-start data-chapter-id="…"
 * data-chapter-title="…">`. Un documento de los esquemas 1–4 no tiene
 * estas marcas: todo su contenido es el capítulo implícito.
 */

export type ChapterStartAttrs = { id: string | null; title: string };

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    chapterStart: {
      setChapterStart: () => ReturnType;
    };
  }
}

/** Capítulos del documento en orden, con su posición (para navegar). */
export function documentChapters(doc: PMNode): { id: string; title: string; pos: number }[] {
  const out: { id: string; title: string; pos: number }[] = [];
  doc.forEach((node, pos) => {
    if (node.type.name === "chapterStart")
      out.push({ id: String(node.attrs.id ?? ""), title: String(node.attrs.title ?? ""), pos });
  });
  return out;
}

function createChapterNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;

    const dom = document.createElement("div");
    dom.className = "chapter-start-marker";

    const caption = document.createElement("span");
    caption.className = "chapter-caption";
    caption.textContent = m.chapter.caption;
    caption.setAttribute("aria-hidden", "true");

    const input = document.createElement("input");
    input.type = "text";
    input.className = "chapter-title-input";
    input.setAttribute("aria-label", m.chapter.titleFieldLabel);
    input.placeholder = m.chapter.titlePlaceholder;
    input.value = node.attrs.title;

    dom.append(caption, input);

    const sync = () => {
      const pos = getPos();
      if (typeof pos !== "number") return;
      if (input.value === node.attrs.title) return;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, title: input.value }),
      );
    };
    input.addEventListener("input", sync);

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        if (input.value !== node.attrs.title) input.value = node.attrs.title;
        return true;
      },
      stopEvent: () => true,
    };
  };
}

export const ChapterStart = Node.create({
  name: "chapterStart",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: idAttribute("chapter-id"),
      title: {
        default: "",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-chapter-title") ?? "",
        renderHTML: (attrs: { title: string }) =>
          attrs.title ? { "data-chapter-title": attrs.title } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-chapter-start]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-chapter-start": "" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      setChapterStart: () => insertBlockMarker("chapterStart", () => ({ id: newId(), title: "" })),
    };
  },

  addProseMirrorPlugins() {
    // Identidad única (uniqueIds.ts): sin id o repetida → una nueva.
    return [uniqueIdPlugin(this.name)];
  },

  addNodeView() {
    return createChapterNodeView();
  },
});
