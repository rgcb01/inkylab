import { Extension } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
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

  const tr = closeHistory(state.tr).setNodeMarkup(tablePos, undefined, {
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
  return closeHistory(state.tr).setNodeMarkup(tablePos, undefined, {
    ...table.attrs,
    datasetMetadata: raw,
  });
}

export type DatasetRepairPlan = {
  metadata: DatasetMetadata;
  rows: string[][];
  added: string[];
  removed: string[];
  missingMarks: number;
};

/** Plan a conservative repair. Only surviving, consistent cell marks are
 * evidence of an old column. A wholly unmarked column receives a fresh
 * identity and text type; mixed or duplicated marks are never guessed. */
export function planDatasetRepair(
  table: PMNode,
  makeId: () => string = () => crypto.randomUUID(),
): DatasetRepairPlan | null {
  const raw: unknown = table.attrs.datasetMetadata;
  if (typeof raw !== "string" || readStoredDataset(table).status !== "invalid") return null;
  const old = parseDatasetMetadata(raw);
  const grid = plainGrid(table);
  if (!old || !grid || (old.firstRowHeader && grid.length < 2)) return null;

  const known = new Map(old.columns.map((column) => [column.id, column]));
  const used = new Set<string>();
  const reserved = new Set([old.id, ...known.keys()]);
  const columns: DatasetMetadata["columns"] = [];
  const added: string[] = [];
  let missingMarks = 0;
  for (let index = 0; index < grid[0].length; index++) {
    const marks = new Set<string>();
    for (const row of grid) {
      const { node } = row[index];
      if (!Object.hasOwn(node.type.spec.attrs ?? {}, "datasetColumnId")) return null;
      const mark: unknown = node.attrs.datasetColumnId;
      if (mark == null) {
        missingMarks++;
      } else if (typeof mark === "string" && known.has(mark)) {
        marks.add(mark);
      } else {
        return null;
      }
    }
    if (marks.size > 1) return null;
    const mark = [...marks][0];
    if (mark) {
      if (used.has(mark)) return null;
      used.add(mark);
      columns.push(known.get(mark)!);
    } else {
      const id = makeId();
      if (!ID_PATTERN.test(id) || reserved.has(id)) return null;
      reserved.add(id);
      added.push(id);
      columns.push({
        id,
        label: old.firstRowHeader ? grid[0][index].node.textContent : "",
        kind: { type: "text" },
      });
    }
  }
  // No surviving identity means there is no safe automatic repair.
  if (used.size === 0) return null;
  const metadata = parseDatasetMetadata(JSON.stringify({ ...old, columns }));
  if (!metadata) return null;
  const rows = grid.map((row) => row.map(({ node }) => node.textContent));
  return {
    metadata,
    rows: old.firstRowHeader ? rows.slice(1) : rows,
    added,
    removed: old.columns.filter((column) => !used.has(column.id)).map((column) => column.id),
    missingMarks,
  };
}

/** Caller must validate the exact plan with Rust and obtain explicit
 * approval. Rebuild from the unchanged node to reject stale/forged plans. */
export function applyDatasetRepair(
  state: EditorState,
  tablePos: number,
  expectedTable: PMNode,
  plan: DatasetRepairPlan,
): Transaction | null {
  const table = state.doc.nodeAt(tablePos);
  if (table !== expectedTable) return null;
  let next = 0;
  const rebuilt = planDatasetRepair(table, () => plan.added[next++] ?? "");
  if (!rebuilt || JSON.stringify(rebuilt) !== JSON.stringify(plan)) return null;

  let matches = 0;
  state.doc.descendants((node) => {
    const raw: unknown = node.attrs.datasetMetadata;
    if (typeof raw === "string" && parseDatasetMetadata(raw)?.id === plan.metadata.id) matches++;
  });
  if (matches !== 1) return null;

  const grid = plainGrid(table);
  if (!grid) return null;
  const tr = closeHistory(state.tr).setNodeMarkup(tablePos, undefined, {
    ...table.attrs,
    datasetMetadata: JSON.stringify(plan.metadata),
  });
  for (const row of grid) {
    row.forEach(({ node, offset }, index) => {
      const id = plan.metadata.columns[index].id;
      if (node.attrs.datasetColumnId !== id) {
        tr.setNodeMarkup(tablePos + 1 + offset, undefined, {
          ...node.attrs,
          datasetColumnId: id,
        });
      }
    });
  }
  return tr;
}
