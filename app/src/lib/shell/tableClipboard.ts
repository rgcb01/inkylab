import type { Node as PMNode } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { CellSelection, TableMap } from "@tiptap/pm/tables";
import type { EditorView } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import { m } from "../i18n/index.svelte";
import { notices } from "./notices.svelte";

/** TSV plano y rectangular, sin interpretar fórmulas, números ni unidades. */
export function pasteTableRange(view: EditorView, event: ClipboardEvent): boolean {
  const clipboard = event.clipboardData;
  if (!clipboard || clipboard.getData("text/html")) return false;
  const text = clipboard.getData("text/plain");
  if (!text.includes("\t")) return false;
  const { doc, selection, schema } = view.state;
  const source = selection instanceof CellSelection ? selection.$anchorCell : selection.$from;
  let tableDepth = -1;
  let cellPos = selection instanceof CellSelection ? source.pos : -1;
  for (let depth = source.depth; depth > 0; depth--) {
    const role = source.node(depth).type.spec.tableRole;
    if (cellPos < 0 && (role === "cell" || role === "header_cell")) {
      cellPos = source.before(depth);
    }
    if (role === "table") {
      tableDepth = depth;
      break;
    }
  }
  if (tableDepth < 0 || cellPos < 0) return false;
  const reject = () => {
    notices.reportError(m.clipboard.invalidTableRange);
    return true;
  };
  if (text.length > 100_000) return reject();
  const rows = text
    .replace(/\r\n?/g, "\n")
    .replace(/\n$/, "")
    .split("\n")
    .map((row) => row.split("\t"));
  const width = rows[0].length;
  if (width < 2 || rows.length * width > 1_000 || rows.some((row) => row.length !== width)) {
    return reject();
  }

  const tableStart = source.start(tableDepth);
  const map = TableMap.get(source.node(tableDepth));
  const rect = map.findCell(cellPos - tableStart);
  // En una selección de rango, empezar siempre en la esquina superior izquierda.
  const origin =
    selection instanceof CellSelection
      ? map.rectBetween(
          selection.$anchorCell.pos - tableStart,
          selection.$headCell.pos - tableStart,
        )
      : rect;
  if (origin.top + rows.length > map.height || origin.left + width > map.width) return reject();
  const replacements: { pos: number; node: PMNode; text: string }[] = [];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < width; c++) {
      const offset = map.map[(origin.top + r) * map.width + origin.left + c];
      const bounds = map.findCell(offset);
      if (bounds.right - bounds.left !== 1 || bounds.bottom - bounds.top !== 1) return reject();
      const pos = tableStart + offset;
      const node = doc.nodeAt(pos);
      // No destruir cálculos, ecuaciones, imágenes, tablas ni otros bloques.
      if (!node || node.childCount !== 1 || node.firstChild?.type !== schema.nodes.paragraph)
        return reject();
      let plain = true;
      node.firstChild?.forEach((child) => {
        if (!child.isText) plain = false;
      });
      if (!plain) return reject();
      replacements.push({ pos, node, text: rows[r][c] });
    }
  }
  const tr = closeHistory(view.state.tr);
  // Aplicar de atrás hacia delante para mantener las posiciones originales.
  for (const item of replacements.sort((a, b) => b.pos - a.pos)) {
    const paragraph = schema.nodes.paragraph.create(
      item.node.firstChild?.attrs,
      item.text ? schema.text(item.text) : undefined,
    );
    tr.replaceWith(item.pos + 1, item.pos + item.node.nodeSize - 1, paragraph);
  }
  const first = replacements[replacements.length - 1];
  tr.setSelection(TextSelection.create(tr.doc, first.pos + 2)).scrollIntoView();
  view.dispatch(tr);
  view.dispatch(closeHistory(view.state.tr));
  return true;
}
