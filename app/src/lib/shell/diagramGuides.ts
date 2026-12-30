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

/** Una distancia igual (ADR-0078): el hueco entre dos formas vecinas, de
    `from` a `to` en el eje `axis`, dibujado en `at` del otro eje (todas
    las de una fila a la misma altura, abajo de ella). */
export type Gap = { axis: "x" | "y"; from: number; to: number; at: number };

type Span = { lo: number; hi: number; cross: [number, number] };

const spanOf = (b: Box, axis: "x" | "y"): Span =>
  axis === "x"
    ? { lo: b.x, hi: b.x + b.width, cross: [b.y, b.y + b.height] }
    : { lo: b.y, hi: b.y + b.height, cross: [b.x, b.x + b.width] };

/** Las otras formas en la misma fila (eje x) o columna (eje y) que
    `moving`: las que se le cruzan en el otro eje. Ordenadas. */
function rowOf(moving: Box, others: Box[], axis: "x" | "y"): Span[] {
  const m = spanOf(moving, axis);
  return others
    .map((o) => spanOf(o, axis))
    .filter((o) => o.cross[0] < m.cross[1] && o.cross[1] > m.cross[0])
    .sort((a, b) => a.lo - b.lo);
}

/** Huecos entre vecinas consecutivas de una fila (sin encimarse). */
function rowGaps(row: Span[]): { a: Span; b: Span; size: number }[] {
  const out: { a: Span; b: Span; size: number }[] = [];
  for (let i = 0; i + 1 < row.length; i++) {
    const size = row[i + 1].lo - row[i].hi;
    if (size > 0) out.push({ a: row[i], b: row[i + 1], size });
  }
  return out;
}

/** La cota va debajo (o a la derecha) de la fila, como una cota de
    plano: a media altura se confundiría con un conector. */
const GAP_OFFSET = 12;
const belowRow = (row: Span[]) => Math.max(...row.map((o) => o.cross[1])) + GAP_OFFSET;

/** Vecinas inmediatas de `m` en su fila: la de antes (termina antes de
    que empiece) y la de después. */
function neighbours(m: Span, row: Span[]): { before?: Span; after?: Span } {
  let before: Span | undefined;
  let after: Span | undefined;
  for (const o of row) {
    if (o.hi <= m.lo + 1e-6 && (!before || o.hi > before.hi)) before = o;
    if (o.lo >= m.hi - 1e-6 && (!after || o.lo < after.lo)) after = o;
  }
  return { before, after };
}

/**
 * Espaciado igual (ADR-0078), como en draw.io: cuánto correr `moving` en
 * cada eje para que el hueco con su vecina sea igual a otro hueco de la
 * misma fila, o para quedar centrada entre sus dos vecinas. Solo si está
 * a menos de `radius`.
 */
export function spaceEvenly(
  moving: Box,
  others: Box[],
  radius = GUIDE_RADIUS,
): { dx?: number; dy?: number } {
  const shift = (axis: "x" | "y") => {
    const m = spanOf(moving, axis);
    const size = m.hi - m.lo;
    const row = rowOf(moving, others, axis);
    const sizes = rowGaps(row).map((g) => g.size);
    // Cada lugar posible para el principio de `moving`.
    const candidates: number[] = [];
    for (const o of row) {
      for (const g of sizes) {
        candidates.push(o.hi + g, o.lo - g - size);
      }
    }
    for (let i = 0; i + 1 < row.length; i++) {
      const free = row[i + 1].lo - row[i].hi;
      if (free > size) candidates.push((row[i].hi + row[i + 1].lo - size) / 2);
    }
    let best: number | undefined;
    for (const lo of candidates) {
      const d = lo - m.lo;
      if (Math.abs(d) > radius || (best !== undefined && Math.abs(d) >= Math.abs(best))) continue;
      // Que quede entre vecinas, sin encimarse con ninguna de la fila.
      const placed = { lo, hi: lo + size };
      if (row.some((o) => o.lo < placed.hi - 1e-6 && o.hi > placed.lo + 1e-6)) continue;
      best = d;
    }
    return best;
  };
  return { dx: shift("x"), dy: shift("y") };
}

/** Los huecos iguales que muestra `moving` ya colocada: los suyos con sus
    vecinas y los de la fila que miden lo mismo (al menos dos). */
export function equalGaps(moving: Box, others: Box[], tolerance = 0.5): Gap[] {
  const out: Gap[] = [];
  for (const axis of ["x", "y"] as const) {
    const m = spanOf(moving, axis);
    const row = rowOf(moving, others, axis);
    const { before, after } = neighbours(m, row);
    const own: { a: Span; b: Span; size: number }[] = [];
    if (before) own.push({ a: before, b: m, size: m.lo - before.hi });
    if (after) own.push({ a: m, b: after, size: after.lo - m.hi });
    const all = [...own, ...rowGaps(row)];
    const shown = new Set<{ a: Span; b: Span; size: number }>();
    for (const g of own) {
      if (g.size <= 0) continue;
      const same = all.filter((h) => Math.abs(h.size - g.size) <= tolerance);
      if (same.length < 2) continue;
      for (const h of same) shown.add(h);
    }
    const at = belowRow([m, ...row]);
    for (const h of shown) out.push({ axis, from: h.a.hi, to: h.b.lo, at });
  }
  return out;
}

/**
 * Al cambiar el tamaño (ADR-0083): a dónde llevar el borde que se arrastra
 * (`raw`, en el eje `axis`; el opuesto queda en `fixed`) para que la forma
 * mida lo mismo que otra, o para que ese borde quede alineado con un borde
 * o el centro de otra. Indefinido si nada queda a menos de `radius`.
 */
export function snapEdge(
  raw: number,
  fixed: number,
  axis: "x" | "y",
  others: Box[],
  radius = GUIDE_RADIUS,
): number | undefined {
  const dir = raw >= fixed ? 1 : -1;
  let best: number | undefined;
  const consider = (v: number) => {
    const d = Math.abs(v - raw);
    if (d <= radius && (best === undefined || d < Math.abs(best - raw))) best = v;
  };
  for (const o of others) {
    consider(fixed + dir * (axis === "x" ? o.width : o.height));
    for (const v of lines(o, axis)) consider(v);
  }
  return best;
}

/** Marcas de tamaño igual (ADR-0083): una cota sobre `box` y sobre cada
    forma que mide lo mismo de ancho (o a la izquierda, de alto). */
export function equalSizes(box: Box, others: Box[], tolerance = 0.5): Gap[] {
  const out: Gap[] = [];
  const width = others.filter((o) => Math.abs(o.width - box.width) <= tolerance);
  if (width.length)
    for (const b of [box, ...width])
      out.push({ axis: "x", from: b.x, to: b.x + b.width, at: b.y - GAP_OFFSET });
  const height = others.filter((o) => Math.abs(o.height - box.height) <= tolerance);
  if (height.length)
    for (const b of [box, ...height])
      out.push({ axis: "y", from: b.y, to: b.y + b.height, at: b.x - GAP_OFFSET });
  return out;
}
