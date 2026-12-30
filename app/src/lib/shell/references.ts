import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import {
  NodeSelection,
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Bibliografía y citas (ADR-0020). La bibliografía es una lista de
 * referencias que se escriben en la hoja, como texto ("Çengel, Y. A.,
 * Termodinámica, McGraw-Hill, 2019"). Cada una se numera por su orden en
 * la lista: [1], [2]… (estilo numérico, como IEEE). Una cita es un átomo en
 * línea que apunta al id de una referencia y muestra su número vigente:
 * si la lista se reordena, la cita cambia sola; si la referencia se borra,
 * dice "[?]". Los números no se guardan.
 *
 * Estilo autor-año (ADR-0022, `citationStyle` de la bibliografía): la cita
 * muestra "(Çengel y Boles, 2015)", o "Çengel y Boles (2015)" si va
 * con el autor en el texto (`narrative`). Autores y año se leen de lo
 * escrito en la referencia (`authorYear`): cada "Apellido, I." antes del
 * año es un autor; tres o más, "et al."; sin año, "s. f.". Dos referencias
 * con los mismos autores y año se distinguen con a, b… (2015a, 2015b).
 */

export type CitationStyle = "numeric" | "authorYear";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    bibliography: {
      /** Inserta la bibliografía (una por documento) con una referencia vacía. */
      insertBibliography: () => ReturnType;
      /** Inserta en el cursor una cita a la referencia `target`. */
      insertCitation: (target: string, narrative?: boolean) => ReturnType;
    };
  }
}

/** Referencias del documento, en orden, con su número. */
export function bibliographyEntries(
  doc: PMNode,
): { id: string; number: number; text: string; pos: number }[] {
  const out: { id: string; number: number; text: string; pos: number }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "bibEntry") {
      out.push({
        id: String(node.attrs.id ?? ""),
        number: out.length + 1,
        text: node.textContent.trim(),
        pos,
      });
      return false;
    }
    return true;
  });
  return out;
}

/**
 * Autores y año de una referencia escrita (estilo autor-año). Autores: cada
 * "Apellido, I." antes del año (apellidos de una o dos palabras con
 * mayúscula); si no hay ninguno, lo escrito hasta la primera coma o el
 * primer punto. Año: el primero entre 1500 y 2099.
 */
export function authorYear(text: string): { surnames: string[]; year: string } {
  const yearMatch = /(?<!\d)(1[5-9]\d\d|20\d\d)(?!\d)/.exec(text);
  const head = (yearMatch ? text.slice(0, yearMatch.index) : text).trim();
  const surnames = [
    ...head.matchAll(/([\p{Lu}][\p{L}'’-]+(?: [\p{Lu}][\p{L}'’-]+)?),\s*\p{Lu}\./gu),
  ].map((match) => match[1]);
  if (!surnames.length) {
    const first = head.split(/[,.(]/)[0].trim().slice(0, 40);
    if (first) surnames.push(first);
  }
  // «Carnot, S., Clapeyron, É. et al.»: más autores que los escritos (una
  // referencia importada de BibTeX con «and others», ADR-0076).
  if (/\bet al\b/.test(head))
    while (surnames.length && surnames.length < 3) surnames.push("et al.");
  return { surnames, year: yearMatch?.[1] ?? "" };
}

/** Autores como van en una cita: "Çengel", "Çengel y Boles", "Çengel et al.". */
function authorsText(surnames: string[]): string {
  if (surnames.length <= 1) return surnames[0] ?? "?";
  if (surnames.length === 2) return `${surnames[0]} ${m.references.and} ${surnames[1]}`;
  return `${surnames[0]} et al.`;
}

/** Estilo de citas del documento (el de su bibliografía). */
export function citationStyleOf(doc: PMNode): CitationStyle {
  let style: CitationStyle = "numeric";
  doc.descendants((node) => {
    if (node.type.name === "bibliography") {
      style = node.attrs.citationStyle === "authorYear" ? "authorYear" : "numeric";
      return false;
    }
    return true;
  });
  return style;
}

/**
 * Lo que muestra una cita a cada referencia (por id), en el estilo del
 * documento: `paren` "[1]" o "(Çengel, 2015)"; `narrative` "[1]" o
 * "Çengel (2015)"; `short`, para listas y avisos: "[1]" o "Çengel, 2015".
 */
export function citationLabels(
  doc: PMNode,
): Map<string, { paren: string; narrative: string; short: string }> {
  const entries = bibliographyEntries(doc);
  const out = new Map<string, { paren: string; narrative: string; short: string }>();
  if (citationStyleOf(doc) === "numeric") {
    for (const e of entries) {
      const n = `[${e.number}]`;
      out.set(e.id, { paren: n, narrative: n, short: n });
    }
    return out;
  }
  const parsed = entries.map((e) => {
    const { surnames, year } = authorYear(e.text);
    return { id: e.id, authors: authorsText(surnames), year: year || m.references.noDate };
  });
  // Mismos autores y año: a, b, c… en el orden de la bibliografía.
  const groups = new Map<string, number>();
  for (const p of parsed) {
    const key = `${p.authors}|${p.year}`;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  for (const p of parsed) {
    const key = `${p.authors}|${p.year}`;
    let year = p.year;
    if ((groups.get(key) ?? 0) > 1) {
      const i = seen.get(key) ?? 0;
      seen.set(key, i + 1);
      year += String.fromCharCode(97 + (i % 26));
    }
    out.set(p.id, {
      paren: `(${p.authors}, ${year})`,
      narrative: `${p.authors} (${year})`,
      short: `${p.authors}, ${year}`,
    });
  }
  return out;
}

export const BibEntry = Node.create({
  name: "bibEntry",
  content: "inline*",
  defining: true,

  addAttributes() {
    return {
      id: idAttribute("ref-id"),
      // La entrada BibTeX de donde vino (ADR-0080, esquema 44): su clave
      // sale en `\cite{clave}` y la entrada en `references.bib` al
      // exportar a LaTeX. Null: escrita a mano.
      bibtex: {
        default: null,
        // Enter al final de una referencia empieza otra, escrita a mano.
        keepOnSplit: false,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-bibtex") || null,
        renderHTML: (attrs: { bibtex: string | null }) =>
          attrs.bibtex ? { "data-bibtex": attrs.bibtex } : {},
      },
    };
  },

  parseHTML() {
    // Antes que la regla del párrafo, que también reconoce un `<p>`.
    return [{ tag: "p[data-ref-id]", priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["p", mergeAttributes({ class: "bib-entry" }, HTMLAttributes), 0];
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name)];
  },
});

export const Bibliography = Node.create({
  name: "bibliography",
  group: "block",
  content: "bibEntry+",
  defining: true,

  addAttributes() {
    return {
      citationStyle: {
        default: "numeric" as CitationStyle,
        parseHTML: (el: HTMLElement) =>
          el.getAttribute("data-citation-style") === "author-year" ? "authorYear" : "numeric",
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs.citationStyle === "authorYear" ? { "data-citation-style": "author-year" } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-bibliography]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-bibliography": "", class: "bibliography" }, HTMLAttributes),
      0,
    ];
  },

  addCommands() {
    return {
      insertBibliography:
        () =>
        ({ state, dispatch }) => {
          let exists = false;
          state.doc.descendants((n) => {
            if (n.type.name === "bibliography") exists = true;
            return !exists;
          });
          const { $from } = state.selection;
          if (exists || $from.depth < 1) return false;
          // Solo en el primer nivel (no dentro de una caja ni de columnas).
          if ($from.depth > 1 && $from.node(1).type.name !== "paragraph") return false;
          if (!dispatch) return true;
          const { schema } = state;
          const bib = schema.nodes.bibliography.create(
            null,
            schema.nodes.bibEntry.create({ id: newId() }),
          );
          const top = $from.node(1);
          const start = $from.before(1);
          const end = $from.after(1);
          const empty = top.type.name === "paragraph" && top.content.size === 0;
          const tr = state.tr;
          const at = empty ? start : end;
          if (empty) tr.replaceWith(start, end, bib);
          else tr.insert(end, bib);
          const after = at + bib.nodeSize;
          if (after >= tr.doc.content.size) tr.insert(after, schema.nodes.paragraph.create());
          tr.setSelection(TextSelection.near(tr.doc.resolve(at + 2)));
          dispatch(tr.scrollIntoView());
          return true;
        },
      insertCitation:
        (target: string, narrative = false) =>
        ({ commands }) =>
          commands.insertContent({ type: "citation", attrs: { target, narrative } }),
    };
  },

  addKeyboardShortcuts() {
    return {
      // Enter en una referencia vacía al final sale de la bibliografía,
      // como en una lista.
      Enter: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        // Al principio de una referencia escrita: una vacía nueva antes, y
        // esta conserva su id (si se partiera, el id quedaría en la vacía
        // y las citas apuntarían a ella).
        if (
          empty &&
          $from.parent.type.name === "bibEntry" &&
          $from.parentOffset === 0 &&
          $from.parent.content.size > 0
        ) {
          const tr = editor.state.tr.insert(
            $from.before(),
            editor.schema.nodes.bibEntry.create({ id: newId() }),
          );
          tr.setSelection(TextSelection.near(tr.doc.resolve($from.before() + 1)));
          editor.view.dispatch(tr.scrollIntoView());
          return true;
        }
        if (!empty || $from.parent.type.name !== "bibEntry" || $from.parent.content.size > 0)
          return false;
        const bib = $from.node($from.depth - 1);
        if (bib.type.name !== "bibliography" || $from.index($from.depth - 1) !== bib.childCount - 1)
          return false;
        if (bib.childCount === 1) return false;
        const bibEnd = $from.after($from.depth - 1);
        const tr = editor.state.tr.delete($from.before(), $from.after());
        const after = bibEnd - $from.parent.nodeSize;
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
        key: new PluginKey("bibliographyNumbers"),
        props: {
          decorations: (state) => referenceDecorations(state),
        },
      }),
    ];
  },
});

export const Citation = Node.create({
  name: "citation",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      target: {
        default: "",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-cite") ?? "",
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-cite": String(attrs.target ?? ""),
        }),
      },
      // Autor en el texto: "Çengel (2015)" (solo cambia algo en autor-año).
      narrative: {
        default: false,
        parseHTML: (el: HTMLElement) => el.hasAttribute("data-cite-narrative"),
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs.narrative ? { "data-cite-narrative": "" } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-cite]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes({ class: "citation" }, HTMLAttributes)];
  },

  renderText({ node }) {
    return `[${String(node.attrs.target ?? "")}]`;
  },
});

type ViewLike = { state: EditorState; dispatch: (tr: Transaction) => void };

/** La bibliografía donde está el cursor, si está en una. */
export function bibliographyAt(state: EditorState): { pos: number; node: PMNode } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--)
    if ($from.node(d).type.name === "bibliography")
      return { pos: $from.before(d), node: $from.node(d) };
  return null;
}

/** Cambia el estilo de citas de la bibliografía donde está el cursor. */
export function setCitationStyle(view: ViewLike, style: CitationStyle): void {
  const found = bibliographyAt(view.state);
  if (!found || found.node.attrs.citationStyle === style) return;
  view.dispatch(
    view.state.tr.setNodeMarkup(found.pos, undefined, {
      ...found.node.attrs,
      citationStyle: style,
    }),
  );
}

/** Cita seleccionada (como nodo), si hay una. */
export function selectedCitation(state: EditorState): { pos: number; node: PMNode } | null {
  const node = (state.selection as { node?: PMNode }).node;
  return node?.type.name === "citation" ? { pos: state.selection.from, node } : null;
}

/** Pone o quita el autor en el texto de la cita seleccionada. */
export function setCitationNarrative(view: ViewLike, narrative: boolean): void {
  const found = selectedCitation(view.state);
  if (!found || !!found.node.attrs.narrative === narrative) return;
  const tr = view.state.tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, narrative });
  tr.setSelection(NodeSelection.create(tr.doc, found.pos));
  view.dispatch(tr);
}

function cssString(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\A ")}"`;
}

function referenceDecorations(state: EditorState): DecorationSet {
  const entries = bibliographyEntries(state.doc);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const labels = citationLabels(state.doc);
  const authorYearStyle = citationStyleOf(state.doc) === "authorYear";
  const decos: Decoration[] = [];
  state.doc.descendants((node, pos) => {
    const type = node.type.name;
    if (type === "bibliography") {
      decos.push(
        Decoration.node(pos, pos + node.nodeSize, {
          class: authorYearStyle ? "bib-author-year" : "bib-numeric",
          style: `--bib-title: ${cssString(m.references.title)}; --ref-empty: ${cssString(m.references.emptyEntry)}`,
        }),
      );
      return true;
    }
    if (type === "bibEntry") {
      const e = byId.get(String(node.attrs.id ?? ""));
      decos.push(
        Decoration.node(pos, pos + node.nodeSize, {
          style: `--ref-number: ${cssString(`[${e?.number ?? "?"}]`)}`,
        }),
      );
      return false;
    }
    if (type === "citation") {
      const e = byId.get(String(node.attrs.target ?? ""));
      const l = e ? labels.get(e.id) : undefined;
      const text = l
        ? node.attrs.narrative
          ? l.narrative
          : l.paren
        : authorYearStyle
          ? "(?)"
          : "[?]";
      decos.push(
        Decoration.node(pos, pos + node.nodeSize, {
          class: e ? "citation-ok" : "citation-broken",
          style: `--cite-label: ${cssString(text)}`,
          title: e ? e.text : m.references.brokenHint,
        }),
      );
      return false;
    }
    return true;
  });
  return DecorationSet.create(state.doc, decos);
}

/**
 * Ordena alfabéticamente la bibliografía donde está el cursor (ADR-0023):
 * por apellidos de los autores y luego por año, como se leen en autor-año.
 * Un solo paso de deshacer; las vacías quedan al final. Cada referencia
 * conserva su id, así que las citas la siguen (en el estilo numérico,
 * cambian de número). Devuelve si cambió algo.
 */
export function sortBibliography(view: ViewLike): boolean {
  const found = bibliographyAt(view.state);
  if (!found) return false;
  const entries: PMNode[] = [];
  found.node.forEach((child) => entries.push(child));
  const keyed = entries.map((node, i) => {
    const text = node.textContent.trim();
    const { surnames, year } = authorYear(text);
    return { node, i, empty: !text, key: `${surnames.join(" ")} ${year} ${text}` };
  });
  keyed.sort((a, b) => {
    if (a.empty !== b.empty) return a.empty ? 1 : -1;
    return a.key.localeCompare(b.key, "es", { sensitivity: "base" }) || a.i - b.i;
  });
  if (keyed.every((e, i) => e.i === i)) return false;
  const tr = view.state.tr.replaceWith(
    found.pos + 1,
    found.pos + found.node.nodeSize - 1,
    keyed.map((e) => e.node),
  );
  tr.setSelection(TextSelection.near(tr.doc.resolve(found.pos + 2)));
  view.dispatch(tr.scrollIntoView());
  return true;
}
