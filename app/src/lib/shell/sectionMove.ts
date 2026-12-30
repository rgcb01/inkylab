import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";

/**
 * Reordenar secciones (ADR-0075), como el panel de navegación de Word:
 * una sección es un título de primer nivel del documento y todo lo que le
 * sigue hasta el próximo título de su nivel o de uno mayor, o hasta el
 * próximo capítulo. Se mueve entera (subtítulos, figuras y tablas
 * incluidos) arrastrando su título en el Esquema, o con Alt+Mayús+↑/↓
 * con el cursor en el título. Un paso de deshacer.
 */

/** Un capítulo (ADR-0008) cierra cualquier sección: no se cruza. */
const BOUNDARIES = new Set(["chapterStart"]);

const levelOf = (node: PMNode) =>
  node.type.name === "heading" ? Number(node.attrs.level ?? 1) : null;

/** Índices [inicio, fin) de los bloques de primer nivel de la sección cuyo
    título es el bloque `index`; null si ese bloque no es un título. */
export function sectionSpan(doc: PMNode, index: number): [number, number] | null {
  const level = index < doc.childCount ? levelOf(doc.child(index)) : null;
  if (level === null) return null;
  let end = index + 1;
  for (; end < doc.childCount; end++) {
    const child = doc.child(end);
    if (BOUNDARIES.has(child.type.name)) break;
    const l = levelOf(child);
    if (l !== null && l <= level) break;
  }
  return [index, end];
}

const offsetOf = (doc: PMNode, index: number) => {
  let at = 0;
  for (let i = 0; i < index; i++) at += doc.child(i).nodeSize;
  return at;
};

/** Índice de primer nivel del título en la posición `pos`, o null si no es
    un título de primer nivel. */
export function headingIndexAt(doc: PMNode, pos: number): number | null {
  const $pos = doc.resolve(pos);
  if ($pos.depth !== 0) return null;
  const index = $pos.index(0);
  return levelOf(doc.child(index)) !== null && offsetOf(doc, index) === pos ? index : null;
}

/** Mueve la sección del título `index` para que quede antes del bloque de
    primer nivel `target` (el número de bloques: al final). Null si no se
    mueve (destino dentro de la propia sección o al lado). Deja el cursor
    al principio del título. */
export function moveSectionTr(
  state: EditorState,
  index: number,
  target: number,
): Transaction | null {
  const { doc } = state;
  const span = sectionSpan(doc, index);
  if (!span) return null;
  const [start, end] = span;
  if (target >= start && target <= end) return null;
  const from = offsetOf(doc, start);
  const to = offsetOf(doc, end);
  const slice = doc.slice(from, to);
  const at = offsetOf(doc, target);
  const tr = state.tr.delete(from, to);
  const insertAt = tr.mapping.map(at, -1);
  tr.insert(insertAt, slice.content);
  tr.setSelection(TextSelection.near(tr.doc.resolve(insertAt + 1)));
  return closeHistory(tr).scrollIntoView();
}

/** Destino de un paso arriba (-1) o abajo (+1): antes de la sección
    hermana anterior, o después de la siguiente. Una sección no sale de la
    de su título padre ni de su capítulo. */
export function stepTarget(doc: PMNode, index: number, dir: -1 | 1): number | null {
  const span = sectionSpan(doc, index);
  if (!span) return null;
  const level = levelOf(doc.child(index))!;
  if (dir > 0) {
    const next = span[1];
    if (next >= doc.childCount || levelOf(doc.child(next)) !== level) return null;
    return sectionSpan(doc, next)![1];
  }
  for (let i = index - 1; i >= 0; i--) {
    const child = doc.child(i);
    if (BOUNDARIES.has(child.type.name)) return null;
    const l = levelOf(child);
    if (l === null || l > level) continue;
    return l === level ? i : null;
  }
  return null;
}

/* ---- Capítulos (ADR-0079) ---- */

/** Lo que va al final del libro, después del último capítulo: no es de
    ese capítulo y no viaja con él. */
const BACK_MATTER = new Set(["bibliography", "answerList", "documentIndex", "termList"]);

const isChapter = (node: PMNode) => node.type.name === "chapterStart";

/** Índices [inicio, fin) del capítulo cuya marca es el bloque `index`:
    hasta el siguiente capítulo o hasta lo de fin del libro. */
export function chapterSpan(doc: PMNode, index: number): [number, number] | null {
  if (index >= doc.childCount || !isChapter(doc.child(index))) return null;
  let end = index + 1;
  for (; end < doc.childCount; end++) {
    const name = doc.child(end).type.name;
    if (name === "chapterStart" || BACK_MATTER.has(name)) break;
  }
  return [index, end];
}

/** Índice de primer nivel del capítulo cuya marca está en `pos`. */
export function chapterIndexAt(doc: PMNode, pos: number): number | null {
  const $pos = doc.resolve(pos);
  if ($pos.depth !== 0) return null;
  const index = $pos.index(0);
  return index < doc.childCount && isChapter(doc.child(index)) && offsetOf(doc, index) === pos
    ? index
    : null;
}

/** Mueve el capítulo `index` entero (secciones, figuras, problemas, notas)
    antes del bloque `target`, que debe ser otra marca de capítulo o el
    final de un capítulo. Selecciona la marca movida. */
export function moveChapterTr(
  state: EditorState,
  index: number,
  target: number,
): Transaction | null {
  const { doc } = state;
  const span = chapterSpan(doc, index);
  if (!span) return null;
  const [start, end] = span;
  if (target >= start && target <= end) return null;
  const ends = new Set<number>();
  doc.forEach((node, _o, i) => {
    if (isChapter(node)) ends.add(i).add(chapterSpan(doc, i)![1]);
  });
  if (!ends.has(target)) return null;
  const from = offsetOf(doc, start);
  const to = offsetOf(doc, end);
  const slice = doc.slice(from, to);
  const tr = state.tr.delete(from, to);
  const insertAt = tr.mapping.map(offsetOf(doc, target), -1);
  tr.insert(insertAt, slice.content);
  tr.setSelection(NodeSelection.create(tr.doc, insertAt));
  return closeHistory(tr).scrollIntoView();
}

/** Destino de un paso: antes del capítulo anterior, o después del
    siguiente. */
export function chapterStepTarget(doc: PMNode, index: number, dir: -1 | 1): number | null {
  const span = chapterSpan(doc, index);
  if (!span) return null;
  if (dir > 0) {
    const next = chapterSpan(doc, span[1]);
    return next ? next[1] : null;
  }
  for (let i = index - 1; i >= 0; i--) if (isChapter(doc.child(i))) return i;
  return null;
}

/** Índice del capítulo del cursor: la marca seleccionada o la última antes
    del cursor (en un bloque de primer nivel de ese capítulo). */
export function cursorChapterIndex(state: EditorState): number | null {
  const { doc, selection } = state;
  if (selection instanceof NodeSelection && isChapter(selection.node)) {
    return chapterIndexAt(doc, selection.from);
  }
  const at = doc.resolve(selection.from).index(0);
  for (let i = Math.min(at, doc.childCount - 1); i >= 0; i--) {
    if (isChapter(doc.child(i))) {
      const span = chapterSpan(doc, i)!;
      return at < span[1] ? i : null;
    }
  }
  return null;
}

export function stepChapterTr(state: EditorState, dir: -1 | 1): Transaction | null {
  const index = cursorChapterIndex(state);
  if (index === null) return null;
  const target = chapterStepTarget(state.doc, index, dir);
  return target === null ? null : moveChapterTr(state, index, target);
}

export const canStepChapter = (state: EditorState, dir: -1 | 1) => {
  const index = cursorChapterIndex(state);
  return index !== null && chapterStepTarget(state.doc, index, dir) !== null;
};

/** Índice del título de primer nivel donde está el cursor. */
export function cursorHeadingIndex(state: EditorState): number | null {
  const { $from, empty } = state.selection;
  if (!empty && state.selection.$to.parent !== $from.parent) return null;
  if ($from.depth !== 1 || $from.parent.type.name !== "heading") return null;
  return $from.index(0);
}

export function stepSectionTr(state: EditorState, dir: -1 | 1): Transaction | null {
  const index = cursorHeadingIndex(state);
  if (index === null) return null;
  const target = stepTarget(state.doc, index, dir);
  return target === null ? null : moveSectionTr(state, index, target);
}

export const canStepSection = (state: EditorState, dir: -1 | 1) => {
  const index = cursorHeadingIndex(state);
  return index !== null && stepTarget(state.doc, index, dir) !== null;
};

/** Alt+Mayús+↑/↓ en un título: mueve su sección. Va después de mover
    figuras (ADR-0073), que usa las mismas teclas con una figura. */
export const SectionMove = Extension.create({
  name: "sectionMove",
  addKeyboardShortcuts() {
    const step = (dir: -1 | 1) => () => {
      const { state } = this.editor;
      // Con la marca de un capítulo seleccionada, el capítulo entero.
      const chapter = state.selection instanceof NodeSelection && isChapter(state.selection.node);
      const tr = chapter ? stepChapterTr(state, dir) : stepSectionTr(state, dir);
      if (!tr) return false;
      this.editor.view.dispatch(tr);
      return true;
    };
    return { "Alt-Shift-ArrowUp": step(-1), "Alt-Shift-ArrowDown": step(1) };
  },
});
