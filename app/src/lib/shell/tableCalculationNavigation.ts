import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { TableMap } from "@tiptap/pm/tables";
import type { EditorView } from "@tiptap/pm/view";

type Target = { node: PMNode; pos: number };

/**
 * Tab desde un input de cálculo (NodeView) usa el orden visual de la
 * tabla, no el orden de foco del navegador. TableMap evita visitar dos
 * veces una celda combinada. No modifica la estructura de la tabla.
 * Si no existe una celda vecina, se conserva el Tab nativo.
 */
export function navigateCalculationCell(
  view: EditorView,
  calculationPos: number,
  direction: 1 | -1,
): boolean {
  const { doc } = view.state;
  if (view.isDestroyed || doc.nodeAt(calculationPos)?.type.name !== "calculation") return false;
  const source = doc.resolve(calculationPos);
  let cellDepth = -1;
  let tableDepth = -1;
  for (let depth = source.depth; depth > 0; depth--) {
    const role = source.node(depth).type.spec.tableRole;
    if (cellDepth < 0 && (role === "cell" || role === "header_cell")) cellDepth = depth;
    if (cellDepth >= 0 && role === "table") {
      tableDepth = depth;
      break;
    }
  }
  if (cellDepth < 0 || tableDepth < 0) return false;

  const tableStart = source.start(tableDepth);
  const map = TableMap.get(source.node(tableDepth));
  const cells = [...new Set(map.map)];
  const index = cells.indexOf(source.before(cellDepth) - tableStart);
  if (index < 0) return false;
  const next = cells[index + direction];
  if (next === undefined) return false;

  const cellPos = tableStart + next;
  const cell = doc.nodeAt(cellPos);
  if (!cell) return false;

  // Preferir texto no vacío si la celda mezcla texto y fórmulas. Cuando
  // contiene una fórmula y párrafos vacíos de soporte, enfocar la fórmula.
  const children: Target[] = [];
  cell.forEach((node, offset) => children.push({ node, pos: cellPos + 1 + offset }));
  const ordered = direction === 1 ? children : children.reverse();
  const target =
    ordered.find(({ node }) => node.isTextblock && node.content.size > 0) ??
    ordered.find(({ node }) => node.type.name === "calculation") ??
    ordered.find(({ node }) => node.isTextblock) ??
    ordered.find(({ node }) => NodeSelection.isSelectable(node));
  if (!target) return false;

  if (target.node.isTextblock) {
    const pos = target.pos + 1 + (direction === -1 ? target.node.content.size : 0);
    view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, pos)).scrollIntoView());
    view.focus();
    return true;
  }
  view.dispatch(
    view.state.tr.setSelection(NodeSelection.create(doc, target.pos)).scrollIntoView(),
  );
  if (target.node.type.name === "calculation") {
    const dom = view.nodeDOM(target.pos);
    if (dom instanceof HTMLElement) {
      const input = dom.querySelector<HTMLInputElement>(".calculation-expression");
      if (input) {
        input.focus();
        const offset = direction === 1 ? 0 : input.value.length;
        input.setSelectionRange(offset, offset);
        return true;
      }
    }
  }
  view.focus();
  return true;
}
