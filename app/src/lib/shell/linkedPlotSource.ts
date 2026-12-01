import type { Node as PMNode } from "@tiptap/pm/model";
import { parseDatasetMetadata } from "./datasetMetadata";
import { readStoredDataset } from "./datasetTableStorage";
import { validateDataset, type DatasetColumn, type DatasetDiagnostic } from "./datasetPreview";
import type { PlotSample } from "./plotResults.svelte";

export type DatasetPlotReference = {
  datasetId: string;
  xColumnId: string;
  yColumnId: string;
};

export type LinkedPlotSource = {
  columns: DatasetColumn[];
  rows: string[][];
  xIndex: number;
  yIndex: number;
  firstRowHeader: boolean;
};

export type LinkedPlotError =
  | { code: "missingDataset" | "duplicateDataset" | "invalidDataset" | "invalidAxes" }
  | { code: "invalidData"; diagnostic: DatasetDiagnostic }
  | { code: "missingCoordinate"; row: number; column: number }
  | { code: "invalidResult" | "emptyData" | "engineUnavailable" };

export type ResolvedPlotSource =
  { status: "ready"; source: LinkedPlotSource } | { status: "invalid"; error: LinkedPlotError };

/** Resolve against the current document, never against labels or cached
 * indices. Duplicate IDs are ambiguous even if one table is invalid. */
type DatasetIndex = Map<string, PMNode[]>;
const indexes = new WeakMap<PMNode, DatasetIndex>();

function datasetIndex(doc: PMNode): DatasetIndex {
  const cached = indexes.get(doc);
  if (cached) return cached;
  const index: DatasetIndex = new Map();
  doc.descendants((node) => {
    if (node.type.spec.tableRole !== "table") return;
    const raw: unknown = node.attrs.datasetMetadata;
    const metadata = typeof raw === "string" ? parseDatasetMetadata(raw) : null;
    if (!metadata) return;
    const matches = index.get(metadata.id) ?? [];
    matches.push(node);
    index.set(metadata.id, matches);
  });
  indexes.set(doc, index);
  return index;
}

export function resolveLinkedPlotSource(
  doc: PMNode,
  reference: DatasetPlotReference,
): ResolvedPlotSource {
  const matches = datasetIndex(doc).get(reference.datasetId) ?? [];
  if (matches.length === 0) return { status: "invalid", error: { code: "missingDataset" } };
  if (matches.length !== 1) return { status: "invalid", error: { code: "duplicateDataset" } };
  const stored = readStoredDataset(matches[0]);
  if (stored.status !== "ready") return { status: "invalid", error: { code: "invalidDataset" } };

  const { columns, firstRowHeader } = stored.metadata;
  const xIndex = columns.findIndex((column) => column.id === reference.xColumnId);
  const yIndex = columns.findIndex((column) => column.id === reference.yColumnId);
  if (
    xIndex < 0 ||
    yIndex < 0 ||
    xIndex === yIndex ||
    columns[xIndex].kind.type !== "number" ||
    columns[yIndex].kind.type !== "number"
  ) {
    return { status: "invalid", error: { code: "invalidAxes" } };
  }

  return {
    status: "ready",
    source: { columns, rows: stored.rows, xIndex, yIndex, firstRowHeader },
  };
}

export type LinkedPlotEvaluation =
  | { status: "ready"; samples: PlotSample[]; xDimension: string; yDimension: string }
  | { status: "invalid"; error: LinkedPlotError };

/** Projection only: Rust validates the whole dataset and converts to SI.
 * Missing coordinates are diagnostics, not zeros or silently dropped rows.
 * This initial mode is strict even for non-axis invalid cells. */
export async function evaluateLinkedPlotSource(
  source: LinkedPlotSource,
  validate: typeof validateDataset = validateDataset,
): Promise<LinkedPlotEvaluation> {
  const { columns, rows, xIndex, yIndex, firstRowHeader } = source;
  if (rows.length === 0) return { status: "invalid", error: { code: "emptyData" } };

  try {
    const result = await validate(columns, rows);
    if (result.status === "invalid") {
      const diagnostic = result.error;
      return {
        status: "invalid",
        error: {
          code: "invalidData",
          diagnostic: {
            ...diagnostic,
            row: diagnostic.row === null ? null : diagnostic.row + (firstRowHeader ? 1 : 0),
          },
        },
      };
    }
    if (result.cells.length !== rows.length) {
      return { status: "invalid", error: { code: "invalidResult" } };
    }
    const samples: PlotSample[] = [];
    let xDimension = "";
    let yDimension = "";
    for (const [index, row] of result.cells.entries()) {
      if (row.length !== columns.length) {
        return { status: "invalid", error: { code: "invalidResult" } };
      }
      const x = row[xIndex];
      const y = row[yIndex];
      const rowNumber = index + 1 + (firstRowHeader ? 1 : 0);
      if (x?.kind === "missing" || y?.kind === "missing") {
        return {
          status: "invalid",
          error: {
            code: "missingCoordinate",
            row: rowNumber,
            column: (x?.kind === "missing" ? xIndex : yIndex) + 1,
          },
        };
      }
      if (
        x?.kind !== "number" ||
        y?.kind !== "number" ||
        !Number.isFinite(x.valueSi) ||
        !Number.isFinite(y.valueSi) ||
        (index > 0 && (x.dimension !== xDimension || y.dimension !== yDimension))
      ) {
        return { status: "invalid", error: { code: "invalidResult" } };
      }
      xDimension = x.dimension;
      yDimension = y.dimension;
      samples.push({ x: x.valueSi, y: y.valueSi, error: null });
    }
    return { status: "ready", samples, xDimension, yDimension };
  } catch {
    return { status: "invalid", error: { code: "engineUnavailable" } };
  }
}

/** One Rust validation per distinct dataset revision in this evaluation
 * batch. Axis selections are projections of the same immutable result. */
export function sharedDatasetValidator(
  validate: typeof validateDataset = validateDataset,
): typeof validateDataset {
  const cache = new Map<string, ReturnType<typeof validateDataset>>();
  return (columns, rows) => {
    const signature = JSON.stringify({ columns, rows });
    let pending = cache.get(signature);
    if (!pending) {
      pending = Promise.resolve().then(() => validate(columns, rows));
      cache.set(signature, pending);
    }
    return pending;
  };
}

export type DatasetChoice = {
  id: string;
  columns: DatasetColumn[];
};

/** Enumerate only unambiguous, structurally valid datasets with two numeric
 * axes. The labels are presentation only; the values remain UUIDs. */
export function linkedDatasetChoices(doc: PMNode): DatasetChoice[] {
  const candidates: DatasetChoice[] = [];
  for (const [id, matches] of datasetIndex(doc)) {
    if (matches.length !== 1) continue;
    const stored = readStoredDataset(matches[0]);
    if (stored.status !== "ready") continue;
    const columns = stored.metadata.columns.filter((column) => column.kind.type === "number");
    if (columns.length >= 2) candidates.push({ id, columns });
  }
  return candidates;
}
