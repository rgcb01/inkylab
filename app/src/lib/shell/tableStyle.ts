import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";

/**
 * Tablas de libro (ADR-0055).
 *
 * - **Estilo de tabla** (`data-table-style` en la tabla):
 *   - `rows` (ausente, el de siempre): líneas gruesas arriba y abajo y una
 *     fina entre renglones;
 *   - `grid`: cuadrícula, con líneas verticales;
 *   - `book`: la tabla de libro técnico (booktabs): una línea gruesa
 *     arriba, una fina bajo los títulos y una gruesa abajo, nada más.
 * - **Sombreado de celda** (`data-cell-bg` en la celda): uno de pocos
 *   tonos claros, para que la tabla se lea igual impresa en gris.
 * - El **ancho de columna** es el de Tiptap (`colwidth`, en px, al
 *   arrastrar el borde); aquí solo se lee para exportarlo.
 */

export type TableStyle = "rows" | "grid" | "book";
export const TABLE_STYLES: TableStyle[] = ["rows", "grid", "book"];

export type CellFill = "gray" | "blue" | "amber" | "green";
export const CELL_FILLS: CellFill[] = ["gray", "blue", "amber", "green"];

/** Tono de cada sombreado en pantalla (CSS) y en Word (hex sin #). */
export const FILL_HEX: Record<CellFill, string> = {
  gray: "ECEBE7",
  blue: "E3EDF2",
  amber: "F7EBD9",
  green: "E4EFE3",
};

export const validTableStyle = (v: unknown): TableStyle =>
  v === "book" || v === "grid" ? v : "rows";
export const validCellFill = (v: unknown): CellFill | null =>
  (CELL_FILLS as unknown[]).includes(v) ? (v as CellFill) : null;

export const TableStyleExtension = Extension.create({
  name: "tableStyle",
  addGlobalAttributes() {
    return [
      {
        types: ["table"],
        attributes: {
          tableStyle: {
            default: "rows",
            parseHTML: (el: HTMLElement) => validTableStyle(el.getAttribute("data-table-style")),
            renderHTML: (attrs: Record<string, unknown>) => {
              const style = validTableStyle(attrs.tableStyle);
              return style === "rows" ? {} : { "data-table-style": style };
            },
          },
        },
      },
      {
        types: ["tableCell", "tableHeader"],
        attributes: {
          background: {
            default: null,
            parseHTML: (el: HTMLElement) => validCellFill(el.getAttribute("data-cell-bg")),
            renderHTML: (attrs: Record<string, unknown>) => {
              const fill = validCellFill(attrs.background);
              return fill ? { "data-cell-bg": fill } : {};
            },
          },
        },
      },
    ];
  },
});

/** La tabla que contiene la selección, con su posición. */
export function tableAt(state: EditorState): { node: PMNode; pos: number } | null {
  const $from = state.selection.$from;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "table") return { node, pos: $from.before(d) };
  }
  return null;
}

/** Anchos de columna en px (de la primera fila), o null si falta alguno. */
export function columnWidths(table: PMNode): number[] | null {
  const first = table.firstChild;
  if (!first) return null;
  const out: number[] = [];
  let missing = false;
  first.forEach((cell) => {
    const span = Number(cell.attrs.colspan) || 1;
    const widths = cell.attrs.colwidth as number[] | null;
    for (let i = 0; i < span; i++) {
      const w = widths?.[i];
      if (typeof w === "number" && w > 0) out.push(w);
      else missing = true;
    }
  });
  return missing || !out.length ? null : out;
}
