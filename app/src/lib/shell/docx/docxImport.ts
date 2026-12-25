import mammoth from "mammoth";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { isPortableImage } from "../portableImage";
import { extractEquations, MATH_TOKEN } from "./ommlToLatex";

/**
 * Importar de Word (`.docx`, ADR-0028).
 *
 * Mammoth lee el `.docx` en el equipo y da HTML con la estructura del
 * documento (títulos, listas, tablas, negritas, notas al pie, imágenes);
 * aquí ese HTML se adapta a lo que el editor reconoce. Lo que el editor no
 * tiene se queda en su texto. No se cargan archivos externos que el
 * documento enlace (Mammoth no lo hace por defecto).
 */

export type DocxImport = {
  html: string;
  /** Imágenes que no se pudieron traer (EMF, GIF, demasiado grandes). */
  droppedImages: number;
};

/** Subrayado, tachado y título de Word, que Mammoth deja fuera por defecto. */
const STYLE_MAP = [
  "u => u",
  "strike => s",
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => h2:fresh",
];

export async function docxToHtml(bytes: ArrayBuffer): Promise<DocxImport> {
  // Las ecuaciones de Word (que Mammoth no lee) se sacan antes como LaTeX.
  let input = bytes;
  let equations: string[] = [];
  const files = unzipSync(new Uint8Array(bytes));
  const main = files["word/document.xml"];
  if (main) {
    const extracted = extractEquations(strFromU8(main));
    equations = extracted.equations;
    if (equations.length) {
      files["word/document.xml"] = strToU8(extracted.xml);
      const zipped = zipSync(files);
      input = zipped.buffer.slice(
        zipped.byteOffset,
        zipped.byteOffset + zipped.byteLength,
      ) as ArrayBuffer;
    }
  }
  const result = await mammoth.convertToHtml({ arrayBuffer: input }, { styleMap: STYLE_MAP });
  return adaptHtml(result.value, equations);
}

/** Del HTML de Mammoth al del editor. */
export function adaptHtml(html: string, equations: string[] = []): DocxImport {
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  // Documento inerte de la plantilla: lo que se crea aquí no carga
  // imágenes ni corre nada mientras se adapta (el archivo es ajeno).
  const d = root.ownerDocument;
  let droppedImages = 0;

  // Ecuaciones: sola en su párrafo (con su número, si lo trae) es una
  // ecuación en bloque; dentro del texto, en línea.
  const mathBlock = /^⟦EQ(\d+)⟧\s*(\(\s*[\w.\-–]{1,12}\s*\))?$/;
  for (const p of root.querySelectorAll("p")) {
    const match = mathBlock.exec((p.textContent ?? "").trim());
    if (!match || equations[Number(match[1])] === undefined) continue;
    const div = d.createElement("div");
    div.setAttribute("data-math-block", "");
    div.setAttribute("data-latex", equations[Number(match[1])]);
    if (match[2]) div.setAttribute("data-numbered", "true");
    p.replaceWith(div);
  }
  const walker = d.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
  for (const t of texts) {
    if (!t.data.includes("⟦EQ")) continue;
    const parts: Node[] = [];
    let last = 0;
    for (const m of t.data.matchAll(MATH_TOKEN)) {
      const latex = equations[Number(m[1])];
      if (latex === undefined) continue;
      if (m.index! > last) parts.push(d.createTextNode(t.data.slice(last, m.index)));
      const span = d.createElement("span");
      span.setAttribute("data-math-inline", "");
      span.setAttribute("data-latex", latex);
      parts.push(span);
      last = m.index! + m[0].length;
    }
    if (last < t.data.length) parts.push(d.createTextNode(t.data.slice(last)));
    t.replaceWith(...parts);
  }

  // Notas al pie y al final: la nota va dentro de su llamada, como en el
  // editor (`sup[data-footnote-id]`). Las notas al final se vuelven notas
  // al pie (el editor tiene «Notas al final del capítulo» como vista).
  const notes = new Map<string, Element>();
  for (const li of root.querySelectorAll<HTMLLIElement>("li[id^='footnote-'], li[id^='endnote-']"))
    notes.set(li.id, li);
  for (const ref of root.querySelectorAll<HTMLAnchorElement>(
    "a[href^='#footnote-'], a[href^='#endnote-']",
  )) {
    const id = ref.getAttribute("href")!.slice(1);
    const note = notes.get(id);
    if (!note || id.includes("-ref-")) continue;
    for (const back of note.querySelectorAll("a[href*='-ref-']")) back.remove();
    const body =
      [...note.querySelectorAll("p")].map((p) => p.innerHTML.trim()).join(" ") ||
      note.innerHTML.trim();
    const sup = d.createElement("sup");
    sup.setAttribute("data-footnote-id", crypto.randomUUID());
    const span = d.createElement("span");
    span.className = "footnote-body";
    span.innerHTML = body;
    sup.appendChild(span);
    const holder = ref.parentElement?.tagName === "SUP" ? ref.parentElement : ref;
    holder.replaceWith(sup);
  }
  for (const note of notes.values()) {
    const list = note.parentElement;
    note.remove();
    if (list && (list.tagName === "OL" || list.tagName === "UL") && !list.children.length)
      list.remove();
  }

  // Imágenes: PNG, JPEG o WebP dentro del documento; las demás (EMF, GIF)
  // dejan su texto alternativo.
  for (const img of root.querySelectorAll("img")) {
    const src = img.getAttribute("src");
    if (isPortableImage(src)) {
      const clean = d.createElement("img");
      clean.setAttribute("data-ink-image", "");
      clean.setAttribute("data-ink-width", "75");
      clean.alt = (img.getAttribute("alt") ?? "").slice(0, 300);
      clean.src = src;
      img.replaceWith(clean);
    } else {
      droppedImages++;
      img.replaceWith(d.createTextNode(img.getAttribute("alt") ?? ""));
    }
  }

  // Marcadores internos de Word (índices, referencias): solo el texto.
  for (const a of root.querySelectorAll<HTMLAnchorElement>("a")) {
    const href = a.getAttribute("href") ?? "";
    if (!/^(https?:|mailto:)/i.test(href)) a.replaceWith(...Array.from(a.childNodes));
  }

  // El editor tiene tres niveles de título.
  for (const h of root.querySelectorAll("h4, h5, h6")) {
    const h3 = d.createElement("h3");
    h3.innerHTML = h.innerHTML;
    h.replaceWith(h3);
  }

  const out = d.createElement("div");
  out.appendChild(root);
  return { html: out.innerHTML || "<p></p>", droppedImages };
}
