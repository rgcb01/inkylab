import { Node } from "@tiptap/core";
import { isPortableImage, validImageWidth } from "./portableImage";

/** Imagen atómica portable. El resultado visible se deriva de atributos
    validados, no de HTML o CSS arbitrario del archivo. */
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
    };
  },
  parseHTML() {
    return [
      {
        tag: "img[data-ink-image]",
        getAttrs: (element) => {
          const src = element.getAttribute("src");
          return isPortableImage(src)
            ? {
                src,
                alt: (element.getAttribute("alt") ?? "").slice(0, 300),
                width: validImageWidth(element.getAttribute("data-ink-width")),
              }
            : false;
        },
      },
    ];
  },
  renderHTML({ node }) {
    const width = validImageWidth(node.attrs.width);
    const alt = String(node.attrs.alt ?? "").slice(0, 300);
    return [
      "img",
      {
        "data-ink-image": "",
        "data-ink-width": width,
        alt,
        ...(isPortableImage(node.attrs.src) ? { src: node.attrs.src } : {}),
        style: `width: ${width}%`,
      },
    ];
  },
});
