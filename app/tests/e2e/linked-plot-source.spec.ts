import { test, expect } from "@playwright/test";
import { Fragment, Schema } from "@tiptap/pm/model";
import {
  evaluateLinkedPlotSource,
  resolveLinkedPlotSource,
  sharedDatasetValidator,
  type DatasetPlotReference,
} from "../../src/lib/shell/linkedPlotSource";
import type { DatasetMetadata } from "../../src/lib/shell/datasetMetadata";
import type { DatasetValidation } from "../../src/lib/shell/datasetPreview";

const schema = new Schema({
  nodes: {
    doc: { content: "table*" },
    table: {
      content: "tableRow+",
      tableRole: "table",
      attrs: { datasetMetadata: { default: null } },
    },
    tableRow: { content: "tableCell+", tableRole: "row" },
    tableCell: {
      content: "paragraph",
      tableRole: "cell",
      attrs: {
        colspan: { default: 1 },
        rowspan: { default: 1 },
        colwidth: { default: null },
        datasetColumnId: { default: null },
      },
    },
    paragraph: { content: "text*" },
    text: {},
  },
});

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const metadata: DatasetMetadata = {
  version: 1,
  id: id(1),
  firstRowHeader: true,
  columns: [
    { id: id(2), label: "Current", kind: { type: "number", unit: "mA", decimal: "comma" } },
    { id: id(3), label: "Voltage", kind: { type: "number", unit: "V", decimal: "dot" } },
  ],
};
const reference: DatasetPlotReference = {
  datasetId: id(1),
  xColumnId: id(2),
  yColumnId: id(3),
};

function table(reverse = false, invalid = false) {
  const cell = (value: string, columnId: string | null) =>
    schema.node(
      "tableCell",
      { datasetColumnId: columnId },
      schema.node("paragraph", null, schema.text(value)),
    );
  const row = (x: string, y: string, bad = false) => {
    const cells = [cell(x, bad ? null : id(2)), cell(y, id(3))];
    return schema.node("tableRow", null, reverse ? cells.reverse() : cells);
  };
  return schema.node("table", { datasetMetadata: JSON.stringify(metadata) }, [
    row("Current", "Voltage"),
    row("2,5", "5", invalid),
  ]);
}

test("resolves axes by identity even after moving complete columns", () => {
  const result = resolveLinkedPlotSource(schema.node("doc", null, table(true)), reference);
  expect(result.status).toBe("ready");
  if (result.status !== "ready") throw new Error("Expected source");
  expect(result.source.xIndex).toBe(1);
  expect(result.source.yIndex).toBe(0);
  expect(result.source.rows).toEqual([["5", "2,5"]]);
});

test("rejects missing, duplicate or inconsistent sources and invalid axes", () => {
  const doc = schema.node("doc", null, table());
  expect(resolveLinkedPlotSource(schema.node("doc"), reference)).toEqual({
    status: "invalid",
    error: { code: "missingDataset" },
  });
  expect(resolveLinkedPlotSource(schema.node("doc", null, [table(), table()]), reference)).toEqual({
    status: "invalid",
    error: { code: "duplicateDataset" },
  });
  expect(resolveLinkedPlotSource(schema.node("doc", null, table(false, true)), reference)).toEqual({
    status: "invalid",
    error: { code: "invalidDataset" },
  });
  expect(resolveLinkedPlotSource(doc, { ...reference, yColumnId: id(9) })).toEqual({
    status: "invalid",
    error: { code: "invalidAxes" },
  });
});

test("projects engine SI values without reparsing literals in TypeScript", async () => {
  const resolved = resolveLinkedPlotSource(schema.node("doc", null, table()), reference);
  if (resolved.status !== "ready") throw new Error("Expected source");
  const result = await evaluateLinkedPlotSource(resolved.source, async (columns, rows) => {
    expect(columns).toEqual(metadata.columns);
    expect(rows).toEqual([["2,5", "5"]]);
    return {
      status: "valid",
      cells: [
        [
          { kind: "number", valueSi: 0.0025, dimension: "A" },
          { kind: "number", valueSi: 5, dimension: "V" },
        ],
      ],
    };
  });
  expect(result).toEqual({
    status: "ready",
    samples: [{ x: 0.0025, y: 5, error: null }],
    xDimension: "A",
    yDimension: "V",
  });
});

test("reports blank coordinates and engine diagnostics at physical table rows", async () => {
  const resolved = resolveLinkedPlotSource(schema.node("doc", null, table()), reference);
  if (resolved.status !== "ready") throw new Error("Expected source");
  const missing: DatasetValidation = {
    status: "valid",
    cells: [[{ kind: "missing" }, { kind: "number", valueSi: 5, dimension: "V" }]],
  };
  expect(await evaluateLinkedPlotSource(resolved.source, async () => missing)).toEqual({
    status: "invalid",
    error: { code: "missingCoordinate", row: 2, column: 1 },
  });
  expect(
    await evaluateLinkedPlotSource(resolved.source, async () => ({
      status: "invalid",
      error: { code: "invalidNumber", row: 1, column: 2 },
    })),
  ).toEqual({
    status: "invalid",
    error: { code: "invalidData", diagnostic: { code: "invalidNumber", row: 2, column: 2 } },
  });
});

test("rejects malformed results and IPC failures", async () => {
  const resolved = resolveLinkedPlotSource(schema.node("doc", null, table()), reference);
  if (resolved.status !== "ready") throw new Error("Expected source");
  expect(
    await evaluateLinkedPlotSource(resolved.source, async () => ({ status: "valid", cells: [] })),
  ).toEqual({ status: "invalid", error: { code: "invalidResult" } });
  expect(
    await evaluateLinkedPlotSource(resolved.source, async () => {
      throw new Error("offline");
    }),
  ).toEqual({ status: "invalid", error: { code: "engineUnavailable" } });
});


test("many graphs sharing a table use one validation per batch and never reuse edited rows", async () => {
  const resolved = resolveLinkedPlotSource(schema.node("doc", null, table()), reference);
  if (resolved.status !== "ready") throw new Error("Expected source");
  let calls = 0;
  const validate = sharedDatasetValidator(async () => {
    calls++;
    return {
      status: "valid",
      cells: [
        [
          { kind: "number", valueSi: 0.0025, dimension: "A" },
          { kind: "number", valueSi: 5, dimension: "V" },
        ],
      ],
    };
  });
  const results = await Promise.all(
    Array.from({ length: 20 }, () => evaluateLinkedPlotSource(resolved.source, validate)),
  );
  expect(calls).toBe(1);
  expect(results.every((result) => result.status === "ready")).toBe(true);
  await evaluateLinkedPlotSource({ ...resolved.source, rows: [["3,5", "5"]] }, validate);
  expect(calls).toBe(2);
});

test("resolves and projects a table at the 1000-cell limit", async () => {
  const columns: DatasetMetadata["columns"] = Array.from({ length: 20 }, (_, index) => ({
    id: id(index + 2),
    label: `C${index + 1}`,
    kind: { type: "number", unit: "V", decimal: "dot" },
  }));
  const meta: DatasetMetadata = { ...metadata, columns };
  const rows = Array.from({ length: 50 }, (_, row) =>
    schema.node(
      "tableRow",
      null,
      columns.map((column, index) =>
        schema.node(
          "tableCell",
          { datasetColumnId: column.id },
          schema.node("paragraph", null, schema.text(String(row + index))),
        ),
      ),
    ),
  );
  const source = schema.node("table", { datasetMetadata: JSON.stringify(meta) }, rows);
  const doc = schema.node("doc", null, source);
  const resolved = resolveLinkedPlotSource(doc, reference);
  if (resolved.status !== "ready") throw new Error("Expected source");
  expect(resolved.source.rows).toHaveLength(49);
  const result = await evaluateLinkedPlotSource(resolved.source, async (_columns, values) => ({
    status: "valid",
    cells: values.map((row) =>
      row.map((value) => ({ kind: "number", valueSi: Number(value), dimension: "V" })),
    ),
  }));
  expect(result.status).toBe("ready");
  if (result.status !== "ready") throw new Error("Expected samples");
  expect(result.samples).toHaveLength(49);
  expect(result.samples[48]).toEqual({ x: 49, y: 50, error: null });
  const oversized = source.copy(source.content.append(Fragment.from(rows[0])));
  expect(resolveLinkedPlotSource(schema.node("doc", null, oversized), reference).status).toBe(
    "invalid",
  );
});
