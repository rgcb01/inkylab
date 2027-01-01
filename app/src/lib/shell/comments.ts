import { Mark, mergeAttributes } from "@tiptap/core";
import { Fragment, Slice, type Mark as PMMark, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { newId } from "./uniqueIds";

/**
 * Comentarios (ADR-0027), como los de Word: una marca sobre el texto
 * comentado que lleva el comentario entero (texto, autor, fecha y si está
 * resuelto). Todos los tramos de texto de un mismo comentario comparten
 * la misma marca, así que no hace falta otra lista aparte en el
 * documento: la lista se arma recorriendo las marcas.
 *
 * Dos comentarios pueden cubrir el mismo texto (`excludes: ""`). El texto
 * comentado se resalta en pantalla, nunca al imprimir. El comentario se
 * escribe en el Inspector y la lista entera está en el panel de
 * navegación: nada se pone en la hoja.
 *
 * Respuestas (ADR-0092): la marca lleva también la lista de respuestas
 * (`data-comment-replies`, JSON), cada una con su autor y fecha, como
 * los hilos de Word. Resolver el comentario resuelve el hilo.
 */

export type CommentReply = { id: string; text: string; author: string; date: string };

export type CommentAttrs = {
  id: string;
  text: string;
  author: string;
  date: string;
  resolved: boolean;
  replies: CommentReply[];
};

export type CommentInfo = CommentAttrs & {
  from: number;
  to: number;
  /** El texto comentado (para la lista). */
  quote: string;
};

const MAX_TEXT = 4000;
const MAX_REPLIES = 100;

/** Las respuestas leídas del archivo: solo las bien formadas. */
export function parseReplies(raw: unknown): CommentReply[] {
  let list: unknown = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
    .filter((r) => typeof r.id === "string" && r.id)
    .slice(0, MAX_REPLIES)
    .map((r) => ({
      id: String(r.id).slice(0, 100),
      text: String(r.text ?? "").slice(0, MAX_TEXT),
      author: String(r.author ?? "").slice(0, 200),
      date: String(r.date ?? "").slice(0, 40),
    }));
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    comment: {
      /** Comenta la selección (o la palabra del cursor). */
      addComment: (author: string) => ReturnType;
    };
  }
}

export const Comment = Mark.create({
  name: "comment",
  inclusive: false,
  excludes: "",
  spanning: true,

  addAttributes() {
    const attr = (name: string, html: string, max = 200) => ({
      default: "",
      parseHTML: (el: HTMLElement) => (el.getAttribute(html) ?? "").slice(0, max),
      renderHTML: (attrs: Record<string, unknown>) =>
        attrs[name] ? { [html]: String(attrs[name]) } : {},
    });
    return {
      id: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-comment-id"),
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-comment-id": String(attrs.id ?? ""),
        }),
      },
      text: attr("text", "data-comment-text", MAX_TEXT),
      author: attr("author", "data-comment-author"),
      date: attr("date", "data-comment-date", 40),
      resolved: {
        default: false,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-comment-resolved") === "true",
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs.resolved ? { "data-comment-resolved": "true" } : {},
      },
      replies: {
        default: [],
        parseHTML: (el: HTMLElement) => parseReplies(el.getAttribute("data-comment-replies")),
        renderHTML: (attrs: Record<string, unknown>) => {
          const list = parseReplies(attrs.replies);
          return list.length ? { "data-comment-replies": JSON.stringify(list) } : {};
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-comment-id]" }];
  },

  renderHTML({ mark, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(
        { class: mark.attrs.resolved ? "comment-mark comment-resolved" : "comment-mark" },
        HTMLAttributes,
      ),
      0,
    ];
  },

  addCommands() {
    return {
      addComment:
        (author: string) =>
        ({ state, tr, dispatch }) => {
          const range = commentTarget(state);
          if (!range) return false;
          if (!dispatch) return true;
          const mark = state.schema.marks.comment.create({
            id: newId(),
            text: "",
            author,
            date: new Date().toISOString(),
            resolved: false,
            replies: [],
          });
          tr.addMark(range.from, range.to, mark);
          tr.setSelection(TextSelection.create(tr.doc, range.from, range.to));
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [activeCommentPlugin];
  },
});

/** Qué se comenta: la selección, o la palabra donde está el cursor. */
export function commentTarget(state: EditorState): { from: number; to: number } | null {
  const { selection } = state;
  if (!state.schema.marks.comment) return null;
  if (!selection.empty) {
    let text = false;
    state.doc.nodesBetween(selection.from, selection.to, (n) => {
      if (n.isText) text = true;
    });
    return text ? { from: selection.from, to: selection.to } : null;
  }
  const $pos = selection.$from;
  const parent = $pos.parent;
  if (!parent.isTextblock) return null;
  const text = parent.textBetween(0, parent.content.size, "\uFFFC", "\uFFFC");
  const at = $pos.parentOffset;
  const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}_'’-]/u.test(c);
  let a = at;
  let b = at;
  while (a > 0 && isWord(text[a - 1])) a--;
  while (b < text.length && isWord(text[b])) b++;
  if (a === b) return null;
  const start = $pos.start();
  return { from: start + a, to: start + b };
}

/** Todos los comentarios del documento, en orden de aparición. */
export function listComments(doc: PMNode): CommentInfo[] {
  const byId = new Map<string, CommentInfo>();
  doc.descendants((node, pos) => {
    if (!node.isText) return true;
    for (const mk of node.marks) {
      if (mk.type.name !== "comment") continue;
      const id = String(mk.attrs.id ?? "");
      if (!id) continue;
      const end = pos + node.nodeSize;
      const found = byId.get(id);
      if (found) {
        found.to = Math.max(found.to, end);
        found.quote += node.text ?? "";
      } else {
        byId.set(id, {
          id,
          text: String(mk.attrs.text ?? ""),
          author: String(mk.attrs.author ?? ""),
          date: String(mk.attrs.date ?? ""),
          resolved: !!mk.attrs.resolved,
          replies: parseReplies(mk.attrs.replies),
          from: pos,
          to: end,
          quote: node.text ?? "",
        });
      }
    }
    return true;
  });
  return [...byId.values()].sort((a, b) => a.from - b.from);
}

/** El comentario donde está el cursor (el más interno si hay varios). */
export function commentAt(state: EditorState): CommentInfo | null {
  const { from, to, $from } = state.selection;
  // Atajo (en cada tecla): sin una marca de comentario junto al cursor no
  // hace falta recorrer el documento.
  const near = [
    ...$from.marks(),
    ...($from.nodeAfter?.marks ?? []),
    ...($from.nodeBefore?.marks ?? []),
  ];
  if (!near.some((mk) => mk.type.name === "comment")) return null;
  const all = listComments(state.doc).filter((c) => c.from <= from && to <= c.to);
  if (!all.length) return null;
  return all.reduce((best, c) => (c.to - c.from < best.to - best.from ? c : best));
}

/** Cambia el comentario `id` en todos sus tramos (mismo historial). */
export function updateComment(view: EditorView, id: string, patch: Partial<CommentAttrs>) {
  const { state } = view;
  const tr = state.tr;
  const type = state.schema.marks.comment;
  state.doc.descendants((node, pos) => {
    if (!node.isText) return true;
    const mk = node.marks.find((x) => x.type === type && x.attrs.id === id);
    if (!mk) return true;
    const attrs = { ...mk.attrs, ...patch };
    if (typeof attrs.text === "string") attrs.text = attrs.text.slice(0, MAX_TEXT);
    tr.removeMark(pos, pos + node.nodeSize, mk);
    tr.addMark(pos, pos + node.nodeSize, type.create(attrs));
    return true;
  });
  if (tr.docChanged) view.dispatch(tr);
}

/** Agrega una respuesta al comentario `id`; da el id de la respuesta. */
export function addReply(view: EditorView, id: string, author: string, text: string): string {
  const c = listComments(view.state.doc).find((x) => x.id === id);
  if (!c) return "";
  const reply = {
    id: newId(),
    text: text.slice(0, MAX_TEXT),
    author,
    date: new Date().toISOString(),
  };
  updateComment(view, id, { replies: [...c.replies, reply].slice(-MAX_REPLIES) });
  return reply.id;
}

/** Cambia el texto de una respuesta (o la quita, con `null`). */
export function updateReply(view: EditorView, id: string, replyId: string, text: string | null) {
  const c = listComments(view.state.doc).find((x) => x.id === id);
  if (!c) return;
  const replies =
    text === null
      ? c.replies.filter((r) => r.id !== replyId)
      : c.replies.map((r) => (r.id === replyId ? { ...r, text: text.slice(0, MAX_TEXT) } : r));
  updateComment(view, id, { replies });
}

/** Quita el comentario `id`; el texto comentado queda. */
export function removeComment(view: EditorView, id: string) {
  const { state } = view;
  const tr = state.tr;
  const type = state.schema.marks.comment;
  state.doc.descendants((node, pos) => {
    if (!node.isText) return true;
    const mk: PMMark | undefined = node.marks.find((x) => x.type === type && x.attrs.id === id);
    if (mk) tr.removeMark(pos, pos + node.nodeSize, mk);
    return true;
  });
  if (tr.docChanged) view.dispatch(tr);
}

/** Lleva el cursor al comentario (selecciona el texto comentado). */
export function selectComment(view: EditorView, c: Pick<CommentInfo, "from" | "to">) {
  view.dispatch(
    view.state.tr.setSelection(TextSelection.create(view.state.doc, c.from, c.to)).scrollIntoView(),
  );
}

/** El comentario siguiente (o anterior) al cursor, dando la vuelta. */
export function neighbourComment(state: EditorState, dir: 1 | -1): CommentInfo | null {
  const all = listComments(state.doc);
  if (!all.length) return null;
  const { from, to } = state.selection;
  if (dir === 1) return all.find((c) => c.from >= to && c.from !== from) ?? all[0];
  return [...all].reverse().find((c) => c.from < from) ?? all[all.length - 1];
}

const activeKey = new PluginKey("activeComment");

/** Quita de lo pegado los comentarios que ya están en el documento: una
    copia del texto no duplica el comentario (cortar y pegar sí lo lleva). */
function stripDuplicateComments(slice: Slice, state: EditorState): Slice {
  const existing = new Set(listComments(state.doc).map((c) => c.id));
  if (!existing.size) return slice;
  const strip = (fragment: Fragment): Fragment => {
    const out: PMNode[] = [];
    fragment.forEach((node) => {
      if (node.isText) {
        out.push(
          node.mark(
            node.marks.filter(
              (mk) => mk.type.name !== "comment" || !existing.has(String(mk.attrs.id)),
            ),
          ),
        );
      } else out.push(node.copy(strip(node.content)));
    });
    return Fragment.from(out);
  };
  return new Slice(strip(slice.content), slice.openStart, slice.openEnd);
}

/** Resalta más fuerte el comentario donde está el cursor. */
const activeCommentPlugin = new Plugin({
  key: activeKey,
  props: {
    transformPasted: (slice, view) => stripDuplicateComments(slice, view.state),
    decorations(state) {
      const c = commentAt(state);
      if (!c) return null;
      return DecorationSet.create(state.doc, [
        Decoration.inline(c.from, c.to, { class: "comment-active" }),
      ]);
    },
  },
});
