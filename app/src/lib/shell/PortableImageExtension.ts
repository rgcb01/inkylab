import { Node } from "@tiptap/core";
import type { DOMOutputSpec } from "@tiptap/pm/model";
import { isPortableImage, validImageWidth } from "./portableImage";

function readImage(element: HTMLElement, caption = "") {
  const src = element.getAttribute("src");
  return isPortableImage(src)
    ? {
        src,
        alt: (element.getAttribute("alt") ?? "").slice(0, 300),
        width: validImageWidth(element.getAttribute("data-ink-width")),
        caption: caption.slice(0, 500),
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
    };
  },
  parseHTML() {
    return [
      {
        tag: "figure[data-ink-figure]",
        getAttrs: (element) => {
          const image = element.querySelector<HTMLElement>("img[data-ink-image]");
          return image
            ? readImage(image, element.querySelector("figcaption")?.textContent ?? "")
            : false;
        },
      },
      {
        tag: "img[data-ink-image]",
        getAttrs: (element) => readImage(element),
      },
    ];
  },
  renderHTML({ node }) {
    const width = validImageWidth(node.attrs.width);
    const alt = String(node.attrs.alt ?? "").slice(0, 300);
    const caption = String(node.attrs.caption ?? "").slice(0, 500);
    const figure: [string, Record<string, string>, ...DOMOutputSpec[]] = [
      "figure",
      { "data-ink-figure": "" },
      [
        "img",
        {
          "data-ink-image": "",
          "data-ink-width": width,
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
