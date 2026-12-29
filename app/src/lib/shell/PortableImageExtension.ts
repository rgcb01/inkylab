import { Node } from "@tiptap/core";
import type { DOMOutputSpec } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { cropString, isPortableImage, parseCrop, validImageWidth } from "./portableImage";
import { validWrap } from "./figureWrap";
import { createPortableImageNodeView } from "./portableImageNodeView";

function readImage(element: HTMLElement, caption = "", wrap: string | null = null) {
  const src = element.getAttribute("src");
  return isPortableImage(src)
    ? {
        src,
        alt: (element.getAttribute("alt") ?? "").slice(0, 300),
        width: validImageWidth(element.getAttribute("data-ink-width")),
        caption: caption.slice(0, 500),
        wrap: validWrap(wrap),
        crop: cropString(parseCrop(element.getAttribute("data-ink-crop"))),
      }
    : false;
}

/** Figura atómica portable. Conserva el formato de imagen anterior
    y permite un pie de figura sin HTML arbitrario. */
export const PortableImage = Node.create({
  name: "portableImage",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,
  addAttributes() {
    return {
      src: { default: "", rendered: false },
      alt: { default: "", rendered: false },
      width: { default: "75", rendered: false },
      caption: { default: "", rendered: false },
      // Texto alrededor (ADR-0040): en `<figure data-ink-wrap>`.
      wrap: { default: "none", rendered: false },
      // Recorte (ADR-0041): en `<img data-ink-crop="t r b l">`.
      crop: { default: "", rendered: false },
    };
  },
  parseHTML() {
    return [
      {
        tag: "figure[data-ink-figure]",
        getAttrs: (element) => {
          const image = element.querySelector<HTMLElement>("img[data-ink-image]");
          return image
            ? readImage(
                image,
                element.querySelector("figcaption")?.textContent ?? "",
                element.getAttribute("data-ink-wrap"),
              )
            : false;
        },
      },
      {
        tag: "img[data-ink-image]",
        getAttrs: (element) => readImage(element),
      },
    ];
  },
  addNodeView() {
    return createPortableImageNodeView;
  },
  renderHTML({ node }) {
    const width = validImageWidth(node.attrs.width);
    const alt = String(node.attrs.alt ?? "").slice(0, 300);
    const caption = String(node.attrs.caption ?? "").slice(0, 500);
    const wrap = validWrap(node.attrs.wrap);
    const crop = cropString(parseCrop(node.attrs.crop));
    const figure: [string, Record<string, string>, ...DOMOutputSpec[]] = [
      "figure",
      { "data-ink-figure": "", ...(wrap === "none" ? {} : { "data-ink-wrap": wrap }) },
      [
        "img",
        {
          "data-ink-image": "",
          "data-ink-width": width,
          ...(crop ? { "data-ink-crop": crop } : {}),
          alt,
          ...(isPortableImage(node.attrs.src) ? { src: node.attrs.src } : {}),
          style: `width: ${width}%`,
        },
      ],
    ];
    if (caption) figure.push(["figcaption", {}, caption]);
    return figure;
  },
});

/** Inserta la figura y garantiza un cursor de texto real a continuación.
 * ProseMirror puede ajustar la posición al encajar un bloque dentro de
 * un párrafo. No se puede sumar nodeSize a la posición original.
 * TextSelection.near también puede devolver NodeSelection al final del
 * documento; escribir en ese estado reemplazaría la figura.
 */
export function insertPortableImage(view: EditorView, src: string, alt: string): boolean {
  if (!isPortableImage(src)) return false;
  const { state } = view;
  const type = state.schema.nodes.portableImage;
  const paragraph = state.schema.nodes.paragraph;
  if (!type || !paragraph) return false;

  const image = type.create({ src, alt: alt.slice(0, 300), width: "75" });
  const tr = state.tr.insert(state.selection.to, image);
  // Busca el nodo recién insertado, no otro con los mismos atributos.
  let imagePos: number | undefined;
  tr.doc.descendants((node, pos) => {
    if (node === image) {
      imagePos = pos;
      return false;
    }
    return true;
  });
  if (imagePos === undefined) return false;

  const after = imagePos + image.nodeSize;
  const boundary = tr.doc.resolve(after);
  if (!boundary.nodeAfter?.isTextblock) {
    const index = boundary.index();
    if (!boundary.parent.canReplaceWith(index, index, paragraph)) return false;
    tr.insert(after, paragraph.create());
  }
  // El bloque siguiente existe y admite texto; nunca seleccionar un átomo.
  const cursor = tr.doc.resolve(after + 1);
  if (!cursor.parent.isTextblock) return false;
  tr.setSelection(TextSelection.create(tr.doc, cursor.pos));
  view.dispatch(tr.scrollIntoView());
  view.focus();
  return true;
}
