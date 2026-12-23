import type { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { activeEditorState } from "./activeEditorState.svelte";
import { numberingOf } from "./numbering";

/**
 * Diálogo "Referencia cruzada" (ADR-0017): elige una figura, tabla o
 * ecuación numerada y la inserta en el cursor.
 */
let target = $state.raw<Editor | null>(null);

function canInsert(editor: Editor | null): boolean {
  if (!editor || editor.isDestroyed) return false;
  const { selection } = editor.state;
  if (!(selection instanceof TextSelection) || !selection.$from.parent.isTextblock) return false;
  return numberingOf(editor.state).size > 0;
}

export const crossRefDialog = {
  get editor() {
    return target;
  },
  canOpen() {
    void activeEditorState.version;
    return canInsert(activeEditorState.editor);
  },
  open() {
    const editor = activeEditorState.editor;
    if (canInsert(editor)) target = editor;
  },
  insert(id: string) {
    const editor = target;
    target = null;
    if (!editor || editor.isDestroyed) return;
    editor.chain().focus().insertCrossRef(id).run();
  },
  close() {
    const editor = target;
    target = null;
    requestAnimationFrame(() => {
      if (editor && !editor.isDestroyed && activeEditorState.editor === editor) editor.view.focus();
    });
  },
};
