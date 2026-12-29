import type { EditorView } from "@tiptap/pm/view";
import { NodeSelection } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import {
  clampCrop,
  cropString,
  cropVisible,
  parseCrop,
  validImageWidth,
  type ImageCrop,
} from "./portableImage";
import { requestRelayout } from "./pagination";

/**
 * Modo «Recortar» de la imagen (ADR-0041): a lo sumo una imagen a la vez.
 * La vista de la imagen lo prende y lo apaga; la cinta lo lee para marcar
 * el comando y para salir del modo.
 */
export const imageCrop = $state({ active: false });

/** Evento que la cinta manda al `<figure>` seleccionado para entrar o
    salir del modo. */
export const IMAGE_CROP_EVENT = "ink-image-crop";

/** Guarda un recorte en la imagen de `pos`, con el ancho ajustado para
    que no cambie la escala (lo recortado a lo ancho achica la figura). */
export function setImageCrop(view: EditorView, pos: number, crop: ImageCrop): void {
  const node = view.state.doc.nodeAt(pos);
  if (node?.type.name !== "portableImage") return;
  const before = parseCrop(node.attrs.crop);
  const next = clampCrop(crop);
  const text = cropString(next);
  if (text === cropString(before)) return;
  const width = Number(validImageWidth(node.attrs.width));
  const scaled = (width * cropVisible(next).x) / cropVisible(before).x;
  // Cada cambio de recorte es un paso propio de deshacer.
  const tr = closeHistory(view.state.tr).setNodeMarkup(pos, undefined, {
    ...node.attrs,
    crop: text,
    width: String(Math.max(10, Math.min(100, Math.round(scaled)))),
  });
  tr.setSelection(NodeSelection.create(tr.doc, pos));
  view.dispatch(tr);
  view.dispatch(closeHistory(view.state.tr));
  requestRelayout(view);
}
