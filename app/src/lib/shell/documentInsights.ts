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

/** `topLevel`: título de primer nivel del documento (no dentro de una
    caja), el único que se arrastra para mover su sección (ADR-0075). */
export type OutlineEntry = { level: number; text: string; pos: number; topLevel: boolean };

type BlockHeading = { level: number; text: string; offset: number };

export function documentOutline(editor: Editor): OutlineEntry[] {
  // Por bloque de primer nivel, recordado por nodo (ADR-0087): el esquema
  // se pide en cada transacción y recorrer el libro entero costaba en cada
  // tecla; al escribir solo cambia el bloque del cursor.
  const entries: OutlineEntry[] = [];
  editor.state.doc.forEach((block, pos) => {
    let found = blockHeadings.get(block);
    if (!found) {
      found = [];
      const list = found;
      const add = (node: PMNode, offset: number) =>
        list.push({ level: Number(node.attrs.level ?? 1), text: node.textContent.trim(), offset });
      if (block.type.name === "heading") add(block, 0);
      else
        block.descendants((node, p) => {
          if (node.type.name !== "heading") return true;
          add(node, p + 1);
          return false;
        });
      blockHeadings.set(block, found);
    }
    for (const h of found)
      entries.push({
        level: h.level,
        text: h.text || m.nav.emptyHeading,
        pos: pos + h.offset,
        topLevel: h.offset === 0,
      });
  });
  return entries;
}

const blockHeadings = new WeakMap<PMNode, BlockHeading[]>();

/** Palabras del texto corrido (las ecuaciones y cálculos, átomos sin
    texto, no cuentan — igual que en un procesador de texto). */
export function wordCount(editor: Editor): number {
  const doc = editor.state.doc;
  const known = docWords.get(doc);
  if (known !== undefined) return known;
  // Por bloque de primer nivel, recordado por nodo (ADR-0087): al escribir
  // solo cambia el bloque del cursor; los demás son los mismos nodos. Los
  // bloques van separados por espacio, así que ninguna palabra cruza de uno
  // a otro y la suma es la cuenta de todo el texto.
  let total = 0;
  doc.forEach((block) => {
    let n = blockWords.get(block);
    if (n === undefined) {
      const text = block.isLeaf ? "" : block.textBetween(0, block.content.size, " ", " ");
      n = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu)?.length ?? 0;
      blockWords.set(block, n);
    }
    total += n;
  });
  docWords.set(doc, total);
  return total;
}

const blockWords = new WeakMap<PMNode, number>();
const docWords = new WeakMap<PMNode, number>();
