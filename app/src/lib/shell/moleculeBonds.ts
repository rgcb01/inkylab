/**
 * Dibujar moléculas enlace por enlace (ADR-0112), como ChemDraw: solo la
 * geometría del trazo, sin química calculada (ADR-0016).
 *
 * Un enlace es una línea del diagrama con `bond` (1, 2 o 3). Los átomos
 * no se guardan: son los extremos de los enlaces; dos enlaces que
 * comparten un extremo comparten el átomo. El símbolo de un átomo (O, N,
 * OH) es un texto suelto centrado en él; los enlaces se recortan para no
 * tacharlo.
 *
 * Todo en unidades del lienzo, con y hacia abajo.
 */

/** Largo de un enlace: el lado de los anillos de la biblioteca (ADR-0110). */
export const BOND_LENGTH = 30;
/** Separación de las rayas de un doble o triple enlace: 18 % del largo (ACS). */
const BOND_SPACING = 0.18;
/** Recorte de la raya de adentro de un doble enlace de anillo: 15 % (ACS). */
const INNER_CUT = 0.15;
/** Cuánto se acorta un enlace en un átomo con símbolo. */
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
};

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

/** El símbolo del átomo `p`: un texto suelto con texto, centrado en él. */
export function atomLabel(shapes: readonly BondLike[], p: Pt): BondLike | null {
  return (
    shapes.find(
      (s) =>
        s.kind === "rect" &&
        s.figure === "text" &&
        !!s.text?.trim() &&
        near({ x: s.x! + s.width! / 2, y: s.y! + s.height! / 2 }, p, 3),
    ) ?? null
  );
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
export function bondStrokes(bond: BondLike, shapes: readonly BondLike[]): Segment[] {
  if (!isBond(bond)) return [];
  const [a, b] = ends(bond);
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  if (L < 1e-9) return [];
  const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
  const n = { x: -u.y, y: u.x };
  const trimA = atomLabel(shapes, a) ? LABEL_GAP : 0;
  const trimB = atomLabel(shapes, b) ? LABEL_GAP : 0;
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
