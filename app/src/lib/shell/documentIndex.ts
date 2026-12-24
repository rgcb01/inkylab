import { Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import type { Decoration, EditorView } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { insertBlockAtom } from "./insertBlockAtom";
import { numberingOf, referenceLabel } from "./numbering";
import {
  applySubBreaks,
  onLayoutChange,
  requestRelayout,
  subBreaksOf,
  type SubBreak,
} from "./pagination";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Índices automáticos (ADR-0019): **Contenido** (capítulos y títulos),
 * **Índice de figuras** e **Índice de tablas**, con el número de hoja de
 * cada entrada. Como los números de figura, no se guarda lo que muestran:
 * solo qué índice es. Se rehacen solos con cada cambio del documento y de
 * la paginación, y cada entrada lleva a su lugar con un clic.
 */

export type IndexKind = "contents" | "figures" | "tables";
const KINDS: IndexKind[] = ["contents", "figures", "tables"];

export type IndexEntry = {
  pos: number;
  /** 0: capítulo o figura/tabla; 1–3: nivel de título dentro del capítulo. */
  level: number;
  label: string;
  text: string;
};

/** Entradas de un índice, en orden del documento (sin números de hoja). */
export function indexEntries(state: EditorState, kind: IndexKind): IndexEntry[] {
  const out: IndexEntry[] = [];
  if (kind === "contents") {
    let chapter = 0;
    state.doc.descendants((node: PMNode, pos: number) => {
      if (node.type.name === "chapterStart") {
        chapter += 1;
        out.push({
          pos,
          level: 0,
          label: String(chapter),
          text: String(node.attrs.title ?? "").trim() || m.nav.untitledChapter,
        });
        return false;
      }
      if (node.type.name === "heading") {
        const text = node.textContent.trim();
        const level = Number(node.attrs.level ?? 1);
        if (text && level <= 3) out.push({ pos, level, label: "", text });
        return false;
      }
      return node.type.name === "textbookBox" ? false : true;
    });
    return out;
  }
  const wanted = kind === "figures" ? "figure" : "table";
  for (const n of numberingOf(state).values())
    if (n.kind === wanted)
      out.push({ pos: n.pos, level: 0, label: referenceLabel(n), text: n.caption });
  return out.sort((a, b) => a.pos - b.pos);
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    documentIndex: {
      insertDocumentIndex: (kind: IndexKind) => ReturnType;
    };
  }
}

/** Índices montados, para rehacerlos tras cada cambio o paginación. */
const mounted = new Map<EditorView, Set<() => void>>();

export const DocumentIndex = Node.create({
  name: "documentIndex",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: idAttribute("index-id"),
      kind: {
        default: "contents" as IndexKind,
        parseHTML: (el: HTMLElement) => {
          const k = el.getAttribute("data-document-index") as IndexKind;
          return KINDS.includes(k) ? k : "contents";
        },
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-document-index": String(attrs.kind),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-document-index]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "document-index" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      insertDocumentIndex: (kind: IndexKind) => (props) =>
        insertBlockAtom(this.name, { kind, id: newId() })(props),
    };
  },

  addNodeView() {
    return (props) => createIndexView(props);
  },

  addProseMirrorPlugins() {
    return [
      uniqueIdPlugin(this.name),
      new Plugin({
        key: new PluginKey("documentIndexRefresh"),
        // Después de cada transacción (también las de la paginación, que
        // mueven las hojas): cada índice compara y rehace solo si cambió.
        view: (view) => {
          const refreshAll = () => mounted.get(view)?.forEach((refresh) => refresh());
          // Hojas nuevas (sin transacción): se dibujan en el cuadro siguiente.
          let frame = 0;
          const stop = onLayoutChange(view, () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(refreshAll);
          });
          return {
            update: refreshAll,
            destroy: () => {
              stop();
              cancelAnimationFrame(frame);
              mounted.delete(view);
            },
          };
        },
      }),
    ];
  },
});

/**
 * Rehace los índices de `view` en el cuadro siguiente: para un cambio que
 * no pasa por el documento ni por la paginación, como numerar el principio
 * del libro en romanos (cambia solo el número que muestra cada hoja).
 */
export function refreshDocumentIndexes(view: EditorView): void {
  requestAnimationFrame(() => mounted.get(view)?.forEach((refresh) => refresh()));
}

/** Número de la hoja donde empieza el contenido del nodo en `pos`, tal
    como lo muestra la hoja (`data-page-label`: en romanos al principio del
    libro, ADR-0022). */
function pageOf(
  view: EditorView,
  pos: number,
  sheets: { top: number; label: string }[],
): string | null {
  const el = view.nodeDOM(pos);
  if (!(el instanceof HTMLElement) || sheets.length === 0) return null;
  // El relleno de corte (`page-start`) sube el borde del nodo a la hoja
  // anterior: lo que cuenta es dónde empieza su contenido.
  const top = el.getBoundingClientRect().top + parseFloat(getComputedStyle(el).paddingTop || "0");
  let label = sheets[0].label;
  for (const s of sheets) if (s.top <= top + 1) label = s.label;
  return label;
}

function createIndexView({
  node: initialNode,
  view,
  editor,
  decorations: initialDecorations,
}: NodeViewRendererProps) {
  let node = initialNode;
  // Cortes de página entre entradas (un índice largo sigue en la hoja
  // siguiente, ADR-0021): los manda la paginación en una decoración.
  let subBreaks: SubBreak[] = subBreaksOf(initialDecorations);
  const dom = document.createElement("div");
  dom.className = "document-index";
  dom.setAttribute("data-document-index", String(node.attrs.kind));
  const title = document.createElement("div");
  title.className = "document-index-title";
  title.setAttribute("role", "heading");
  title.setAttribute("aria-level", "2");
  const list = document.createElement("ol");
  list.className = "document-index-list";
  const empty = document.createElement("p");
  empty.className = "document-index-empty";
  dom.append(title, list, empty);

  let signature = "";
  let count = -1;

  const refresh = () => {
    const kind = node.attrs.kind as IndexKind;
    const entries = indexEntries(view.state, kind);
    const slot = view.dom.closest(".editor-slot");
    const sheets = slot
      ? [...slot.querySelectorAll<HTMLElement>(".page-sheet")].map((s, i) => ({
          top: s.getBoundingClientRect().top,
          label: s.dataset.pageLabel ?? String(i + 1),
        }))
      : [];
    const pages = entries.map((e) => pageOf(view, e.pos, sheets));
    const titleText =
      kind === "contents"
        ? m.documentIndex.contents
        : kind === "figures"
          ? m.documentIndex.figures
          : m.documentIndex.tables;
    const next = JSON.stringify([titleText, entries, pages]);
    if (next === signature) return;
    signature = next;
    title.textContent = titleText;
    dom.setAttribute("data-document-index", kind);
    empty.textContent = m.documentIndex.empty[kind];
    empty.hidden = entries.length > 0;
    list.replaceChildren(
      ...entries.map((e, i) => {
        const li = document.createElement("li");
        li.className = `document-index-entry document-index-level-${e.level}`;
        li.setAttribute("data-page-unit", "");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "document-index-link";
        button.dataset.pos = String(e.pos);
        const label = document.createElement("span");
        label.className = "document-index-label";
        label.textContent = e.label;
        label.hidden = !e.label;
        const text = document.createElement("span");
        text.className = "document-index-text";
        text.textContent = e.text;
        const leader = document.createElement("span");
        leader.className = "document-index-leader";
        leader.setAttribute("aria-hidden", "true");
        const page = document.createElement("span");
        page.className = "document-index-page";
        page.textContent = pages[i] ?? "";
        // Para el lector de pantalla: "Primera ley, página 2" (sin
        // aria-label, que ocultaría el texto visible).
        const pageWord = document.createElement("span");
        pageWord.className = "document-index-sr";
        pageWord.textContent = pages[i] ? `, ${m.documentIndex.pageWord} ` : "";
        button.append(label, text, leader, pageWord, page);
        li.append(button);
        return li;
      }),
    );
    applySubBreaks(list, subBreaks);
    // Otro número de entradas cambia el alto del índice: repaginar.
    if (entries.length !== count) {
      count = entries.length;
      requestRelayout(view);
    }
  };

  // Clic en una entrada: lleva el cursor a ese lugar del documento.
  list.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>(".document-index-link");
    if (!button) return;
    event.preventDefault();
    const pos = Number(button.dataset.pos);
    const { state } = editor.view;
    if (!(pos >= 0 && pos < state.doc.content.size)) return;
    const target = state.doc.nodeAt(pos);
    const inside = target && !target.isAtom ? pos + 1 : pos;
    const tr = state.tr.setSelection(TextSelection.near(state.doc.resolve(inside)));
    editor.view.dispatch(tr.scrollIntoView());
    editor.view.focus();
    const el = editor.view.nodeDOM(pos);
    if (el instanceof HTMLElement) el.scrollIntoView({ block: "center" });
  });

  let set = mounted.get(view);
  if (!set) mounted.set(view, (set = new Set()));
  set.add(refresh);
  queueMicrotask(refresh);

  return {
    dom,
    update(updated: PMNode, decorations: readonly Decoration[]) {
      if (updated.type !== node.type) return false;
      subBreaks = subBreaksOf(decorations);
      applySubBreaks(list, subBreaks);
      if (updated !== node) {
        node = updated;
        signature = "";
        refresh();
      }
      return true;
    },
    // Los botones del índice son de la página, no del editor.
    stopEvent: (event: Event) =>
      event.target instanceof Element && !!event.target.closest(".document-index-link"),
    ignoreMutation: () => true,
    destroy() {
      mounted.get(view)?.delete(refresh);
    },
  };
}
