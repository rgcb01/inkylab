import { test, expect } from "@playwright/test";
import { Fragment, Schema, Slice } from "@tiptap/pm/model";
import { prepareDatasetPaste } from "../../src/lib/shell/datasetPaste";
import { EditorState } from "@tiptap/pm/state";
import { history, undo, redo } from "@tiptap/pm/history";
import {
  applyDatasetRepair,
  attachDataset,
  planDatasetRepair,
  readStoredDataset,
  updateDatasetConfiguration,
} from "../../src/lib/shell/datasetTableStorage";
import type { DatasetMetadata } from "../../src/lib/shell/datasetMetadata";

const schema = new Schema({
  nodes: {
    doc: { content: "table+" },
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

const metadata: DatasetMetadata = {
  version: 1,
  id: "00000000-0000-4000-8000-000000000001",
  firstRowHeader: true,
  columns: [
    {
      id: "00000000-0000-4000-8000-000000000002",
      label: "Current",
      kind: { type: "number", unit: "mA", decimal: "comma" },
    },
    {
      id: "00000000-0000-4000-8000-000000000003",
      label: "Note",
      kind: { type: "text" },
    },
  ],
};

function fixture() {
  const cell = (value: string) =>
    schema.node("tableCell", null, schema.node("paragraph", null, schema.text(value)));
  const row = (values: string[]) => schema.node("tableRow", null, values.map(cell));
  const table = schema.node("table", null, [row(["Current", "Note"]), row(["2,5", " A "])]);
  const state = EditorState.create({ doc: schema.node("doc", null, [table, table]) });
  return { state, table };
}

test("attaches metadata atomically without changing the raw table text", () => {
  const { state, table } = fixture();
  const transaction = attachDataset(state, 0, table, metadata);
  expect(transaction).not.toBeNull();
  const next = state.apply(transaction!);
  const stored = next.doc.firstChild!;
  expect(stored.textContent).toBe(table.textContent);
  expect(readStoredDataset(stored)).toEqual({
    status: "ready",
    metadata,
    rows: [["2,5", " A "]],
  });
  expect(readStoredDataset(next.doc.lastChild!)).toEqual({ status: "none" });
  const reopened = schema.nodeFromJSON(next.doc.toJSON());
  expect(readStoredDataset(reopened.firstChild!)).toEqual(readStoredDataset(stored));
  expect(attachDataset(next, 0, table, metadata)).toBeNull();
  expect(attachDataset(next, stored.nodeSize, next.doc.lastChild!, metadata)).toBeNull();
});

test("refuses missing column marks instead of guessing units by position", () => {
  const { state, table } = fixture();
  const attached = state.apply(attachDataset(state, 0, table, metadata)!);
  const stored = attached.doc.firstChild!;
  const cellPos = 2;
  const cell = attached.doc.nodeAt(cellPos)!;
  const invalid = attached.apply(
    attached.tr.setNodeMarkup(cellPos, undefined, { ...cell.attrs, datasetColumnId: null }),
  );
  expect(readStoredDataset(invalid.doc.firstChild!)).toEqual({ status: "invalid" });
  expect(attachDataset(attached, 0, stored, metadata)).toBeNull();
});

test("closed table copies get fresh dataset and column IDs", () => {
  const { state, table } = fixture();
  const attached = state.apply(attachDataset(state, 0, table, metadata)!);
  const stored = attached.doc.firstChild!;
  let next = 10;
  const copied = prepareDatasetPaste(
    new Slice(Fragment.from(stored), 0, 0),
    () => `00000000-0000-4000-8000-${String(next++).padStart(12, "0")}`,
  ).content.firstChild!;
  const result = readStoredDataset(copied);
  expect(result.status).toBe("ready");
  if (result.status !== "ready") throw new Error("Expected dataset");
  expect(result.metadata.id).not.toBe(metadata.id);
  expect(result.metadata.columns.map((column) => column.id)).not.toEqual(
    metadata.columns.map((column) => column.id),
  );
  expect(result.rows).toEqual([["2,5", " A "]]);
  expect(readStoredDataset(stored)).toEqual({ status: "ready", metadata, rows: [["2,5", " A "]] });
});

test("open clipboard slices discard metadata without discarding text", () => {
  const { state, table } = fixture();
  const attached = state.apply(attachDataset(state, 0, table, metadata)!);
  const stored = attached.doc.firstChild!;
  const pasted = prepareDatasetPaste(new Slice(Fragment.from(stored), 1, 1));
  expect(pasted.openStart).toBe(1);
  expect(pasted.openEnd).toBe(1);
  const copied = pasted.content.firstChild!;
  expect(readStoredDataset(copied)).toEqual({ status: "none" });
  expect(copied.textContent).toBe(stored.textContent);
  copied.descendants((node) => {
    if (node.type.spec.tableRole === "cell") expect(node.attrs.datasetColumnId).toBeNull();
  });
});

test("updates units and labels without rewriting cells or identities", () => {
  const { state, table } = fixture();
  const attached = state.apply(attachDataset(state, 0, table, metadata)!);
  const stored = attached.doc.firstChild!;
  const next: DatasetMetadata = {
    ...metadata,
    columns: [
      {
        ...metadata.columns[0],
        label: "Measured current",
        kind: { type: "number", unit: "A", decimal: "comma" },
      },
      metadata.columns[1],
    ],
  };
  const tr = updateDatasetConfiguration(attached, 0, stored, next);
  expect(tr).not.toBeNull();
  const changed = attached.apply(tr!);
  const updated = changed.doc.firstChild!;
  expect(updated.content.eq(stored.content)).toBe(true);
  expect(readStoredDataset(updated)).toEqual({
    status: "ready",
    metadata: next,
    rows: [["2,5", " A "]],
  });
  expect(updateDatasetConfiguration(changed, 0, stored, metadata)).toBeNull();
  expect(updateDatasetConfiguration(changed, 0, updated, next)).toBeNull();
});

test("configuration edits cannot change or reorder existing identities", () => {
  const { state, table } = fixture();
  const attached = state.apply(attachDataset(state, 0, table, metadata)!);
  const stored = attached.doc.firstChild!;
  expect(
    updateDatasetConfiguration(attached, 0, stored, {
      ...metadata,
      columns: [...metadata.columns].reverse(),
    }),
  ).toBeNull();
  expect(
    updateDatasetConfiguration(attached, 0, stored, {
      ...metadata,
      id: "00000000-0000-4000-8000-000000000099",
    }),
  ).toBeNull();
  const duplicated = EditorState.create({ doc: schema.node("doc", null, [stored, stored]) });
  expect(
    updateDatasetConfiguration(duplicated, 0, stored, {
      ...metadata,
      firstRowHeader: false,
    }),
  ).toBeNull();
});

test("repairs missing marks from surviving identities without changing cell content", () => {
  const { state, table } = fixture();
  const attached = state.apply(attachDataset(state, 0, table, metadata)!);
  const cell = attached.doc.nodeAt(2)!;
  const broken = attached.apply(
    attached.tr.setNodeMarkup(2, undefined, { ...cell.attrs, datasetColumnId: null }),
  );
  const expected = broken.doc.firstChild!;
  const plan = planDatasetRepair(expected)!;
  expect(plan.missingMarks).toBe(1);
  expect(plan.added).toEqual([]);
  expect(plan.removed).toEqual([]);
  expect(plan.metadata).toEqual(metadata);
  const fixed = broken.apply(applyDatasetRepair(broken, 0, expected, plan)!);
  expect(readStoredDataset(fixed.doc.firstChild!)).toEqual({
    status: "ready",
    metadata,
    rows: [["2,5", " A "]],
  });
  expect(fixed.doc.firstChild!.textContent).toBe(expected.textContent);
  expect(applyDatasetRepair(fixed, 0, expected, plan)).toBeNull();
});

test("repair drops removed columns and assigns fresh text identities to new columns", () => {
  const { state, table } = fixture();
  const attached = state.apply(attachDataset(state, 0, table, metadata)!);
  const stored = attached.doc.firstChild!;
  const rows = [];
  for (let i = 0; i < stored.childCount; i++) {
    const row = stored.child(i);
    const added = schema.node(
      "tableCell",
      null,
      schema.node("paragraph", null, schema.text(i === 0 ? "New" : "raw")),
    );
    rows.push(row.copy(Fragment.fromArray([row.child(0), added])));
  }
  const broken = stored.copy(Fragment.fromArray(rows));
  const id = "00000000-0000-4000-8000-000000000099";
  const plan = planDatasetRepair(broken, () => id)!;
  expect(plan.added).toEqual([id]);
  expect(plan.removed).toEqual([metadata.columns[1].id]);
  expect(plan.metadata.columns).toEqual([
    metadata.columns[0],
    { id, label: "New", kind: { type: "text" } },
  ]);
  const revision = EditorState.create({ doc: schema.node("doc", null, [broken]) });
  const fixed = revision.apply(applyDatasetRepair(revision, 0, broken, plan)!);
  expect(readStoredDataset(fixed.doc.firstChild!)).toEqual({
    status: "ready",
    metadata: plan.metadata,
    rows: [["2,5", "raw"]],
  });
});

test("repair refuses conflicting marks across rows or columns", () => {
  const { state, table } = fixture();
  const attached = state.apply(attachDataset(state, 0, table, metadata)!);
  const cell = attached.doc.nodeAt(2)!;
  const broken = attached.apply(
    attached.tr.setNodeMarkup(2, undefined, {
      ...cell.attrs,
      datasetColumnId: metadata.columns[1].id,
    }),
  );
  expect(planDatasetRepair(broken.doc.firstChild!)).toBeNull();
});


test("undo and redo attachment and configuration as separate scientific operations", () => {
  const initial = fixture();
  let state = EditorState.create({ doc: initial.state.doc, plugins: [history()] });
  const table = state.doc.firstChild!;
  state = state.apply(attachDataset(state, 0, table, metadata)!);
  const attached = state.doc;
  const next: DatasetMetadata = {
    ...metadata,
    firstRowHeader: false,
  };
  state = state.apply(updateDatasetConfiguration(state, 0, state.doc.firstChild!, next)!);
  const configured = state.doc;
  expect(undo(state, (tr) => (state = state.apply(tr)))).toBe(true);
  expect(state.doc.eq(attached)).toBe(true);
  expect(undo(state, (tr) => (state = state.apply(tr)))).toBe(true);
  expect(state.doc.eq(initial.state.doc)).toBe(true);
  expect(redo(state, (tr) => (state = state.apply(tr)))).toBe(true);
  expect(state.doc.eq(attached)).toBe(true);
  expect(redo(state, (tr) => (state = state.apply(tr)))).toBe(true);
  expect(state.doc.eq(configured)).toBe(true);
});

test("undo and redo repair preserve exactly the previous and repaired identities", () => {
  const initial = fixture();
  const attached = initial.state.apply(attachDataset(initial.state, 0, initial.table, metadata)!);
  const cell = attached.doc.nodeAt(2)!;
  const broken = attached.apply(
    attached.tr.setNodeMarkup(2, undefined, { ...cell.attrs, datasetColumnId: null }),
  );
  let state = EditorState.create({ doc: broken.doc, plugins: [history()] });
  const table = state.doc.firstChild!;
  const plan = planDatasetRepair(table)!;
  state = state.apply(applyDatasetRepair(state, 0, table, plan)!);
  const repaired = state.doc;
  expect(readStoredDataset(repaired.firstChild!).status).toBe("ready");
  expect(undo(state, (tr) => (state = state.apply(tr)))).toBe(true);
  expect(state.doc.eq(broken.doc)).toBe(true);
  expect(readStoredDataset(state.doc.firstChild!).status).toBe("invalid");
  expect(redo(state, (tr) => (state = state.apply(tr)))).toBe(true);
  expect(state.doc.eq(repaired)).toBe(true);
  expect(readStoredDataset(state.doc.firstChild!).status).toBe("ready");
});
