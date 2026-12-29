import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { Selection, Transaction } from "@tiptap/pm/state";

export const PARAGRAPH_OPTIONS = {
  inkAlign: ["left", "center", "right", "justify"],
  inkLineHeight: ["1", "1.15", "1.5", "2"],
  inkIndent: ["0", "6", "12", "18"],
  inkFirstLine: ["0", "5", "10", "15"],
  // Espacio antes y después del párrafo, en pt (ADR-0057).
  inkSpaceBefore: ["0", "6", "12", "18", "24"],
  inkSpaceAfter: ["0", "6", "12", "18", "24"],
} as const;

export type ParagraphAttribute = keyof typeof PARAGRAPH_OPTIONS;
const keys = Object.keys(PARAGRAPH_OPTIONS) as ParagraphAttribute[];
const targets = ["paragraph", "heading"];
const htmlNames: Record<ParagraphAttribute, string> = {
  inkAlign: "data-ink-align",
  inkLineHeight: "data-ink-line-height",
  inkIndent: "data-ink-indent",
  inkFirstLine: "data-ink-first-line",
  inkSpaceBefore: "data-ink-space-before",
  inkSpaceAfter: "data-ink-space-after",
};

function valid(key: ParagraphAttribute, value: unknown): value is string {
  return typeof value === "string" && (PARAGRAPH_OPTIONS[key] as readonly string[]).includes(value);
}

function css(key: ParagraphAttribute, value: string): string {
  switch (key) {
    case "inkAlign":
      return `text-align: ${value}`;
    case "inkLineHeight":
      return `line-height: ${value}`;
    case "inkIndent":
      return `padding-inline-start: ${value}mm`;
    case "inkFirstLine":
      return `text-indent: ${value}mm`;
    case "inkSpaceBefore":
      return `margin-top: ${value}pt`;
    case "inkSpaceAfter":
      return `margin-bottom: ${value}pt`;
  }
}

/** Atributos de bloque, no marcas ni espacios artificiales. El estilo
    se deriva de valores cerrados al leer y escribir el HTML. */
export const ParagraphFormat = Extension.create({
  name: "paragraphFormat",
  addGlobalAttributes() {
    return [
      {
        types: targets,
        attributes: Object.fromEntries(
          keys.map((key) => [
            key,
            {
              default: null,
              parseHTML: (element: HTMLElement) => {
                const value = element.getAttribute(htmlNames[key]);
                return valid(key, value) ? value : null;
              },
              renderHTML: (attrs: Record<string, unknown>) => {
                const value = attrs[key];
                return valid(key, value) ? { [htmlNames[key]]: value, style: css(key, value) } : {};
              },
            },
          ]),
        ),
      },
      {
        // Conservar con el siguiente (ADR-0057): la paginación no deja este
        // párrafo al pie de una hoja separado del que lo sigue.
        types: targets,
        attributes: {
          inkKeepNext: {
            default: false,
            parseHTML: (element: HTMLElement) => element.hasAttribute("data-ink-keep-next"),
            renderHTML: (attrs: Record<string, unknown>) =>
              attrs.inkKeepNext === true ? { "data-ink-keep-next": "" } : {},
          },
        },
      },
    ];
  },
});

/** Selección de cursor, texto o varias celdas. Solo toca párrafos y
    títulos, nunca átomos científicos ni los contenedores de tabla. */
export function selectedParagraphs(doc: PMNode, selection: Selection) {
  const result = new Map<number, PMNode>();
  for (const { $from, $to } of selection.ranges) {
    if ($from.pos === $to.pos) {
      for (let depth = $from.depth; depth > 0; depth--) {
        const node = $from.node(depth);
        if (targets.includes(node.type.name)) {
          result.set($from.before(depth), node);
          break;
        }
      }
    } else {
      doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
        if (targets.includes(node.type.name)) {
          result.set(pos, node);
          return false;
        }
        return true;
      });
    }
  }
  return result;
}

export function applyParagraphFormat(
  tr: Transaction,
  patch: Partial<Record<ParagraphAttribute, string | null>>,
): boolean {
  for (const key of keys) {
    const value = patch[key];
    if (value !== undefined && value !== null && !valid(key, value)) return false;
  }
  const blocks = selectedParagraphs(tr.doc, tr.selection);
  for (const [pos, node] of blocks) {
    if (keys.some((key) => key in patch && node.attrs[key] !== patch[key])) {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...patch }, node.marks);
    }
  }
  return blocks.size > 0;
}

export const DEFAULT_PARAGRAPH_FORMAT = {
  inkAlign: null,
  inkLineHeight: null,
  inkIndent: null,
  inkFirstLine: null,
  inkSpaceBefore: null,
  inkSpaceAfter: null,
} as const;
