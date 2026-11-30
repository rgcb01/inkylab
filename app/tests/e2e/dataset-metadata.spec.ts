import { test, expect } from "@playwright/test";
import {
  duplicateDatasetMetadata,
  parseDatasetMetadata,
  resolveDatasetColumns,
  type DatasetMetadata,
} from "../../src/lib/shell/datasetMetadata";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function fixture(): DatasetMetadata {
  return {
    version: 1,
    id: id(1),
    firstRowHeader: true,
    columns: [
      { id: id(2), label: "Current", kind: { type: "number", unit: "mA", decimal: "comma" } },
      { id: id(3), label: "Current", kind: { type: "text" } },
    ],
  };
}

test("dataset metadata round-trips without depending on unique labels", () => {
  const metadata = fixture();
  expect(parseDatasetMetadata(JSON.stringify(metadata))).toEqual(metadata);
  expect(parseDatasetMetadata("not JSON")).toBeNull();
  expect(parseDatasetMetadata(JSON.stringify({ ...metadata, version: 2 }))).toBeNull();
  expect(parseDatasetMetadata(" ".repeat(64_001))).toBeNull();
});

test("invalid or duplicate column identities reject the entire descriptor", () => {
  const metadata = fixture();
  metadata.columns[1].id = metadata.columns[0].id;
  expect(parseDatasetMetadata(JSON.stringify(metadata))).toBeNull();
  metadata.columns[1].id = "invalid";
  expect(parseDatasetMetadata(JSON.stringify(metadata))).toBeNull();
});

test("complete column movement preserves units and identity", () => {
  const metadata = fixture();
  expect(
    resolveDatasetColumns(metadata, [
      [id(3), id(2)],
      [id(3), id(2)],
    ]),
  ).toEqual([metadata.columns[1], metadata.columns[0]]);
});

test("missing, mixed, inserted, deleted or duplicated columns fail closed", () => {
  const metadata = fixture();
  for (const layout of [
    [],
    [[id(2), null]],
    [[id(2), id(2)]],
    [[id(2)]],
    [[id(2), id(3), id(4)]],
    [
      [id(2), id(3)],
      [id(3), id(2)],
    ],
  ]) {
    expect(resolveDatasetColumns(metadata, layout)).toBeNull();
  }
});

test("copy creates independent identities and preserves the source", () => {
  const metadata = fixture();
  let next = 10;
  const copy = duplicateDatasetMetadata(metadata, () => id(next++));
  expect(copy.metadata.id).toBe(id(10));
  expect(copy.columnIds.get(id(2))).toBe(id(11));
  expect(copy.columnIds.get(id(3))).toBe(id(12));
  expect(copy.metadata.columns[0].kind).toEqual(metadata.columns[0].kind);
  expect(metadata).toEqual(fixture());
  expect(() => duplicateDatasetMetadata(metadata, () => id(1))).toThrow();
});
