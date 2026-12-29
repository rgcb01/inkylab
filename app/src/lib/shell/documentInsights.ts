import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { m } from "../i18n/index.svelte";

/**
 * Lecturas derivadas del documento activo para el shell (D03): contexto de
 * la selección (inspector contextual), esquema de títulos (panel de
 * navegación) y conteo de palabras (barra de estado). Todo se calcula del
 * estado real de ProseMirror — nada se guarda aparte ni se duplica en el
 * archivo. Solo lectura: ninguna de estas funciones modifica el documento.
 */

export type SelectionContext =
  | { kind: "table"; rows: number; columns: number; row: number; column: number }
  | { kind: "mathInline" | "mathBlock"; latex: string }
  | { kind: "calculation"; expression: string; id: string; pos: number }
  | {
      kind: "portableImage";
      pos: number;
      alt: string;
      caption: string;
      width: string;
      /** Recorte (ADR-0041), en el texto del atributo. */
      crop: string;
    }
  | { kind: "heading"; level: number }
  | { kind: "listItem"; ordered: boolean }
  | { kind: "blockquote" }
  | { kind: "paragraph" };

function contextFromNode(node: PMNode, pos: number): SelectionContext | undefined {
  switch (node.type.name) {
    case "mathInline":
    case "mathBlock":
      return { kind: node.type.name, latex: String(node.attrs.latex ?? "") };
    case "portableImage":
      return {
        kind: "portableImage",
        pos,
        alt: String(node.attrs.alt ?? ""),
        caption: String(node.attrs.caption ?? ""),
        width: String(node.attrs.width ?? "75"),
        crop: String(node.attrs.crop ?? ""),
      };
    case "calculation":
      return {
        kind: "calculation",
        expression: String(node.attrs.expression ?? ""),
        id: String(node.attrs.id ?? ""),
        pos,
      };
    default:
      return undefined;
  }
}

export function describeSelection(editor: Editor): SelectionContext {
  const { selection } = editor.state;
  // Selección de nodo (ecuación o cálculo seleccionados como objeto): su
  // posición es la del propio nodo (`selection.from`).
  const selectedNode = (selection as { node?: PMNode }).node;
  if (selectedNode) {
    const ctx = contextFromNode(selectedNode, selection.from);
    if (ctx) return ctx;
  }
  const $from = selection.$from;
  // Átomo en línea justo después del cursor (p. ej. ecuación en línea).
  const after = $from.nodeAfter && contextFromNode($from.nodeAfter, $from.pos);
  if (after) return after;

  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    switch (node.type.name) {
      case "table": {
        const rowIndex = $from.index(depth);
        const rowNode = node.maybeChild(rowIndex);
        const columns = node.firstChild?.childCount ?? 0;
        const column = rowNode ? $from.index(depth + 1) : 0;
        return {
          kind: "table",
          rows: node.childCount,
          columns,
          row: rowIndex + 1,
          column: column + 1,
        };
      }
      case "heading":
        return { kind: "heading", level: Number(node.attrs.level ?? 1) };
      case "listItem":
        return {
          kind: "listItem",
          ordered: $from.node(depth - 1)?.type.name === "orderedList",
        };
      case "blockquote":
        return { kind: "blockquote" };
    }
  }
  return { kind: "paragraph" };
}

export type OutlineEntry = { level: number; text: string; pos: number };

export function documentOutline(editor: Editor): OutlineEntry[] {
  const entries: OutlineEntry[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      entries.push({
        level: Number(node.attrs.level ?? 1),
        text: node.textContent.trim() || m.nav.emptyHeading,
        pos,
      });
      return false;
    }
    return true;
  });
  return entries;
}

/** Palabras del texto corrido (las ecuaciones y cálculos, átomos sin
    texto, no cuentan — igual que en un procesador de texto). */
export function wordCount(editor: Editor): number {
  const text = editor.state.doc.textBetween(0, editor.state.doc.content.size, " ", " ");
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu);
  return words ? words.length : 0;
}
