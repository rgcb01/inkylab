import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { CellSelection, TableMap } from "@tiptap/pm/tables";
import { invoke } from "@tauri-apps/api/core";

export type DatasetColumn = {
  id: string;
  label: string;
  kind: { type: "text" } | { type: "number"; unit: string; decimal: "dot" | "comma" };
};

export type DatasetCell =
  | { kind: "missing" }
  | { kind: "text"; text: string }
  | { kind: "number"; valueSi: number; dimension: string };

export type DatasetDiagnostic = {
  code:
    | "emptyColumns"
    | "invalidColumnId"
    | "duplicateColumnId"
    | "unknownUnit"
    | "wrongWidth"
    | "invalidNumber"
    | "outOfRange";
  row: number | null;
  column: number | null;
};

export type DatasetValidation =
  { status: "valid"; cells: DatasetCell[][] } | { status: "invalid"; error: DatasetDiagnostic };

export type TableSnapshot = {
  node: PMNode;
  pos: number;
  result:
    { status: "ready"; rows: string[][]; width: number } | { status: "unsupported" | "tooLarge" };
};

/** Captura literal y de solo lectura. No interpreta nodos científicos ni
 *  aplana celdas combinadas. El nodo inmutable identifica esta revisión. */
export function selectedTableSnapshot(editor: Editor): TableSnapshot | null {
  const selection = editor.state.selection;
  const source = selection instanceof CellSelection ? selection.$anchorCell : selection.$from;
  let table: PMNode | undefined;
  let pos = -1;
  for (let depth = source.depth; depth > 0; depth--) {
    if (source.node(depth).type.spec.tableRole === "table") {
      if (!(selection instanceof CellSelection) && selection.to > source.end(depth)) return null;
      table = source.node(depth);
      pos = source.before(depth);
      break;
    }
  }
  if (!table) return null;
  const map = TableMap.get(table);
  const node = table;
  const unsupported = (): TableSnapshot => ({ node, pos, result: { status: "unsupported" } });
  const tooLarge = (): TableSnapshot => ({ node, pos, result: { status: "tooLarge" } });
  if (map.width < 1 || map.height < 1 || map.problems?.length) return unsupported();
  if (map.width > 50 || map.width * map.height > 1000) return tooLarge();

  const rows: string[][] = [];
  let characters = 0;
  for (let r = 0; r < map.height; r++) {
    const row: string[] = [];
    for (let c = 0; c < map.width; c++) {
      const offset = map.map[r * map.width + c];
      const bounds = map.findCell(offset);
      const cell = table.nodeAt(offset);
      if (
        bounds.right - bounds.left !== 1 ||
        bounds.bottom - bounds.top !== 1 ||
        !cell ||
        cell.childCount !== 1 ||
        cell.firstChild?.type.name !== "paragraph"
      ) {
        return unsupported();
      }
      const paragraph = cell.firstChild;
      let plain = true;
      paragraph.forEach((child) => {
        if (!child.isText) plain = false;
      });
      if (!plain) return unsupported();
      const value = paragraph.textContent;
      characters += value.length;
      if (characters > 100_000) return tooLarge();
      row.push(value);
    }
    rows.push(row);
  }
  return { node: table, pos, result: { status: "ready", rows, width: map.width } };
}

export function validateDataset(
  columns: DatasetColumn[],
  rows: string[][],
): Promise<DatasetValidation> {
  return invoke<DatasetValidation>("validate_dataset", { columns, rows });
}
