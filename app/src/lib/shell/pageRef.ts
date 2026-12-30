import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { pageOf, sheetLabels } from "./documentIndex";
import { onLayoutChange, paginationKey } from "./pagination";
import { dispatchQuietly } from "./quietDispatch";
import { hasPageRefs, idPositions, targetNodeId } from "./pageRefIds";

export { hasPageRefs, idPositions, targetNodeId };

/**
 * Referencia a página (ADR-0066): una referencia cruzada con
 * `data-xref-page` muestra el número de la hoja donde está su destino
 * («ver la página 12»), como el campo PAGEREF de Word. El número sale de
 * la paginación: se mide después de cada cambio y va en una decoración,
 * nunca en el documento.
 */

/** Títulos con id y texto: también se citan por su página. */
export function headingTargets(state: EditorState): { id: string; text: string; level: number }[] {
  const out: { id: string; text: string; level: number }[] = [];
  state.doc.descendants((node) => {
    if (node.type.name === "heading" && node.attrs.id && node.textContent.trim()) {
      out.push({
        id: String(node.attrs.id),
        text: node.textContent.trim(),
        level: Number(node.attrs.level) || 1,
      });
    }
    return node.type.name !== "heading";
  });
  return out;
}

const key = new PluginKey<DecorationSet>("pageRef");

function measure(view: EditorView): DecorationSet {
  const { doc } = view.state;
  if (!hasPageRefs(doc)) return DecorationSet.empty;
  const ids = idPositions(doc);
  const sheets = sheetLabels(view);
  const decos: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== "crossRef" || !node.attrs.page) return true;
    const at = ids.get(targetNodeId(String(node.attrs.target ?? "")));
    const page = at === undefined ? null : pageOf(view, at, sheets);
    decos.push(
      Decoration.node(pos, pos + node.nodeSize, {
        style: `--xref-page: "${page ?? "?"}"`,
      }),
    );
    return false;
  });
  return DecorationSet.create(doc, decos);
}

const signature = (set: DecorationSet, state: EditorState) =>
  set
    .find(0, state.doc.content.size)
    .map(
      (d) =>
        `${d.from}:${(d as unknown as { type: { attrs: { style: string } } }).type.attrs.style}`,
    )
    .join("|");

export const PageRefExtension = Extension.create({
  name: "pageRef",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, old) => tr.getMeta(key) ?? old.map(tr.mapping, tr.doc),
        },
        props: { decorations: (state) => key.getState(state) },
        view: (view) => {
          let frame = 0;
          const schedule = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
              if (view.isDestroyed) return;
              const next = measure(view);
              const current = key.getState(view.state)!;
              if (signature(next, view.state) === signature(current, view.state)) return;
              dispatchQuietly(view, (state) =>
                state.tr.setMeta(key, next).setMeta("addToHistory", false),
              );
            });
          };
          // Las hojas se mueven sin transacción (paginación): también.
          const stop = onLayoutChange(view, schedule);
          schedule();
          return {
            // También cuando la paginación mueve los cortes (una transacción
            // sin cambios al documento).
            update: (_view, prev) => {
              if (
                prev.doc !== view.state.doc ||
                paginationKey.getState(prev) !== paginationKey.getState(view.state)
              )
                schedule();
            },
            destroy: () => {
              stop();
              cancelAnimationFrame(frame);
            },
          };
        },
      }),
    ];
  },
});
