import { convertLatexToMathMl } from "mathlive";

/**
 * Fórmulas en las etiquetas de los diagramas (ADR-0033): lo que va entre
 * `$…$` es LaTeX. MathLive lo pasa a MathML (el mismo análisis que las
 * ecuaciones del documento) y el navegador lo dibuja.
 *
 * El texto es del usuario: el MathML se lee como XML y se copia elemento
 * por elemento, solo los de MathML de esta lista y solo atributos de
 * presentación. Nunca `innerHTML`, nunca un enlace ni un script.
 */

const MATHML_NS = "http://www.w3.org/1998/Math/MathML";

const ELEMENTS = new Set([
  "math",
  "mrow",
  "mi",
  "mn",
  "mo",
  "mtext",
  "mspace",
  "msup",
  "msub",
  "msubsup",
  "mfrac",
  "msqrt",
  "mroot",
  "mover",
  "munder",
  "munderover",
  "mstyle",
  "mpadded",
  "mphantom",
  "mtable",
  "mtr",
  "mtd",
  "menclose",
  "semantics",
]);

const ATTRIBUTES = new Set([
  "mathvariant",
  "stretchy",
  "fence",
  "separator",
  "accent",
  "accentunder",
  "linethickness",
  "displaystyle",
  "scriptlevel",
  "lspace",
  "rspace",
  "form",
  "largeop",
  "movablelimits",
  "symmetric",
  "width",
  "height",
  "depth",
  "columnalign",
  "notation",
]);

/** Partes de una etiqueta: texto con notación simple y fórmulas `$…$`. */
export function splitMath(text: string): { math: boolean; text: string }[] {
  const out: { math: boolean; text: string }[] = [];
  let last = 0;
  for (const m of text.matchAll(/\$([^$]+)\$/g)) {
    if (m.index! > last) out.push({ math: false, text: text.slice(last, m.index) });
    out.push({ math: true, text: m[1] });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ math: false, text: text.slice(last) });
  return out;
}

/** Elemento `<math>` para el LaTeX dado, o `null` si no se pudo leer. */
export function mathElement(latex: string, doc: Document = document): Element | null {
  let ml: string;
  try {
    // MathLive pasa `\dfrac` a un `<mfrac>` sin estilo, que en una
    // etiqueta sale chico. `\displaystyle` sí llega (como `displaystyle`):
    // una función de transferencia se ve a tamaño completo (ADR-0098).
    ml = convertLatexToMathMl(latex.replace(/\\dfrac(?![a-zA-Z])/g, "\\displaystyle\\frac"));
  } catch {
    return null;
  }
  const parsed = new DOMParser().parseFromString(
    `<math xmlns="${MATHML_NS}">${ml}</math>`,
    "application/xml",
  );
  if (parsed.getElementsByTagName("parsererror").length) return null;
  return copySafe(parsed.documentElement, doc);
}

function copySafe(src: Element, doc: Document): Element | null {
  const name = src.localName;
  if (!ELEMENTS.has(name)) return null;
  const el = doc.createElementNS(MATHML_NS, name);
  for (const attr of Array.from(src.attributes)) {
    if (ATTRIBUTES.has(attr.name)) el.setAttribute(attr.name, attr.value);
  }
  // Una variable de una letra va en cursiva matemática: se escribe ya con
  // su letra cursiva de Unicode (lo que el navegador haría al dibujarla),
  // así la imagen exportada, que no tiene esa regla, se ve igual.
  const italic = name === "mi" && !src.hasAttribute("mathvariant");
  for (const child of Array.from(src.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      // Sin los operadores invisibles (producto, aplicación de función):
      // vacíos, un `<mo>` igual ocupa su espacio.
      let text = (child.textContent ?? "").replace(/[\u2061-\u2064]/g, "");
      if (italic && [...text].length === 1) {
        const it = mathItalic(text);
        if (it) text = it;
        else el.setAttribute("mathvariant", "normal");
      }
      if (text) el.appendChild(doc.createTextNode(text));
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      // `annotation` (el LaTeX original) no se dibuja: fuera.
      const c = copySafe(child as Element, doc);
      if (c) el.appendChild(c);
    }
  }
  if (name === "mo" && !el.textContent) return null;
  return el;
}

/** Letra cursiva matemática de Unicode para una latina o griega
    minúscula (las mayúsculas griegas van derechas, como en un libro). */
export function mathItalic(ch: string): string | null {
  const c = ch.codePointAt(0)!;
  if (c === 0x68) return "\u210E"; // h: el lugar ya existía (constante de Planck)
  if (c >= 0x41 && c <= 0x5a) return String.fromCodePoint(0x1d434 + c - 0x41);
  if (c >= 0x61 && c <= 0x7a) return String.fromCodePoint(0x1d44e + c - 0x61);
  if (c >= 0x3b1 && c <= 0x3c9) return String.fromCodePoint(0x1d6fc + c - 0x3b1);
  return null;
}
