import type { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { activeEditorState } from "./activeEditorState.svelte";
import { bibliographyEntries } from "./references";

/**
 * Diálogo "Insertar cita" (ADR-0020): elige una referencia de la
 * bibliografía y la cita en el cursor.
 */
let target = $state.raw<Editor | null>(null);

function canInsert(editor: Editor | null): boolean {
  if (!editor || editor.isDestroyed) return false;
  const { selection } = editor.state;
  if (!(selection instanceof TextSelection) || !selection.$from.parent.isTextblock) return false;
  // Una cita dentro de la propia bibliografía no tiene sentido.
  if (selection.$from.parent.type.name === "bibEntry") return false;
  return bibliographyEntries(editor.state.doc).some((e) => e.text);
}

export const citationDialog = {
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
  insert(id: string, narrative = false) {
    const editor = target;
    target = null;
    if (!editor || editor.isDestroyed) return;
    editor.chain().focus().insertCitation(id, narrative).run();
  },
  close() {
    const editor = target;
    target = null;
    requestAnimationFrame(() => {
      if (editor && !editor.isDestroyed && activeEditorState.editor === editor) editor.view.focus();
    });
  },
};
