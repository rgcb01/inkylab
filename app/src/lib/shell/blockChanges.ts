import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { m } from "$lib/i18n/index.svelte";
import { cachedDecorations } from "./editScope";

/**
 * Cambios de bloque (ADR-0091): una ecuación en bloque, una imagen, un
 * diagrama o un bloque de código no admiten las marcas de cambio del texto
 * (ADR-0031). Al comparar dos versiones (ADR-0085) se marcan con el
 * atributo `blockChange`: agregado, quitado (el bloque se queda, tachado,
 * hasta aceptarlo) o cambiado (el de la otra versión, con el de antes
 * guardado para rechazarlo). Revisar los lista, los recorre y los acepta o
 * rechaza como al texto.
 *
 * Archivo: `data-block-change` con el JSON del cambio (esquema 46).
 */

export type BlockChangeKind = "insertion" | "deletion" | "replace";

export interface BlockChange {
  kind: BlockChangeKind;
  id: string;
  author: string;
  date: string;
  /** El bloque de antes (`toJSON`), solo en `replace`. */
  before?: Record<string, unknown>;
}

/** Bloques que llevan el atributo. */
export const BLOCK_CHANGE_TYPES = [
  "mathBlock",
  "portableImage",
  "diagram",
  "circuit",
  "freeBody",
  "plot",
  "calculation",
  "codeBlock",
];

const KINDS = new Set<BlockChangeKind>(["insertion", "deletion", "replace"]);

function parse(raw: string | null): BlockChange | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<BlockChange>;
    if (!v || !KINDS.has(v.kind as BlockChangeKind) || typeof v.id !== "string") return null;
    return {
      kind: v.kind as BlockChangeKind,
      id: v.id.slice(0, 100),
      author: String(v.author ?? "").slice(0, 200),
      date: String(v.date ?? "").slice(0, 40),
      ...(v.kind === "replace" && v.before && typeof v.before === "object"
        ? { before: v.before }
        : {}),
    };
  } catch {
    return null;
  }
}

/** El cambio de un bloque, si lo tiene. */
export function blockChangeOf(node: PMNode | null | undefined): BlockChange | null {
  const v = node?.attrs.blockChange as BlockChange | null | undefined;
  return v && KINDS.has(v.kind) ? v : null;
}

/** El tipo del bloque admite el atributo. */
export const canMarkBlock = (node: PMNode) =>
  !node.isInline && "blockChange" in (node.type.spec.attrs ?? {});

/** El bloque con el cambio puesto (o quitado, con `null`). */
export function withBlockChange(node: PMNode, change: BlockChange | null): PMNode {
  return node.type.create({ ...node.attrs, blockChange: change }, node.content, node.marks);
}

/** Nombre del bloque para la lista de cambios y su descripción. */
export function blockLabel(node: PMNode): string {
  const names = m.changes.blocks as Record<string, string>;
  return names[node.type.name] ?? names.other;
}

function decorations(doc: PMNode): DecorationSet {
  const decos: Decoration[] = [];
  doc.descendants((node, pos) => {
    const c = blockChangeOf(node);
    if (c) {
      const when = Date.parse(c.date);
      const date = Number.isNaN(when) ? "" : new Date(when).toLocaleString();
      const author = c.author || "?";
      const title =
        c.kind === "insertion"
          ? m.changes.inserted(author, date)
          : c.kind === "deletion"
            ? m.changes.deleted(author, date)
            : m.changes.replaced(author, date);
      decos.push(
        Decoration.node(pos, pos + node.nodeSize, {
          class: `block-change block-change-${c.kind}`,
          title,
          "data-block-change-label": m.changes.blockBadge[c.kind],
        }),
      );
    }
    return !node.isTextblock && !node.isAtom;
  });
  return DecorationSet.create(doc, decos);
}

export const BlockChanges = Extension.create({
  name: "blockChanges",

  addGlobalAttributes() {
    return [
      {
        types: BLOCK_CHANGE_TYPES,
        attributes: {
          blockChange: {
            default: null,
            parseHTML: (el: HTMLElement) => parse(el.getAttribute("data-block-change")),
            renderHTML: (attrs: Record<string, unknown>) =>
              attrs.blockChange ? { "data-block-change": JSON.stringify(attrs.blockChange) } : {},
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [cachedDecorations("blockChangeMarks", (state) => decorations(state.doc))];
  },
});
