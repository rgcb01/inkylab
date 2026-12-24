import { Mark, getMarkRange, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";

/**
 * Entradas del índice alfabético (ADR-0023). Una marca sobre el texto que
 * se quiere en el índice del final del libro, como la «entrada de índice»
 * de Word: «Marcar entrada» (Referencias) la pone sobre lo seleccionado,
 * con ese texto como término. El término se cambia en el Inspector (para
 * que «entalpías» entre como «Entalpía») y puede tener una subentrada
 * después de dos puntos: «Entalpía: de formación». El índice alfabético
 * (`documentIndex.ts`, tipo "terms") junta las marcas por término, en
 * orden alfabético y por letra, con las hojas donde caen.
 *
 * Archivo: `<span data-index-term="Entalpía">entalpías</span>`. En pantalla
 * se subraya con puntos; al imprimir no se ve.
 */

export const MAX_TERM_LENGTH = 120;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    indexTerm: {
      /** Marca lo seleccionado como entrada del índice alfabético. */
      markIndexTerm: () => ReturnType;
    };
  }
}

const clean = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, MAX_TERM_LENGTH);

export const IndexTerm = Mark.create({
  name: "indexTerm",
  inclusive: false,
  excludes: "",

  addAttributes() {
    return {
      term: {
        default: "",
        parseHTML: (el: HTMLElement) => clean(el.getAttribute("data-index-term") ?? ""),
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-index-term": String(attrs.term ?? ""),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-index-term]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes({ class: "index-term" }, HTMLAttributes), 0];
  },

  addCommands() {
    return {
      markIndexTerm:
        () =>
        ({ state, tr, dispatch }) => {
          const { from, to, empty, $from, $to } = state.selection;
          if (empty || !$from.sameParent($to) || !$from.parent.isTextblock) return false;
          const term = clean(state.doc.textBetween(from, to, " "));
          if (!term) return false;
          if (dispatch)
            dispatch(tr.addMark(from, to, state.schema.marks.indexTerm.create({ term })));
          return true;
        },
    };
  },
});

/** La entrada donde está el cursor: su rango y su término. */
export function indexTermAt(state: EditorState): { from: number; to: number; term: string } | null {
  const type = state.schema.marks.indexTerm;
  if (!type) return null;
  const { $from } = state.selection;
  const mark =
    type.isInSet($from.marks()) ??
    type.isInSet($from.nodeAfter?.marks ?? []) ??
    type.isInSet($from.nodeBefore?.marks ?? []);
  if (!mark) return null;
  // Del lado donde está la marca (justo antes o justo después del cursor).
  const probe = type.isInSet($from.nodeAfter?.marks ?? [])
    ? $from
    : state.doc.resolve(Math.max(0, $from.pos - 1));
  const range = getMarkRange(probe, type, mark.attrs);
  if (!range) return null;
  return { ...range, term: String(mark.attrs.term ?? "") };
}

type ViewLike = { state: EditorState; dispatch: (tr: Transaction) => void };

/** Cambia el término de la entrada donde está el cursor. */
export function setIndexTerm(view: ViewLike, term: string): void {
  const found = indexTermAt(view.state);
  // Mientras se escribe, sin recortar (un espacio al final es la palabra
  // siguiente que viene); el índice recorta al juntar los términos.
  const next = term.replace(/\s+/g, " ").slice(0, MAX_TERM_LENGTH);
  if (!found || !next.trim() || next === found.term) return;
  const type = view.state.schema.marks.indexTerm;
  view.dispatch(
    view.state.tr
      .removeMark(found.from, found.to, type)
      .addMark(found.from, found.to, type.create({ term: next })),
  );
}

/** Quita la entrada donde está el cursor (el texto queda). */
export function removeIndexTerm(view: ViewLike): void {
  const found = indexTermAt(view.state);
  if (!found) return;
  view.dispatch(view.state.tr.removeMark(found.from, found.to, view.state.schema.marks.indexTerm));
}

/** Una aparición marcada: dónde empieza y su término (con subentrada). */
export type IndexTermOccurrence = { pos: number; term: string; sub: string };

/**
 * Apariciones marcadas, en orden del documento. Un tramo marcado partido
 * en varios nodos de texto (por otra marca, como negrita) cuenta una vez.
 */
export function indexTermOccurrences(doc: PMNode): IndexTermOccurrence[] {
  const out: IndexTermOccurrence[] = [];
  let lastEnd = -1;
  let lastTerm = "";
  doc.descendants((node, pos) => {
    if (!node.isText) return true;
    const mark = node.marks.find((mk) => mk.type.name === "indexTerm");
    if (!mark) return false;
    const full = String(mark.attrs.term ?? "");
    if (!(pos === lastEnd && full === lastTerm)) {
      const [term, ...rest] = full.split(":");
      if (term.trim()) out.push({ pos, term: term.trim(), sub: rest.join(":").trim() });
    }
    lastEnd = pos + node.nodeSize;
    lastTerm = full;
    return false;
  });
  return out;
}

/** Letra de un término para agrupar: sin acentos, salvo la Ñ. */
export function termLetter(term: string): string {
  const first = term.trim().charAt(0).toUpperCase();
  if (first === "Ñ") return "Ñ";
  const base = first.normalize("NFD").replace(/\p{M}/gu, "");
  return /\p{L}/u.test(base) ? base : "#";
}
