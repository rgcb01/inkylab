import { problemInfos, stars } from "./problems";
import { cachedDecorations } from "./editScope";
import { hasPageRefs, idPositions, targetNodeId } from "./pageRefIds";
import { Extension, Node, mergeAttributes } from "@tiptap/core";
import type { BoxKind } from "./textbookBox";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { documentChapters } from "./ChapterStartExtension";
import { idAttribute, uniqueIdPlugin } from "./uniqueIds";
import { alignedRows, isAligned } from "./alignedMath";
import { subfigureLetter } from "./figureGroup";

/**
 * Numeración de figuras, tablas y ecuaciones y referencias cruzadas
 * (ADR-0017). Es una proyección del documento, como la paginación: los
 * números no se guardan, se calculan en orden en cada cambio, por
 * capítulo ("Figura 3.2": la segunda figura del capítulo 3; sin
 * capítulos, "Figura 2"). Lo que se guarda es lo que decide el autor: el
 * pie de cada figura o tabla (`caption`; con pie, se numera, como en
 * LaTeX), si una ecuación lleva número (`numbered`) y, en una referencia
 * cruzada, el id del bloque al que apunta.
 */

export type NumberKind =
  "figure" | "table" | "equation" | "example" | "definition" | "theorem" | "section";

/** Títulos que se numeran (ADR-0054): Título 1 a 3, fuera de cajas y portada. */
const SECTION_PARENTS = new Set(["doc", "columns"]);

/** Cajas que se numeran y se citan (ADR-0018, ADR-0026); la de Problemas no. */
const NUMBERED_BOXES = ["example", "definition", "theorem"] as const;
const isNumberedBox = (k: unknown): k is (typeof NUMBERED_BOXES)[number] =>
  (NUMBERED_BOXES as readonly unknown[]).includes(k);

/** Bloques que son figuras: se numeran si tienen pie. */
export const FIGURE_TYPES = ["diagram", "plot", "circuit", "freeBody", "portableImage"] as const;

export type Numbered = {
  kind: NumberKind;
  /** "3.2" (con capítulos) o "2" (sin). */
  number: string;
  pos: number;
  caption: string;
  /** Renglón de una ecuación alineada con un número por renglón
      (ADR-0058), desde 1; su id es `${idDelBloque}#${renglón}`. */
  row?: number;
  /** El id del bloque en una ecuación por renglones: apunta al primer
      renglón, para que una referencia vieja siga teniendo número; no se
      ofrece en el diálogo ni se dibuja. */
  alias?: boolean;
  /** Subfigura (ADR-0060): su letra («b» en «Figura 3.2b»). */
  sub?: string;
};

/** Id de un renglón numerado de una ecuación alineada (ADR-0058). */
export const rowId = (blockId: string, row: number) => `${blockId}#${row}`;

/** ¿La ecuación lleva un número por renglón? (numerada, alineada y con la
    opción puesta). */
export const numbersRows = (node: PMNode) =>
  !!node.attrs.numbered &&
  node.attrs.numberRows === true &&
  isAligned(String(node.attrs.latex ?? ""));

/** Número de cada bloque numerado, por id, en orden del documento. Con
    `sections`, también los títulos (ADR-0054): «3.1», «3.1.2»; sin
    capítulos, «1», «1.1». */
export function computeNumbering(
  doc: PMNode,
  opts: { sections?: boolean } = {},
): Map<string, Numbered> {
  const out = new Map<string, Numbered>();
  // Número de cada capítulo: "3", o "A" en un apéndice (ADR-0024).
  const labels = documentChapters(doc).map((c) => c.label);
  let chapter = 0;
  const counters: Record<NumberKind, number> = {
    figure: 0,
    table: 0,
    equation: 0,
    example: 0,
    definition: 0,
    theorem: 0,
    section: 0,
  };
  // Título 1, 2 y 3 en curso (ADR-0054).
  const levels = [0, 0, 0];
  const next = (kind: NumberKind) => {
    counters[kind] += 1;
    return chapter > 0 ? `${labels[chapter - 1]}.${counters[kind]}` : String(counters[kind]);
  };
  doc.descendants((node, pos, parent) => {
    const type = node.type.name;
    if (type === "chapterStart") {
      chapter += 1;
      for (const k of Object.keys(counters) as NumberKind[]) counters[k] = 0;
      levels.fill(0);
      return false;
    }
    if (type === "heading") {
      const level = Number(node.attrs.level ?? 1);
      const id = node.attrs.id as string | null | undefined;
      if (
        opts.sections &&
        id &&
        level >= 1 &&
        level <= 3 &&
        SECTION_PARENTS.has(parent?.type.name ?? "")
      ) {
        levels[level - 1] += 1;
        levels.fill(0, level);
        const own = levels.slice(0, level).join(".");
        out.set(id, {
          kind: "section",
          number: chapter > 0 ? `${labels[chapter - 1]}.${own}` : own,
          pos,
          caption: node.textContent.trim(),
        });
      }
      return false;
    }
    const id = node.attrs.id as string | null | undefined;
    const caption = String(node.attrs.caption ?? "").trim();
    // Subfiguras (ADR-0060): el grupo es una figura, siempre numerada, y
    // cada figura de adentro es su número con letra («3.2b»).
    if (type === "figureGroup") {
      const number = next("figure");
      if (id) out.set(id, { kind: "figure", number, pos, caption });
      node.forEach((child, offset, k) => {
        const childId = child.attrs.id as string | null | undefined;
        if (!childId) return;
        const sub = subfigureLetter(k);
        out.set(childId, {
          kind: "figure",
          number: `${number}${sub}`,
          pos: pos + 1 + offset,
          caption: String(child.attrs.caption ?? "").trim(),
          sub,
        });
      });
      return false;
    }
    if ((FIGURE_TYPES as readonly string[]).includes(type)) {
      if (id && caption) out.set(id, { kind: "figure", number: next("figure"), pos, caption });
      return false;
    }
    if (type === "table") {
      if (id && caption) out.set(id, { kind: "table", number: next("table"), pos, caption });
      return false;
    }
    // Caja de Ejemplo, Definición o Teorema (ADR-0018, ADR-0026): siempre
    // numerada; su "pie" es su título. Lo de adentro (figuras, ecuaciones)
    // se sigue numerando.
    if (type === "textbookBox") {
      const kind = node.attrs.kind;
      if (id && isNumberedBox(kind))
        out.set(id, {
          kind,
          number: next(kind),
          pos,
          caption: String(node.attrs.title ?? "").trim(),
        });
      return true;
    }
    if (type === "mathBlock") {
      // Un número por renglón (ADR-0058): cada renglón se cita aparte.
      if (id && numbersRows(node)) {
        alignedRows(String(node.attrs.latex)).forEach((text, k) => {
          const entry: Numbered = {
            kind: "equation",
            number: next("equation"),
            pos,
            caption: text.replace(/&/g, "").slice(0, 80),
            row: k + 1,
          };
          out.set(rowId(id, k + 1), entry);
          if (k === 0) out.set(id, { ...entry, alias: true });
        });
        return false;
      }
      // Su "pie" es la propia fórmula, para reconocerla en el diálogo.
      if (id && node.attrs.numbered)
        out.set(id, {
          kind: "equation",
          number: next("equation"),
          pos,
          caption: String(node.attrs.latex ?? "").slice(0, 80),
        });
      return false;
    }
    return true;
  });
  return out;
}

/** Cómo se nombra un bloque numerado en el texto: "Figura 3.2", "(3.5)". */
export function referenceLabel(n: Pick<Numbered, "kind" | "number">): string {
  if (n.kind === "equation") return `(${n.number})`;
  const word = {
    figure: m.numbering.figure,
    table: m.numbering.table,
    example: m.numbering.example,
    definition: m.numbering.definition,
    theorem: m.numbering.theorem,
    section: m.numbering.sectionWord,
  }[n.kind];
  return `${word} ${n.number}`;
}

/** Texto como cadena de CSS (para `content: var(...)`). */
function cssString(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\A ")}"`;
}

export const numberingKey = new PluginKey<Map<string, Numbered>>("numbering");

/** Numeración vigente del documento del editor. */
export function numberingOf(state: EditorState): Map<string, Numbered> {
  return numberingKey.getState(state) ?? new Map();
}

function decorations(state: EditorState, numbers: Map<string, Numbered>): DecorationSet {
  const decos: Decoration[] = [];
  // Ecuaciones con un número por renglón (ADR-0058): una sola decoración
  // con la lista; la vista de la ecuación pone cada uno a la altura de su
  // renglón.
  const rows = new Map<number, string[]>();
  for (const n of numbers.values()) {
    if (n.row === undefined || n.alias) continue;
    rows.set(n.pos, [...(rows.get(n.pos) ?? []), referenceLabel(n)]);
  }
  for (const [pos, labels] of rows) {
    const node = state.doc.nodeAt(pos);
    if (!node) continue;
    decos.push(
      Decoration.node(pos, pos + node.nodeSize, {
        class: "numbered-block numbered-equation numbered-rows",
        "data-row-numbers": labels.join("|"),
      }),
    );
  }
  for (const n of numbers.values()) {
    if (n.row !== undefined) continue;
    const node = state.doc.nodeAt(n.pos);
    if (!node || isNumberedBox(n.kind)) continue;
    if (n.kind === "section") {
      // «3.1» delante del título (ADR-0054), como en LaTeX.
      decos.push(
        Decoration.node(n.pos, n.pos + node.nodeSize, {
          class: "numbered-heading",
          style: `--heading-number: ${cssString(n.number)}`,
          "data-section-number": n.number,
        }),
      );
      continue;
    }
    // Subfigura (ADR-0060): «(b) » delante de su pie.
    const label = n.sub ? `(${n.sub})` : referenceLabel(n);
    decos.push(
      Decoration.node(n.pos, n.pos + node.nodeSize, {
        class: `numbered-block numbered-${n.kind}`,
        style:
          n.kind === "equation"
            ? `--number-label: ${cssString(label)}`
            : `--number-label: ${cssString(n.sub ? `${label} ` : `${label}. `)}; --number-caption: ${cssString(n.caption)}`,
      }),
    );
  }
  // Cajas de libro (ADR-0018): su encabezado ("Ejemplo 3.1  Título",
  // "Problemas") y el prefijo de capítulo de cada problema ("3.").
  const labels = documentChapters(state.doc).map((c) => c.label);
  let chapter = 0;
  state.doc.descendants((node, pos) => {
    if (node.type.name === "chapterStart") chapter += 1;
    if (node.type.name !== "textbookBox") return true;
    const n = numbers.get(String(node.attrs.id ?? ""));
    const kind = node.attrs.kind;
    const label = isNumberedBox(kind)
      ? n
        ? referenceLabel(n)
        : m.numbering[kind]
      : (m.boxes[kind as Exclude<BoxKind, (typeof NUMBERED_BOXES)[number]>] ?? m.boxes.problems);
    const raw = String(node.attrs.title ?? "").trim();
    // Definición y Teorema llevan el título entre paréntesis, como en un
    // libro: «Teorema 3.1 (de Bernoulli)».
    const title = raw && (kind === "definition" || kind === "theorem") ? `(${raw})` : raw;
    const prefix = chapter > 0 ? `${labels[chapter - 1]}.` : "";
    decos.push(
      Decoration.node(pos, pos + node.nodeSize, {
        style:
          `--box-label: ${cssString(label)}; --box-title: ${cssString(title ? `  ${title}` : "")};` +
          ` --chapter-prefix: ${cssString(prefix)}`,
      }),
    );
    return true;
  });
  // Problemas (ADR-0045): el número sigue por todo el capítulo y la
  // dificultad va en estrellas.
  for (const p of problemInfos(state.doc)) {
    const s = stars(p.difficulty);
    decos.push(
      Decoration.node(p.pos, p.pos + p.node.nodeSize, {
        class: "problem-item",
        style: `--problem-number: ${cssString(p.number)}; --problem-stars: ${cssString(s)}`,
        "data-problem-number": p.number,
      }),
    );
  }
  // Referencias cruzadas: el número vigente de su destino. Una referencia
  // a página (ADR-0066) vale mientras su destino exista; su número lo pone
  // pageRef.ts.
  const ids = hasPageRefs(state.doc) ? idPositions(state.doc) : null;
  state.doc.descendants((node, pos) => {
    if (node.type.name !== "crossRef") return true;
    if (node.attrs.page) {
      const exists = !!ids?.has(targetNodeId(String(node.attrs.target ?? "")));
      decos.push(
        Decoration.node(pos, pos + node.nodeSize, {
          class: exists ? "xref-ok" : "xref-broken",
          style: `--xref-label: ${cssString(exists ? "" : m.numbering.broken)}`,
          title: exists ? m.pageRef.title : m.numbering.brokenHint,
        }),
      );
      return false;
    }
    const target = numbers.get(String(node.attrs.target ?? ""));
    decos.push(
      Decoration.node(pos, pos + node.nodeSize, {
        class: target ? "xref-ok" : "xref-broken",
        style: `--xref-label: ${cssString(target ? referenceLabel(target) : m.numbering.broken)}`,
        title: target ? referenceLabel(target) : m.numbering.brokenHint,
      }),
    );
    return false;
  });
  return DecorationSet.create(state.doc, decos);
}

/** Atributos de numeración en los bloques que ya existen. */
export const Numbering = Extension.create<{ sectionNumbers: () => boolean }>({
  name: "numbering",
  addOptions() {
    // Títulos numerados (ADR-0054): un campo del documento, fuera del
    // árbol; al cambiarlo, el editor despacha `numberingKey` "refresh".
    return { sectionNumbers: () => false };
  },
  addGlobalAttributes() {
    return [
      {
        // La imagen ya guardaba su pie (`<figcaption>`, M10): usa el suyo.
        types: [...FIGURE_TYPES.filter((t) => t !== "portableImage"), "table"],
        attributes: {
          caption: {
            default: "",
            parseHTML: (el: HTMLElement) => (el.getAttribute("data-caption") ?? "").slice(0, 500),
            renderHTML: (attrs: Record<string, unknown>) =>
              attrs.caption ? { "data-caption": String(attrs.caption) } : {},
          },
        },
      },
      { types: ["table"], attributes: { id: idAttribute("table-id") } },
      { types: ["portableImage"], attributes: { id: idAttribute("image-id") } },
      // Títulos con id, para citarlos (ADR-0054).
      { types: ["heading"], attributes: { id: idAttribute("heading-id") } },
      {
        types: ["mathBlock"],
        attributes: {
          numbered: {
            default: false,
            parseHTML: (el: HTMLElement) => el.getAttribute("data-numbered") === "true",
            renderHTML: (attrs: Record<string, unknown>) =>
              attrs.numbered ? { "data-numbered": "true" } : {},
          },
          // Un número por renglón en una ecuación alineada (ADR-0058).
          numberRows: {
            default: false,
            parseHTML: (el: HTMLElement) => el.hasAttribute("data-number-rows"),
            renderHTML: (attrs: Record<string, unknown>) =>
              attrs.numberRows === true ? { "data-number-rows": "" } : {},
          },
        },
      },
    ];
  },
  addProseMirrorPlugins() {
    return [
      uniqueIdPlugin("table"),
      uniqueIdPlugin("portableImage"),
      uniqueIdPlugin("heading"),
      new Plugin<Map<string, Numbered>>({
        key: numberingKey,
        state: {
          init: (_config, state) =>
            computeNumbering(state.doc, { sections: this.options.sectionNumbers() }),
          apply: (tr, value, _old, state) =>
            tr.docChanged || tr.getMeta(numberingKey) === "refresh"
              ? computeNumbering(state.doc, { sections: this.options.sectionNumbers() })
              : value,
        },
      }),
      cachedDecorations("numberingLabels", (state) => decorations(state, numberingOf(state)), {
        invalidate: (tr) => tr.getMeta(numberingKey) === "refresh",
      }),
    ];
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    crossRef: {
      /** Inserta en el cursor una referencia cruzada al bloque `target`. */
      insertCrossRef: (target: string, page?: boolean) => ReturnType;
    };
  }
}

/**
 * Referencia cruzada: un átomo en línea que muestra el número vigente de
 * su destino ("Figura 3.2"); si el destino ya no existe o dejó de estar
 * numerado, lo dice ("¿referencia?") en vez de mostrar un número viejo.
 */
export const CrossRef = Node.create({
  name: "crossRef",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      target: {
        default: "",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-xref") ?? "",
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-xref": String(attrs.target ?? ""),
        }),
      },
      // Referencia a página (ADR-0066): el número de la hoja del destino,
      // no su número de figura o tabla.
      page: {
        default: false,
        parseHTML: (el: HTMLElement) => el.hasAttribute("data-xref-page"),
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs.page ? { "data-xref-page": "" } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-xref]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes({ class: "xref" }, HTMLAttributes)];
  },

  renderText({ node }) {
    return `[${String(node.attrs.target ?? "")}]`;
  },

  addCommands() {
    return {
      insertCrossRef:
        (target: string, page = false) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { target, page } }),
    };
  },
});

/** Bloque numerable en la selección: el que se ve en la sección
    "Numeración" del Inspector. */
export type NumberTarget = {
  pos: number;
  type: string;
  kind: NumberKind;
  caption: string;
  numbered: boolean;
  /** Ecuación alineada (ADR-0058) y si lleva un número por renglón. */
  aligned: boolean;
  numberRows: boolean;
  /** Subfigura (ADR-0060): el grupo, para editar también su pie. */
  group: { pos: number; caption: string; label: string | null } | null;
  /** "Figura 3.2" si ya está numerado. */
  label: string | null;
};

export function numberTargetOf(state: EditorState): NumberTarget | null {
  const { selection } = state;
  const groupOf = (pos: number) => {
    const $pos = state.doc.resolve(pos);
    if ($pos.parent.type.name !== "figureGroup") return null;
    const group = $pos.parent;
    const n = numberingOf(state).get(String(group.attrs.id ?? ""));
    return {
      pos: $pos.before(),
      caption: String(group.attrs.caption ?? ""),
      label: n ? referenceLabel(n) : null,
    };
  };
  const found = (node: PMNode, pos: number): NumberTarget | null => {
    const type = node.type.name;
    const kind: NumberKind | null = (
      [...FIGURE_TYPES, "figureGroup"] as readonly string[]
    ).includes(type)
      ? "figure"
      : type === "table"
        ? "table"
        : type === "mathBlock"
          ? "equation"
          : null;
    if (!kind) return null;
    const n = numberingOf(state).get(String(node.attrs.id ?? ""));
    return {
      pos,
      type,
      kind,
      caption: String(node.attrs.caption ?? ""),
      numbered: !!node.attrs.numbered,
      aligned: type === "mathBlock" && isAligned(String(node.attrs.latex ?? "")),
      numberRows: node.attrs.numberRows === true,
      group: groupOf(pos),
      label: n ? referenceLabel(n) : null,
    };
  };
  const node = (selection as { node?: PMNode }).node;
  if (node) return found(node, selection.from);
  const $from = selection.$from;
  for (let depth = $from.depth; depth > 0; depth--) {
    if ($from.node(depth).type.name === "table")
      return found($from.node(depth), $from.before(depth));
  }
  return null;
}

/** Cambia el pie o la numeración del bloque en `pos` (un paso de deshacer). */
export function setNumberAttrs(
  view: { state: EditorState; dispatch: (tr: EditorState["tr"]) => void },
  pos: number,
  attrs: { caption?: string; numbered?: boolean; numberRows?: boolean },
) {
  const node = view.state.doc.nodeAt(pos);
  if (!node) return;
  const next = { ...node.attrs, ...attrs };
  if (attrs.caption !== undefined) next.caption = attrs.caption.slice(0, 500);
  view.dispatch(view.state.tr.setNodeMarkup(pos, undefined, next));
}
