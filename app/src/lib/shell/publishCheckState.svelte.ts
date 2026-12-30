import type { Editor } from "@tiptap/core";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { activeEditorState } from "./activeEditorState.svelte";
import { publishCheck, type Issue } from "./publishCheck";

/**
 * Diálogo «Revisar antes de publicar» (ADR-0089): la lista se calcula al
 * abrir y al volver de cada «Ir».
 */
let target = $state.raw<Editor | null>(null);
let issues = $state.raw<Issue[]>([]);

export const publishCheckDialog = {
  get editor() {
    return target;
  },
  get issues() {
    return issues;
  },
  open() {
    const editor = activeEditorState.editor;
    if (!editor || editor.isDestroyed) return;
    issues = publishCheck(editor.state);
    target = editor;
  },
  /** Lleva al lugar del problema y cierra el diálogo. */
  go(issue: Issue) {
    const editor = target;
    target = null;
    if (!editor || editor.isDestroyed) return;
    const { state } = editor.view;
    const pos = Math.min(issue.pos, state.doc.content.size);
    const node = state.doc.nodeAt(pos);
    const sel =
      node && (node.isAtom || node.isLeaf) && NodeSelection.isSelectable(node)
        ? NodeSelection.create(state.doc, pos)
        : TextSelection.near(state.doc.resolve(Math.min(pos + 1, state.doc.content.size)));
    editor.view.dispatch(state.tr.setSelection(sel).scrollIntoView());
    requestAnimationFrame(() => editor.view.focus());
  },
  close() {
    const editor = target;
    target = null;
    requestAnimationFrame(() => {
      if (editor && !editor.isDestroyed && activeEditorState.editor === editor) editor.view.focus();
    });
  },
};
