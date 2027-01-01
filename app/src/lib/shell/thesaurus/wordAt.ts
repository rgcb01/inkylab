import type { EditorState } from "@tiptap/pm/state";

/**
 * La palabra del cursor (o la seleccionada, si es una sola palabra) para
 * Sinónimos (ADR-0095): sus posiciones y su texto.
 */
export function wordAt(state: EditorState): { from: number; to: number; word: string } | null {
  const { $from, $to, empty } = state.selection;
  if (!$from.parent.isTextblock || !$from.sameParent($to)) return null;
  const start = $from.start();
  const text = $from.parent.textBetween(0, $from.parent.content.size, undefined, "\ufffc");
  const isLetter = (ch: string | undefined) => !!ch && /[\p{L}\p{M}]/u.test(ch);
  let a = $from.parentOffset;
  let b = empty ? a : $to.parentOffset;
  if (!empty) {
    const picked = text.slice(a, b).trim();
    if (!picked || !/^[\p{L}\p{M}]+$/u.test(picked)) return null;
    a += text.slice(a, b).indexOf(picked);
    b = a + picked.length;
  } else {
    while (a > 0 && isLetter(text[a - 1])) a--;
    while (b < text.length && isLetter(text[b])) b++;
  }
  if (b <= a) return null;
  return { from: start + a, to: start + b, word: text.slice(a, b) };
}
