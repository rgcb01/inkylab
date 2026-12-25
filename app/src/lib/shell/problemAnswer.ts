import { Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import { DOMParser as PMDOMParser, Fragment, type Node as PMNode } from "@tiptap/pm/model";
import {
  NodeSelection,
  Plugin,
  PluginKey,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { chapterCaption, documentChapters, type ChapterInfo } from "./ChapterStartExtension";
import { footnoteHtml, footnotePlainText, replaceInlineAtomContent } from "./footnote";
import { insertBlockAtom } from "./insertBlockAtom";
import { applySubBreaks, requestRelayout, subBreaksOf, type SubBreak } from "./pagination";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Respuestas a problemas seleccionados (ADR-0024). La respuesta de un
 * problema se escribe en el propio problema, como una nota al pie: un
 * átomo en línea (`problemAnswer`) cuyo texto (con formato y ecuaciones
 * en línea) es su contenido y se edita en el Inspector. Junto al problema
 * no sale: en pantalla, una etiqueta en el margen dice que ese problema
 * tiene respuesta, y al imprimir no se ve. Ocupa ancho cero en el renglón,
 * así que la paginación es la misma en pantalla y en papel.
 *
 * Las respuestas salen en el bloque «Respuestas» (`answerList`, uno por
 * documento, normalmente al final del libro), agrupadas por capítulo y con
 * el número de su problema («3.2»). Como un índice, no guarda lo que
 * muestra: se rehace con cada cambio y sigue en la hoja siguiente.
 *
 * El número de un problema es el que le pone la caja de Problemas
 * (ADR-0018): el número del capítulo (o la letra del apéndice) y su lugar
 * en la lista de la caja.
 *
 * Archivo: `<span data-answer-id="…"><span class="answer-body">…</span></span>`
 * y `<div data-answer-list data-answer-list-id="…"></div>`.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    problemAnswer: {
      /** Agrega la respuesta del problema del cursor y la deja seleccionada. */
      insertProblemAnswer: () => ReturnType;
    };
    answerList: {
      /** Pone el bloque de respuestas en el cursor, si no hay otro. */
      insertAnswerList: () => ReturnType;
    };
  }
}

export type AnswerInfo = {
  pos: number;
  id: string;
  /** «3.2»: el número del problema. */
  number: string;
  /** Capítulo del problema (null: antes del primero o sin capítulos). */
  chapter: ChapterInfo | null;
  node: PMNode;
};

/** Problema (elemento de la lista de una caja de Problemas) que contiene
    `$pos`, con su número. */
function problemAt(state: EditorState): { depth: number } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d >= 3; d--) {
    if (
      $from.node(d).type.name === "listItem" &&
      $from.node(d - 1).type.name === "orderedList" &&
      $from.node(d - 2).type.name === "textbookBox" &&
      $from.node(d - 2).attrs.kind === "problems"
    )
      return { depth: d };
  }
  return null;
}

/** Todas las respuestas, en orden del documento, con el número de su
    problema. */
export function answerInfos(doc: PMNode): AnswerInfo[] {
  const out: AnswerInfo[] = [];
  const chapters = documentChapters(doc);
  let chapter = -1;
  doc.descendants((box, boxPos) => {
    if (box.type.name === "chapterStart") {
      chapter += 1;
      return false;
    }
    if (box.type.name !== "textbookBox") return true;
    if (box.attrs.kind !== "problems") return false;
    const current = chapter >= 0 ? chapters[chapter] : null;
    const prefix = current ? `${current.label}.` : "";
    box.forEach((list, listOffset) => {
      if (list.type.name !== "orderedList") return;
      let index = 0;
      list.forEach((item, itemOffset) => {
        index += 1;
        const itemPos = boxPos + 1 + listOffset + 1 + itemOffset;
        item.descendants((node, rel) => {
          if (node.type.name !== "problemAnswer") return true;
          out.push({
            pos: itemPos + 1 + rel,
            id: String(node.attrs.id ?? ""),
            number: `${prefix}${index}`,
            chapter: current,
            node,
          });
          return false;
        });
      });
    });
    return false;
  });
  return out;
}

export const ProblemAnswer = Node.create({
  name: "problemAnswer",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  content: "(text | mathInline)*",

  addAttributes() {
    return { id: idAttribute("answer-id") };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-answer-id]",
        getContent: (dom, schema) => {
          const body = (dom as HTMLElement).querySelector(":scope > .answer-body");
          return body
            ? PMDOMParser.fromSchema(schema).parseSlice(body, {
                topNode: schema.nodes.problemAnswer.create(),
              }).content
            : Fragment.empty;
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes({ class: "problem-answer" }, HTMLAttributes),
      ["span", { class: "answer-body" }, 0],
    ];
  },

  renderText() {
    return "";
  },

  // En el renglón no ocupa ancho: solo una etiqueta en el margen derecho
  // (pantalla), para saber que el problema tiene respuesta.
  addNodeView() {
    return () => {
      const dom = document.createElement("span");
      dom.className = "problem-answer";
      const tag = document.createElement("span");
      tag.className = "problem-answer-tag";
      tag.textContent = m.answers.tag;
      tag.setAttribute("aria-hidden", "true");
      dom.append(tag);
      return { dom, ignoreMutation: () => true };
    };
  },

  addCommands() {
    return {
      insertProblemAnswer:
        () =>
        ({ state, dispatch }) => {
          const problem = problemAt(state);
          const { $from } = state.selection;
          if (!problem || !$from.parent.inlineContent) return false;
          // Una respuesta por problema.
          let has = false;
          $from.node(problem.depth).descendants((n) => {
            if (n.type.name === "problemAnswer") has = true;
            return !has;
          });
          if (has) return false;
          if (!dispatch) return true;
          // Al final del renglón: ahí no corta ninguna palabra.
          const at = $from.end();
          const tr = state.tr.insert(at, state.schema.nodes.problemAnswer.create({ id: newId() }));
          tr.setSelection(NodeSelection.create(tr.doc, at));
          dispatch(tr.scrollIntoView());
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      uniqueIdPlugin(this.name),
      new Plugin({
        key: new PluginKey("problemAnswerLabels"),
        props: {
          decorations: (state) =>
            DecorationSet.create(
              state.doc,
              answerInfos(state.doc).map((a) => {
                const text = footnotePlainText(a.node);
                return Decoration.node(a.pos, a.pos + a.node.nodeSize, {
                  role: "note",
                  "aria-label": m.answers.label(a.number, text || m.answers.empty),
                  class: text ? "problem-answer-ok" : "problem-answer-empty",
                });
              }),
            ),
        },
      }),
    ];
  },
});

/** Respuesta seleccionada (como nodo), con el número de su problema. */
export function selectedAnswer(
  state: EditorState,
): { pos: number; node: PMNode; number: string } | null {
  const node = (state.selection as { node?: PMNode }).node;
  if (node?.type.name !== "problemAnswer") return null;
  const info = answerInfos(state.doc).find((a) => a.pos === state.selection.from);
  return { pos: state.selection.from, node, number: info?.number ?? "" };
}

/** Cambia el texto de la respuesta seleccionada (JSON del editor del
    Inspector), sin perder la selección. */
export function setAnswerContent(
  view: { state: EditorState; dispatch: (tr: Transaction) => void },
  content: unknown[],
) {
  const found = selectedAnswer(view.state);
  if (found) replaceInlineAtomContent(view, found.pos, found.node, content);
}

/** Quita la respuesta seleccionada (el problema queda). */
export function removeAnswer(view: { state: EditorState; dispatch: (tr: Transaction) => void }) {
  const found = selectedAnswer(view.state);
  if (!found) return;
  view.dispatch(view.state.tr.delete(found.pos, found.pos + found.node.nodeSize));
}

/** Respuestas que salen en el bloque, agrupadas por capítulo (las vacías
    no salen). */
export function answerGroups(
  doc: PMNode,
): { caption: string; answers: { pos: number; number: string; html: string }[] }[] {
  const groups: { caption: string; answers: { pos: number; number: string; html: string }[] }[] =
    [];
  let last: ChapterInfo | null | undefined;
  for (const a of answerInfos(doc)) {
    if (!footnotePlainText(a.node)) continue;
    if (a.chapter !== last || !groups.length) {
      last = a.chapter;
      groups.push({ caption: a.chapter ? chapterCaption(a.chapter) : "", answers: [] });
    }
    groups[groups.length - 1].answers.push({
      pos: a.pos,
      number: a.number,
      html: footnoteHtml(a.node),
    });
  }
  return groups;
}

function hasAnswerList(doc: PMNode): boolean {
  let found = false;
  doc.forEach((n) => {
    if (n.type.name === "answerList") found = true;
  });
  return found;
}

/** Bloques montados, para rehacerlos tras cada cambio. */
const mounted = new Map<EditorView, Set<() => void>>();

export const AnswerList = Node.create({
  name: "answerList",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return { id: idAttribute("answer-list-id") };
  },

  parseHTML() {
    return [{ tag: "div[data-answer-list]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-answer-list": "", class: "answer-list" }, HTMLAttributes),
    ];
  },

  addCommands() {
    return {
      insertAnswerList: () => (props) => {
        const { state } = props;
        if (state.selection.$from.depth !== 1 || hasAnswerList(state.doc)) return false;
        return insertBlockAtom(this.name, { id: newId() })(props);
      },
    };
  },

  addNodeView() {
    return (props) => createAnswerListView(props);
  },

  addProseMirrorPlugins() {
    return [
      uniqueIdPlugin(this.name),
      new Plugin({
        key: new PluginKey("answerListRefresh"),
        view: (view) => ({
          update: () => mounted.get(view)?.forEach((refresh) => refresh()),
          destroy: () => {
            mounted.delete(view);
          },
        }),
      }),
    ];
  },
});

function createAnswerListView({
  node: initialNode,
  view,
  decorations: initialDecorations,
}: NodeViewRendererProps) {
  let node: PMNode = initialNode;
  let subBreaks: SubBreak[] = subBreaksOf(initialDecorations);
  const dom = document.createElement("div");
  dom.className = "answer-list";
  dom.setAttribute("data-answer-list", "");
  const title = document.createElement("div");
  title.className = "answer-list-title";
  title.setAttribute("role", "heading");
  title.setAttribute("aria-level", "2");
  const list = document.createElement("ul");
  list.className = "answer-list-items";
  const empty = document.createElement("p");
  empty.className = "answer-list-empty";
  dom.append(title, list, empty);

  let signature = "";

  const refresh = () => {
    const groups = answerGroups(view.state.doc);
    const next = JSON.stringify([m.answers.title, groups]);
    if (next === signature) return;
    signature = next;
    title.textContent = m.answers.title;
    empty.textContent = m.answers.listEmpty;
    empty.hidden = groups.length > 0;
    const items: HTMLLIElement[] = [];
    for (const g of groups) {
      if (g.caption) {
        const li = document.createElement("li");
        li.className = "answer-list-chapter";
        li.setAttribute("data-page-unit", "");
        li.textContent = g.caption;
        items.push(li);
      }
      for (const a of g.answers) {
        const li = document.createElement("li");
        li.className = "answer-list-item";
        li.setAttribute("data-page-unit", "");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "answer-list-link";
        button.dataset.pos = String(a.pos);
        const number = document.createElement("span");
        number.className = "answer-list-number";
        number.textContent = a.number;
        const text = document.createElement("span");
        text.className = "answer-list-text";
        // footnoteHtml: el serializado del esquema (texto escapado).
        text.innerHTML = a.html;
        button.append(number, text);
        li.append(button);
        items.push(li);
      }
    }
    list.replaceChildren(...items);
    applySubBreaks(list, subBreaks);
    requestRelayout(view);
  };

  // Clic en una respuesta: la selecciona en su problema (se edita en el
  // Inspector).
  list.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>(".answer-list-link");
    if (!button) return;
    event.preventDefault();
    const pos = Number(button.dataset.pos);
    const { state } = view;
    if (state.doc.nodeAt(pos)?.type.name !== "problemAnswer") return;
    window.getSelection()?.removeAllRanges();
    view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)).scrollIntoView());
    const el = view.nodeDOM(pos);
    if (el instanceof HTMLElement) el.scrollIntoView({ block: "center" });
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("#inspector-answer-text")?.focus(),
    );
  });

  let set = mounted.get(view);
  if (!set) mounted.set(view, (set = new Set()));
  set.add(refresh);
  queueMicrotask(refresh);

  return {
    dom,
    update(updated: PMNode, decorations: readonly Decoration[]) {
      if (updated.type !== node.type) return false;
      node = updated;
      subBreaks = subBreaksOf(decorations);
      applySubBreaks(list, subBreaks);
      return true;
    },
    stopEvent: (event: Event) =>
      event.target instanceof Element && !!event.target.closest(".answer-list-link"),
    ignoreMutation: () => true,
    destroy() {
      mounted.get(view)?.delete(refresh);
    },
  };
}
