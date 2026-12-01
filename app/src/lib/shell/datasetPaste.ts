import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { duplicateDatasetMetadata } from "./datasetMetadata";
import { readStoredDataset } from "./datasetTableStorage";

function mapChildren(node: PMNode, map: (child: PMNode) => PMNode): Fragment {
  const children: PMNode[] = [];
  node.forEach((child) => children.push(map(child)));
  return Fragment.fromArray(children);
}

/** Partial ranges and invalid datasets paste as ordinary rich text.
 * The source is immutable; no original UUID is reused in pasted content. */
function stripDatasetMarks(node: PMNode): PMNode {
  if (node.isText) return node;
  const content = mapChildren(node, stripDatasetMarks);
  const attrs = { ...node.attrs };
  if (Object.hasOwn(attrs, "datasetMetadata")) attrs.datasetMetadata = null;
  if (Object.hasOwn(attrs, "datasetColumnId")) attrs.datasetColumnId = null;
  return node.type.create(attrs, content, node.marks);
}

function duplicateTable(table: PMNode, makeId: () => string): PMNode {
  const stored = readStoredDataset(table);
  if (stored.status !== "ready") return stripDatasetMarks(table);

  const copy = duplicateDatasetMetadata(stored.metadata, makeId);
  const rows = mapChildren(table, (row) =>
    row.copy(
      mapChildren(row, (cell) =>
        cell.type.create(
          {
            ...cell.attrs,
            datasetColumnId: copy.columnIds.get(cell.attrs.datasetColumnId),
          },
          cell.content,
          cell.marks,
        ),
      ),
    ),
  );
  return table.type.create(
    { ...table.attrs, datasetMetadata: JSON.stringify(copy.metadata) },
    rows,
    table.marks,
  );
}

/** Only closed, top-level tables are eligible for identity-preserving
 * duplication with new IDs. An open slice can be merged into an existing
 * table and must never bring foreign column markers with it.
 *
 * Copy and cut/paste intentionally create independent datasets; linked
 * plots keep their original reference and never silently bind to a copy.
 * Identity-preserving cut/move is not supported by this policy. */
export function prepareDatasetPaste(
  slice: Slice,
  makeId: () => string = () => crypto.randomUUID(),
): Slice {
  const closed = slice.openStart === 0 && slice.openEnd === 0;
  const children: PMNode[] = [];
  slice.content.forEach((node) => {
    children.push(
      closed && node.type.spec.tableRole === "table"
        ? duplicateTable(node, makeId)
        : stripDatasetMarks(node),
    );
  });
  return new Slice(Fragment.fromArray(children), slice.openStart, slice.openEnd);
}
