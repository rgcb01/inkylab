import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { AddMarkStep, RemoveMarkStep, ReplaceStep } from "@tiptap/pm/transform";
import { DecorationSet } from "@tiptap/pm/view";
import { i18n } from "$lib/i18n/index.svelte";

/** Bloques cuyo texto sí cuenta para algo de fuera (las citas muestran
    el autor y el año de su entrada de bibliografía). */
const TEXT_MATTERS = new Set(["bibliography", "bibEntry"]);

/**
 * ¿La transacción solo escribe o borra texto dentro de un mismo párrafo
 * (o título), sin tocar ningún nodo? Es lo que pasa con cada tecla, y
 * entonces lo que depende de la estructura del documento (números de
 * figura, etiquetas de cita, ids) no cambia: basta trasladar lo de antes
 * (ADR-0087). Ante la duda, `false`.
 */
export function isPlainTextEdit(tr: Transaction): boolean {
  return tr.steps.every((step, i) => {
    if (step instanceof AddMarkStep || step instanceof RemoveMarkStep) return true;
    if (!(step instanceof ReplaceStep)) return false;
    const { from, to, slice } = step;
    if (slice.openStart || slice.openEnd) return false;
    let ok = true;
    slice.content.forEach((n) => {
      if (!n.isText) ok = false;
    });
    if (!ok) return false;
    const doc = tr.docs[i];
    const $from = doc.resolve(from);
    if (!$from.parent.isTextblock || to > $from.end()) return false;
    for (let d = $from.depth; d > 0; d--)
      if (TEXT_MATTERS.has($from.node(d).type.name)) return false;
    doc.nodesBetween(from, to, (n) => {
      if (n.isInline && !n.isText) ok = false;
      return ok;
    });
    return ok;
  });
}

type Cached = { set: DecorationSet | null; dep: unknown };

/**
 * Plugin con decoraciones que dependen de la estructura del documento:
 * se arman cuando hacen falta y, tras una edición de solo texto, se
 * trasladan en vez de rehacerse (antes se rehacían en cada redibujo,
 * recorriendo el libro entero con cada tecla). `dep`: lo que, además del
 * documento, cambia lo que muestran (por omisión, el idioma).
 * `invalidate`: transacciones que obligan a rehacerlas aunque no cambien
 * el documento.
 */
export function cachedDecorations(
  name: string,
  build: (state: EditorState) => DecorationSet,
  opts: { dep?: (state: EditorState) => unknown; invalidate?: (tr: Transaction) => boolean } = {},
): Plugin<Cached> {
  const key = new PluginKey<Cached>(name);
  const dep = opts.dep ?? (() => i18n.locale);
  return new Plugin<Cached>({
    key,
    state: {
      init: () => ({ set: null, dep: undefined }),
      apply(tr, value) {
        if (opts.invalidate?.(tr)) return { set: null, dep: undefined };
        if (!tr.docChanged) return value;
        if (value.set && isPlainTextEdit(tr))
          return { set: value.set.map(tr.mapping, tr.doc), dep: value.dep };
        return { set: null, dep: undefined };
      },
    },
    props: {
      decorations(state) {
        const value = key.getState(state);
        if (!value) return build(state);
        const now = dep(state);
        // Se arma aquí y no en `apply`: aquí ya está al día el estado de
        // todos los plugins (p. ej. la numeración) de esta transacción.
        if (!value.set || value.dep !== now) {
          value.set = build(state);
          value.dep = now;
        }
        return value.set;
      },
    },
  });
}
