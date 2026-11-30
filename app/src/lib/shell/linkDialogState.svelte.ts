import { getMarkRange, type Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { AllSelection, TextSelection } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import { activeEditorState } from "./activeEditorState.svelte";
import { safeLinkAddress } from "./linkAddress";

type LinkDraft = {
  editor: Editor;
  doc: PMNode;
  from: number;
  to: number;
  href: string;
};

let draft = $state.raw<LinkDraft | null>(null);

function context(editor: Editor | null): LinkDraft | null {
  if (!editor || editor.isDestroyed) return null;
  const { doc, selection } = editor.state;
  let { from, to } = selection;
  // Ctrl+A puede generar AllSelection incluso en un documento de un
  // solo párrafo. En ese caso, abarca su texto, no los límites del nodo.
  if (selection instanceof AllSelection && doc.childCount === 1 && doc.firstChild?.isTextblock) {
    from = 1;
    to = doc.firstChild.nodeSize - 1;
  } else if (!(selection instanceof TextSelection)) {
    return null;
  }
  const start = doc.resolve(from);
  const end = doc.resolve(to);
  if (!start.sameParent(end) || !start.parent.isTextblock) return null;
  const link = editor.schema.marks.link;
  if (!link) return null;
  let href = "";
  const range = getMarkRange(start, link);
  if (range && (selection.empty || (from >= range.from && to <= range.to))) {
    from = range.from;
    to = range.to;
    href = safeLinkAddress(editor.getAttributes("link").href) ?? "";
  }
  let valid = true;
  doc.nodesBetween(from, to, (node) => {
    if (node.isInline && !node.isText) valid = false;
  });
  return valid ? { editor, doc, from, to, href } : null;
}

function current() {
  void activeEditorState.version;
  return context(activeEditorState.editor);
}

function apply(address: string, label: string, remove = false): boolean {
  const d = draft;
  if (!d || d.editor !== activeEditorState.editor || d.editor.isDestroyed) return false;
  const { editor, doc, from, to } = d;
  if (editor.state.doc !== doc) return false;
  const mark = editor.schema.marks.link;
  const href = safeLinkAddress(address);
  if (!remove && !href) return false;
  const tr = closeHistory(editor.state.tr);
  if (remove) {
    tr.removeMark(from, to, mark);
  } else if (from === to) {
    const text = label.trim() || href!;
    tr.insertText(text, from, to);
    tr.addMark(from, from + text.length, mark.create({ href }));
    tr.setSelection(TextSelection.create(tr.doc, from + text.length));
    tr.removeStoredMark(mark);
  } else {
    // No reconstruye el texto: conserva marcas tipográficas y estilos.
    tr.removeMark(from, to, mark);
    tr.addMark(from, to, mark.create({ href }));
    tr.setSelection(TextSelection.create(tr.doc, from, to));
  }
  editor.view.dispatch(tr);
  editor.view.dispatch(closeHistory(editor.state.tr));
  return true;
}

export const linkDialog = {
  get draft() {
    return draft;
  },
  canOpen: () => !!current(),
  open() {
    const editor = activeEditorState.editor;
    if (!editor) return;
    draft = current();
  },
  close() {
    const editor = draft?.editor;
    draft = null;
    // El diálogo nativo recupera el foco al desmontarse.
    requestAnimationFrame(() => {
      if (editor && !editor.isDestroyed && activeEditorState.editor === editor) editor.view.focus();
    });
  },
  apply,
};
