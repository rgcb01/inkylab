/**
 * Dibujar moléculas enlace por enlace (ADR-0112), como ChemDraw: solo la
 * geometría del trazo, sin química calculada (ADR-0016).
 *
 * Un enlace es una línea del diagrama con `bond` (1, 2 o 3) y, si es de
 * estereoquímica, `stereo` (cuña o cuña punteada, ADR-0113). Los átomos
 * no se guardan: son los extremos de los enlaces; dos enlaces que
 * comparten un extremo comparten el átomo. El símbolo de un átomo (O, N,
 * OH) es un texto suelto cuya caja contiene el átomo, con la primera
 * letra sobre él; los enlaces se recortan en el borde de la letra.
 *
 * Todo en unidades del lienzo, con y hacia abajo.
 */

/** Largo de un enlace: el lado de los anillos de la biblioteca (ADR-0110). */
export const BOND_LENGTH = 30;
/** Separación de las rayas de un doble o triple enlace: 18 % del largo (ACS). */
const BOND_SPACING = 0.18;
/** Recorte de la raya de adentro de un doble enlace de anillo: 15 % (ACS). */
const INNER_CUT = 0.15;
/** Recorte de reserva junto a un símbolo (si no se puede medir). */
const LABEL_GAP = 8;
/** Radio en que un clic o el final de un enlace toman un átomo existente. */
export const ATOM_RADIUS = 8;
/** Dos extremos a menos de esto son el mismo átomo. */
const SAME = 0.5;

export type Pt = { x: number; y: number };
export type BondOrder = 1 | 2 | 3;
export type Segment = { x1: number; y1: number; x2: number; y2: number };

/** Lo que este módulo lee de una forma del diagrama. */
export type BondLike = {
  id: string;
  kind: string;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  bond?: BondOrder;
  figure?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  text?: string;
  stereo?: Stereo;
};

/** Enlace de estereoquímica: hacia el lector (cuña llena) o hacia atrás
    (cuña punteada); angosto en el primer átomo. */
export type Stereo = "wedge" | "hash";

type Bond = BondLike & { x1: number; y1: number; x2: number; y2: number; bond: BondOrder };

export function isBond(s: BondLike): s is Bond {
  return s.kind === "line" && (s.bond === 1 || s.bond === 2 || s.bond === 3);
}

const near = (a: Pt, b: Pt, r = SAME) => Math.hypot(a.x - b.x, a.y - b.y) <= r;
const ends = (b: Bond): [Pt, Pt] => [
  { x: b.x1, y: b.y1 },
  { x: b.x2, y: b.y2 },
];

/** Los átomos del dibujo: un punto por extremo distinto de enlace. */
export function atoms(shapes: readonly BondLike[]): Pt[] {
  const out: Pt[] = [];
  for (const b of shapes.filter(isBond))
    for (const p of ends(b)) if (!out.some((q) => near(p, q))) out.push(p);
  return out;
}

/** El átomo más cercano a `p`, a menos de `ATOM_RADIUS`. */
export function atomAt(shapes: readonly BondLike[], p: Pt, radius = ATOM_RADIUS): Pt | null {
  let best: Pt | null = null;
  let bestD = radius;
  for (const a of atoms(shapes)) {
    const d = Math.hypot(a.x - p.x, a.y - p.y);
    if (d <= bestD) {
      best = a;
      bestD = d;
    }
  }
  return best;
}

/** Los átomos unidos a `atom` por un enlace (sin `except`). */
export function neighbors(shapes: readonly BondLike[], atom: Pt, except?: string): Pt[] {
  const out: Pt[] = [];
  for (const b of shapes.filter(isBond)) {
    if (b.id === except) continue;
    const [p, q] = ends(b);
    if (near(p, atom)) out.push(q);
    else if (near(q, atom)) out.push(p);
  }
  return out;
}

/** Ya hay un enlace entre los dos átomos. */
export function bondBetween(shapes: readonly BondLike[], a: Pt, b: Pt): boolean {
  return shapes.filter(isBond).some((s) => {
    const [p, q] = ends(s);
    return (near(p, a) && near(q, b)) || (near(p, b) && near(q, a));
  });
}

const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;
const norm = (d: number) => ((d % 360) + 360) % 360;

/** Dirección (grados, y hacia abajo) de un arrastre, de a 30°. */
export function snapAngle(dx: number, dy: number): number {
  return norm(Math.round(deg(Math.atan2(dy, dx)) / 30) * 30);
}

/**
 * Hacia dónde sale un enlace nuevo de `atom` con un clic, como en
 * ChemDraw:
 * - sin enlaces: a 30° hacia arriba a la derecha;
 * - con uno: a 120° de él, del lado más horizontal (la cadena en zigzag);
 * - con dos o más: por el medio del hueco más grande (el tercer enlace
 *   de un carbono, a 120° de los otros dos).
 */
export function nextBondAngle(shapes: readonly BondLike[], atom: Pt): number {
  const angles = neighbors(shapes, atom).map((n) =>
    norm(deg(Math.atan2(n.y - atom.y, n.x - atom.x))),
  );
  if (!angles.length) return 330;
  if (angles.length === 1) {
    const options = [norm(angles[0] + 120), norm(angles[0] - 120)];
    const score = (a: number) => [Math.abs(Math.sin(rad(a))), -Math.cos(rad(a)), Math.sin(rad(a))];
    options.sort((a, b) => {
      const [sa, sb] = [score(a), score(b)];
      for (let i = 0; i < 3; i++) if (Math.abs(sa[i] - sb[i]) > 1e-9) return sa[i] - sb[i];
      return 0;
    });
    return options[0];
  }
  const sorted = [...angles].sort((a, b) => a - b);
  let best = 0;
  let gap = -1;
  for (let i = 0; i < sorted.length; i++) {
    const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + 360;
    if (next - sorted[i] > gap) {
      gap = next - sorted[i];
      best = sorted[i];
    }
  }
  return norm(best + gap / 2);
}

/** El punto a un enlace de `from` en la dirección `angle`. */
export function bondEnd(from: Pt, angle: number, length = BOND_LENGTH): Pt {
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return {
    x: round(from.x + length * Math.cos(rad(angle))),
    y: round(from.y + length * Math.sin(rad(angle))),
  };
}

/** Alto de la letra de un símbolo, desde el centro de su caja. */
const LETTER_HALF = 7;

/** El símbolo del átomo `p`: un texto suelto con texto cuya caja lo
    contiene (la primera letra va sobre el átomo; ver `labelBoxFor`). */
export function atomLabel(shapes: readonly BondLike[], p: Pt): BondLike | null {
  return (
    shapes.find(
      (s) =>
        s.kind === "rect" &&
        s.figure === "text" &&
        !!s.text?.trim() &&
        !(s as { mark?: string }).mark &&
        p.x >= s.x! - 0.5 &&
        p.x <= s.x! + s.width! + 0.5 &&
        Math.abs(p.y - (s.y! + s.height! / 2)) <= LETTER_HALF,
    ) ?? null
  );
}

/** Cuánto recortar un enlace que sale de `p` en la dirección `u` para no
    tocar la letra de su símbolo: hasta el borde de la letra y un poco más. */
function labelTrim(label: BondLike, p: Pt, u: Pt): number {
  const x0 = label.x! + 1;
  const x1 = label.x! + label.width! - 1;
  const cy = label.y! + label.height! / 2;
  const t = (lo: number, hi: number, at: number, d: number) =>
    d > 1e-9 ? (hi - at) / d : d < -1e-9 ? (lo - at) / d : Infinity;
  const exit = Math.min(t(x0, x1, p.x, u.x), t(cy - LETTER_HALF, cy + LETTER_HALF, p.y, u.y));
  return (Number.isFinite(exit) ? Math.max(0, exit) : LABEL_GAP) + 2;
}

/** Caja del símbolo `text` de un átomo: la primera letra centrada en él.
    `measure` da el ancho del texto y el de su primera letra. */
export function labelBoxFor(
  atom: Pt,
  measure: { text: number; first: number },
): { x: number; y: number; width: number; height: number } {
  const width = Math.max(measure.text, measure.first) + 4;
  return { x: atom.x - measure.first / 2 - 2, y: atom.y - 11, width, height: 22 };
}

/** El enlace bajo `p` (cerca de su eje, lejos de sus átomos), o null. */
export function bondAt(shapes: readonly BondLike[], p: Pt, radius = 5): BondLike | null {
  let best: BondLike | null = null;
  let bestD = radius;
  for (const b of shapes.filter(isBond)) {
    const [a, c] = ends(b);
    const L = Math.hypot(c.x - a.x, c.y - a.y);
    if (L < 1e-9) continue;
    const t = ((p.x - a.x) * (c.x - a.x) + (p.y - a.y) * (c.y - a.y)) / (L * L);
    if (t * L < ATOM_RADIUS * 0.75 || (1 - t) * L < ATOM_RADIUS * 0.75) continue;
    const d = Math.abs(((p.x - a.x) * (c.y - a.y) - (p.y - a.y) * (c.x - a.x)) / L);
    if (d <= bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

/** Las formas sin el átomo `p`: sus enlaces y su símbolo. */
export function withoutAtom<T extends BondLike>(shapes: readonly T[], p: Pt): T[] {
  const label = atomLabel(shapes, p);
  return shapes.filter((s) => {
    if (s === label) return false;
    if (!isBond(s)) return true;
    const [a, b] = ends(s);
    return !near(a, p) && !near(b, p);
  });
}

/** Anillos de la herramienta Anillo (ADR-0113). */
export type RingKind = 3 | 4 | 5 | 6 | 7 | "benzene";
const ringSize = (kind: RingKind) => (kind === "benzene" ? 6 : kind);

/** Radio del círculo que pasa por los átomos de un anillo de `n` lados `L`. */
const circumradius = (n: number, L: number) => L / (2 * Math.sin(Math.PI / n));

const round3 = (v: number) => Math.round(v * 1000) / 1000;
const polygonAround = (center: Pt, R: number, start: number, n: number, sign = 1): Pt[] =>
  Array.from({ length: n }, (_, k) => {
    const a = rad(start + (sign * 360 * k) / n);
    return { x: round3(center.x + R * Math.cos(a)), y: round3(center.y + R * Math.sin(a)) };
  });

/**
 * Los átomos de un anillo nuevo, en orden, como en ChemDraw:
 * - en el lienzo vacío, centrado en `p` con un átomo arriba;
 * - en un átomo, con ese átomo como vértice y el anillo hacia el lado
 *   libre (una cadena termina en un fenilo, un carbono queda espiro);
 * - en un enlace, fusionado: el enlace es un lado del anillo nuevo, del
 *   lado contrario a los vecinos (el naftaleno sale de dos clics).
 */
export function ringAtoms(
  shapes: readonly BondLike[],
  kind: RingKind,
  at: { point: Pt } | { atom: Pt } | { bond: BondLike },
): Pt[] {
  const n = ringSize(kind);
  // Un vértice arriba, salvo el cuadrado, que va de lado (no rombo).
  if ("point" in at)
    return polygonAround(at.point, circumradius(n, BOND_LENGTH), n === 4 ? -135 : -90, n);
  if ("atom" in at) {
    const a = at.atom;
    const dir = neighbors(shapes, a).length ? nextBondAngle(shapes, a) : 90;
    const R = circumradius(n, BOND_LENGTH);
    const center = { x: a.x + R * Math.cos(rad(dir)), y: a.y + R * Math.sin(rad(dir)) };
    const ring = polygonAround(center, R, dir + 180, n);
    ring[0] = a;
    return ring;
  }
  const bond = at.bond;
  if (!isBond(bond)) return [];
  const [a, b] = ends(bond);
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
  let nrm = { x: -u.y, y: u.x };
  const side = (q: Pt) => (q.x - a.x) * nrm.x + (q.y - a.y) * nrm.y;
  const around = [...neighbors(shapes, a, bond.id), ...neighbors(shapes, b, bond.id)];
  if (around.reduce((sum, q) => sum + Math.sign(side(q)), 0) > 0) nrm = { x: -nrm.x, y: -nrm.y };
  const apothem = L / (2 * Math.tan(Math.PI / n));
  const center = {
    x: (a.x + b.x) / 2 + nrm.x * apothem,
    y: (a.y + b.y) / 2 + nrm.y * apothem,
  };
  const start = deg(Math.atan2(a.y - center.y, a.x - center.x));
  const toB = norm(deg(Math.atan2(b.y - center.y, b.x - center.x)) - start);
  const ring = polygonAround(center, circumradius(n, L), start, n, toB < 180 ? 1 : -1);
  ring[0] = a;
  ring[1] = b;
  return ring;
}

/**
 * Los enlaces que faltan para cerrar el anillo `ring` (los que ya existen,
 * como el lado de una fusión, se quedan como están). Un átomo del anillo
 * que cae en uno que ya existe se une a él. En el benceno, los dobles
 * alternan (Kekulé) sin dar dos dobles a un mismo átomo.
 */
export function ringBonds(
  shapes: readonly BondLike[],
  ring: Pt[],
  aromatic: boolean,
): { a: Pt; b: Pt; bond: BondOrder }[] {
  const atomsNow = ring.map((p) => atomAt(shapes, p, 2) ?? p);
  const n = atomsNow.length;
  const edges = atomsNow.map((a, i) => ({ a, b: atomsNow[(i + 1) % n], i }));
  const hasDouble = (p: Pt) =>
    shapes.filter(isBond).some((s) => s.bond >= 2 && ends(s).some((q) => near(q, p)));
  const existing = (a: Pt, b: Pt) =>
    shapes.filter(isBond).find((s) => {
      const [p, q] = ends(s);
      return (near(p, a) && near(q, b)) || (near(p, b) && near(q, a));
    });
  let parity = -1;
  if (aromatic) {
    const conflicts = (p: number) =>
      edges
        .filter((e) => e.i % 2 === p)
        .reduce((sum, e) => {
          const old = existing(e.a, e.b);
          if (old) return sum + (old.bond === 2 ? 0 : 1);
          return sum + (hasDouble(e.a) || hasDouble(e.b) ? 1 : 0);
        }, 0);
    parity = conflicts(0) <= conflicts(1) ? 0 : 1;
  }
  return edges
    .filter((e) => !existing(e.a, e.b))
    .map((e) => ({
      a: e.a,
      b: e.b,
      bond: (e.i % 2 === parity && !hasDouble(e.a) && !hasDouble(e.b) ? 2 : 1) as BondOrder,
    }));
}

/** Siguiente orden al hacer clic en un enlace: 1 → 2 → 3 → 1. */
export function nextOrder(order: BondOrder): BondOrder {
  return order === 3 ? 1 : ((order + 1) as BondOrder);
}

/**
 * Las rayas de un enlace, la primera sobre su eje (o la más cercana):
 * - sencillo: una;
 * - triple: tres, la del medio sobre el eje;
 * - doble de anillo (todos los vecinos de los dos átomos del mismo lado):
 *   la raya de afuera sobre el eje y la segunda por dentro, más corta,
 *   como en el benceno de la biblioteca;
 * - otro doble (cadena, C=O): dos rayas centradas en el eje.
 * Un átomo con símbolo recorta el enlace para no tacharlo.
 */
/** Cuña de un enlace `stereo`: los tres puntos del triángulo lleno
    (`wedge`) o las rayas que crecen (`hash`), angosta en el primer átomo,
    de 0.22 del largo en el ancho (ACS). */
export function stereoShape(
  bond: BondLike,
  shapes: readonly BondLike[],
): { polygon: Pt[] } | { hashes: Segment[] } | null {
  if (!isBond(bond) || !bond.stereo) return null;
  const [a0, b0] = ends(bond);
  const L = Math.hypot(b0.x - a0.x, b0.y - a0.y);
  if (L < 1e-9) return null;
  const u = { x: (b0.x - a0.x) / L, y: (b0.y - a0.y) / L };
  const nrm = { x: -u.y, y: u.x };
  const la = atomLabel(shapes, a0);
  const lb = atomLabel(shapes, b0);
  const ta = la ? labelTrim(la, a0, u) : 0;
  const tb = lb ? labelTrim(lb, b0, { x: -u.x, y: -u.y }) : 0;
  const a = { x: a0.x + u.x * ta, y: a0.y + u.y * ta };
  const b = { x: b0.x - u.x * tb, y: b0.y - u.y * tb };
  const half = 0.11 * L;
  if (bond.stereo === "wedge") {
    return {
      polygon: [
        a,
        { x: b.x + nrm.x * half, y: b.y + nrm.y * half },
        { x: b.x - nrm.x * half, y: b.y - nrm.y * half },
      ],
    };
  }
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const count = Math.max(3, Math.round(len / 4));
  return {
    hashes: Array.from({ length: count }, (_, k) => {
      const t = (k + 1) / count;
      const c = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      const w = Math.max(0.6, half * t);
      return {
        x1: c.x + nrm.x * w,
        y1: c.y + nrm.y * w,
        x2: c.x - nrm.x * w,
        y2: c.y - nrm.y * w,
      };
    }),
  };
}

export function bondStrokes(bond: BondLike, shapes: readonly BondLike[]): Segment[] {
  if (!isBond(bond)) return [];
  const [a, b] = ends(bond);
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  if (L < 1e-9) return [];
  const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
  const n = { x: -u.y, y: u.x };
  const la = atomLabel(shapes, a);
  const lb = atomLabel(shapes, b);
  const trimA = la ? labelTrim(la, a, u) : 0;
  const trimB = lb ? labelTrim(lb, b, { x: -u.x, y: -u.y }) : 0;
  const seg = (off: number, cutA: number, cutB: number): Segment => ({
    x1: a.x + n.x * off + u.x * cutA,
    y1: a.y + n.y * off + u.y * cutA,
    x2: b.x + n.x * off - u.x * cutB,
    y2: b.y + n.y * off - u.y * cutB,
  });
  const g = BOND_SPACING * L;
  if (bond.bond === 1) return [seg(0, trimA, trimB)];
  if (bond.bond === 3) return [seg(0, trimA, trimB), seg(g, trimA, trimB), seg(-g, trimA, trimB)];
  // Doble: ¿de qué lado quedan los vecinos?
  const side = (p: Pt) => Math.sign((p.x - a.x) * n.x + (p.y - a.y) * n.y);
  const na = neighbors(shapes, a, bond.id).map(side);
  const nb = neighbors(shapes, b, bond.id).map(side);
  const all = [...na, ...nb];
  const ring = na.length > 0 && nb.length > 0 && all.every((s) => s === all[0] && s !== 0);
  if (ring) {
    const cut = INNER_CUT * L;
    return [seg(0, trimA, trimB), seg(all[0] * g, Math.max(cut, trimA), Math.max(cut, trimB))];
  }
  return [seg(g / 2, trimA, trimB), seg(-g / 2, trimA, trimB)];
}

/**
 * Cadena de un arrastre (ADR-0114): los átomos de una cadena en zigzag que
 * sale de `from` hacia `to`. La dirección va de a 30°; cada enlace se
 * desvía ±30° de ella, así que avanza L·cos 30° por enlace, y tiene tantos
 * enlaces como quepan hasta el puntero (al menos uno). El primer zig va
 * del lado contrario a los enlaces que ya tiene el átomo.
 */
export function chainAtoms(shapes: readonly BondLike[], from: Pt, to: Pt): Pt[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dir = snapAngle(dx, dy);
  const step = BOND_LENGTH * Math.cos(rad(30));
  const along = dx * Math.cos(rad(dir)) + dy * Math.sin(rad(dir));
  const n = Math.max(1, Math.round(along / step));
  const near0 = neighbors(shapes, from);
  let sign = -1;
  if (near0.length) {
    // Del lado contrario al vecino (visto desde la dirección de la cadena).
    const nrm = { x: -Math.sin(rad(dir)), y: Math.cos(rad(dir)) };
    const side = near0.reduce((s, q) => s + (q.x - from.x) * nrm.x + (q.y - from.y) * nrm.y, 0);
    sign = side > 0 ? -1 : 1;
  }
  const pts: Pt[] = [from];
  for (let k = 0; k < n; k++) {
    const last = pts[pts.length - 1];
    const a = dir + (k % 2 === 0 ? sign : -sign) * 30;
    pts.push(bondEnd(last, a));
  }
  return pts;
}

/** Marca de un átomo (ADR-0114): su carga o un par de electrones. */
export type AtomMark = "charge" | "pair";

/** Lo que este módulo lee de una marca: un texto suelto con `mark`. */
const isMark = (s: BondLike & { mark?: AtomMark }): boolean =>
  s.kind === "rect" && (s.mark === "charge" || s.mark === "pair");

/** Distancia del centro de una marca a su átomo. */
const MARK_GAP = 11;

const center = (s: BondLike): Pt => ({ x: s.x! + s.width! / 2, y: s.y! + s.height! / 2 });

/** Las marcas del átomo `p`: las que están a su alrededor. */
export function marksOf<T extends BondLike & { mark?: AtomMark }>(
  shapes: readonly T[],
  p: Pt,
): T[] {
  return shapes.filter((s) => {
    if (!isMark(s)) return false;
    const c = center(s);
    return Math.hypot(c.x - p.x, c.y - p.y) <= MARK_GAP + 4;
  });
}

/**
 * Dónde va una marca nueva del átomo `p`: la carga, arriba a la derecha
 * (como en los libros); un par, en el hueco más grande entre sus enlaces,
 * su símbolo y las marcas que ya tiene, de a 90° (arriba, abajo, a un
 * lado). Devuelve el centro de la marca y si el par va vertical (a un lado).
 */
export function markSpot(
  shapes: readonly (BondLike & { mark?: AtomMark })[],
  p: Pt,
  mark: AtomMark,
): { at: Pt; vertical: boolean } {
  const label = atomLabel(shapes, p);
  // Lejos de la letra: la caja del símbolo a la derecha del átomo.
  const right = label ? Math.max(MARK_GAP, label.x! + label.width! - p.x + 3) : MARK_GAP;
  const taken = [
    ...neighbors(shapes, p).map((q) => deg(Math.atan2(q.y - p.y, q.x - p.x))),
    ...marksOf(shapes, p).map((s) => {
      const c = center(s);
      return deg(Math.atan2(c.y - p.y, c.x - p.x));
    }),
  ];
  const score = (a: number) =>
    taken.length ? Math.min(...taken.map((t) => Math.abs(((a - t + 540) % 360) - 180))) : 180;
  const pick = (options: number[]) =>
    options.reduce((b, a) => (score(a) > score(b) + 1e-9 ? a : b));
  if (mark === "charge") {
    // En una esquina: arriba a la derecha si está libre (como en los
    // libros); si no, la esquina más lejos de sus enlaces.
    const corner = score(315) >= 60 ? 315 : pick([315, 225, 45, 135]);
    const dx = corner === 315 || corner === 45 ? Math.min(right, 24) * 0.8 : -MARK_GAP * 0.8;
    const dy = corner === 315 || corner === 225 ? -MARK_GAP * 0.8 : MARK_GAP * 0.8;
    return { at: { x: round3(p.x + dx), y: round3(p.y + dy) }, vertical: false };
  }
  // Arriba, abajo, izquierda, derecha: el que más lejos queda de lo tomado.
  const best = pick([270, 90, 180, 0]);
  const dist = best === 0 ? right : MARK_GAP;
  return {
    at: {
      x: round3(p.x + dist * Math.cos(rad(best))),
      y: round3(p.y + dist * Math.sin(rad(best))),
    },
    vertical: best === 0 || best === 180,
  };
}

/** Un extremo de una flecha de mecanismo (ADR-0114): la mitad de un
    enlace, un átomo (un extremo de un enlace) o una marca (un par). */
export type MechEnd = { bond: string; end?: 1 | 2 } | { mark: string };

/** El punto de un extremo de flecha, o null si su forma ya no está. */
export function mechPoint(shapes: readonly BondLike[], end: MechEnd): Pt | null {
  if ("mark" in end) {
    const s = shapes.find((x) => x.id === end.mark && x.kind === "rect");
    return s ? center(s) : null;
  }
  const b = shapes.find((x) => x.id === end.bond);
  if (!b || !isBond(b)) return null;
  if (end.end === 1) return { x: b.x1, y: b.y1 };
  if (end.end === 2) return { x: b.x2, y: b.y2 };
  return { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 };
}

/** Recorte de la punta de una flecha en un átomo, para no tocar su letra. */
const MECH_HEAD_GAP = 7;

/**
 * Los puntos de una flecha de mecanismo entre sus dos extremos: la cola en
 * el enlace o el par, la punta un poco antes del átomo (o en la mitad del
 * enlace que forma). Curva hacia el lado de afuera de la molécula.
 */
export function mechGeometry(
  shapes: readonly BondLike[],
  from: MechEnd,
  to: MechEnd,
  bend?: number,
): { x1: number; y1: number; x2: number; y2: number; bend: number } | null {
  const a = mechPoint(shapes, from);
  const b0 = mechPoint(shapes, to);
  if (!a || !b0) return null;
  const L = Math.hypot(b0.x - a.x, b0.y - a.y);
  if (L < 1e-6) return null;
  const gap = "bond" in to && to.end ? Math.min(MECH_HEAD_GAP, L / 3) : 0;
  const b = { x: b0.x - ((b0.x - a.x) / L) * gap, y: b0.y - ((b0.y - a.y) / L) * gap };
  let out = bend;
  if (out === undefined) {
    // Hacia afuera: del lado más lejano al centro de los átomos.
    const all = atoms(shapes);
    const c = all.length
      ? {
          x: all.reduce((s, q) => s + q.x, 0) / all.length,
          y: all.reduce((s, q) => s + q.y, 0) / all.length,
        }
      : a;
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    // La normal de `curveNormal` (diagramCurves.ts): hacia ahí es `bend` > 0.
    const nrm = { x: (b.y - a.y) / L, y: -(b.x - a.x) / L };
    const side = (m.x - c.x) * nrm.x + (m.y - c.y) * nrm.y;
    out = (side >= 0 ? 1 : -1) * Math.max(10, 0.4 * L);
  }
  return {
    x1: round3(a.x),
    y1: round3(a.y),
    x2: round3(b.x),
    y2: round3(b.y),
    bend: round3(out),
  };
}
