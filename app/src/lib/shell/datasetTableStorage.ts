import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { TableMap } from "@tiptap/pm/tables";
import {
  parseDatasetMetadata,
  resolveDatasetColumns,
  type DatasetMetadata,
} from "./datasetMetadata";

const METADATA_ATTR = "data-ink-dataset";
const COLUMN_ATTR = "data-ink-column-id";
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Registered only after schema migration and copy policy are ready. */
export const DatasetTableStorage = Extension.create({
  name: "datasetTableStorage",
  addGlobalAttributes() {
    return [
      {
        types: ["table"],
        attributes: {
          datasetMetadata: {
            default: null,
            parseHTML: (el: HTMLElement) => {
              const raw = el.getAttribute(METADATA_ATTR);
              return raw && raw.length <= 64_000 ? raw : null;
            },
            renderHTML: (attrs: Record<string, unknown>) =>
              typeof attrs.datasetMetadata === "string"
                ? { [METADATA_ATTR]: attrs.datasetMetadata }
                : {},
          },
        },
      },
      {
        types: ["tableCell", "tableHeader"],
        attributes: {
          datasetColumnId: {
            default: null,
            parseHTML: (el: HTMLElement) => {
              const id = el.getAttribute(COLUMN_ATTR);
              return id && ID_PATTERN.test(id) ? id : null;
            },
            renderHTML: (attrs: Record<string, unknown>) =>
              typeof attrs.datasetColumnId === "string" && ID_PATTERN.test(attrs.datasetColumnId)
                ? { [COLUMN_ATTR]: attrs.datasetColumnId }
                : {},
          },
        },
      },
    ];
  },
});

type PhysicalCell = { node: PMNode; offset: number };
type Grid = PhysicalCell[][];

/** No implicit flattening or interpretation of scientific blocks. */
function plainGrid(table: PMNode): Grid | null {
  if (table.type.spec.tableRole !== "table") return null;
  const map = TableMap.get(table);
  if (
    map.width < 1 ||
    map.height < 1 ||
    map.width > 50 ||
    map.width * map.height > 1000 ||
    map.problems?.length
  ) {
    return null;
  }
  const rows: Grid = [];
  let characters = 0;
  for (let r = 0; r < map.height; r++) {
    const row: PhysicalCell[] = [];
    for (let c = 0; c < map.width; c++) {
      const offset = map.map[r * map.width + c];
      const bounds = map.findCell(offset);
      const node = table.nodeAt(offset);
      if (
        !node ||
        bounds.right - bounds.left !== 1 ||
        bounds.bottom - bounds.top !== 1 ||
        node.childCount !== 1 ||
        node.firstChild?.type.name !== "paragraph"
      ) {
        return null;
      }
      const paragraph = node.firstChild;
      let plain = true;
      paragraph.forEach((child) => {
        if (!child.isText) plain = false;
      });
      if (!plain) return null;
      characters += paragraph.textContent.length;
      if (characters > 100_000) return null;
      row.push({ node, offset });
    }
    rows.push(row);
  }
  return rows;
}

export type StoredDataset =
  { status: "none" | "invalid" } | { status: "ready"; metadata: DatasetMetadata; rows: string[][] };

/** Reads metadata and cell marks together. Never guess identity by index. */
export function readStoredDataset(table: PMNode): StoredDataset {
  const raw: unknown = table.attrs.datasetMetadata;
  if (raw == null) return { status: "none" };
  if (typeof raw !== "string") return { status: "invalid" };
  const metadata = parseDatasetMetadata(raw);
  const grid = plainGrid(table);
  if (!metadata || !grid || (metadata.firstRowHeader && grid.length < 2)) {
    return { status: "invalid" };
  }
  const columns = resolveDatasetColumns(
    metadata,
    grid.map((row) => row.map(({ node }) => node.attrs.datasetColumnId ?? null)),
  );
  if (!columns) return { status: "invalid" };
  const rows = grid.map((row) => row.map(({ node }) => node.textContent));
  return {
    status: "ready",
    metadata: { ...metadata, columns },
    rows: metadata.firstRowHeader ? rows.slice(1) : rows,
  };
}

/** Initial attachment only, atomically marks every cell and the table.
 * Refuses stale snapshots, duplicate dataset IDs and existing metadata.
 * The caller must validate data with Rust before offering this action. */
export function attachDataset(
  state: EditorState,
  tablePos: number,
  expectedTable: PMNode,
  metadata: DatasetMetadata,
): Transaction | null {
  const table = state.doc.nodeAt(tablePos);
  if (
    table !== expectedTable ||
    table.attrs.datasetMetadata != null ||
    !Object.hasOwn(table.type.spec.attrs ?? {}, "datasetMetadata")
  ) {
    return null;
  }
  const raw = JSON.stringify(metadata);
  const parsed = parseDatasetMetadata(raw);
  const grid = plainGrid(table);
  if (
    !parsed ||
    !grid ||
    grid[0].length !== parsed.columns.length ||
    (parsed.firstRowHeader && grid.length < 2)
  ) {
    return null;
  }
  let duplicate = false;
  state.doc.descendants((node) => {
    if (node.type.spec.tableRole !== "table") return;
    const other: unknown = node.attrs.datasetMetadata;
    if (typeof other === "string" && parseDatasetMetadata(other)?.id === parsed.id) {
      duplicate = true;
    }
  });
  if (duplicate) return null;

  for (const row of grid) {
    for (const { node } of row) {
      if (
        !Object.hasOwn(node.type.spec.attrs ?? {}, "datasetColumnId") ||
        node.attrs.datasetColumnId != null
      ) {
        return null;
      }
    }
  }

  const tr = state.tr.setNodeMarkup(tablePos, undefined, {
    ...table.attrs,
    datasetMetadata: JSON.stringify(parsed),
  });
  for (const row of grid) {
    row.forEach(({ node, offset }, index) => {
      tr.setNodeMarkup(tablePos + 1 + offset, undefined, {
        ...node.attrs,
        datasetColumnId: parsed.columns[index].id,
      });
    });
  }
  return tr;
}


/** Update semantics only: preserve table, column identities and cell text.
 * The caller must first validate the proposed configuration with Rust. */
export function updateDatasetConfiguration(
  state: EditorState,
  tablePos: number,
  expectedTable: PMNode,
  metadata: DatasetMetadata,
): Transaction | null {
  const table = state.doc.nodeAt(tablePos);
  if (!table || table !== expectedTable) return null;
  const stored = readStoredDataset(table);
  const proposed = parseDatasetMetadata(JSON.stringify(metadata));
  if (stored.status !== "ready" || !proposed || proposed.id !== stored.metadata.id) {
    return null;
  }
  const columns = stored.metadata.columns;
  if (
    proposed.columns.length !== columns.length ||
    proposed.columns.some((column, index) => column.id !== columns[index].id)
  ) {
    return null;
  }
  const grid = plainGrid(table);
  if (!grid || (proposed.firstRowHeader && grid.length < 2)) return null;

  let matches = 0;
  state.doc.descendants((node) => {
    const raw: unknown = node.attrs.datasetMetadata;
    if (typeof raw === "string" && parseDatasetMetadata(raw)?.id === proposed.id) matches++;
  });
  if (matches !== 1) return null;

  const raw = JSON.stringify(proposed);
  if (table.attrs.datasetMetadata === raw) return null;
  return state.tr.setNodeMarkup(tablePos, undefined, { ...table.attrs, datasetMetadata: raw });
}
