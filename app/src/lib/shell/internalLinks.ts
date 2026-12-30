import { Extension } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { internalLinkTarget } from "./linkAddress";
import { numberingOf, referenceLabel } from "./numbering";
import { headingTargets } from "./pageRef";
import { idPositions } from "./pageRefIds";

/**
 * Vínculos a un lugar del documento (ADR-0071): el hipervínculo lleva
 * «#id» de un título, una figura, una tabla o una ecuación. Ctrl+clic
 * (⌘+clic) lleva al destino. Si el destino ya no existe, el vínculo se
 * marca como roto, como las referencias cruzadas.
 */

/** Destinos posibles, en orden del documento. */
export function linkTargets(state: EditorState): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const seen = new Set<string>();
  const ids = idPositions(state.doc);
  const numbered = [...numberingOf(state).entries()]
    // Solo bloques enteros (sin renglones de ecuación, ADR-0058).
    .filter(([id, n]) => !n.alias && !id.includes("#") && ids.has(id))
    .map(([id, n]) => ({
      pos: ids.get(id)!,
      value: id,
      label:
        n.kind === "equation"
          ? `${m.numbering.equation} ${referenceLabel(n)}${n.caption ? `: ${n.caption}` : ""}`
          : `${referenceLabel(n)}${n.caption ? `: ${n.caption}` : ""}`,
    }));
  const headings = headingTargets(state).map((h) => ({
    pos: ids.get(h.id) ?? 0,
    value: h.id,
    label: `${m.pageRef.heading} ${h.level}: ${h.text}`,
  }));
  for (const t of [...numbered, ...headings].sort((a, b) => a.pos - b.pos)) {
    if (seen.has(t.value)) continue;
    seen.add(t.value);
    out.push({ value: t.value, label: t.label });
  }
  return out;
}

/** Lleva el cursor al destino y lo muestra. */
export function goToLinkTarget(view: EditorView, target: string): boolean {
  const pos = idPositions(view.state.doc).get(target);
  if (pos === undefined) return false;
  const tr = view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos + 1)));
  view.dispatch(tr.scrollIntoView());
  view.focus();
  // El destino a la vista (scrollIntoView del cursor puede quedar abajo).
  const dom = view.nodeDOM(pos);
  if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "center" });
  return true;
}

const key = new PluginKey<DecorationSet>("internalLinks");

function decorate(state: EditorState): DecorationSet {
  let ids: Map<string, number> | null = null;
  const decos: Decoration[] = [];
  state.doc.descendants((node, pos) => {
    if (!node.isText) return true;
    const link = node.marks.find((mk) => mk.type.name === "link");
    const target = link ? internalLinkTarget(link.attrs.href) : null;
    if (!target) return false;
    ids ??= idPositions(state.doc);
    const ok = ids.has(target);
    decos.push(
      Decoration.inline(pos, pos + node.nodeSize, {
        class: ok ? "link-internal" : "link-broken",
        title: ok ? m.internalLink.follow : m.internalLink.broken,
      }),
    );
    return false;
  });
  return DecorationSet.create(state.doc, decos);
}

export const InternalLinks = Extension.create({
  name: "internalLinks",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        state: {
          init: (_, state) => decorate(state),
          apply: (tr, old, _prev, state) => (tr.docChanged ? decorate(state) : old),
        },
        props: {
          decorations: (state) => key.getState(state),
          handleClick(view, pos, event) {
            if (!(event.ctrlKey || event.metaKey) || event.button !== 0) return false;
            const $pos = view.state.doc.resolve(pos);
            const marks = [...($pos.nodeAfter?.marks ?? []), ...($pos.nodeBefore?.marks ?? [])];
            const link = marks.find((mk) => mk.type.name === "link");
            const target = link ? internalLinkTarget(link.attrs.href) : null;
            return target ? goToLinkTarget(view, target) : false;
          },
        },
      }),
    ];
  },
});
