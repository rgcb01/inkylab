/**
 * Curvas (ADR-0016 §Curvas y gráficas): una línea con `bend` es una curva
 * suave de un extremo al otro, una Bézier cuadrática cuyo punto del medio
 * queda corrido `bend` unidades a un costado de la recta. Sirve para el
 * proceso 1→2 de un diagrama P-v, el arco de un ángulo o una trayectoria.
 * Funciones puras.
 */

export type Point = { x: number; y: number };
export type CurveLike = { x1: number; y1: number; x2: number; y2: number; bend?: number };

/** Normal unitaria a la recta del extremo 1 al 2 (a su izquierda, en un
    lienzo con y hacia abajo: hacia arriba si va de izquierda a derecha). */
export function curveNormal(c: CurveLike): Point {
  const dx = c.x2 - c.x1;
  const dy = c.y2 - c.y1;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dy / len, y: -dx / len };
}

/** El punto del medio de la curva (en t = ½): a `bend` de la recta. */
export function curveMid(c: CurveLike): Point {
  const n = curveNormal(c);
  const b = c.bend ?? 0;
  return { x: (c.x1 + c.x2) / 2 + n.x * b, y: (c.y1 + c.y2) / 2 + n.y * b };
}

/** El punto de control de la Bézier cuadrática: al doble de `bend`, así
    la curva pasa por `curveMid`. */
export function curveControl(c: CurveLike): Point {
  const n = curveNormal(c);
  const b = 2 * (c.bend ?? 0);
  return { x: (c.x1 + c.x2) / 2 + n.x * b, y: (c.y1 + c.y2) / 2 + n.y * b };
}

const r = (v: number) => Math.round(v * 100) / 100;

export function curvePath(c: CurveLike): string {
  const k = curveControl(c);
  return `M ${r(c.x1)} ${r(c.y1)} Q ${r(k.x)} ${r(k.y)} ${r(c.x2)} ${r(c.y2)}`;
}

/** La caja que ocupa la curva (extremos y, si cae entre ellos, el punto
    más alejado de cada eje). */
export function curveBounds(c: CurveLike): { x: number; y: number; width: number; height: number } {
  const k = curveControl(c);
  const xs = [c.x1, c.x2];
  const ys = [c.y1, c.y2];
  const extreme = (a: number, b: number, cc: number, out: number[]) => {
    const den = a - 2 * b + cc;
    if (Math.abs(den) < 1e-12) return;
    const t = (a - b) / den;
    if (t > 0 && t < 1) out.push((1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * cc);
  };
  extreme(c.x1, k.x, c.x2, xs);
  extreme(c.y1, k.y, c.y2, ys);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** La curvatura que deja el punto del medio de la curva lo más cerca
    posible de `p` (su distancia a la recta, con signo), redondeada a la
    unidad. */
export function bendToward(c: CurveLike, p: Point): number {
  const n = curveNormal(c);
  const mx = (c.x1 + c.x2) / 2;
  const my = (c.y1 + c.y2) / 2;
  return Math.round((p.x - mx) * n.x + (p.y - my) * n.y);
}

/** Un tramo del contorno de un ciclo: recta o curva hasta `to`. */
function cycleStep(c: CurveLike): string {
  if (!c.bend) return `L ${c.x2} ${c.y2}`;
  const k = curveControl(c);
  return `Q ${k.x} ${k.y} ${c.x2} ${c.y2}`;
}

/** La misma recta o curva recorrida al revés (la panza queda igual). */
function reversed(c: CurveLike): CurveLike {
  return { x1: c.x2, y1: c.y2, x2: c.x1, y2: c.y1, ...(c.bend ? { bend: -c.bend } : {}) };
}

/**
 * Contorno cerrado de un ciclo (ADR-0016 §Área de un ciclo): las líneas y
 * curvas encadenadas por sus extremos, cada una en el sentido que haga
 * falta, hasta volver al punto de partida. `undefined` si no cierran
 * (un extremo suelto, una que no toca a las demás). Extremos a menos de
 * `near` cuentan como el mismo punto.
 */
export function cyclePath(edges: readonly CurveLike[], near = 3): string | undefined {
  if (edges.length < 2) return undefined;
  const same = (ax: number, ay: number, bx: number, by: number) =>
    Math.abs(ax - bx) <= near && Math.abs(ay - by) <= near;
  const rest = edges.slice(1);
  let at = edges[0];
  const steps = [cycleStep(at)];
  while (rest.length) {
    const i = rest.findIndex(
      (c) => same(c.x1, c.y1, at.x2, at.y2) || same(c.x2, c.y2, at.x2, at.y2),
    );
    if (i < 0) return undefined;
    const [c] = rest.splice(i, 1);
    at = same(c.x1, c.y1, at.x2, at.y2) ? c : reversed(c);
    steps.push(cycleStep(at));
  }
  const start = edges[0];
  if (!same(at.x2, at.y2, start.x1, start.y1)) return undefined;
  return `M ${start.x1} ${start.y1} ${steps.join(" ")} Z`;
}
