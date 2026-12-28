/**
 * Curvas (ADR-0016 §Curvas y gráficas): una línea con `bend` es una curva
 * suave de un extremo al otro, una Bézier cuadrática cuyo punto del medio
 * queda corrido `bend` unidades a un costado de la recta. Sirve para el
 * proceso 1→2 de un diagrama P-v, el arco de un ángulo o una trayectoria.
 * Funciones puras.
 */

export type Point = { x: number; y: number };
export type CurveLike = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  bend?: number;
  /** Arco (ADR-0038): con `bend`, un arco de círculo de verdad que pasa
      por los dos extremos y por el punto del medio, en vez de la
      Bézier. Para marcar ángulos y para cotas angulares. */
  arc?: boolean;
  /** Polilínea (ADR-0038): los vértices de en medio, en orden, entre el
      extremo 1 y el 2. Con ellos, `bend` y `arc` no cuentan. */
  points?: Point[];
  /** Con `points`: una curva suave que pasa por todos los vértices
      (Catmull-Rom llevada a Béziers cúbicas), en vez de tramos rectos. */
  smooth?: boolean;
};

/** Tiene vértices de en medio: es una polilínea o una curva libre. */
export function hasPoints(c: CurveLike): c is CurveLike & { points: Point[] } {
  return !!c.points && c.points.length > 0;
}

/** Todos los vértices, del extremo 1 al 2. */
export function vertices(c: CurveLike): Point[] {
  return [{ x: c.x1, y: c.y1 }, ...(c.points ?? []), { x: c.x2, y: c.y2 }];
}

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
  return `M ${r(c.x1)} ${r(c.y1)} ${lineSteps(c)}`;
}

/** Centro, radio y sentido del arco de círculo por los dos extremos y el
    punto del medio; `undefined` si es recto (sin panza). */
export function arcGeometry(
  c: CurveLike,
): { cx: number; cy: number; radius: number; large: 0 | 1; sweep: 0 | 1 } | undefined {
  const sag = Math.abs(c.bend ?? 0);
  const chord = Math.hypot(c.x2 - c.x1, c.y2 - c.y1);
  if (sag < 1e-9 || chord < 1e-9) return undefined;
  const radius = (chord * chord) / 4 / (2 * sag) + sag / 2;
  const m = curveMid(c);
  // El centro queda sobre la normal, a `radius` del punto del medio,
  // del lado de la cuerda.
  const n = curveNormal(c);
  const sign = (c.bend ?? 0) > 0 ? -1 : 1;
  const cx = m.x + n.x * sign * radius;
  const cy = m.y + n.y * sign * radius;
  // De 1 a 2 pasando por el medio: en un lienzo con y hacia abajo, un
  // giro con producto cruz positivo va en el sentido del reloj (sweep 1).
  const cross = (m.x - c.x1) * (c.y2 - m.y) - (m.y - c.y1) * (c.x2 - m.x);
  return { cx, cy, radius, large: sag > chord / 2 ? 1 : 0, sweep: cross > 0 ? 1 : 0 };
}

/** Los controles de la curva suave por `pts` (Catmull-Rom uniforme): por
    cada tramo, sus dos puntos de control y el punto final. */
function smoothSegments(pts: Point[]): [Point, Point, Point][] {
  const out: [Point, Point, Point][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    out.push([
      { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
      { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
      p2,
    ]);
  }
  return out;
}

/** El trayecto desde el extremo 1 (sin el `M` inicial) hasta el 2: recto,
    Bézier, arco, tramos rectos o curva suave. */
export function lineSteps(c: CurveLike): string {
  if (hasPoints(c)) {
    const pts = vertices(c);
    if (c.smooth) {
      return smoothSegments(pts)
        .map(([a, b, e]) => `C ${r(a.x)} ${r(a.y)} ${r(b.x)} ${r(b.y)} ${r(e.x)} ${r(e.y)}`)
        .join(" ");
    }
    return pts
      .slice(1)
      .map((p) => `L ${r(p.x)} ${r(p.y)}`)
      .join(" ");
  }
  if (!c.bend) return `L ${r(c.x2)} ${r(c.y2)}`;
  if (c.arc) {
    const a = arcGeometry(c);
    if (a) return `A ${r(a.radius)} ${r(a.radius)} 0 ${a.large} ${a.sweep} ${r(c.x2)} ${r(c.y2)}`;
  }
  const k = curveControl(c);
  return `Q ${r(k.x)} ${r(k.y)} ${r(c.x2)} ${r(c.y2)}`;
}

/** Es una recta simple (se dibuja con `<line>`). */
export function isStraight(c: CurveLike): boolean {
  return !hasPoints(c) && c.bend === undefined;
}

/** Puntos a lo largo del trazo, para su caja y para ubicar su etiqueta. */
function samples(c: CurveLike): Point[] {
  if (hasPoints(c)) {
    const pts = vertices(c);
    if (!c.smooth) return pts;
    const out: Point[] = [pts[0]];
    let from = pts[0];
    for (const [a, b, e] of smoothSegments(pts)) {
      for (let i = 1; i <= 16; i++) {
        const t = i / 16;
        const u = 1 - t;
        out.push({
          x: u * u * u * from.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t * t * t * e.x,
          y: u * u * u * from.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t * t * t * e.y,
        });
      }
      from = e;
    }
    return out;
  }
  const a = c.arc ? arcGeometry(c) : undefined;
  if (a) {
    const start = Math.atan2(c.y1 - a.cy, c.x1 - a.cx);
    let end = Math.atan2(c.y2 - a.cy, c.x2 - a.cx);
    // sweep 1: el ángulo crece (y hacia abajo); se recorre el lado del
    // punto del medio.
    if (a.sweep === 1) while (end < start) end += 2 * Math.PI;
    else while (end > start) end -= 2 * Math.PI;
    const out: Point[] = [];
    for (let i = 0; i <= 64; i++) {
      const t = start + ((end - start) * i) / 64;
      out.push({ x: a.cx + a.radius * Math.cos(t), y: a.cy + a.radius * Math.sin(t) });
    }
    return out;
  }
  return [];
}

/** La caja de cualquier línea: recta, curva, arco o polilínea. */
export function lineBox(c: CurveLike): { x: number; y: number; width: number; height: number } {
  const pts = samples(c);
  if (!pts.length) return curveBounds(c);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Dónde va la etiqueta de una polilínea: la mitad de su largo, y la
    normal del tramo donde cae (hacia arriba o a la derecha). */
export function polylineMid(c: CurveLike): { at: Point; normal: Point } {
  const pts = samples(c);
  const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  let half = lens.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < lens.length; i++) {
    if (half <= lens[i] || i === lens.length - 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const t = lens[i] ? Math.min(1, half / lens[i]) : 0;
      const len = lens[i] || 1;
      let nx = -(b.y - a.y) / len;
      let ny = (b.x - a.x) / len;
      if (Math.abs(ny) > Math.abs(nx) ? ny > 0 : nx < 0) {
        nx = -nx;
        ny = -ny;
      }
      return {
        at: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        normal: { x: nx, y: ny },
      };
    }
    half -= lens[i];
  }
  return { at: { x: c.x1, y: c.y1 }, normal: { x: 0, y: -1 } };
}

/** La línea con sus vértices de en medio corridos `dx`, `dy`. */
export function shiftedPoints(c: CurveLike, dx: number, dy: number): { points?: Point[] } {
  return c.points ? { points: c.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : {};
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
  return lineSteps(c);
}

/** La misma recta o curva recorrida al revés (la panza queda igual). */
function reversed(c: CurveLike): CurveLike {
  return {
    ...c,
    x1: c.x2,
    y1: c.y2,
    x2: c.x1,
    y2: c.y1,
    ...(c.bend ? { bend: -c.bend } : {}),
    ...(c.points ? { points: [...c.points].reverse() } : {}),
  };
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

/** Los cinco trazos de una línea (ADR-0038), en el orden del Inspector. */
export const LINE_TRACES = ["straight", "curve", "arc", "polyline", "smooth"] as const;
export type LineTrace = (typeof LINE_TRACES)[number];

export function traceOf(c: CurveLike): LineTrace {
  if (hasPoints(c)) return c.smooth ? "smooth" : "polyline";
  if (c.bend === undefined) return "straight";
  return c.arc ? "arc" : "curve";
}

/** Panza con la que nace una curva o un vértice nuevo. */
const DEFAULT_BEND = 20;

/** La línea con otro trazo, conservando lo que se pueda: la panza de una
    curva pasa a ser el vértice de en medio de una polilínea, y el vértice
    del medio de una polilínea, la panza de una curva. */
export function withTrace<T extends CurveLike>(c: T, trace: LineTrace): T {
  const { bend: _b, arc: _a, points: _p, smooth: _s, ...base } = c;
  if (trace === "straight") return base as T;
  if (trace === "curve" || trace === "arc") {
    let bend = c.bend;
    if (hasPoints(c)) bend = bendToward(c, c.points[Math.floor((c.points.length - 1) / 2)]);
    if (!bend) bend = DEFAULT_BEND;
    return { ...base, bend, ...(trace === "arc" ? { arc: true } : {}) } as T;
  }
  const points = hasPoints(c)
    ? c.points
    : [curveMid({ ...c, bend: c.bend || DEFAULT_BEND })].map((p) => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
      }));
  return { ...base, points, ...(trace === "smooth" ? { smooth: true } : {}) } as T;
}

/** Hasta cuántos vértices de en medio puede tener una línea. */
export const MAX_POINTS = 200;

/** `points` leído de afuera: solo una lista de puntos con coordenadas
    finitas, y no más de `MAX_POINTS`. */
export function validPoints(raw: unknown): boolean {
  return (
    Array.isArray(raw) &&
    raw.length <= MAX_POINTS &&
    raw.every(
      (p) =>
        !!p &&
        typeof p === "object" &&
        Number.isFinite((p as Point).x) &&
        Number.isFinite((p as Point).y),
    )
  );
}
