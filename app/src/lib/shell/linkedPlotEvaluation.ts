import type { Node as PMNode } from "@tiptap/pm/model";
import { m } from "../i18n/index.svelte";
import {
  evaluateLinkedPlotSource,
  resolveLinkedPlotSource,
  sharedDatasetValidator,
  type DatasetPlotReference,
  type LinkedPlotError,
  type ResolvedPlotSource,
} from "./linkedPlotSource";
import type { PlotResult } from "./plotResults.svelte";
import { validateDataset } from "./datasetPreview";

export type LinkedPlotRequest = { id: string; resolved: ResolvedPlotSource };

export function collectLinkedPlots(doc: PMNode): LinkedPlotRequest[] {
  const linked: LinkedPlotRequest[] = [];
  doc.descendants((node) => {
    if (node.type.name !== "plot" || node.attrs.kind !== "linked") return;
    const reference: DatasetPlotReference = {
      datasetId: String(node.attrs.datasetId ?? ""),
      xColumnId: String(node.attrs.xColumnId ?? ""),
      yColumnId: String(node.attrs.yColumnId ?? ""),
    };
    linked.push({
      id: String(node.attrs.id ?? ""),
      resolved: resolveLinkedPlotSource(doc, reference),
    });
    return false;
  });
  return linked;
}

function diagnostic(error: LinkedPlotError): string {
  switch (error.code) {
    case "invalidData":
      return [
        m.dataset.errors[error.diagnostic.code],
        m.dataset.location(error.diagnostic.row, error.diagnostic.column),
      ].join(" ");
    case "missingCoordinate":
      return [
        m.plot.linkedErrors.missingCoordinate,
        m.dataset.location(error.row, error.column),
      ].join(" ");
    default:
      return m.plot.linkedErrors[error.code];
  }
}

export async function evaluateLinkedPlot(
  request: LinkedPlotRequest,
  validate: typeof validateDataset = validateDataset,
): Promise<PlotResult> {
  const { id, resolved } = request;
  if (resolved.status === "invalid") {
    return { id, samples: [], error: diagnostic(resolved.error) };
  }
  const result = await evaluateLinkedPlotSource(resolved.source, validate);
  if (result.status === "invalid") {
    return { id, samples: [], error: diagnostic(result.error) };
  }
  return {
    id,
    samples: result.samples,
    error: null,
    dimensions: { x: result.xDimension, y: result.yDimension },
  };
}


export function evaluateLinkedPlots(requests: LinkedPlotRequest[]): Promise<PlotResult[]> {
  const validate = sharedDatasetValidator();
  return Promise.all(requests.map((request) => evaluateLinkedPlot(request, validate)));
}
