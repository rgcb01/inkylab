/**
 * Guías de alineación al arrastrar (ADR-0016 §Guías de alineación), como
 * en draw.io: si el borde izquierdo, el centro o el borde derecho de lo
 * que se arrastra queda a pocas unidades del de otra forma, se alinea
 * exacto y se dibuja una guía que une las dos; lo mismo arriba, al medio
 * y abajo. Función pura.
 */

export type Box = { x: number; y: number; width: number; height: number };

/** Una guía: un segmento vertical (`axis` "x", en `at`) u horizontal
    (`axis` "y"), de `from` a `to` en el otro eje. */
export type Guide = { axis: "x" | "y"; at: number; from: number; to: number };

/** Hasta dónde una guía atrae, en unidades del diagrama: menos que la
    celda de la grilla (20), para que soltar entre dos celdas siga yendo a
    la grilla cuando no hay nada que alinear. */
export const GUIDE_RADIUS = 6;

const lines = (b: Box, axis: "x" | "y") =>
  axis === "x"
    ? [b.x, b.x + b.width / 2, b.x + b.width]
    : [b.y, b.y + b.height / 2, b.y + b.height];

/**
 * Cuánto correr `moving` en cada eje para alinearla con `others` (`dx`/`dy`
 * indefinidos si en ese eje no hay nada a menos de `GUIDE_RADIUS`) y las
 * guías que lo muestran, ya con `moving` corrida.
 */
export function alignToOthers(
  moving: Box,
  others: Box[],
  radius = GUIDE_RADIUS,
): { dx?: number; dy?: number; guides: Guide[] } {
  const best = (axis: "x" | "y") => {
    let found: { shift: number; dist: number } | undefined;
    for (const o of others) {
      for (const target of lines(o, axis)) {
        for (const own of lines(moving, axis)) {
          const shift = target - own;
          const dist = Math.abs(shift);
          if (dist <= radius && dist < (found?.dist ?? Infinity)) found = { shift, dist };
        }
      }
    }
    return found?.shift;
  };
  const dx = best("x");
  const dy = best("y");
  const placed: Box = { ...moving, x: moving.x + (dx ?? 0), y: moving.y + (dy ?? 0) };
  const guides: Guide[] = [];
  for (const axis of ["x", "y"] as const) {
    if ((axis === "x" ? dx : dy) === undefined) continue;
    const other = axis === "x" ? "y" : "x";
    const own = lines(placed, axis);
    for (const at of new Set(own)) {
      // Todas las formas que comparten esa línea: la guía va de punta a punta.
      const span = [lines(placed, other)[0], lines(placed, other)[2]];
      for (const o of others) {
        if (lines(o, axis).some((v) => Math.abs(v - at) < 1e-6)) {
          span.push(lines(o, other)[0], lines(o, other)[2]);
        }
      }
      if (span.length > 2)
        guides.push({ axis, at, from: Math.min(...span), to: Math.max(...span) });
    }
  }
  return { dx, dy, guides };
}
