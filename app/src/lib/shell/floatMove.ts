import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import {
  NodeSelection,
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import { m } from "$lib/i18n/index.svelte";
import { isFloatingFigure as isSideFloat, pagePlacement } from "./figureWrap";

/** Se mueve con su manija: a un lado o arriba / abajo de la página. */
const isFloatingFigure = (node: PMNode) => isSideFloat(node) || pagePlacement(node) !== null;

/**
 * Mover una figura flotante o un cuadro de texto (ADR-0073): una figura
 * con el texto alrededor (ADR-0040) o un cuadro de texto (ADR-0069) va
 * anclada al párrafo que sigue. Se mueve arrastrando su manija (la de
 * cuatro flechas, arriba a la izquierda, como el ancla de Word) a otro
 * lugar del texto, o con Alt+Mayús+↑/↓ de a un bloque. Un paso de
 * deshacer.
 */

/** La figura flotante de la selección, si es de primer nivel. */
export function floatAt(state: EditorState): { pos: number; node: PMNode } | null {
  const { selection } = state;
  if (selection instanceof NodeSelection) {
    const $pos = state.doc.resolve(selection.from);
    return $pos.depth === 0 && isFloatingFigure(selection.node)
      ? { pos: selection.from, node: selection.node }
      : null;
  }
  const { $from } = selection;
  if ($from.depth >= 2) {
    const top = $from.node(1);
    if (top.type.name === "textBox") return { pos: $from.before(1), node: top };
  }
  return null;
}

/** Mueve el nodo de primer nivel en `from` para que quede antes del
    bloque de primer nivel número `index` (el número de bloques si va al
    final). Deja la selección en él. */
export function moveFloatTr(state: EditorState, from: number, index: number): Transaction | null {
  const node = state.doc.nodeAt(from);
  if (!node) return null;
  const $from = state.doc.resolve(from);
  if ($from.depth !== 0) return null;
  const current = $from.index(0);
  // Antes de sí mismo o del que le sigue: queda igual.
  if (index === current || index === current + 1) return null;
  let at = 0;
  for (let i = 0; i < index; i++) at += state.doc.child(i).nodeSize;
  const tr = state.tr.delete(from, from + node.nodeSize);
  const to = tr.mapping.map(at, -1);
  tr.insert(to, node);
  tr.setSelection(
    node.type.name === "textBox"
      ? TextSelection.near(tr.doc.resolve(to + 1))
      : NodeSelection.create(tr.doc, to),
  );
  return closeHistory(tr).scrollIntoView();
}

/** Un bloque arriba (-1) o abajo (+1). */
export function stepFloatTr(state: EditorState, dir: -1 | 1): Transaction | null {
  const found = floatAt(state);
  if (!found) return null;
  const index = state.doc.resolve(found.pos).index(0);
  return moveFloatTr(state, found.pos, dir < 0 ? index - 1 : index + 2);
}

export const canStepFloat = (state: EditorState, dir: -1 | 1) => {
  const found = floatAt(state);
  if (!found) return false;
  const index = state.doc.resolve(found.pos).index(0);
  return dir < 0 ? index > 0 : index < state.doc.childCount - 1;
};

const key = new PluginKey("floatMove");

/** Primer nivel: el bloque cuyo DOM contiene el punto, o el más cercano. */
function dropIndex(view: EditorView, y: number, skip: number): { index: number; top: number } {
  const doc = view.state.doc;
  let best = { index: doc.childCount, top: 0 };
  let pos = 0;
  let lastBottom = 0;
  for (let i = 0; i < doc.childCount; i++) {
    const child = doc.child(i);
    const dom = view.nodeDOM(pos);
    pos += child.nodeSize;
    if (!(dom instanceof HTMLElement) || i === skip || isFloatingFigure(child)) continue;
    const r = dom.getBoundingClientRect();
    if (!r.height) continue;
    lastBottom = r.bottom;
    if (y < r.top + r.height / 2) return { index: i, top: r.top };
    best = { index: i + 1, top: r.bottom };
  }
  return best.index === doc.childCount ? { index: doc.childCount, top: lastBottom } : best;
}

export const FloatMove = Extension.create({
  name: "floatMove",
  addKeyboardShortcuts() {
    const step = (dir: -1 | 1) => () => {
      const tr = stepFloatTr(this.editor.state, dir);
      if (!tr) return false;
      this.editor.view.dispatch(tr);
      return true;
    };
    return { "Alt-Shift-ArrowUp": step(-1), "Alt-Shift-ArrowDown": step(1) };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        view(view) {
          const container =
            (view.dom.offsetParent as HTMLElement | null) ?? view.dom.parentElement!;
          const handle = document.createElement("button");
          handle.type = "button";
          handle.className = "float-move-handle";
          handle.setAttribute("aria-label", m.floatMove.handle);
          handle.title = m.floatMove.handleHint;
          handle.tabIndex = -1;
          handle.innerHTML =
            '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 1 5.5 3.5h1.75v3.75H3.5V5.5L1 8l2.5 2.5V8.75h3.75v3.75H5.5L8 15l2.5-2.5H8.75V8.75h3.75v1.75L15 8l-2.5-2.5v1.75H8.75V3.5h1.75z" fill="currentColor"/></svg>';
          handle.hidden = true;
          const guide = document.createElement("div");
          guide.className = "float-move-guide";
          guide.hidden = true;
          container.append(handle, guide);

          let target: number | null = null;
          let hovered: number | null = null;
          let dragging = false;

          const place = () => {
            const pos = dragging ? target : (hovered ?? floatAt(view.state)?.pos ?? null);
            const dom = pos === null ? null : view.nodeDOM(pos);
            if (!dragging) target = pos;
            if (!(dom instanceof HTMLElement) || !view.editable) {
              handle.hidden = true;
              return;
            }
            const c = container.getBoundingClientRect();
            const r = dom.getBoundingClientRect();
            handle.hidden = false;
            handle.style.left = `${r.left - c.left - 11}px`;
            handle.style.top = `${r.top - c.top - 11}px`;
          };

          // Al pasar el ratón por una figura flotante de primer nivel.
          const onMove = (event: MouseEvent) => {
            if (dragging) return;
            const el = (event.target as HTMLElement).closest?.("[data-ink-wrap], aside.text-box");
            let found: number | null = null;
            if (el && view.dom.contains(el)) {
              view.state.doc.forEach((child, offset) => {
                if (found === null && isFloatingFigure(child)) {
                  const dom = view.nodeDOM(offset);
                  if (dom === el || (dom instanceof HTMLElement && dom.contains(el)))
                    found = offset;
                }
              });
            }
            if (found !== hovered && !(event.target === handle)) {
              hovered = found;
              place();
            }
          };
          view.dom.addEventListener("mousemove", onMove);

          handle.addEventListener("pointerdown", (event) => {
            if (target === null || event.button !== 0) return;
            event.preventDefault();
            dragging = true;
            handle.setPointerCapture(event.pointerId);
            const from = target;
            const skip = view.state.doc.resolve(from).index(0);
            let drop: number | null = null;
            const move = (e: PointerEvent) => {
              const d = dropIndex(view, e.clientY, skip);
              drop = d.index;
              const c = container.getBoundingClientRect();
              const v = view.dom.getBoundingClientRect();
              guide.hidden = false;
              guide.style.left = `${v.left - c.left}px`;
              guide.style.width = `${v.width}px`;
              guide.style.top = `${d.top - c.top - 1}px`;
            };
            const up = () => {
              handle.removeEventListener("pointermove", move);
              handle.removeEventListener("pointerup", up);
              handle.removeEventListener("pointercancel", up);
              guide.hidden = true;
              dragging = false;
              hovered = null;
              if (drop !== null) {
                const tr = moveFloatTr(view.state, from, drop);
                if (tr) view.dispatch(tr);
              }
              view.focus();
              place();
            };
            handle.addEventListener("pointermove", move);
            handle.addEventListener("pointerup", up);
            handle.addEventListener("pointercancel", up);
          });

          return {
            update() {
              place();
            },
            destroy() {
              view.dom.removeEventListener("mousemove", onMove);
              handle.remove();
              guide.remove();
            },
          };
        },
      }),
    ];
  },
});
