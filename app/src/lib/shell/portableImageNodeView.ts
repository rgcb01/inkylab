import type { NodeViewRendererProps } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import { i18n, m } from "../i18n/index.svelte";
import {
  clampCrop,
  cropString,
  cropVisible,
  hasCrop,
  isPortableImage,
  parseCrop,
  validImageWidth,
  type ImageCrop,
} from "./portableImage";
import { IMAGE_CROP_EVENT, imageCrop } from "./imageCrop.svelte";
import { isSideWrap, validWrap } from "./figureWrap";
import { requestRelayout } from "./pagination";

const corners = ["nw", "ne", "sw", "se"] as const;
type Corner = (typeof corners)[number];
const sides = ["n", "e", "s", "w"] as const;
type Side = (typeof sides)[number];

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
  // Recorte (ADR-0041): la imagen entera dentro de una ventana que
  // muestra solo la parte visible.
  const clip = document.createElement("div");
  clip.className = "ink-image-clip";
  clip.append(image);
  frame.append(clip);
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

  // Arrastre de un lado en el modo «Recortar» (ADR-0041).
  let cropDrag:
    | {
        pointerId: number;
        handle: HTMLButtonElement;
        side: Side;
        startX: number;
        startY: number;
        fullWidth: number;
        fullHeight: number;
        factor: number;
        original: ImageCrop;
        originalWidth: number;
        next: ImageCrop;
        moved: boolean;
      }
    | undefined;
  let cropping = false;

  // Arriba o abajo de la página (ADR-0074) va a todo el ancho, como en línea.
  const floating = () => isSideWrap(validWrap(node.attrs.wrap));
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
  /** Muestra solo la parte visible de la imagen (ADR-0041). */
  const applyCrop = (crop: ImageCrop) => {
    const { x, y } = cropVisible(crop);
    if (hasCrop(crop) && image.naturalWidth && image.naturalHeight) {
      clip.classList.add("ink-image-cropped");
      clip.style.aspectRatio = `${image.naturalWidth * x} / ${image.naturalHeight * y}`;
      image.style.width = `${100 / x}%`;
      image.style.height = `${100 / y}%`;
      image.style.left = `${-crop.left / x}%`;
      image.style.top = `${-crop.top / y}%`;
    } else {
      clip.classList.remove("ink-image-cropped");
      clip.style.aspectRatio = "";
      image.style.width = image.style.height = image.style.left = image.style.top = "";
    }
    // Limita figuras altas (100 mm) sin deformar el raster ni la caja de
    // selección: con recorte, por la proporción de lo visible.
    if (image.naturalWidth && image.naturalHeight) {
      frame.style.maxWidth = `${(100 * image.naturalWidth * x) / (image.naturalHeight * y)}mm`;
    } else {
      frame.style.maxWidth = "";
    }
  };
  const limitHeight = () => {
    applyCrop(cropDrag?.next ?? parseCrop(node.attrs.crop));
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
    const crop = cropString(parseCrop(node.attrs.crop));
    if (crop) image.setAttribute("data-ink-crop", crop);
    else image.removeAttribute("data-ink-crop");
    const wrap = validWrap(node.attrs.wrap);
    if (wrap === "none") dom.removeAttribute("data-ink-wrap");
    else dom.setAttribute("data-ink-wrap", wrap);
    caption.textContent = String(node.attrs.caption ?? "").slice(0, 500);
    caption.hidden = !caption.textContent;
    if (!drag && !cropDrag) {
      paint(width);
      applyCrop(parseCrop(node.attrs.crop));
    }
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
  // --- Recortar (ADR-0041) ---
  /** Ancho que conserva la escala al cambiar lo visible a lo ancho. */
  const scaledWidth = (width: number, from: ImageCrop, to: ImageCrop) =>
    (width * cropVisible(to).x) / cropVisible(from).x;
  const commitCrop = (crop: ImageCrop, width: string) => {
    const pos = getPos();
    if (typeof pos !== "number") return;
    const current = view.state.doc.nodeAt(pos);
    if (current !== node) return;
    const text = cropString(crop);
    if (current.attrs.crop === text && current.attrs.width === width) return;
    const tr = closeHistory(view.state.tr).setNodeMarkup(pos, undefined, {
      ...current.attrs,
      crop: text,
      width,
    });
    tr.setSelection(NodeSelection.create(tr.doc, pos));
    view.dispatch(tr);
    view.dispatch(closeHistory(view.state.tr));
    requestRelayout(view);
  };
  const endCropDrag = (apply: boolean) => {
    const active = cropDrag;
    if (!active) return;
    cropDrag = undefined;
    if (active.handle.hasPointerCapture(active.pointerId)) {
      active.handle.releasePointerCapture(active.pointerId);
    }
    if (apply && active.moved) {
      commitCrop(
        active.next,
        bounded(scaledWidth(active.originalWidth, active.original, active.next)),
      );
    }
    render();
    requestRelayout(view);
  };
  /** Mueve un lado: `delta` en fracción de la imagen entera; positivo
      recorta más. */
  const movedSide = (crop: ImageCrop, side: Side, delta: number): ImageCrop => {
    const key = ({ n: "top", e: "right", s: "bottom", w: "left" } as const)[side];
    return clampCrop({ ...crop, [key]: crop[key] + delta * 100 });
  };
  const setCropping = (on: boolean) => {
    if (cropping === on) return;
    if (!on) endCropDrag(true);
    cropping = on;
    dom.classList.toggle("ink-image-cropping", on);
    imageCrop.active = on;
    for (const h of cropHandles) h.tabIndex = on ? 0 : -1;
    if (on) cropHandles[1].focus();
  };
  const cropHandles = sides.map((side: Side) => {
    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = `ink-image-crop-handle ink-image-crop-handle-${side}`;
    handle.dataset.side = side;
    handle.tabIndex = -1;
    frame.append(handle);
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || cropDrag || !cropping) return;
      const rect = clip.getBoundingClientRect();
      const original = parseCrop(node.attrs.crop);
      const visible = cropVisible(original);
      if (rect.width <= 0 || rect.height <= 0) return;
      event.preventDefault();
      cropDrag = {
        pointerId: event.pointerId,
        handle,
        side,
        startX: event.clientX,
        startY: event.clientY,
        fullWidth: rect.width / visible.x,
        fullHeight: rect.height / visible.y,
        // Centrada, el marco se recentra: el lado se mueve la mitad.
        factor: floating() || side === "n" || side === "s" ? 1 : 2,
        original,
        originalWidth: Number(validImageWidth(node.attrs.width)),
        next: original,
        moved: false,
      };
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener("pointermove", (event) => {
      const active = cropDrag;
      if (!active || active.pointerId !== event.pointerId) return;
      const dx = event.clientX - active.startX;
      const dy = event.clientY - active.startY;
      if (!active.moved && Math.hypot(dx, dy) < 2) return;
      active.moved = true;
      const delta =
        side === "n"
          ? dy / active.fullHeight
          : side === "s"
            ? -dy / active.fullHeight
            : side === "w"
              ? (dx * active.factor) / active.fullWidth
              : (-dx * active.factor) / active.fullWidth;
      active.next = movedSide(active.original, side, delta);
      applyCrop(active.next);
      const width = Math.min(100, scaledWidth(active.originalWidth, active.original, active.next));
      paint(String(width));
    });
    handle.addEventListener("pointerup", (event) => {
      if (cropDrag?.pointerId === event.pointerId) endCropDrag(true);
    });
    handle.addEventListener("pointercancel", () => endCropDrag(false));
    handle.addEventListener("lostpointercapture", () => endCropDrag(false));
    handle.addEventListener("keydown", (event) => {
      if (event.key === "Escape" || event.key === "Enter") {
        event.preventDefault();
        setCropping(false);
        view.focus();
        return;
      }
      const inward: Record<Side, string> = {
        n: "ArrowDown",
        e: "ArrowLeft",
        s: "ArrowUp",
        w: "ArrowRight",
      };
      const outward: Record<Side, string> = {
        n: "ArrowUp",
        e: "ArrowRight",
        s: "ArrowDown",
        w: "ArrowLeft",
      };
      const sign = event.key === inward[side] ? 1 : event.key === outward[side] ? -1 : 0;
      if (!sign) return;
      event.preventDefault();
      const step = (event.shiftKey ? 5 : 1) / 100;
      const original = parseCrop(node.attrs.crop);
      const next = movedSide(original, side, sign * step);
      const width = Number(validImageWidth(node.attrs.width));
      commitCrop(next, bounded(scaledWidth(width, original, next)));
    });
    return handle;
  });
  const onCropEvent = () => setCropping(!cropping);
  dom.addEventListener(IMAGE_CROP_EVENT, onCropEvent);

  const labels = () => {
    for (const handle of handles) {
      const corner = handle.dataset.corner as Corner;
      const label = m.image.resizeHandle(m.image.corners[corner]);
      handle.setAttribute("aria-label", label);
      handle.title = label;
    }
    for (const handle of cropHandles) {
      const label = m.image.cropHandle(m.image.sides[handle.dataset.side as Side]);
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
      if (cropDrag && updated !== node) endCropDrag(false);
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
      setCropping(false);
      dom.classList.remove("ProseMirror-selectednode");
      handles[3].tabIndex = -1;
    },
    stopEvent(event: Event) {
      return (
        event.target instanceof Element &&
        !!event.target.closest(".ink-image-handle, .ink-image-crop-handle")
      );
    },
    ignoreMutation: () => true,
    destroy() {
      endDrag(false);
      if (cropping) imageCrop.active = false;
      cropDrag = undefined;
      dom.removeEventListener(IMAGE_CROP_EVENT, onCropEvent);
      image.removeEventListener("load", limitHeight);
      offLocale();
    },
  };
}
