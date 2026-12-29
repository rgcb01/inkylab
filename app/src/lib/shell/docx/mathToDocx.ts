import {
  MathFraction,
  MathRadical,
  MathRoundBrackets,
  MathRun,
  MathSubScript,
  MathSubSuperScript,
  MathSum,
  MathIntegral,
  MathSuperScript,
  XmlComponent,
  createMathBase,
  type MathComponent,
} from "docx";
import { MathAccent, type MathAccentName } from "docx/math";

/**
 * Ecuación de LaTeX a ecuación de Word (OMML) para `.docx` (ADR-0028).
 *
 * MathLive pasa el LaTeX a MathML (`convertLatexToMathMl`, el mismo
 * análisis que dibuja la fórmula en la hoja) y aquí cada elemento de
 * MathML se vuelve el de Word: fracción, raíz, sub/superíndice, suma,
 * integral, paréntesis. Así la ecuación llega editable en Word, no como
 * imagen ni como texto LaTeX. Lo que Word no tiene igual (matrices,
 * acentos) se escribe en línea, con sus símbolos.
 */
export function mathMlToDocx(mathml: string): MathComponent[] {
  const doc = new DOMParser().parseFromString(
    `<math xmlns="http://www.w3.org/1998/Math/MathML">${namedEntitiesToChars(mathml)}</math>`,
    "application/xml",
  );
  if (doc.querySelector("parsererror")) return [new MathRun(textOf(doc.documentElement))];
  return convertChildren(doc.documentElement);
}

/**
 * MathLive escribe entidades de HTML con nombre (`&nbsp;` para `\ `) que
 * el analizador de XML no conoce: la ecuación entera fallaba y llegaba a
 * Word como texto del error. Se pasan a su carácter (las cinco de XML se
 * quedan como están).
 */
function namedEntitiesToChars(mathml: string): string {
  const decoder = document.createElement("textarea");
  return mathml.replace(/&([A-Za-z][A-Za-z0-9]*);/g, (whole, name: string) => {
    if (["amp", "lt", "gt", "quot", "apos"].includes(name)) return whole;
    decoder.innerHTML = whole;
    const ch = decoder.value;
    return ch === whole ? "" : `&#${ch.codePointAt(0)};`;
  });
}

/** Texto de un elemento, sin los caracteres invisibles de MathML
    (producto, aplicación de función): Word los entiende solo. */
const textOf = (el: Element) =>
  (el.textContent ?? "")
    .replace(/[\u2061-\u2064]/g, "")
    .replace(/\s+/g, " ")
    .trim();

function convertChildren(el: Element): MathComponent[] {
  const out: MathComponent[] = [];
  const kids = Array.from(el.children);
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    const name = k.localName;
    // ∑ / ∫ con límites: el operador es la base de munderover/msubsup y el
    // cuerpo es lo que sigue.
    const op = largeOperator(k);
    if (op) {
      const rest = kids.slice(i + 1).flatMap((x) => convert(x));
      out.push(op(rest));
      break;
    }
    if (name === "mo" && /^[([{]$/.test(textOf(k))) {
      // Paréntesis que MathLive deja sueltos: se agrupan hasta su pareja.
      const close = matching(kids, i);
      if (close > i && textOf(k) === "(") {
        out.push(
          new MathRoundBrackets({
            children: kids.slice(i + 1, close).flatMap((x) => convert(x)),
          }),
        );
        i = close;
        continue;
      }
    }
    out.push(...convert(k));
  }
  return out;
}

function matching(kids: Element[], open: number): number {
  const o = textOf(kids[open]);
  const c = { "(": ")", "[": "]", "{": "}" }[o];
  let depth = 0;
  for (let j = open; j < kids.length; j++) {
    if (kids[j].localName !== "mo") continue;
    const t = textOf(kids[j]);
    if (t === o) depth++;
    else if (t === c && --depth === 0) return j;
  }
  return -1;
}

function largeOperator(el: Element): ((body: MathComponent[]) => MathComponent) | null {
  const name = el.localName;
  if (!["munderover", "msubsup", "munder", "msub", "mover", "msup", "mo"].includes(name))
    return null;
  const base = name === "mo" ? el : el.children[0];
  const sym = base ? textOf(base) : "";
  const isSum = sym === "∑";
  const isInt = sym === "∫";
  if (!isSum && !isInt) return null;
  const parts = Array.from(el.children);
  let lower: MathComponent[] | undefined;
  let upper: MathComponent[] | undefined;
  if (name === "munderover" || name === "msubsup") {
    lower = convert(parts[1]);
    upper = convert(parts[2]);
  } else if (name === "munder" || name === "msub") lower = convert(parts[1]);
  else if (name === "mover" || name === "msup") upper = convert(parts[1]);
  return (children) =>
    isSum
      ? new MathSum({ children, subScript: lower, superScript: upper })
      : new MathIntegral({ children, subScript: lower, superScript: upper });
}

/** El carácter del acento en MathML → el acento de Word. */
const ACCENTS: Record<string, MathAccentName> = {
  "˙": "dot",
  "\u0307": "dot",
  ".": "dot",
  "¨": "doubleDot",
  "\u0308": "doubleDot",
  "^": "hat",
  ˆ: "hat",
  "\u0302": "hat",
  "~": "tilde",
  "˜": "tilde",
  "\u0303": "tilde",
  "¯": "bar",
  "‾": "bar",
  "\u0304": "bar",
  "\u0305": "bar",
  "→": "rightArrow",
  "\u20d7": "rightArrow",
  ˇ: "check",
};

function convert(el: Element | undefined): MathComponent[] {
  if (!el) return [];
  const kids = Array.from(el.children);
  switch (el.localName) {
    case "mi":
    case "mn":
    case "mo":
    case "mtext":
    case "ms": {
      const t = textOf(el);
      return t ? [new MathRun(t)] : [];
    }
    case "mspace":
      return [new MathRun(" ")];
    case "mfrac":
      return [new MathFraction({ numerator: convert(kids[0]), denominator: convert(kids[1]) })];
    case "msqrt":
      return [new MathRadical({ children: convertChildren(el) })];
    case "mroot":
      return [new MathRadical({ children: convert(kids[0]), degree: convert(kids[1]) })];
    case "mover": {
      // Acento (ẋ, ẍ, x̂, x̄, x⃗): el de Word, no un superíndice.
      const accent = ACCENTS[textOf(kids[1] ?? el)];
      if (accent && kids[1]?.localName === "mo")
        return [new MathAccent({ accent, children: convert(kids[0]) }) as unknown as MathComponent];
      return [new MathSuperScript({ children: convert(kids[0]), superScript: convert(kids[1]) })];
    }
    case "msup":
      return [new MathSuperScript({ children: convert(kids[0]), superScript: convert(kids[1]) })];
    case "msub":
    case "munder":
      return [new MathSubScript({ children: convert(kids[0]), subScript: convert(kids[1]) })];
    case "msubsup":
    case "munderover":
      return [
        new MathSubSuperScript({
          children: convert(kids[0]),
          subScript: convert(kids[1]),
          superScript: convert(kids[2]),
        }),
      ];
    case "mfenced":
      return [new MathRoundBrackets({ children: convertChildren(el) })];
    case "annotation":
    case "annotation-xml":
      return [];
    case "semantics":
      return convert(kids[0]);
    case "mtable": {
      // Ecuación alineada (ADR-0056, `aligned`: columnas derecha/izquierda):
      // arreglo de ecuaciones de Word, cada renglón con «&» como punto de
      // alineación, igual que en LaTeX.
      if (/^right left\b/.test(el.getAttribute("columnalign") ?? ""))
        return [
          new MathEquationArray(
            kids.map((row) =>
              Array.from(row.children).flatMap((cell, j) => [
                ...(j > 0 ? [new MathRun("&")] : []),
                ...convertChildren(cell),
              ]),
            ),
          ),
        ];
      // Sin matriz en la librería: renglones separados por «;», como la
      // forma lineal de Word.
      const rows = kids.map((row) =>
        Array.from(row.children)
          .map((cell) => textOf(cell))
          .join(" "),
      );
      return [new MathRun(`[${rows.join("; ")}]`)];
    }
    default:
      return convertChildren(el);
  }
}

/** `m:eqArr` de OMML: un `m:e` por renglón (la librería no trae la clase). */
class MathEquationArray extends XmlComponent {
  constructor(rows: MathComponent[][]) {
    super("m:eqArr");
    for (const children of rows) this.root.push(createMathBase({ children }));
  }
}
