import { Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import type { Decoration, EditorView } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { insertBlockAtom } from "./insertBlockAtom";
import { numberingOf, referenceLabel } from "./numbering";
import { indexTermOccurrences, termLetter } from "./indexTerm";
import {
  applySubBreaks,
  onLayoutChange,
  requestRelayout,
  subBreaksOf,
  type SubBreak,
} from "./pagination";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";
import { chapterCaption, documentChapters } from "./ChapterStartExtension";

/**
 * Índices automáticos (ADR-0019): **Contenido** (capítulos y títulos),
 * **Índice de figuras**, **Índice de tablas** e **Índice de ejemplos**
 * (ADR-0101: los ejemplos resueltos, con su título), con el número de hoja de
 * cada entrada. **Índice alfabético** (ADR-0023): los términos marcados en
 * el texto (`indexTerm.ts`), por letra y en orden alfabético, cada uno con
 * las hojas donde aparece; cada número lleva a esa aparición. Como los números de figura, no se guarda lo que muestran:
 * solo qué índice es. Se rehacen solos con cada cambio del documento y de
 * la paginación, y cada entrada lleva a su lugar con un clic.
 */

export type IndexKind = "contents" | "figures" | "tables" | "examples" | "terms";
export const INDEX_KINDS: IndexKind[] = ["contents", "figures", "tables", "examples", "terms"];
const KINDS = INDEX_KINDS;

/** El título de un índice, como sale en la hoja y al exportar. */
export function indexTitle(kind: IndexKind): string {
  return m.documentIndex[kind];
}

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
  if (kind === "terms") return out;
  if (kind === "contents") {
    const chapters = documentChapters(state.doc);
    let chapter = 0;
    const numbers = numberingOf(state);
    state.doc.descendants((node: PMNode, pos: number) => {
      if (node.type.name === "chapterStart") {
        const c = chapters[chapter++];
        out.push({
          pos,
          level: 0,
          // «Apéndice A» (ADR-0024); un capítulo, solo su número.
          label: c.appendix ? chapterCaption(c) : c.label,
          text: String(node.attrs.title ?? "").trim() || m.nav.untitledChapter,
        });
        return false;
      }
      if (node.type.name === "heading") {
        const text = node.textContent.trim();
        const level = Number(node.attrs.level ?? 1);
        // Con títulos numerados (ADR-0054), su número: «3.1».
        const n = numbers.get(String(node.attrs.id ?? ""));
        const label = n?.kind === "section" ? n.number : "";
        if (text && level <= 3) out.push({ pos, level, label, text });
        return false;
      }
      return node.type.name === "textbookBox" || node.type.name === "titlePage" ? false : true;
    });
    return out;
  }
  const wanted = kind === "figures" ? "figure" : kind === "examples" ? "example" : "table";
  for (const n of numberingOf(state).values())
    // Las subfiguras (ADR-0060) no van en el índice, como en LaTeX. Un
    // ejemplo sin título va con su número solo (ADR-0101).
    if (n.kind === wanted && !n.sub)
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

/** Número de la hoja donde está la posición de texto `pos`. */
function pageAtText(
  view: EditorView,
  pos: number,
  sheets: { top: number; label: string }[],
): string | null {
  if (sheets.length === 0) return null;
  let top: number;
  try {
    top = view.coordsAtPos(pos, 1).top;
  } catch {
    return null;
  }
  let label = sheets[0].label;
  for (const s of sheets) if (s.top <= top + 1) label = s.label;
  return label;
}

/** Un término del índice alfabético con sus hojas y subentradas. */
type TermGroup = {
  term: string;
  refs: { pos: number; label: string }[];
  subs: { sub: string; refs: { pos: number; label: string }[] }[];
};

/** Agrupa las apariciones por término (sin distinguir mayúsculas). */
function termGroups(
  view: EditorView,
  sheets: { top: number; label: string }[],
): { letter: string; groups: TermGroup[] }[] {
  const byTerm = new Map<string, TermGroup>();
  const key = (t: string) => t.toLocaleLowerCase("es").normalize("NFC");
  const addRef = (refs: TermGroup["refs"], pos: number) => {
    const label = pageAtText(view, pos, sheets) ?? "";
    // Una hoja una vez por término: la primera aparición en ella.
    if (!refs.some((r) => r.label === label)) refs.push({ pos, label });
  };
  for (const o of indexTermOccurrences(view.state.doc)) {
    let g = byTerm.get(key(o.term));
    if (!g) byTerm.set(key(o.term), (g = { term: o.term, refs: [], subs: [] }));
    if (!o.sub) addRef(g.refs, o.pos);
    else {
      let s = g.subs.find((x) => key(x.sub) === key(o.sub));
      if (!s) g.subs.push((s = { sub: o.sub, refs: [] }));
      addRef(s.refs, o.pos);
    }
  }
  const compare = (a: string, b: string) => a.localeCompare(b, "es", { sensitivity: "base" });
  const groups = [...byTerm.values()].sort((a, b) => compare(a.term, b.term));
  for (const g of groups) g.subs.sort((a, b) => compare(a.sub, b.sub));
  const letters: { letter: string; groups: TermGroup[] }[] = [];
  for (const g of groups) {
    const letter = termLetter(g.term);
    if (letters.at(-1)?.letter !== letter) letters.push({ letter, groups: [] });
    letters.at(-1)!.groups.push(g);
  }
  return letters;
}

/** Renglón de un término: «Entalpía, 3, 7», cada número un botón. */
function termLine(className: string, text: string, refs: TermGroup["refs"]): HTMLLIElement {
  const li = document.createElement("li");
  li.className = className;
  li.setAttribute("data-page-unit", "");
  const label = document.createElement("span");
  label.className = "document-index-term-text";
  label.textContent = text;
  li.append(label);
  refs.forEach((r) => {
    li.append(document.createTextNode(", "));
    const button = document.createElement("button");
    button.type = "button";
    button.className = "document-index-ref";
    button.dataset.pos = String(r.pos);
    button.dataset.exact = "";
    button.textContent = r.label;
    button.setAttribute("aria-label", `${text}, ${m.documentIndex.pageWord} ${r.label}`);
    li.append(button);
  });
  return li;
}

/** Cada hoja del documento: dónde empieza en pantalla y el número que
    muestra. */
export function sheetLabels(view: EditorView): { top: number; label: string }[] {
  const slot = view.dom.closest(".editor-slot");
  return slot
    ? [...slot.querySelectorAll<HTMLElement>(".page-sheet")].map((s, i) => ({
        top: s.getBoundingClientRect().top,
        label: s.dataset.pageLabel ?? String(i + 1),
      }))
    : [];
}

/** Número de la hoja donde empieza el contenido del nodo en `pos`, tal
    como lo muestra la hoja (`data-page-label`: en romanos al principio del
    libro, ADR-0022). */
export function pageOf(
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

  /** Índice alfabético (ADR-0023): letras, términos y subentradas. */
  const refreshTerms = (sheets: { top: number; label: string }[]) => {
    const letters = termGroups(view, sheets);
    const titleText = m.documentIndex.terms;
    const next = JSON.stringify([titleText, letters]);
    if (next === signature) return;
    signature = next;
    title.textContent = titleText;
    dom.setAttribute("data-document-index", "terms");
    empty.textContent = m.documentIndex.empty.terms;
    empty.hidden = letters.length > 0;
    const items: HTMLLIElement[] = [];
    for (const { letter, groups } of letters) {
      const head = document.createElement("li");
      head.className = "document-index-letter";
      head.setAttribute("data-page-unit", "");
      head.textContent = letter;
      items.push(head);
      for (const g of groups) {
        items.push(termLine("document-index-term", g.term, g.refs));
        for (const s of g.subs) items.push(termLine("document-index-subterm", s.sub, s.refs));
      }
    }
    list.replaceChildren(...items);
    applySubBreaks(list, subBreaks);
    if (items.length !== count) {
      count = items.length;
      requestRelayout(view);
    }
  };

  const refresh = () => {
    const kind = node.attrs.kind as IndexKind;
    const entries = indexEntries(view.state, kind);
    const sheets = sheetLabels(view);
    if (kind === "terms") return refreshTerms(sheets);
    const pages = entries.map((e) => pageOf(view, e.pos, sheets));
    const titleText = indexTitle(kind);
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
    const button = (event.target as Element).closest<HTMLButtonElement>(
      ".document-index-link, .document-index-ref",
    );
    if (!button) return;
    event.preventDefault();
    const pos = Number(button.dataset.pos);
    const { state } = editor.view;
    if (!(pos >= 0 && pos < state.doc.content.size)) return;
    const target = state.doc.nodeAt(pos);
    // Una aparición de un término es una posición de texto exacta.
    const inside = button.dataset.exact === undefined && target && !target.isAtom ? pos + 1 : pos;
    const tr = state.tr.setSelection(TextSelection.near(state.doc.resolve(inside)));
    editor.view.dispatch(tr.scrollIntoView());
    editor.view.focus();
    const el = button.dataset.exact === undefined ? editor.view.nodeDOM(pos) : null;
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
      event.target instanceof Element &&
      !!event.target.closest(".document-index-link, .document-index-ref"),
    ignoreMutation: () => true,
    destroy() {
      mounted.get(view)?.delete(refresh);
    },
  };
}
