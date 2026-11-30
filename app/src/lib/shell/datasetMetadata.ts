import type { DatasetColumn } from "./datasetPreview";

/** Metadata only. Literal cell text remains the sole source of data. */
export type DatasetMetadata = {
  version: 1;
  id: string;
  firstRowHeader: boolean;
  columns: DatasetColumn[];
};

const MAX_COLUMNS = 50;
const MAX_METADATA_LENGTH = 64_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Reject the entire descriptor instead of silently dropping a column.
 * Unit validity is determined by the Rust engine, not by this parser. */
export function parseDatasetMetadata(raw: string): DatasetMetadata | null {
  if (raw.length > MAX_METADATA_LENGTH) return null;
  try {
    const meta = record(JSON.parse(raw));
    if (
      !meta ||
      meta.version !== 1 ||
      !isId(meta.id) ||
      typeof meta.firstRowHeader !== "boolean" ||
      !Array.isArray(meta.columns) ||
      meta.columns.length < 1 ||
      meta.columns.length > MAX_COLUMNS
    ) {
      return null;
    }
    const seen = new Set<string>();
    const columns: DatasetColumn[] = [];
    for (const entry of meta.columns) {
      const column = record(entry);
      const kind = record(column?.kind);
      if (
        !column ||
        !isId(column.id) ||
        seen.has(column.id) ||
        typeof column.label !== "string" ||
        column.label.length > 300 ||
        !kind
      ) {
        return null;
      }
      seen.add(column.id);
      if (kind.type === "text") {
        columns.push({ id: column.id, label: column.label, kind: { type: "text" } });
      } else if (
        kind.type === "number" &&
        typeof kind.unit === "string" &&
        kind.unit.length <= 64 &&
        (kind.decimal === "dot" || kind.decimal === "comma")
      ) {
        columns.push({
          id: column.id,
          label: column.label,
          kind: { type: "number", unit: kind.unit, decimal: kind.decimal },
        });
      } else {
        return null;
      }
    }
    return { version: 1, id: meta.id, firstRowHeader: meta.firstRowHeader, columns };
  } catch {
    return null;
  }
}

/** Every physical cell must declare its column identity. Moving a complete
 * column is safe; a missing, duplicated or inconsistent marker is not.
 * Never recover by header text or position. */
export function resolveDatasetColumns(
  metadata: DatasetMetadata,
  cellColumnIds: readonly (readonly (string | null)[])[],
): DatasetColumn[] | null {
  const { columns } = metadata;
  const width = columns.length;
  if (cellColumnIds.length === 0 || width === 0) return null;
  const first = cellColumnIds[0];
  if (first.length !== width) return null;
  const byId = new Map(columns.map((column) => [column.id, column]));
  if (byId.size !== width) return null;

  const resolved: DatasetColumn[] = [];
  const seen = new Set<string>();
  for (const id of first) {
    if (!id || seen.has(id)) return null;
    const column = byId.get(id);
    if (!column) return null;
    seen.add(id);
    resolved.push(column);
  }

  for (const row of cellColumnIds) {
    if (row.length !== width || row.some((id, index) => id !== first[index])) {
      return null;
    }
  }
  return resolved;
}

/** A duplicated table is a new dataset, not an alias of its source.
 * The caller must remap all cell markers using the returned mapping.
 * Existing graph references are deliberately not rewritten here. */
export function duplicateDatasetMetadata(
  metadata: DatasetMetadata,
  makeId: () => string = () => crypto.randomUUID(),
): { metadata: DatasetMetadata; columnIds: Map<string, string> } {
  const used = new Set([metadata.id, ...metadata.columns.map((column) => column.id)]);
  const allocate = () => {
    const id = makeId();
    if (!isId(id) || used.has(id)) throw new Error("Invalid or duplicate dataset identity");
    used.add(id);
    return id;
  };
  const id = allocate();
  const columnIds = new Map<string, string>();
  const columns = metadata.columns.map((column) => {
    const next = allocate();
    columnIds.set(column.id, next);
    return { ...column, id: next, kind: { ...column.kind } };
  });
  return { metadata: { ...metadata, id, columns }, columnIds };
}
