import { Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection, Plugin, PluginKey } from "@tiptap/pm/state";
import type { Decoration, EditorView } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { chapterAt, chaptersWithNotes, endnoteList } from "./footnote";
import { insertBlockAtom } from "./insertBlockAtom";
import { applySubBreaks, requestRelayout, subBreaksOf, type SubBreak } from "./pagination";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Notas al final del capítulo (ADR-0022). Un bloque que se pone al final
 * de un capítulo (uno por capítulo; sin capítulos, el documento entero es
 * uno). Desde que está, las notas al pie de ese capítulo se numeran desde
 * 1 y su texto sale aquí, bajo el título «Notas», en vez de al pie de la
 * hoja. Como un índice, no guarda lo que muestra: se rehace solo con cada
 * cambio, y una lista larga sigue en la hoja siguiente (cada nota es una
 * parte, `data-page-unit`). Un clic en una nota la selecciona en el texto
 * para editarla en el Inspector.
 *
 * Archivo: `<div data-chapter-notes data-notes-id="…"></div>`.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    chapterNotes: {
      /** Pone el bloque de notas en el cursor, si su capítulo no tiene uno. */
      insertChapterNotes: () => ReturnType;
    };
  }
}

/** Bloques montados, para rehacerlos tras cada cambio. */
const mounted = new Map<EditorView, Set<() => void>>();

export const ChapterNotes = Node.create({
  name: "chapterNotes",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return { id: idAttribute("notes-id") };
  },

  parseHTML() {
    return [{ tag: "div[data-chapter-notes]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-chapter-notes": "", class: "chapter-notes" }, HTMLAttributes),
    ];
  },

  addCommands() {
    return {
      insertChapterNotes: () => (props) => {
        const { state } = props;
        const { $from } = state.selection;
        // Solo en el primer nivel (no dentro de una caja, columnas o tabla).
        if ($from.depth !== 1) return false;
        if (chaptersWithNotes(state.doc).has(chapterAt(state.doc, $from.pos))) return false;
        return insertBlockAtom(this.name, { id: newId() })(props);
      },
    };
  },

  addNodeView() {
    return (props) => createNotesView(props);
  },

  addProseMirrorPlugins() {
    return [
      uniqueIdPlugin(this.name),
      new Plugin({
        key: new PluginKey("chapterNotesRefresh"),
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

function createNotesView({
  node: initialNode,
  view,
  getPos,
  decorations: initialDecorations,
}: NodeViewRendererProps) {
  let node: PMNode = initialNode;
  let subBreaks: SubBreak[] = subBreaksOf(initialDecorations);
  const dom = document.createElement("div");
  dom.className = "chapter-notes";
  dom.setAttribute("data-chapter-notes", "");
  const title = document.createElement("div");
  title.className = "chapter-notes-title";
  title.setAttribute("role", "heading");
  title.setAttribute("aria-level", "2");
  const list = document.createElement("ol");
  list.className = "chapter-notes-list";
  const empty = document.createElement("p");
  empty.className = "chapter-notes-empty";
  dom.append(title, list, empty);

  let signature = "";

  const refresh = () => {
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (typeof pos !== "number") return;
    const notes = endnoteList(view.state.doc, chapterAt(view.state.doc, pos));
    const next = JSON.stringify([m.chapterNotes.title, notes]);
    if (next === signature) return;
    signature = next;
    title.textContent = m.chapterNotes.title;
    empty.textContent = m.chapterNotes.empty;
    empty.hidden = notes.length > 0;
    list.replaceChildren(
      ...notes.map((n) => {
        const li = document.createElement("li");
        li.className = "chapter-note";
        li.setAttribute("data-page-unit", "");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "chapter-note-link";
        button.dataset.pos = String(n.pos);
        const number = document.createElement("span");
        number.className = "chapter-note-number";
        number.textContent = String(n.number);
        const text = document.createElement("span");
        text.className = "chapter-note-text";
        // n.html sale de footnoteHtml: el serializado del esquema del
        // documento (texto escapado), no HTML del usuario.
        text.innerHTML = n.html;
        button.append(number, text);
        li.append(button);
        return li;
      }),
    );
    applySubBreaks(list, subBreaks);
    // Otro texto u otra cantidad de notas cambia el alto: repaginar.
    requestRelayout(view);
  };

  // Clic en una nota: la selecciona en el texto (se edita en el Inspector).
  list.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>(".chapter-note-link");
    if (!button) return;
    event.preventDefault();
    const pos = Number(button.dataset.pos);
    const { state } = view;
    if (state.doc.nodeAt(pos)?.type.name !== "footnote") return;
    window.getSelection()?.removeAllRanges();
    view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)).scrollIntoView());
    const el = view.nodeDOM(pos);
    if (el instanceof HTMLElement) el.scrollIntoView({ block: "center" });
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("#inspector-footnote-text")?.focus(),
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
      event.target instanceof Element && !!event.target.closest(".chapter-note-link"),
    ignoreMutation: () => true,
    destroy() {
      mounted.get(view)?.delete(refresh);
    },
  };
}
