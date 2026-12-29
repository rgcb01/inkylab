import { Extension } from "@tiptap/core";
import type { Mark, Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import {
  applyParagraphFormat,
  selectedParagraphs,
  type ParagraphAttribute,
} from "./ParagraphFormatExtension";

/**
 * Copiar formato (ADR-0049), la brocha de Word. Toma el formato de lo
 * seleccionado (o del cursor) y lo pone en lo siguiente que se seleccione
 * con el ratón; con un clic sin seleccionar, en la palabra del clic.
 *
 * - Formato de texto: negrita, cursiva, subrayado, tachado, código,
 *   superíndice y subíndice, familia, tamaño, color y resaltado. Lo que
 *   no es formato (vínculo, comentario, término del índice, cambios
 *   registrados) ni se copia ni se quita.
 * - Formato de párrafo: alineación, interlineado y sangrías. El tipo de
 *   bloque (título, párrafo) no cambia.
 *
 * Un clic en el botón la usa una vez; dos clics seguidos (o un clic con
 * la brocha recién tomada) la dejan puesta hasta Esc o un nuevo clic.
 * Una sola brocha para todos los documentos abiertos, como en Word.
 */

export const FORMAT_MARKS = [
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "superscript",
  "subscript",
  "textFamily",
  "textSize",
  "textColor",
  "textHighlight",
] as const;

const PARAGRAPH_KEYS: ParagraphAttribute[] = [
  "inkAlign",
  "inkLineHeight",
  "inkIndent",
  "inkFirstLine",
];

/** Dos clics del botón en menos de esto: la brocha se queda puesta. */
export const STICKY_MS = 450;

type Captured = {
  marks: { name: string; attrs: Record<string, unknown> }[];
  paragraph: Partial<Record<ParagraphAttribute, string | null>>;
};

class FormatPainter {
  /** Formato tomado; null: la brocha no está puesta. */
  captured = $state<Captured | null>(null);
  /** Se queda puesta después de aplicar. */
  sticky = $state(false);
  armedAt = 0;

  get armed() {
    return this.captured !== null;
  }

  /** Toma el formato del cursor o de lo seleccionado. */
  pick(state: EditorState, now = Date.now()) {
    this.captured = captureFormat(state);
    this.sticky = false;
    this.armedAt = now;
  }

  /** Clic en el botón: toma, se queda (doble clic) o se quita. */
  toggle(state: EditorState | undefined, now = Date.now()) {
    if (this.armed) {
      if (!this.sticky && now - this.armedAt < STICKY_MS) this.sticky = true;
      else this.disarm();
      return;
    }
    if (state) this.pick(state, now);
  }

  disarm() {
    this.captured = null;
    this.sticky = false;
  }
}

export const formatPainter = new FormatPainter();

function formatMarksOf(marks: readonly Mark[]) {
  return marks
    .filter((mark) => (FORMAT_MARKS as readonly string[]).includes(mark.type.name))
    .map((mark) => ({ name: mark.type.name, attrs: { ...mark.attrs } }));
}

export function captureFormat(state: EditorState): Captured {
  const { from, to, empty } = state.selection;
  let marks: readonly Mark[] = state.storedMarks ?? state.selection.$from.marks();
  if (!empty) {
    // Las marcas del primer carácter seleccionado.
    let found: readonly Mark[] | null = null;
    state.doc.nodesBetween(from, to, (node) => {
      if (found) return false;
      if (node.isText) found = node.marks;
      return !found;
    });
    if (found) marks = found;
  }
  const paragraph: Captured["paragraph"] = {};
  const first = [...selectedParagraphs(state.doc, state.selection).values()][0] as
    PMNode | undefined;
  for (const key of PARAGRAPH_KEYS) paragraph[key] = (first?.attrs[key] as string | null) ?? null;
  return { marks: formatMarksOf(marks), paragraph };
}

/** La palabra que rodea a `pos` (vacía si no hay letras alrededor). */
function wordAt(state: EditorState, pos: number): { from: number; to: number } {
  const resolved = state.doc.resolve(pos);
  const parent = resolved.parent;
  if (!parent.isTextblock) return { from: pos, to: pos };
  const text = parent.textBetween(0, parent.content.size, "\uFFFC", "\uFFFC");
  const start = resolved.start();
  let a = pos - start;
  let b = a;
  const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}_'’-]/u.test(c);
  while (a > 0 && isWord(text[a - 1])) a--;
  while (b < text.length && isWord(text[b])) b++;
  return { from: start + a, to: start + b };
}

/** Pone el formato tomado en lo seleccionado (o en la palabra del cursor). */
export function applyFormat(view: EditorView, captured: Captured): boolean {
  const { state } = view;
  let { from, to } = state.selection;
  if (from === to) ({ from, to } = wordAt(state, from));
  const tr = state.tr;
  if (from < to) {
    for (const name of FORMAT_MARKS) {
      const type = state.schema.marks[name];
      if (type) tr.removeMark(from, to, type);
    }
    for (const mark of captured.marks) {
      const type = state.schema.marks[mark.name];
      if (type) tr.addMark(from, to, type.create(mark.attrs));
    }
  }
  // Párrafos tocados por lo seleccionado (o el del cursor).
  const sel = tr.selection;
  tr.setSelection(TextSelection.create(tr.doc, from, to));
  applyParagraphFormat(tr, captured.paragraph);
  tr.setSelection(sel.map(tr.doc, tr.mapping));
  if (!tr.docChanged) return false;
  view.dispatch(tr.setMeta("formatPainter", true));
  return true;
}

const key = new PluginKey("formatPainter");

/** Aplica la brocha al soltar el ratón en el texto. */
export const FormatPainterExtension = Extension.create({
  name: "formatPainter",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        props: {
          handleKeyDown: (_view, event) => {
            if (event.key !== "Escape" || !formatPainter.armed) return false;
            formatPainter.disarm();
            return true;
          },
          handleDOMEvents: {
            mouseup: (view) => {
              const captured = formatPainter.captured;
              if (!captured) return false;
              // La selección del ratón se asienta después del mouseup.
              setTimeout(() => {
                if (view.isDestroyed || formatPainter.captured !== captured) return;
                applyFormat(view, captured);
                if (!formatPainter.sticky) formatPainter.disarm();
              }, 0);
              return false;
            },
          },
        },
      }),
    ];
  },
});
