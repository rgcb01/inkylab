/**
 * M05 — zoom de VISTA del documento (contrato en docs/DOCUMENT_DESIGN.md
 * §Zoom). El zoom cambia la escala con que se pinta la página, nunca el
 * modelo: `pageSize` y `margins` no se tocan y el zoom no se guarda en el
 * archivo `.engnb` (es preferencia de vista por pestaña).
 *
 * Funciones puras: el estado vive en cada `OpenDocument` (`zoom`,
 * `fitWidth`) y la medición del área de trabajo en `viewMetrics`.
 */

export const ZOOM_MIN = 25;
export const ZOOM_MAX = 400;
export const ZOOM_DEFAULT = 100;
/** Pasos de los botones +/− y de Ctrl+Más/Menos (como Word). */
export const ZOOM_STEPS = [25, 33, 50, 67, 75, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400];
/** Paso de Ctrl+rueda, en puntos porcentuales por muesca. */
export const ZOOM_WHEEL_STEP = 10;

/** 96 px CSS por pulgada (la referencia de CSS para `mm`). */
export const PX_PER_MM = 96 / 25.4;

export function clampZoom(percent: number): number {
  if (!Number.isFinite(percent)) return ZOOM_DEFAULT;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(percent)));
}

/** Siguiente paso estrictamente mayor (o menor) que `current`. */
export function stepZoom(current: number, direction: 1 | -1): number {
  if (direction === 1) return ZOOM_STEPS.find((s) => s > current) ?? ZOOM_MAX;
  for (let i = ZOOM_STEPS.length - 1; i >= 0; i--) {
    if (ZOOM_STEPS[i] < current) return ZOOM_STEPS[i];
  }
  return ZOOM_MIN;
}

/**
 * Zoom que hace caber el ancho de la página en el área visible:
 * (ancho visible − relleno) / ancho de la página a 96 ppp. Se redondea
 * hacia abajo para que nunca aparezca desplazamiento horizontal.
 *
 * @param availablePx ancho interior del área de trabajo (sin barra de
 *   desplazamiento), en px CSS.
 * @param paddingPx relleno horizontal total del área de trabajo.
 * @param pageWidthMm ancho físico de la página.
 * @param borderPx borde que la hoja añade fuera de su ancho físico. Desde
 *   la paginación las hojas tienen el borde por dentro (`box-sizing:
 *   border-box`), así que vale 0.
 */
export function fitWidthZoom(
  availablePx: number,
  paddingPx: number,
  pageWidthMm: number,
  borderPx = 0,
): number {
  const pagePx = pageWidthMm * PX_PER_MM + borderPx;
  if (availablePx <= 0 || pagePx <= 0) return ZOOM_DEFAULT;
  return clampZoom(Math.floor(((availablePx - paddingPx) / pagePx) * 100));
}

/** Interpreta lo que el usuario escribe en el campo de porcentaje. */
export function parseZoomInput(text: string): number | undefined {
  const match = text.replace(",", ".").match(/^\s*(\d+(?:\.\d+)?)\s*%?\s*$/);
  if (!match) return undefined;
  return clampZoom(Number(match[1]));
}
