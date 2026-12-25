import { Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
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

export type ChapterStartAttrs = { id: string | null; title: string; appendix: boolean };

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    chapterStart: {
      /** Capítulo nuevo; con `appendix`, un apéndice (ADR-0024). */
      setChapterStart: (appendix?: boolean) => ReturnType;
    };
  }
}

export type ChapterInfo = {
  id: string;
  title: string;
  pos: number;
  /** Apéndice (ADR-0024): se nombra con letra, A, B, C… */
  appendix: boolean;
  /** "3" para el tercer capítulo, "A" para el primer apéndice. Es lo que
      va delante de los números de su contenido: Figura 3.2, Figura A.1. */
  label: string;
};

/** Letra de un apéndice: 1 → A, 26 → Z, 27 → AA. */
export function appendixLetter(n: number): string {
  let out = "";
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26))
    out = String.fromCharCode(65 + ((k - 1) % 26)) + out;
  return out;
}

/**
 * Capítulos del documento en orden, con su posición y su número. Los
 * capítulos se cuentan 1, 2, 3… y los apéndices aparte, A, B, C…, estén
 * donde estén (ADR-0024).
 */
export function documentChapters(doc: PMNode): ChapterInfo[] {
  const out: ChapterInfo[] = [];
  let chapters = 0;
  let appendices = 0;
  doc.forEach((node, pos) => {
    if (node.type.name !== "chapterStart") return;
    const appendix = !!node.attrs.appendix;
    out.push({
      id: String(node.attrs.id ?? ""),
      title: String(node.attrs.title ?? ""),
      pos,
      appendix,
      label: appendix ? appendixLetter(++appendices) : String(++chapters),
    });
  });
  return out;
}

/** Hace (o deja de hacer) apéndice al capítulo en `pos` (un paso de
    deshacer). */
export function setChapterAppendix(
  view: { state: EditorState; dispatch: (tr: Transaction) => void },
  pos: number,
  appendix: boolean,
) {
  const node = view.state.doc.nodeAt(pos);
  if (node?.type.name !== "chapterStart" || !!node.attrs.appendix === appendix) return;
  view.dispatch(view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, appendix }));
}

/** Cómo se nombra un capítulo: «Capítulo 3», «Apéndice A». */
export function chapterCaption(c: Pick<ChapterInfo, "appendix" | "label">): string {
  return (c.appendix ? m.chapter.appendixCaption : m.chapter.numberedCaption)(c.label);
}

function createChapterNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;

    const dom = document.createElement("div");
    dom.className = "chapter-start-marker";

    const caption = document.createElement("span");
    caption.className = "chapter-caption";
    // El texto («Capítulo 3», «Apéndice A») lo pone una decoración
    // (`--chapter-caption`): depende de los capítulos de antes.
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
      // Apéndice (ADR-0024, esquema 24).
      appendix: {
        default: false,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-chapter-appendix") === "true",
        renderHTML: (attrs: { appendix: boolean }) =>
          attrs.appendix ? { "data-chapter-appendix": "true" } : {},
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
      setChapterStart:
        (appendix = false) =>
        (props) =>
          insertBlockMarker("chapterStart", () => ({ id: newId(), title: "", appendix }))(props),
    };
  },

  addProseMirrorPlugins() {
    // Identidad única (uniqueIds.ts): sin id o repetida → una nueva.
    return [
      uniqueIdPlugin(this.name),
      new Plugin({
        key: new PluginKey("chapterCaptions"),
        props: {
          decorations: (state) =>
            DecorationSet.create(
              state.doc,
              documentChapters(state.doc).map((c) => {
                const node = state.doc.nodeAt(c.pos)!;
                const text = chapterCaption(c).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
                return Decoration.node(c.pos, c.pos + node.nodeSize, {
                  style: `--chapter-caption: "${text}"`,
                  class: c.appendix ? "chapter-appendix" : "",
                });
              }),
            ),
        },
      }),
    ];
  },

  addNodeView() {
    return createChapterNodeView();
  },
});
