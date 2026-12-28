import type { NodeViewRendererProps } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import { i18n, m } from "../i18n/index.svelte";
import { isPortableImage, validImageWidth } from "./portableImage";
import { validWrap } from "./figureWrap";
import { requestRelayout } from "./pagination";

const corners = ["nw", "ne", "sw", "se"] as const;
type Corner = (typeof corners)[number];

export function createPortableImageNodeView({
  node: initialNode,
  view,
  getPos,
}: NodeViewRendererProps) {
  let node = initialNode;
  const dom = document.createElement("figure");
  dom.setAttribute("data-ink-figure", "");
  const stage = document.createElement("div");
  stage.className = "ink-image-stage";
  const frame = document.createElement("div");
  frame.className = "ink-image-frame";
  const image = document.createElement("img");
  image.setAttribute("data-ink-image", "");
  image.draggable = false;
  const caption = document.createElement("figcaption");
  frame.append(image);
  stage.append(frame);
  dom.append(stage, caption);

  // La figura está centrada; una esquina mueve ambos lados simétricamente.
  // Rectángulos del DOM en px visuales: funciona también con zoom de página.
  let drag:
    | {
        pointerId: number;
        handle: HTMLButtonElement;
        startX: number;
        startWidth: number;
        stageWidth: number;
        direction: number;
        factor: number;
        original: string;
        next: string;
        moved: boolean;
      }
    | undefined;

  const floating = () => validWrap(node.attrs.wrap) !== "none";
  // En línea, el marco mide un % de la columna y va centrado. Flotante
  // (ADR-0040), la figura entera mide ese % y el marco la llena.
  const paint = (width: string) => {
    if (floating()) {
      dom.style.width = `${width}%`;
      frame.style.width = "100%";
    } else {
      dom.style.width = "";
      frame.style.width = `${width}%`;
    }
  };
  const limitHeight = () => {
    // Limita figuras altas sin deformar el raster ni la caja de selección.
    if (image.naturalWidth && image.naturalHeight) {
      frame.style.maxWidth = `${(100 * image.naturalWidth) / image.naturalHeight}mm`;
    } else {
      frame.style.maxWidth = "";
    }
    requestRelayout(view);
  };
  const render = () => {
    const width = validImageWidth(node.attrs.width);
    if (isPortableImage(node.attrs.src)) {
      if (image.getAttribute("src") !== node.attrs.src) {
        frame.style.maxWidth = "";
        image.src = node.attrs.src;
      }
    } else {
      image.removeAttribute("src");
    }
    image.alt = String(node.attrs.alt ?? "").slice(0, 300);
    image.setAttribute("data-ink-width", width);
    const wrap = validWrap(node.attrs.wrap);
    if (wrap === "none") dom.removeAttribute("data-ink-wrap");
    else dom.setAttribute("data-ink-wrap", wrap);
    caption.textContent = String(node.attrs.caption ?? "").slice(0, 500);
    caption.hidden = !caption.textContent;
    if (!drag) paint(width);
  };

  const bounded = (width: number) => String(Math.max(10, Math.min(100, Math.round(width))));
  const commit = (width: string) => {
    const pos = getPos();
    if (typeof pos !== "number") return;
    const current = view.state.doc.nodeAt(pos);
    if (current !== node || current.attrs.width === width) return;
    const tr = closeHistory(view.state.tr).setNodeMarkup(pos, undefined, {
      ...current.attrs,
      width,
    });
    tr.setSelection(NodeSelection.create(tr.doc, pos));
    view.dispatch(tr);
    // Aísla el gesto de la siguiente edición de texto.
    view.dispatch(closeHistory(view.state.tr));
    requestRelayout(view);
  };
  const endDrag = (apply: boolean) => {
    const active = drag;
    if (!active) return;
    drag = undefined;
    dom.classList.remove("ink-image-resizing");
    if (active.handle.hasPointerCapture(active.pointerId)) {
      active.handle.releasePointerCapture(active.pointerId);
    }
    paint(active.original);
    if (apply && active.moved && active.next !== active.original) commit(active.next);
    requestRelayout(view);
  };

  const handles = corners.map((corner: Corner) => {
    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = `ink-image-handle ink-image-handle-${corner}`;
    handle.dataset.corner = corner;
    handle.tabIndex = -1;
    frame.append(handle);

    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || drag) return;
      // Flotante, el % es de la columna (el padre), no de la figura.
      const column = floating() ? dom.parentElement : stage;
      const stageWidth = column
        ? column.getBoundingClientRect().width -
          (floating()
            ? parseFloat(getComputedStyle(column).paddingLeft) +
              parseFloat(getComputedStyle(column).paddingRight)
            : 0)
        : 0;
      if (stageWidth <= 0) return;
      event.preventDefault();
      const original = validImageWidth(node.attrs.width);
      drag = {
        pointerId: event.pointerId,
        handle,
        startX: event.clientX,
        startWidth: frame.getBoundingClientRect().width,
        stageWidth,
        direction: corner.endsWith("e") ? 1 : -1,
        // Centrada, una esquina mueve los dos lados; flotante, solo uno.
        factor: floating() ? 1 : 2,
        original,
        next: original,
        moved: false,
      };
      dom.classList.add("ink-image-resizing");
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener("pointermove", (event) => {
      const active = drag;
      if (!active || active.pointerId !== event.pointerId) return;
      const delta = (event.clientX - active.startX) * active.direction;
      if (!active.moved && Math.abs(delta) < 2) return;
      active.moved = true;
      active.next = bounded(
        ((active.startWidth + active.factor * delta) / active.stageWidth) * 100,
      );
      paint(active.next);
    });
    handle.addEventListener("pointerup", (event) => {
      if (drag?.pointerId === event.pointerId) endDrag(true);
    });
    handle.addEventListener("pointercancel", () => endDrag(false));
    handle.addEventListener("lostpointercapture", () => endDrag(false));
    handle.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        endDrag(false);
        event.preventDefault();
        view.focus();
        return;
      }
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      commit(
        bounded(
          Number(validImageWidth(node.attrs.width)) + (event.key === "ArrowRight" ? step : -step),
        ),
      );
    });
    return handle;
  });
  const labels = () => {
    for (const handle of handles) {
      const corner = handle.dataset.corner as Corner;
      const label = m.image.resizeHandle(m.image.corners[corner]);
      handle.setAttribute("aria-label", label);
      handle.title = label;
    }
  };
  const offLocale = i18n.onChange(labels);
  labels();
  image.addEventListener("load", limitHeight);
  render();
  if (image.complete) limitHeight();

  return {
    dom,
    update(updated: PMNode) {
      if (updated.type !== node.type) return false;
      if (drag && updated !== node) endDrag(false);
      node = updated;
      render();
      return true;
    },
    selectNode() {
      dom.classList.add("ProseMirror-selectednode");
      // Un único tab stop; las cuatro esquinas funcionan con ratón.
      handles[3].tabIndex = 0;
    },
    deselectNode() {
      endDrag(false);
      dom.classList.remove("ProseMirror-selectednode");
      handles[3].tabIndex = -1;
    },
    stopEvent(event: Event) {
      return event.target instanceof Element && !!event.target.closest(".ink-image-handle");
    },
    ignoreMutation: () => true,
    destroy() {
      endDrag(false);
      image.removeEventListener("load", limitHeight);
      offLocale();
    },
  };
}
