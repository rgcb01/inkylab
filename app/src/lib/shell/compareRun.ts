import { closeHistory } from "@tiptap/pm/history";
import { m } from "../i18n/index.svelte";
import { activeEditorState } from "./activeEditorState.svelte";
import { notices, describeError } from "./notices.svelte";
import { neighbourChange, SKIP_TRACKING } from "./trackChanges";

/**
 * Compara el documento activo con otra versión (`.engnb` como texto) y
 * deja las diferencias como cambios marcados (ADR-0085). La usan Revisar ›
 * Comparar y el historial de versiones (ADR-0093). `author` firma los
 * cambios (por omisión, el título de la otra versión). Devuelve si marcó.
 *
 * `since`: marca lo que cambió desde la otra versión (la del historial):
 * aceptar todo deja el documento como está y rechazar todo vuelve a ella.
 * Sin él, como Revisar › Comparar: aceptar todo da la otra versión.
 */
export async function compareActiveWith(
  text: string,
  name: string,
  opts: { author?: string; since?: boolean } = {},
): Promise<boolean> {
  const editor = activeEditorState.editor;
  if (!editor) return false;
  if (neighbourChange(editor.state, 1) || neighbourChange(editor.state, -1)) {
    notices.reportError(m.compare.pendingChanges);
    return false;
  }
  const [{ parseVersion }, { compareDocs }, { newId }] = await Promise.all([
    import("./compareFiles"),
    import("./compareDocs"),
    import("./uniqueIds"),
  ]);
  try {
    const { state } = editor.view;
    const other = parseVersion(text, state.schema);
    const label = opts.author ?? other.title;
    const [from, to] = opts.since ? [other.doc, state.doc] : [state.doc, other.doc];
    const result = compareDocs(from, to, {
      author: label,
      date: new Date().toISOString(),
      newId,
    });
    if (!result.changes && !result.untracked) {
      notices.reportInfo(m.compare.same(label));
      return false;
    }
    // Un paso de deshacer propio: sin `closeHistory`, pegar y comparar en
    // menos de medio segundo se deshacían juntos.
    editor.view.dispatch(
      closeHistory(
        state.tr
          .replaceWith(0, state.doc.content.size, result.content)
          .setMeta(SKIP_TRACKING, true),
      ).scrollIntoView(),
    );
    notices.reportInfo(m.compare.done(label, result.changes, result.untracked));
    return true;
  } catch (e) {
    notices.reportError(m.compare.failed(name, describeError(e)));
    return false;
  } finally {
    editor.view.focus();
  }
}
