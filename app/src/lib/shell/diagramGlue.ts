/**
 * Pegado (ADR-0016 §Pegado): una forma que se suelta enganchada a un
 * punto de otra queda pegada ahí y la sigue cuando esa otra se mueve,
 * gira o cambia de tamaño. Es la restricción que pide un dibujo de libro:
 * el apoyo sigue a la viga, la flecha de una fuerza al cuerpo, el resorte
 * a la masa, el extremo de un cable al borne.
 *
 * Funciones puras sobre el arreglo de formas: quién se pega a qué
 * (`detectGlue`), dónde queda cada forma pegada (`resolveGlue`) y qué
 * pegados siguen valiendo después de un cambio (`settleGlue`).
 */

export type Point = { x: number; y: number };

/** Un punto de la forma madre: una esquina de su caja (0 arriba a la
    izquierda, 1 arriba a la derecha, 2 abajo a la izquierda, 3 abajo a
    la derecha), un punto de conexión de su símbolo o un extremo de su
    línea. */
export type PointRef = { corner: number } | { port: number } | { end: 1 | 2 };

/** El punto pegado de la forma hija. Un símbolo se pega por un punto de
    conexión y se traslada entero. Una línea se pega por un extremo:
    `stretch` si se pegó ese extremo solo (se estira, como un cable) o no
    si se soltó la línea entera (se traslada, como una fuerza). */
export type SelfRef = { port: number } | { end: 1 | 2; stretch: boolean };

export type Glue = { to: string; at: PointRef; self: SelfRef };

type Box = { kind: "rect"; id: string; x: number; y: number; width: number; height: number };
type Seg = {
  kind: "line";
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  shadeTo?: number;
  points?: Point[];
};
type Other = { kind: "connector"; id: string };
export type GlueShape = (Box | Seg | Other) & { glue?: Glue[] };

/** Puntos de conexión de un símbolo ya ubicado (vacío si no es símbolo). */
export type PortsOf = (shape: Box) => Point[];

/** Tolerancia para "está en el mismo punto": el enganche deja los puntos
    exactamente encima; esto solo absorbe el redondeo de coma flotante. */
const SAME = 0.01;

export function pointOf(shape: GlueShape, ref: PointRef, portsOf: PortsOf): Point | undefined {
  if (shape.kind === "connector") return undefined;
  if ("end" in ref) {
    if (shape.kind !== "line") return undefined;
    return ref.end === 1 ? { x: shape.x1, y: shape.y1 } : { x: shape.x2, y: shape.y2 };
  }
  if (shape.kind !== "rect") return undefined;
  if ("port" in ref) return portsOf(shape)[ref.port];
  const right = ref.corner % 2 === 1;
  const bottom = ref.corner >= 2;
  return { x: shape.x + (right ? shape.width : 0), y: shape.y + (bottom ? shape.height : 0) };
}

function selfPoint(shape: GlueShape, self: SelfRef, portsOf: PortsOf): Point | undefined {
  return "port" in self
    ? pointOf(shape, { port: self.port }, portsOf)
    : pointOf(shape, self, portsOf);
}

/** Los puntos a los que se puede pegar algo en una forma. */
function anchorsOf(shape: GlueShape, portsOf: PortsOf): { at: PointRef; p: Point }[] {
  if (shape.kind === "line") {
    return [
      { at: { end: 1 }, p: { x: shape.x1, y: shape.y1 } },
      { at: { end: 2 }, p: { x: shape.x2, y: shape.y2 } },
    ];
  }
  if (shape.kind !== "rect") return [];
  const out: { at: PointRef; p: Point }[] = [0, 1, 2, 3].map((corner) => ({
    at: { corner },
    p: pointOf(shape, { corner }, portsOf)!,
  }));
  portsOf(shape).forEach((p, port) => out.push({ at: { port }, p }));
  return out;
}

const near = (a: Point, b: Point) => Math.abs(a.x - b.x) < SAME && Math.abs(a.y - b.y) < SAME;

/** `true` si `id` es `ancestor` o está pegada (directa o indirectamente)
    a él: pegar `ancestor` a `id` cerraría un ciclo. */
export function dependsOn(shapes: GlueShape[], id: string, ancestor: string): boolean {
  const byId = new Map(shapes.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === ancestor) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const g of byId.get(cur)?.glue ?? []) stack.push(g.to);
  }
  return false;
}

/**
 * Los pegados de `moved` recién soltada. `part`: "whole" si se movió
 * entera, 1 o 2 si se arrastró ese extremo de una línea. Un símbolo se
 * pega por el primer punto de conexión que quedó encima de un punto de
 * otra forma; una figura sin puntos de conexión no se pega. Una línea
 * entera, por el extremo que quedó encima (se trasladará); un extremo
 * arrastrado, por ese extremo (se estirará), conservando el pegado del
 * otro extremo si lo tenía. Nunca cierra un ciclo.
 */
export function detectGlue(
  moved: GlueShape,
  part: "whole" | 1 | 2,
  shapes: GlueShape[],
  portsOf: PortsOf,
): Glue[] {
  const candidates = shapes.filter(
    (s) => s.id !== moved.id && s.kind !== "connector" && !dependsOn(shapes, s.id, moved.id),
  );
  const find = (p: Point) => {
    for (const other of candidates) {
      const hit = anchorsOf(other, portsOf).find((a) => near(a.p, p));
      if (hit) return { to: other.id, at: hit.at };
    }
    return undefined;
  };
  if (moved.kind === "rect") {
    const ports = portsOf(moved);
    for (let port = 0; port < ports.length; port++) {
      const hit = find(ports[port]);
      if (hit) return [{ ...hit, self: { port } }];
    }
    return [];
  }
  if (moved.kind !== "line") return [];
  const endPoint = (end: 1 | 2): Point =>
    end === 1 ? { x: moved.x1, y: moved.y1 } : { x: moved.x2, y: moved.y2 };
  if (part === "whole") {
    for (const end of [1, 2] as const) {
      const hit = find(endPoint(end));
      if (hit) return [{ ...hit, self: { end, stretch: false } }];
    }
    return [];
  }
  const kept = (moved.glue ?? []).filter(
    (g) => "end" in g.self && g.self.stretch && g.self.end !== part,
  );
  const hit = find(endPoint(part));
  return hit ? [...kept, { ...hit, self: { end: part, stretch: true } }] : kept;
}

/** La forma hija movida para que su punto pegado caiga en `target`. */
function placed<T extends GlueShape>(child: T, glue: Glue, target: Point, portsOf: PortsOf): T {
  const from = selfPoint(child, glue.self, portsOf);
  if (!from) return child;
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return child;
  if (child.kind === "rect") return { ...child, x: child.x + dx, y: child.y + dy };
  if (child.kind !== "line") return child;
  if ("end" in glue.self && glue.self.stretch) {
    return glue.self.end === 1
      ? { ...child, x1: target.x, y1: target.y }
      : { ...child, x2: target.x, y2: target.y };
  }
  return {
    ...child,
    ...(child.shadeTo !== undefined ? { shadeTo: child.shadeTo + dy } : {}),
    ...(child.points ? { points: child.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : {}),
    x1: child.x1 + dx,
    y1: child.y1 + dy,
    x2: child.x2 + dx,
    y2: child.y2 + dy,
  };
}

/** Las formas pegadas en su lugar, siguiendo a sus madres (en cadena:
    el resorte a la masa y la masa al carro). */
export function resolveGlue<T extends GlueShape>(shapes: T[], portsOf: PortsOf): T[] {
  let current = shapes;
  // Sin ciclos (`detectGlue` no los crea), cada vuelta asienta al menos un
  // nivel de la cadena: basta una vuelta por forma.
  for (let pass = 0; pass <= shapes.length; pass++) {
    const byId = new Map(current.map((s) => [s.id, s]));
    let changed = false;
    current = current.map((s) => {
      let next = s;
      for (const g of s.glue ?? []) {
        const parent = byId.get(g.to);
        const target = parent && pointOf(parent, g.at, portsOf);
        if (!target) continue;
        const moved = placed(next, g, target, portsOf);
        if (moved !== next) {
          next = moved;
          changed = true;
        }
      }
      return next;
    });
    if (!changed) break;
  }
  return current;
}

function geometry(s: GlueShape): string {
  if (s.kind === "rect") {
    const r = s as Box & { rotation?: number; flip?: boolean };
    return `${r.x},${r.y},${r.width},${r.height},${r.rotation ?? 0},${r.flip ?? false}`;
  }
  if (s.kind === "line") return `${s.x1},${s.y1},${s.x2},${s.y2}`;
  return "";
}

/**
 * Los pegados después de un cambio de `before` a `after`, ya resueltos.
 * Se pierden los pegados a una forma que ya no existe. Una forma pegada
 * que el cambio movió por su cuenta (su madre quedó quieta) sigue pegada
 * solo si su punto sigue encima del de la madre, o si está en `keep`
 * (girarla o voltearla no la despega: vuelve a su lugar). Las formas de
 * `explicit` traen sus pegados ya decididos (`detectGlue`).
 */
export function settleGlue<T extends GlueShape>(
  before: T[],
  after: T[],
  portsOf: PortsOf,
  options: { keep?: ReadonlySet<string>; explicit?: ReadonlySet<string> } = {},
): T[] {
  const prev = new Map(before.map((s) => [s.id, geometry(s)]));
  const byId = new Map(after.map((s) => [s.id, s]));
  const changedAlone = (id: string) => prev.has(id) && prev.get(id) !== geometry(byId.get(id)!);
  const settled = after.map((s) => {
    if (!s.glue?.length || options.explicit?.has(s.id)) return s;
    const glue = s.glue.filter((g) => {
      const parent = byId.get(g.to);
      if (!parent || parent.kind === "connector") return false;
      if (!changedAlone(s.id) || changedAlone(g.to) || options.keep?.has(s.id)) return true;
      const a = selfPoint(s, g.self, portsOf);
      const b = pointOf(parent, g.at, portsOf);
      return !!a && !!b && near(a, b);
    });
    if (glue.length === s.glue.length) return s;
    const rest = { ...s };
    if (glue.length) rest.glue = glue;
    else delete rest.glue;
    return rest;
  });
  return resolveGlue(settled, portsOf);
}

/** Los pegados de copias: apuntan a la copia de la madre si se copió
    con ellas; si no, se pierden. */
export function remapGlue(glue: Glue[] | undefined, ids: ReadonlyMap<string, string>) {
  const out = (glue ?? []).flatMap((g) => {
    const to = ids.get(g.to);
    return to ? [{ ...g, to }] : [];
  });
  return out.length ? out : undefined;
}

/** Los puntos pegados de una forma (para marcarlos al seleccionarla). */
export function gluePoints(shape: GlueShape, portsOf: PortsOf): Point[] {
  return (shape.glue ?? []).flatMap((g) => {
    const p = selfPoint(shape, g.self, portsOf);
    return p ? [p] : [];
  });
}
