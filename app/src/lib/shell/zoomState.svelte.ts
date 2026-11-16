/**
 * M05 — estado reactivo del zoom de vista. El zoom de cada documento vive
 * en su `OpenDocument` (`zoom`, `fitWidth`; nunca se guarda en el archivo);
 * aquí se mide el área de trabajo y se calcula el zoom efectivo.
 */
import { workspace, type OpenDocument } from "./workspaceState.svelte";
import { PAGE_SIZES } from "./pageFormat";
import { ZOOM_DEFAULT, ZOOM_WHEEL_STEP, clampZoom, fitWidthZoom, stepZoom } from "./zoom";

/** Relleno horizontal total del área de trabajo (2 × --space-6). */
export const WORKSPACE_PADDING_PX = 40;

function createViewMetrics() {
  // Ancho interior del área de trabajo (sin barra de desplazamiento),
  // medido por AppShell con ResizeObserver.
  let workspaceWidth = $state(0);
  return {
    get workspaceWidth() {
      return workspaceWidth;
    },
    set workspaceWidth(v: number) {
      workspaceWidth = v;
    },
  };
}
export const viewMetrics = createViewMetrics();

/** Zoom con que se pinta `doc` ahora mismo (en %). */
export function effectiveZoom(doc: OpenDocument | undefined): number {
  if (!doc) return ZOOM_DEFAULT;
  if (doc.fitWidth && viewMetrics.workspaceWidth > 0) {
    return fitWidthZoom(
      viewMetrics.workspaceWidth,
      WORKSPACE_PADDING_PX,
      PAGE_SIZES[doc.pageSize].widthMm,
    );
  }
  return clampZoom(doc.zoom ?? ZOOM_DEFAULT);
}

/** Zoom manual: fija el valor y apaga "Ajustar al ancho". */
export function setZoom(percent: number, doc = workspace.active) {
  if (!doc) return;
  doc.zoom = clampZoom(percent);
  doc.fitWidth = false;
}

export function zoomStep(direction: 1 | -1, doc = workspace.active) {
  if (!doc) return;
  setZoom(stepZoom(effectiveZoom(doc), direction), doc);
}

export function zoomWheel(notches: number, doc = workspace.active) {
  if (!doc || notches === 0) return;
  setZoom(effectiveZoom(doc) + notches * ZOOM_WHEEL_STEP, doc);
}

export function toggleFitWidth(doc = workspace.active) {
  if (!doc) return;
  if (doc.fitWidth) {
    // Al apagarlo se queda en el zoom que estaba mostrando (sin salto).
    doc.zoom = effectiveZoom(doc);
    doc.fitWidth = false;
  } else {
    doc.fitWidth = true;
  }
}
