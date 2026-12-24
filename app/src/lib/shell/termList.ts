import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";

/**
 * Nomenclatura y glosario (ADR-0023). Dos listas que se escriben en la
 * hoja, como la bibliografía: cada renglón es una entrada (`termEntry`).
 * En la **nomenclatura**, la entrada empieza con el símbolo (una ecuación
 * en línea: Insertar › Ecuación) y sigue su significado: «T  temperatura, K»; el símbolo
 * va en una columna propia. En el **glosario**, empieza con el término:
 * «Entalpía: propiedad…». Una de cada una por documento. Se ordenan con un
 * botón del Inspector (`sortTermList`): la nomenclatura por símbolo, con
 * las letras latinas antes que las griegas, como en los libros; el
 * glosario, alfabéticamente.
 *
 * Archivo: `<div data-term-list="symbols|glossary"><p data-term-entry>…</p></div>`.
 */

export type TermListKind = "symbols" | "glossary";
const KINDS: TermListKind[] = ["symbols", "glossary"];

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    termList: {
      /** Inserta la lista `kind` (una por documento) con una entrada vacía. */
      insertTermList: (kind: TermListKind) => ReturnType;
    };
  }
}

export const TermEntry = Node.create({
  name: "termEntry",
  content: "inline*",
  defining: true,

  parseHTML() {
    // Antes que la regla del párrafo, que también reconoce un `<p>`.
    return [{ tag: "p[data-term-entry]", priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "p",
      mergeAttributes({ "data-term-entry": "", class: "term-entry" }, HTMLAttributes),
      0,
    ];
  },
});

export const TermList = Node.create({
  name: "termList",
  group: "block",
  content: "termEntry+",
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: "symbols" as TermListKind,
        parseHTML: (el: HTMLElement) => {
          const k = el.getAttribute("data-term-list") as TermListKind;
          return KINDS.includes(k) ? k : "symbols";
        },
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-term-list": String(attrs.kind),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-term-list]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "term-list" }, HTMLAttributes), 0];
  },

  addCommands() {
    return {
      insertTermList:
        (kind: TermListKind) =>
        ({ state, dispatch }) => {
          if (termListOf(state.doc, kind)) return false;
          const { $from } = state.selection;
          // Solo en el primer nivel (no dentro de una caja ni de columnas).
          if ($from.depth !== 1 || !$from.parent.isTextblock) return false;
          if (!dispatch) return true;
          const { schema } = state;
          const list = schema.nodes.termList.create({ kind }, schema.nodes.termEntry.create());
          const top = $from.node(1);
          const start = $from.before(1);
          const end = $from.after(1);
          const empty = top.type.name === "paragraph" && top.content.size === 0;
          const tr = state.tr;
          const at = empty ? start : end;
          if (empty) tr.replaceWith(start, end, list);
          else tr.insert(end, list);
          const after = at + list.nodeSize;
          if (after >= tr.doc.content.size) tr.insert(after, schema.nodes.paragraph.create());
          tr.setSelection(TextSelection.near(tr.doc.resolve(at + 2)));
          dispatch(tr.scrollIntoView());
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      // Enter en una entrada vacía al final sale de la lista, como en una
      // lista o en la bibliografía.
      Enter: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        if (!empty || $from.parent.type.name !== "termEntry" || $from.parent.content.size > 0)
          return false;
        const list = $from.node($from.depth - 1);
        if ($from.index($from.depth - 1) !== list.childCount - 1 || list.childCount === 1)
          return false;
        const listEnd = $from.after($from.depth - 1);
        const tr = editor.state.tr.delete($from.before(), $from.after());
        const after = listEnd - $from.parent.nodeSize;
        tr.insert(after, editor.schema.nodes.paragraph.create());
        tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1)));
        editor.view.dispatch(tr.scrollIntoView());
        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("termListTitles"),
        props: {
          decorations: (state) => titleDecorations(state),
        },
      }),
    ];
  },
});

function cssString(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function titleDecorations(state: EditorState): DecorationSet {
  const decos: Decoration[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== "termList") return node.isBlock;
    const kind = node.attrs.kind as TermListKind;
    decos.push(
      Decoration.node(pos, pos + node.nodeSize, {
        style: `--term-title: ${cssString(m.termList.title[kind])}; --term-empty: ${cssString(m.termList.emptyEntry[kind])}`,
      }),
    );
    return false;
  });
  return DecorationSet.create(state.doc, decos);
}

/** La lista `kind` del documento, si hay una. */
export function termListOf(doc: PMNode, kind: TermListKind): { pos: number; node: PMNode } | null {
  let found: { pos: number; node: PMNode } | null = null;
  doc.descendants((node, pos) => {
    if (found) return false;
    if (node.type.name === "termList" && node.attrs.kind === kind) found = { pos, node };
    return node.isBlock && node.type.name !== "termList";
  });
  return found;
}

/** La lista donde está el cursor, si está en una. */
export function termListAt(state: EditorState): { pos: number; node: PMNode } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--)
    if ($from.node(d).type.name === "termList")
      return { pos: $from.before(d), node: $from.node(d) };
  return null;
}

const GREEK = [
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "varepsilon",
  "zeta",
  "eta",
  "theta",
  "vartheta",
  "iota",
  "kappa",
  "lambda",
  "mu",
  "nu",
  "xi",
  "omicron",
  "pi",
  "rho",
  "sigma",
  "tau",
  "upsilon",
  "phi",
  "varphi",
  "chi",
  "psi",
  "omega",
];
const GREEK_CHARS = "αβγδεϵζηθϑικλμνξοπρστυφϕχψω";

/**
 * Clave para ordenar un símbolo escrito en LaTeX: [0 latina | 1 griega,
 * orden de la letra, minúscula antes que mayúscula, el LaTeX entero]. Los
 * acentos de LaTeX (\dot, \bar, \hat, \vec…) y los estilos (\mathbf…) no
 * cuentan: \dot{Q} se ordena con Q.
 */
export function symbolSortKey(latex: string): [number, number, number, string] {
  let s = latex.trim();
  for (;;) {
    const next = s.replace(
      /^\\(?:dot|ddot|bar|hat|vec|tilde|overline|mathbf|mathrm|mathit|mathcal|boldsymbol)\s*\{?\s*/,
      "",
    );
    if (next === s) break;
    s = next;
  }
  const command = /^\\([A-Za-z]+)/.exec(s);
  if (command) {
    const name = command[1];
    const i = GREEK.indexOf(name.toLowerCase());
    if (i >= 0) return [1, i, name[0] === name[0].toLowerCase() ? 0 : 1, latex];
  }
  const ch = s.match(/[A-Za-z]|[α-ωΑ-Ω]/)?.[0] ?? "";
  const greek = GREEK_CHARS.indexOf(ch.toLowerCase());
  if (greek >= 0) return [1, greek, ch === ch.toLowerCase() ? 0 : 1, latex];
  if (!ch) return [2, 0, 0, latex];
  return [0, ch.toLowerCase().charCodeAt(0), ch === ch.toLowerCase() ? 0 : 1, latex];
}

/** Clave de una entrada: su primer símbolo (nomenclatura) o su texto. */
function entryKey(entry: PMNode, kind: TermListKind): string | [number, number, number, string] {
  if (kind === "glossary") return entry.textContent.trim();
  let latex: string | null = null;
  entry.forEach((child) => {
    if (latex === null && child.type.name === "mathInline") latex = String(child.attrs.latex ?? "");
  });
  return symbolSortKey(latex ?? entry.textContent.trim());
}

function compareKeys(
  a: string | [number, number, number, string],
  b: string | [number, number, number, string],
): number {
  if (typeof a === "string" || typeof b === "string")
    return String(a).localeCompare(String(b), "es", { sensitivity: "base" });
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return Number(a[i]) - Number(b[i]);
  return a[3].localeCompare(b[3]);
}

/**
 * Ordena las entradas de la lista donde está el cursor (un solo paso de
 * deshacer). Las vacías quedan al final. Devuelve si cambió algo.
 */
export function sortTermList(view: {
  state: EditorState;
  dispatch: (tr: Transaction) => void;
}): boolean {
  const found = termListAt(view.state);
  if (!found) return false;
  const kind = found.node.attrs.kind as TermListKind;
  const entries: PMNode[] = [];
  found.node.forEach((child) => entries.push(child));
  const sorted = entries
    .map((node, i) => ({ node, i, key: entryKey(node, kind), empty: node.content.size === 0 }))
    .sort((a, b) => {
      if (a.empty !== b.empty) return a.empty ? 1 : -1;
      return compareKeys(a.key, b.key) || a.i - b.i;
    });
  if (sorted.every((e, i) => e.i === i)) return false;
  const fragment = sorted.map((e) => e.node);
  const tr = view.state.tr.replaceWith(
    found.pos + 1,
    found.pos + found.node.nodeSize - 1,
    fragment,
  );
  tr.setSelection(TextSelection.near(tr.doc.resolve(found.pos + 2)));
  view.dispatch(tr.scrollIntoView());
  return true;
}
