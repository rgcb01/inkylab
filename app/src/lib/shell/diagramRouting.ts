/**
 * Trazado de conectores con codos a 90° (ADR-0016 §Conectores). Puro: solo
 * puntos y cajas, sin DOM ni formas del diagrama.
 */

export type Point = { x: number; y: number };

/** Caja de obstáculo (ya agrandada con su margen), en coordenadas del
    diagrama: `x0 < x1`, `y0 < y1`. */
export type Box = { x0: number; y0: number; x1: number; y1: number };

/** Tramo recto corto con que un conector sale de su punta y entra a la
    otra, antes de cualquier codo. */
export const STUB = 14;

/** Dirección de eje hacia `to` desde `from` (la dominante). */
export function axisToward(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return { x: dx >= 0 ? 1 : -1, y: 0 };
  return { x: 0, y: dy >= 0 ? 1 : -1 };
}

/** Las dos direcciones van por el mismo eje (las dos horizontales o las
    dos verticales): el camino tiene un tramo del medio que se puede mover. */
export function parallelAxes(ds: Point, de: Point): boolean {
  return (ds.x !== 0) === (de.x !== 0);
}

/** Camino ortogonal sin simplificar: `s`, su tramo de salida, los codos,
    el tramo de entrada y `e`. `mid` fija la coordenada del tramo del
    medio cuando las dos direcciones son paralelas (x si salen en
    horizontal, y si salen en vertical); sin él, a mitad de camino. */
function rawRoute(s: Point, ds: Point, e: Point, de: Point, mid?: number): Point[] {
  const p1 = { x: s.x + ds.x * STUB, y: s.y + ds.y * STUB };
  const p2 = { x: e.x + de.x * STUB, y: e.y + de.y * STUB };
  const pts: Point[] = [s, p1];
  if (ds.x !== 0) {
    if (de.x !== 0) {
      const mx = mid ?? (p1.x + p2.x) / 2;
      pts.push({ x: mx, y: p1.y }, { x: mx, y: p2.y });
    } else {
      pts.push({ x: p2.x, y: p1.y });
    }
  } else if (de.y !== 0) {
    const my = mid ?? (p1.y + p2.y) / 2;
    pts.push({ x: p1.x, y: my }, { x: p2.x, y: my });
  } else {
    pts.push({ x: p1.x, y: p2.y });
  }
  pts.push(p2, e);
  return pts;
}

/** Camino ortogonal de `s` a `e`: sale de `s` en la dirección `ds` (eje,
    hacia afuera de su forma) y llega a `e` desde la dirección `de` (eje,
    hacia afuera de la forma de llegada), con un tramo recto corto en cada
    punta y codos a 90° en el medio. Sin codos de más: los puntos
    repetidos o alineados se quitan, así dos puertos a la misma altura se
    unen con un solo tramo recto. */
export function orthogonalRoute(s: Point, ds: Point, e: Point, de: Point, mid?: number): Point[] {
  return simplifyPath(rawRoute(s, ds, e, de, mid));
}

/** Quita puntos repetidos y los del medio de tres alineados. */
export function simplifyPath(pts: Point[]): Point[] {
  const same = (a: Point, b: Point) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
  const out: Point[] = [];
  for (const p of pts) {
    if (out.length && same(out[out.length - 1], p)) continue;
    out.push(p);
    while (out.length >= 3) {
      const [a, b, c] = out.slice(-3);
      const vertical = Math.abs(a.x - b.x) < 1e-9 && Math.abs(b.x - c.x) < 1e-9;
      const horizontal = Math.abs(a.y - b.y) < 1e-9 && Math.abs(b.y - c.y) < 1e-9;
      if (!vertical && !horizontal) break;
      out.splice(out.length - 2, 1);
    }
  }
  return out;
}

/** El punto está estrictamente adentro de la caja (el borde no cuenta:
    un camino puede ir pegado a la caja agrandada). */
export function insideBox(p: Point, b: Box): boolean {
  return p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1;
}

/** El tramo horizontal o vertical `a`–`b` pasa por el interior de la caja. */
export function segmentHitsBox(a: Point, b: Point, box: Box): boolean {
  if (Math.abs(a.y - b.y) < 1e-9) {
    const [lo, hi] = a.x < b.x ? [a.x, b.x] : [b.x, a.x];
    return a.y > box.y0 && a.y < box.y1 && lo < box.x1 && hi > box.x0;
  }
  const [lo, hi] = a.y < b.y ? [a.y, b.y] : [b.y, a.y];
  return a.x > box.x0 && a.x < box.x1 && lo < box.y1 && hi > box.y0;
}

const DIRS: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];
const dirIndex = (d: Point) => DIRS.findIndex((v) => v.x === d.x && v.y === d.y);
const opposite = (i: number) => i ^ 1;

/** Costo de un codo, en unidades del diagrama: entre dos caminos, el de
    menos codos gana aunque sea un poco más largo, como se dibuja a mano. */
const BEND = 40;

/** Cola de prioridad mínima (montículo binario) de pares (costo, estado). */
class MinHeap {
  private costs: number[] = [];
  private items: number[] = [];
  get size() {
    return this.items.length;
  }
  push(cost: number, item: number) {
    this.costs.push(cost);
    this.items.push(item);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.costs[parent] <= this.costs[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }
  pop(): [number, number] {
    const top: [number, number] = [this.costs[0], this.items[0]];
    const lastCost = this.costs.pop()!;
    const lastItem = this.items.pop()!;
    if (this.items.length) {
      this.costs[0] = lastCost;
      this.items[0] = lastItem;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < this.items.length && this.costs[l] < this.costs[m]) m = l;
        if (r < this.items.length && this.costs[r] < this.costs[m]) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number) {
    [this.costs[a], this.costs[b]] = [this.costs[b], this.costs[a]];
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
  }
}

/** Camino ortogonal de `s` a `e` que no atraviesa ninguna caja.
    Busca el más corto (con cada codo penalizado) sobre la grilla que
    forman los bordes de las cajas y las dos puntas; si no hay camino, o
    una punta está tapada por una caja, `undefined`. */
export function avoidingRoute(
  s: Point,
  ds: Point,
  e: Point,
  de: Point,
  boxes: Box[],
): Point[] | undefined {
  const p1 = { x: s.x + ds.x * STUB, y: s.y + ds.y * STUB };
  const p2 = { x: e.x + de.x * STUB, y: e.y + de.y * STUB };
  if (boxes.some((b) => insideBox(p1, b) || insideBox(p2, b))) return undefined;
  const uniq = (v: number[]) => [...new Set(v)].sort((a, b) => a - b);
  const xs = uniq([p1.x, p2.x, (p1.x + p2.x) / 2, ...boxes.flatMap((b) => [b.x0, b.x1])]);
  const ys = uniq([p1.y, p2.y, (p1.y + p2.y) / 2, ...boxes.flatMap((b) => [b.y0, b.y1])]);
  const nx = xs.length;
  const node = (i: number, j: number) => j * nx + i;
  const point = (n: number): Point => ({ x: xs[n % nx], y: ys[Math.floor(n / nx)] });
  const blocked = (n: number) => boxes.some((b) => insideBox(point(n), b));
  const start = node(xs.indexOf(p1.x), ys.indexOf(p1.y));
  const goal = node(xs.indexOf(p2.x), ys.indexOf(p2.y));
  const startDir = dirIndex(ds);
  // Al llegar a p2 el camino sigue hacia `e`, en la dirección contraria a `de`.
  const finalDir = opposite(dirIndex(de));

  // Estado = nodo * 4 + dirección con que se llegó.
  const best = new Map<number, number>();
  const prev = new Map<number, number>();
  const heap = new MinHeap();
  const first = start * 4 + startDir;
  best.set(first, 0);
  heap.push(0, first);
  let reached: number | undefined;
  let reachedCost = Infinity;
  while (heap.size) {
    const [cost, state] = heap.pop();
    if (cost > (best.get(state) ?? Infinity) || cost >= reachedCost) continue;
    const n = state >> 2;
    const dir = state & 3;
    if (n === goal) {
      if (dir === opposite(finalDir)) continue;
      const total = cost + (dir === finalDir ? 0 : BEND);
      if (total < reachedCost) {
        reachedCost = total;
        reached = state;
      }
      continue;
    }
    const i = n % nx;
    const j = Math.floor(n / nx);
    for (let d = 0; d < 4; d++) {
      if (d === opposite(dir)) continue;
      const ni = i + DIRS[d].x;
      const nj = j + DIRS[d].y;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= ys.length) continue;
      const m = node(ni, nj);
      if (blocked(m)) continue;
      const a = point(n);
      const b = point(m);
      if (boxes.some((box) => segmentHitsBox(a, b, box))) continue;
      const next = cost + Math.abs(b.x - a.x) + Math.abs(b.y - a.y) + (d === dir ? 0 : BEND);
      const key = m * 4 + d;
      if (next < (best.get(key) ?? Infinity)) {
        best.set(key, next);
        prev.set(key, state);
        heap.push(next, key);
      }
    }
  }
  if (reached === undefined) return undefined;
  const path: Point[] = [];
  for (let st: number | undefined = reached; st !== undefined; st = prev.get(st)) {
    path.push(point(st >> 2));
  }
  path.reverse();
  return simplifyPath([s, ...path, e]);
}

/** El camino recto entre `s` y `e` (sin las puntas de entrada y salida)
    pasa por alguna caja. */
export function routeHitsBoxes(s: Point, ds: Point, e: Point, de: Point, boxes: Box[]): boolean {
  const pts = rawRoute(s, ds, e, de).slice(1, -1);
  for (let i = 0; i + 1 < pts.length; i++) {
    if (boxes.some((b) => segmentHitsBox(pts[i], pts[i + 1], b))) return true;
  }
  return false;
}
