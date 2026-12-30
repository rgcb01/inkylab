import { Fragment, type Node as PMNode } from "@tiptap/pm/model";
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { TableMap } from "@tiptap/pm/tables";
import { closeHistory } from "@tiptap/pm/history";

/**
 * Ordenar una tabla (ADR-0068): los renglones del cuerpo por la columna
 * de la selección, de menor a mayor o al revés, como «Ordenar» de Word.
 * El renglón de títulos se queda arriba. Si todas las celdas con texto de
 * la columna son números, el orden es numérico (12.5 < 100); si no,
 * alfabético en español, con las cifras dentro del texto por su valor
 * («9 kW» antes de «10 kW»). Las celdas vacías van al final. El orden es
 * estable: los renglones iguales conservan el suyo.
 */

export type SortDirection = "asc" | "desc";

/** Valor numérico de una celda, o null si no es solo un número. Acepta
    coma decimal, signo menos tipográfico, exponente y espacios de miles. */
export function cellNumber(text: string): number | null {
  let t = text
    .trim()
    .replace(/[\s\u00a0\u2009\u202f]/g, "")
    .replace(/\u2212/g, "-");
  if (!t) return null;
  // Coma decimal (sin punto): «12,5».
  if (!t.includes(".") && /^[-+]?\d+,\d+([eE][-+]?\d+)?$/.test(t)) t = t.replace(",", ".");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return null;
  return Number(t);
}

const isHeaderRow = (row: PMNode) => {
  let all = row.childCount > 0;
  row.forEach((c) => (all &&= c.type.name === "tableHeader"));
  return all;
};

/** La tabla de la selección y la columna del cursor. */
function sortTarget(state: EditorState) {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const cell = $from.node(d);
    if (cell.type.name !== "tableCell" && cell.type.name !== "tableHeader") continue;
    if (d < 3 || $from.node(d - 2).type.name !== "table") return null;
    const table = $from.node(d - 2);
    const tableStart = $from.start(d - 2);
    const map = TableMap.get(table);
    const col = map.findCell($from.before(d) - tableStart).left;
    return { table, tablePos: tableStart - 1, col, map };
  }
  return null;
}

/** Por qué no se puede ordenar, o null si se puede. */
export function sortBlocker(state: EditorState): "noTable" | "merged" | "fewRows" | null {
  const target = sortTarget(state);
  if (!target) return "noTable";
  let merged = false;
  target.table.descendants((node) => {
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      if (Number(node.attrs.colspan) > 1 || Number(node.attrs.rowspan) > 1) merged = true;
      return false;
    }
    return true;
  });
  if (merged) return "merged";
  const body = target.table.childCount - (isHeaderRow(target.table.firstChild!) ? 1 : 0);
  return body < 2 ? "fewRows" : null;
}

/** Los renglones del cuerpo ordenados por la columna `col`. */
export function sortedRows(table: PMNode, col: number, direction: SortDirection): PMNode[] {
  const rows: PMNode[] = [];
  table.forEach((row) => rows.push(row));
  const head = rows.length && isHeaderRow(rows[0]) ? [rows[0]] : [];
  const body = rows.slice(head.length);
  const texts = body.map((row) => (col < row.childCount ? row.child(col).textContent.trim() : ""));
  const filled = texts.filter(Boolean);
  const numbers = filled.length > 0 && filled.every((t) => cellNumber(t) !== null);
  const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });
  const sign = direction === "asc" ? 1 : -1;
  const order = body
    .map((row, k) => ({ row, text: texts[k], k }))
    .sort((a, b) => {
      // Vacías al final, en los dos sentidos.
      if (!a.text || !b.text) return a.text ? -1 : b.text ? 1 : a.k - b.k;
      const cmp = numbers
        ? cellNumber(a.text)! - cellNumber(b.text)!
        : collator.compare(a.text, b.text);
      return cmp !== 0 ? sign * cmp : a.k - b.k;
    });
  return [...head, ...order.map((o) => o.row)];
}

/** Ordena la tabla de la selección por su columna, en un paso de
    deshacer; el cursor queda en la primera celda del cuerpo de esa
    columna. */
export function sortTableTr(state: EditorState, direction: SortDirection): Transaction | null {
  if (sortBlocker(state)) return null;
  const { table, tablePos, col } = sortTarget(state)!;
  const rows = sortedRows(table, col, direction);
  const tr = state.tr.replaceWith(
    tablePos,
    tablePos + table.nodeSize,
    table.copy(Fragment.fromArray(rows)),
  );
  const sorted = tr.doc.nodeAt(tablePos)!;
  const map = TableMap.get(sorted);
  const bodyRow = isHeaderRow(sorted.firstChild!) ? 1 : 0;
  const cellPos = tablePos + 1 + map.map[bodyRow * map.width + col];
  tr.setSelection(TextSelection.near(tr.doc.resolve(cellPos + 1)));
  return closeHistory(tr);
}
