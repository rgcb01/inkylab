/**
 * Ecuación de Word (OMML) a LaTeX, para importar `.docx` (ADR-0028).
 *
 * Mammoth no lee las ecuaciones de Word: sin esto se perderían. Antes de
 * convertir, cada `m:oMath` del documento se pasa a LaTeX y en su lugar
 * queda una marca de texto que luego se vuelve la ecuación del editor
 * (MathLive). Cubre lo que se usa en un libro de ingeniería: fracción,
 * raíz, sub/superíndice, suma/integral con límites, paréntesis, acentos,
 * funciones, límites y matrices; lo demás deja su texto.
 */

const M_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math";
const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

/** Marca de una ecuación en el texto que lee Mammoth. */
export const mathToken = (n: number) => `⟦EQ${n}⟧`;
export const MATH_TOKEN = /⟦EQ(\d+)⟧/g;

/**
 * Cambia cada ecuación del `document.xml` por su marca y devuelve el XML
 * y el LaTeX de cada una, en orden.
 */
export function extractEquations(xml: string): { xml: string; equations: string[] } {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return { xml, equations: [] };
  const equations: string[] = [];
  // Primero los párrafos de ecuación (oMathPara), luego las sueltas.
  const targets = [
    ...Array.from(doc.getElementsByTagNameNS(M_NS, "oMathPara")),
    ...Array.from(doc.getElementsByTagNameNS(M_NS, "oMath")).filter(
      (el) => !el.closest("oMathPara") && el.parentElement?.localName !== "oMathPara",
    ),
  ];
  for (const el of targets) {
    const maths =
      el.localName === "oMathPara" ? Array.from(el.getElementsByTagNameNS(M_NS, "oMath")) : [el];
    const latex = maths.map((mth) => toLatex(mth).trim()).join(" \\\\ ");
    const n = equations.push(latex) - 1;
    const run = doc.createElementNS(W_NS, "w:r");
    const t = doc.createElementNS(W_NS, "w:t");
    t.textContent = mathToken(n);
    run.appendChild(t);
    el.replaceWith(run);
  }
  return { xml: new XMLSerializer().serializeToString(doc), equations };
}

const child = (el: Element, name: string) =>
  Array.from(el.children).find((c) => c.localName === name);
const prop = (el: Element, pr: string, name: string) => {
  const p = child(el, pr);
  const c = p && child(p, name);
  return c?.getAttributeNS(M_NS, "val") ?? c?.getAttribute("m:val") ?? null;
};
const sub = (el: Element, name: string) => {
  const c = child(el, name);
  return c ? kids(c) : "";
};
const kids = (el: Element) =>
  Array.from(el.children)
    .map((c) => toLatex(c))
    .join("");
const group = (s: string) => `{${s}}`;
/** Base o índice: sin llaves si es un solo símbolo (`V^2`, no `{V}^{2}`). */
const atom = (s: string) => (/^(\\[a-zA-Z]+|[^\\{}\s])$/u.test(s.trim()) ? s.trim() : group(s));

const NARY: Record<string, string> = {
  "∑": "\\sum",
  "∏": "\\prod",
  "∫": "\\int",
  "∬": "\\iint",
  "∭": "\\iiint",
  "∮": "\\oint",
  "⋃": "\\bigcup",
  "⋂": "\\bigcap",
};
const ACCENT: Record<string, string> = {
  "\u0307": "\\dot",
  "˙": "\\dot",
  "\u0308": "\\ddot",
  "¨": "\\ddot",
  "\u0302": "\\hat",
  "^": "\\hat",
  "\u0303": "\\tilde",
  "~": "\\tilde",
  "\u0304": "\\bar",
  "\u0305": "\\bar",
  "¯": "\\bar",
  "\u20d7": "\\vec",
  "→": "\\vec",
  "\u030c": "\\check",
};
const FUNCTIONS = new Set([
  "sin",
  "cos",
  "tan",
  "cot",
  "sec",
  "csc",
  "sinh",
  "cosh",
  "tanh",
  "arcsin",
  "arccos",
  "arctan",
  "log",
  "ln",
  "exp",
  "lim",
  "max",
  "min",
  "det",
]);
const BRACKET: Record<string, string> = {
  "(": "(",
  ")": ")",
  "[": "[",
  "]": "]",
  "{": "\\{",
  "}": "\\}",
  "|": "|",
  "‖": "\\|",
  "⟨": "\\langle",
  "⟩": "\\rangle",
  "": ".",
};

/** Texto de un `m:t` como LaTeX (los caracteres especiales, escapados). */
function text(s: string): string {
  return s.replace(/[\\{}#%&_^$]/g, (c) => (c === "\\" ? "\\backslash " : `\\${c}`));
}

function toLatex(el: Element): string {
  switch (el.localName) {
    case "r": {
      const t = Array.from(el.children)
        .filter((c) => c.localName === "t")
        .map((c) => c.textContent ?? "")
        .join("");
      return FUNCTIONS.has(t) ? `\\${t} ` : text(t);
    }
    case "f":
      return `\\frac${group(sub(el, "num"))}${group(sub(el, "den"))}`;
    case "rad": {
      const deg = sub(el, "deg");
      return deg ? `\\sqrt[${deg}]${group(sub(el, "e"))}` : `\\sqrt${group(sub(el, "e"))}`;
    }
    case "sSup":
      return `${atom(sub(el, "e"))}^${atom(sub(el, "sup"))}`;
    case "sSub":
      return `${atom(sub(el, "e"))}_${atom(sub(el, "sub"))}`;
    case "sSubSup":
      return `${atom(sub(el, "e"))}_${atom(sub(el, "sub"))}^${atom(sub(el, "sup"))}`;
    case "sPre":
      return `{}_${group(sub(el, "sub"))}^${group(sub(el, "sup"))}${group(sub(el, "e"))}`;
    case "nary": {
      const chr = prop(el, "naryPr", "chr") ?? "∫";
      const lo = sub(el, "sub");
      const hi = sub(el, "sup");
      return (
        (NARY[chr] ?? text(chr)) +
        (lo ? `_${group(lo)}` : "") +
        (hi ? `^${group(hi)}` : "") +
        " " +
        sub(el, "e")
      );
    }
    case "d": {
      const beg = prop(el, "dPr", "begChr") ?? "(";
      const end = prop(el, "dPr", "endChr") ?? ")";
      const sep = prop(el, "dPr", "sepChr") ?? ",";
      const parts = Array.from(el.children)
        .filter((c) => c.localName === "e")
        .map((c) => kids(c));
      return `\\left${BRACKET[beg] ?? "("}${parts.join(text(sep))}\\right${BRACKET[end] ?? ")"}`;
    }
    case "acc": {
      const chr = prop(el, "accPr", "chr") ?? "\u0302";
      return `${ACCENT[chr] ?? "\\hat"}${group(sub(el, "e"))}`;
    }
    case "bar":
      return `\\overline${group(sub(el, "e"))}`;
    case "groupChr":
      return `\\underbrace${group(sub(el, "e"))}`;
    case "func": {
      const name = sub(el, "fName").trim();
      return `${name.startsWith("\\") ? name : `\\operatorname{${name}}`} ${sub(el, "e")}`;
    }
    case "limLow": {
      const base = sub(el, "e").trim();
      return base === "\\lim"
        ? `\\lim_${group(sub(el, "lim"))}`
        : `\\underset${group(sub(el, "lim"))}${group(base)}`;
    }
    case "limUpp":
      return `\\overset${group(sub(el, "lim"))}${group(sub(el, "e"))}`;
    case "m": {
      const rows = Array.from(el.children)
        .filter((c) => c.localName === "mr")
        .map((r) =>
          Array.from(r.children)
            .filter((c) => c.localName === "e")
            .map((c) => kids(c))
            .join(" & "),
        );
      return `\\begin{matrix}${rows.join(" \\\\ ")}\\end{matrix}`;
    }
    case "eqArr":
      return Array.from(el.children)
        .filter((c) => c.localName === "e")
        .map((c) => kids(c))
        .join(" \\\\ ");
    case "box":
    case "borderBox":
    case "phant":
      return sub(el, "e");
    // Propiedades (formato), sin contenido.
    case "rPr":
    case "ctrlPr":
    case "fPr":
    case "radPr":
    case "sSupPr":
    case "sSubPr":
    case "sSubSupPr":
    case "naryPr":
    case "dPr":
    case "accPr":
    case "barPr":
    case "funcPr":
    case "limLowPr":
    case "limUppPr":
    case "mPr":
    case "eqArrPr":
    case "oMathParaPr":
      return "";
    default:
      return kids(el);
  }
}
