/**
 * Ecuaciones alineadas (ADR-0056): una ecuación en bloque de varios
 * renglones alineados en el «=», escrita como el entorno `aligned` de
 * amsmath (`\begin{aligned} a &= b \\ &= c \end{aligned}`). MathLive lo
 * dibuja y lo edita (Ctrl+; agrega un renglón); LaTeX lo compila tal cual
 * dentro de `equation` y Word lo recibe como arreglo de ecuaciones
 * (`m:eqArr`). Una sola numeración para todo el bloque.
 */

const BEGIN = "\\begin{aligned}";
const END = "\\end{aligned}";

export const isAligned = (latex: string): boolean => {
  const t = latex.trim();
  return t.startsWith(BEGIN) && t.endsWith(END);
};

/** Renglones del bloque (sin el entorno). */
export function alignedRows(latex: string): string[] {
  if (!isAligned(latex)) return [latex];
  const body = latex.trim().slice(BEGIN.length, -END.length);
  const rows: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "\\" && body[i + 1] === "\\" && depth === 0) {
      rows.push(body.slice(start, i));
      start = i + 2;
      i++;
    } else if (c === "\\") i++;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
  }
  rows.push(body.slice(start));
  return rows.map((r) => r.trim());
}

/** El primer «=» fuera de llaves, para poner ahí el punto de alineación. */
function alignAtEquals(row: string): string {
  if (row.includes("&")) return row;
  let depth = 0;
  for (let i = 0; i < row.length; i++) {
    const c = row[i];
    if (c === "\\") i++;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === "=" && depth === 0) return `${row.slice(0, i).trim()} &${row.slice(i)}`;
  }
  return row;
}

export const joinAligned = (rows: string[]): string =>
  `${BEGIN}${rows.map((r) => r.trim()).join(" \\\\ ")}${END}`;

/**
 * Ecuación de un renglón → alineada con un renglón más. El «=» del primero
 * es el punto de alineación; el nuevo empieza con «&=» y un hueco.
 */
export function withNewRow(latex: string): string {
  const rows = isAligned(latex) ? alignedRows(latex) : [alignAtEquals(latex.trim())];
  const first = rows[0] ?? "";
  const next = first.includes("&") ? "&= \\placeholder{}" : "\\placeholder{}";
  return joinAligned([...rows, next]);
}

/** De vuelta a un renglón: los renglones seguidos, sin puntos de alineación. */
export function flattenAligned(latex: string): string {
  if (!isAligned(latex)) return latex;
  return alignedRows(latex)
    .map((r) => r.replace(/(^|[^\\])&/g, "$1").trim())
    .filter(Boolean)
    .join(" \\quad ");
}

/** Plantilla para insertar una ecuación alineada nueva. */
export const ALIGNED_TEMPLATE = joinAligned([
  "\\placeholder{} &= \\placeholder{}",
  "&= \\placeholder{}",
]);
