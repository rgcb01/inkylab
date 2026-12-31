import { Fragment, type Mark, type MarkType, type Node as PMNode } from "@tiptap/pm/model";
import { blockChangeOf, canMarkBlock, withBlockChange, type BlockChangeKind } from "./blockChanges";

/**
 * Comparar dos versiones (ADR-0085): el documento abierto es el original;
 * la otra versión, la revisada. El resultado es el original con las
 * diferencias como cambios marcados (ADR-0031): lo que la otra versión
 * agrega, insertado; lo que quita, borrado. Aceptarlos todos deja la otra
 * versión; rechazarlos todos, la de antes.
 *
 * Texto palabra por palabra; los bloques (párrafos, títulos, listas,
 * tablas, cajas) se emparejan primero. Una ecuación en bloque, una imagen,
 * un diagrama o un bloque de código no admiten marca de texto: llevan un
 * cambio de bloque (ADR-0091, blockChanges.ts). Lo que no admite ninguno
 * de los dos, si cambió, se toma de la otra versión y se cuenta en
 * `untracked`.
 */

export interface CompareResult {
  content: Fragment;
  /** Tramos marcados (insertados o borrados). */
  changes: number;
  /** Bloques sin marca posible que se tomaron de la otra versión. */
  untracked: number;
}

/** Diferencia de Myers entre dos listas de claves: pares (i, j) iguales,
    en orden. O((N+M)·D). */
export function matchKeys(a: string[], b: string[]): [number, number][] {
  const n = a.length;
  const m = b.length;
  // Prefijo y sufijo iguales, sin buscar.
  let start = 0;
  while (start < n && start < m && a[start] === b[start]) start++;
  let endA = n;
  let endB = m;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const pairs: [number, number][] = [];
  for (let i = 0; i < start; i++) pairs.push([i, i]);
  const A = a.slice(start, endA);
  const B = b.slice(start, endB);
  const N = A.length;
  const M = B.length;
  const max = N + M;
  const v = new Map<number, number>([[1, 0]]);
  const trace: Map<number, number>[] = [];
  let found = N === 0 && M === 0;
  for (let d = 0; d <= max && !found; d++) {
    trace.push(new Map(v));
    for (let k = -d; k <= d; k += 2) {
      let x =
        k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1))
          ? (v.get(k + 1) ?? 0)
          : (v.get(k - 1) ?? 0) + 1;
      let y = x - k;
      while (x < N && y < M && A[x] === B[y]) {
        x++;
        y++;
      }
      v.set(k, x);
      if (x >= N && y >= M) {
        found = true;
        break;
      }
    }
  }
  // Recorrido hacia atrás para sacar las diagonales (los iguales).
  const middle: [number, number][] = [];
  let x = N;
  let y = M;
  for (let d = trace.length - 1; d >= 0 && (x > 0 || y > 0); d--) {
    const vd = trace[d];
    const k = x - y;
    const prevK =
      k === -d || (k !== d && (vd.get(k - 1) ?? -1) < (vd.get(k + 1) ?? -1)) ? k + 1 : k - 1;
    const prevX = vd.get(prevK) ?? 0;
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      middle.push([x - 1 + start, y - 1 + start]);
      x--;
      y--;
    }
    if (d > 0) {
      x = prevX;
      y = prevY;
    }
  }
  pairs.push(...middle.reverse());
  for (let i = 0; i < n - endA; i++) pairs.push([endA + i, endB + i]);
  return pairs;
}

interface Ctx {
  insertion: MarkType;
  deletion: MarkType;
  author: string;
  date: string;
  changes: number;
  untracked: number;
  newId: () => string;
}

const blockKey = (node: PMNode) => JSON.stringify(node.toJSON());

/** El bloque con un cambio de bloque (ADR-0091). */
function markBlock(ctx: Ctx, node: PMNode, kind: BlockChangeKind, before?: PMNode, id?: string) {
  if (!id) ctx.changes++;
  return withBlockChange(node, {
    kind,
    id: id ?? ctx.newId(),
    author: ctx.author,
    date: ctx.date,
    ...(before ? { before: withBlockChange(before, null).toJSON() } : {}),
  });
}

/** Lo que no son las marcas de cambio. */
function plainMarks(marks: readonly Mark[]): readonly Mark[] {
  return marks.filter((mk) => !["insertion", "deletion", "formatChange"].includes(mk.type.name));
}

/** Un tramo de texto o un nodo en línea, para comparar palabra por palabra. */
interface Token {
  key: string;
  node: PMNode;
}

function tokensOf(block: PMNode): Token[] {
  const out: Token[] = [];
  block.forEach((child) => {
    if (child.isText) {
      const marks = JSON.stringify(plainMarks(child.marks).map((mk) => mk.toJSON()));
      for (const piece of child.text!.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [])
        out.push({ key: `t${marks}${piece}`, node: child.type.schema.text(piece, child.marks) });
    } else out.push({ key: `n${blockKey(child)}`, node: child });
  });
  return out;
}

function mark(ctx: Ctx, type: MarkType, id: string): Mark {
  return type.create({ id, author: ctx.author, date: ctx.date });
}

/** Todo el texto de `node` con la marca; lo que no la admite, aparte. */
function markAll(ctx: Ctx, node: PMNode, kind: "insertion" | "deletion"): PMNode | null {
  const id = ctx.newId();
  ctx.changes++;
  const type = kind === "insertion" ? ctx.insertion : ctx.deletion;
  const walk = (n: PMNode): PMNode | null => {
    if (n.isInline) return n.mark(mark(ctx, type, id).addToSet(n.marks));
    if (n.isAtom || (n.isTextblock && !n.type.allowsMarkType(type))) {
      // Cambio de bloque (ADR-0091), con el mismo id que el resto.
      if (canMarkBlock(n) && !blockChangeOf(n)) return markBlock(ctx, n, kind, undefined, id);
      // Sin marca posible: si se agrega, entra; si se quita, sale.
      ctx.untracked++;
      return kind === "insertion" ? n : null;
    }
    const kids: PMNode[] = [];
    n.forEach((c) => {
      const w = walk(c);
      if (w) kids.push(w);
    });
    return n.copy(Fragment.fromArray(kids));
  };
  return walk(node);
}

/** Un párrafo (o título) contra su versión: palabra por palabra. */
function diffInline(ctx: Ctx, a: PMNode, b: PMNode): PMNode {
  if (!b.type.allowsMarkType(ctx.insertion) || !a.type.allowsMarkType(ctx.deletion)) {
    if (canMarkBlock(b)) return markBlock(ctx, b, "replace", a);
    ctx.untracked++;
    return b;
  }
  const ta = tokensOf(a);
  const tb = tokensOf(b);
  const pairs = matchKeys(
    ta.map((t) => t.key),
    tb.map((t) => t.key),
  );
  const out: PMNode[] = [];
  let i = 0;
  let j = 0;
  const flush = (toI: number, toJ: number) => {
    if (i < toI) {
      const id = ctx.newId();
      ctx.changes++;
      for (; i < toI; i++)
        out.push(ta[i].node.mark(mark(ctx, ctx.deletion, id).addToSet(ta[i].node.marks)));
    }
    if (j < toJ) {
      const id = ctx.newId();
      ctx.changes++;
      for (; j < toJ; j++)
        out.push(tb[j].node.mark(mark(ctx, ctx.insertion, id).addToSet(tb[j].node.marks)));
    }
  };
  for (const [pi, pj] of pairs) {
    flush(pi, pj);
    out.push(ta[pi].node);
    i = pi + 1;
    j = pj + 1;
  }
  flush(ta.length, tb.length);
  return b.type.create(b.attrs, Fragment.fromArray(out), b.marks);
}

/** Dos bloques del mismo tipo en el mismo lugar. */
function diffBlock(ctx: Ctx, a: PMNode, b: PMNode): PMNode {
  if (a.eq(b)) return a;
  if (a.isTextblock) return diffInline(ctx, a, b);
  if (a.isAtom || a.isLeaf) {
    if (canMarkBlock(b)) return markBlock(ctx, b, "replace", a);
    ctx.untracked++;
    return b;
  }
  return b.type.create(b.attrs, diffChildren(ctx, a.content, b.content), b.marks);
}

/** Dos listas de bloques: iguales, emparejados por tipo, quitados y agregados. */
function diffChildren(ctx: Ctx, a: Fragment, b: Fragment): Fragment {
  const as: PMNode[] = [];
  const bs: PMNode[] = [];
  a.forEach((n) => as.push(n));
  b.forEach((n) => bs.push(n));
  const pairs = matchKeys(as.map(blockKey), bs.map(blockKey));
  const out: PMNode[] = [];
  let i = 0;
  let j = 0;
  const gap = (toI: number, toJ: number) => {
    const ga = as.slice(i, toI);
    const gb = bs.slice(j, toJ);
    // En el hueco, los del mismo tipo y en el mismo orden se comparan por
    // dentro; los demás se quitan o se agregan enteros.
    const typed = matchKeys(
      ga.map((n) => n.type.name),
      gb.map((n) => n.type.name),
    );
    let x = 0;
    let y = 0;
    const rest = (toX: number, toY: number) => {
      for (; x < toX; x++) {
        const d = markAll(ctx, ga[x], "deletion");
        if (d) out.push(d);
      }
      for (; y < toY; y++) {
        const ins = markAll(ctx, gb[y], "insertion");
        if (ins) out.push(ins);
      }
    };
    for (const [px, py] of typed) {
      rest(px, py);
      out.push(diffBlock(ctx, ga[px], gb[py]));
      x = px + 1;
      y = py + 1;
    }
    rest(ga.length, gb.length);
    i = toI;
    j = toJ;
  };
  for (const [pi, pj] of pairs) {
    gap(pi, pj);
    out.push(as[pi]);
    i = pi + 1;
    j = pj + 1;
  }
  gap(as.length, bs.length);
  return Fragment.fromArray(out);
}

export function compareDocs(
  original: PMNode,
  revised: PMNode,
  options: { author: string; date: string; newId: () => string },
): CompareResult {
  const { insertion, deletion } = original.type.schema.marks;
  const ctx: Ctx = { insertion, deletion, ...options, changes: 0, untracked: 0 };
  const content = diffChildren(ctx, original.content, revised.content);
  return { content, changes: ctx.changes, untracked: ctx.untracked };
}
