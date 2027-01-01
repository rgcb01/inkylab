/**
 * Comentarios de Word al importar un `.docx` (ADR-0029).
 *
 * Mammoth no trae el texto que un comentario cubre, así que antes de
 * convertir, cada inicio y fin de comentario del `document.xml` se cambia
 * por una ficha de texto (`⟦CS:3⟧`, `⟦CE:3⟧`). Al adaptar el HTML, lo que
 * queda entre las dos fichas se vuelve un comentario del editor (ADR-0027)
 * con su texto, autor, fecha y si está resuelto.
 *
 * Las respuestas de Word (hilos) se suman al texto del comentario que
 * responden: el editor tiene un solo texto por comentario.
 */

const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const W14_NS = "http://schemas.microsoft.com/office/word/2010/wordml";
const W15_NS = "http://schemas.microsoft.com/office/word/2012/wordml";

export type WordComment = {
  text: string;
  author: string;
  date: string;
  resolved: boolean;
  /** Las respuestas del hilo (ADR-0092). */
  replies: { id: string; text: string; author: string; date: string }[];
};

/** Fichas de comentario (C), inserción (I) y eliminación (D). */
export const COMMENT_TOKEN = /⟦([CID])([SE]):(\d+)⟧/g;
const token = (kind: "S" | "E", id: string, type: "C" | "I" | "D" = "C") =>
  `⟦${type}${kind}:${id}⟧`;

/** Un cambio de Word (control de cambios, ADR-0031). */
export type WordChange = { kind: "insertion" | "deletion"; author: string; date: string };

const MAX_TEXT = 4000;

const wAttr = (el: Element, name: string) =>
  el.getAttributeNS(W_NS, name) ?? el.getAttribute(`w:${name}`) ?? "";

/** Los comentarios de `comments.xml` (y `commentsExtended.xml`), por id
    de Word. Las respuestas quedan dentro del comentario que responden. */
export function readComments(
  commentsXml: string | undefined,
  extendedXml: string | undefined,
): Map<string, WordComment> {
  const out = new Map<string, WordComment>();
  if (!commentsXml) return out;
  const doc = new DOMParser().parseFromString(commentsXml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return out;

  // commentsExtended: «resuelto» y «responde a», por el paraId del último
  // párrafo de cada comentario.
  const done = new Set<string>();
  const parentOf = new Map<string, string>();
  if (extendedXml) {
    const ext = new DOMParser().parseFromString(extendedXml, "application/xml");
    for (const ex of Array.from(ext.getElementsByTagNameNS(W15_NS, "commentEx"))) {
      const para = ex.getAttributeNS(W15_NS, "paraId") ?? "";
      if (ex.getAttributeNS(W15_NS, "done") === "1") done.add(para);
      const parent = ex.getAttributeNS(W15_NS, "paraIdParent");
      if (parent) parentOf.set(para, parent);
    }
  }

  const byPara = new Map<string, string>();
  const replies: { id: string; parentPara: string }[] = [];
  for (const c of Array.from(doc.getElementsByTagNameNS(W_NS, "comment"))) {
    const id = wAttr(c, "id");
    const paragraphs = Array.from(c.getElementsByTagNameNS(W_NS, "p"));
    const text = paragraphs
      .map((p) =>
        Array.from(p.getElementsByTagNameNS(W_NS, "t"))
          .map((t) => t.textContent ?? "")
          .join(""),
      )
      .join("\n")
      .trim();
    const lastPara = paragraphs.at(-1)?.getAttributeNS(W14_NS, "paraId") ?? "";
    const date = wAttr(c, "date");
    out.set(id, {
      text,
      author: wAttr(c, "author").slice(0, 200),
      date: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : "",
      resolved: done.has(lastPara),
      replies: [],
    });
    if (lastPara) byPara.set(lastPara, id);
    const parentPara = parentOf.get(lastPara);
    if (parentPara) replies.push({ id, parentPara });
  }
  // Respuestas (ADR-0092): en el hilo del comentario que responden (una
  // respuesta a una respuesta va al mismo hilo).
  const rootOf = (id: string): string => {
    const seen = new Set<string>();
    let at = id;
    for (;;) {
      const r = replies.find((x) => x.id === at);
      const up = r ? byPara.get(r.parentPara) : undefined;
      if (!up || seen.has(up)) return at;
      seen.add(at);
      at = up;
    }
  };
  for (const r of replies) {
    const rootId = rootOf(r.id);
    const root = out.get(rootId);
    const reply = out.get(r.id);
    if (rootId === r.id || !root || !reply) continue;
    root.replies.push({
      id: crypto.randomUUID(),
      text: reply.text.slice(0, MAX_TEXT),
      author: reply.author,
      date: reply.date,
    });
    if (reply.resolved) root.resolved = true;
    out.delete(r.id);
  }
  for (const c of out.values()) c.text = c.text.slice(0, MAX_TEXT);
  return out;
}

/**
 * Cambia los inicios y fines de comentario del `document.xml` por fichas
 * de texto. Un inicio fuera de un párrafo pasa al principio del párrafo
 * siguiente; un fin, al final del anterior.
 */
export function markCommentRanges(xml: string, known: Set<string>): string {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return xml;
  const paragraphs = Array.from(doc.getElementsByTagNameNS(W_NS, "p"));
  const run = (text: string) => {
    const r = doc.createElementNS(W_NS, "w:r");
    const t = doc.createElementNS(W_NS, "w:t");
    t.setAttribute("xml:space", "preserve");
    t.textContent = text;
    r.appendChild(t);
    return r;
  };
  const marks = [
    ...Array.from(doc.getElementsByTagNameNS(W_NS, "commentRangeStart")),
    ...Array.from(doc.getElementsByTagNameNS(W_NS, "commentRangeEnd")),
  ];
  for (const mk of marks) {
    const id = wAttr(mk, "id");
    const start = mk.localName === "commentRangeStart";
    if (!known.has(id)) {
      mk.remove();
      continue;
    }
    const r = run(token(start ? "S" : "E", id));
    if (mk.parentElement?.localName === "p" || mk.parentElement?.localName === "hyperlink") {
      mk.replaceWith(r);
      continue;
    }
    const target = start
      ? paragraphs.find((p) => mk.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING)
      : paragraphs.findLast(
          (p) => mk.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_PRECEDING,
        );
    mk.remove();
    if (!target) continue;
    const pPr = Array.from(target.children).find((c) => c.localName === "pPr");
    if (start) target.insertBefore(r, pPr ? pPr.nextSibling : target.firstChild);
    else target.appendChild(r);
  }
  return new XMLSerializer().serializeToString(doc);
}

/**
 * Control de cambios de Word (ADR-0031): Mammoth trae lo insertado como
 * texto y deja fuera lo eliminado. Aquí cada `w:ins` y `w:del` con texto
 * se cambia por sus fichas alrededor de su contenido, y lo eliminado
 * (`w:delText`) pasa a texto normal para que Mammoth lo traiga.
 */
export function markChangeRanges(xml: string): { xml: string; changes: Map<string, WordChange> } {
  const changes = new Map<string, WordChange>();
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return { xml, changes };
  const run = (text: string) => {
    const r = doc.createElementNS(W_NS, "w:r");
    const t = doc.createElementNS(W_NS, "w:t");
    t.textContent = text;
    r.appendChild(t);
    return r;
  };
  const marks = [
    ...Array.from(doc.getElementsByTagNameNS(W_NS, "ins")),
    ...Array.from(doc.getElementsByTagNameNS(W_NS, "del")),
  ];
  for (const el of marks) {
    // Las de las propiedades (marca de párrafo insertada) no llevan texto.
    const parent = el.parentElement?.localName;
    if (parent === "rPr" || parent === "pPr" || parent === "trPr") continue;
    const deleted = el.localName === "del";
    for (const dt of Array.from(el.getElementsByTagNameNS(W_NS, "delText"))) {
      const t = doc.createElementNS(W_NS, "w:t");
      t.setAttribute("xml:space", "preserve");
      t.textContent = dt.textContent;
      dt.replaceWith(t);
    }
    if (!el.getElementsByTagNameNS(W_NS, "t").length) continue;
    const id = String(changes.size);
    const date = wAttr(el, "date");
    changes.set(id, {
      kind: deleted ? "deletion" : "insertion",
      author: wAttr(el, "author").slice(0, 200),
      date: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : "",
    });
    const type = deleted ? "D" : "I";
    el.before(run(token("S", id, type)));
    while (el.firstChild) el.before(el.firstChild);
    el.replaceWith(run(token("E", id, type)));
  }
  return { xml: new XMLSerializer().serializeToString(doc), changes };
}

/**
 * En el HTML ya convertido: lo que hay entre las fichas de un comentario
 * se envuelve en `span[data-comment-id]` (el formato del editor), un
 * tramo por nodo de texto, aunque cruce párrafos.
 */
export function applyCommentTokens(
  root: DocumentFragment,
  comments: Map<string, WordComment>,
  changes: Map<string, WordChange> = new Map(),
) {
  const d = root.ownerDocument;
  const ids = new Map<string, string>();
  // Lo abierto, como «C3», «I0», «D1».
  const open: string[] = [];
  const walker = d.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
  for (const t of texts) {
    if (!t.data.includes("⟦") && !open.length) continue;
    const parts: Node[] = [];
    let last = 0;
    const push = (text: string) => {
      if (!text) return;
      let node: Node = d.createTextNode(text);
      for (const key of open) {
        const id = key.slice(1);
        if (!ids.has(key)) ids.set(key, crypto.randomUUID());
        if (key[0] === "C") {
          const c = comments.get(id);
          if (!c) continue;
          const span = d.createElement("span");
          span.setAttribute("data-comment-id", ids.get(key)!);
          if (c.text) span.setAttribute("data-comment-text", c.text);
          if (c.author) span.setAttribute("data-comment-author", c.author);
          if (c.date) span.setAttribute("data-comment-date", c.date);
          if (c.resolved) span.setAttribute("data-comment-resolved", "true");
          if (c.replies.length)
            span.setAttribute("data-comment-replies", JSON.stringify(c.replies));
          span.appendChild(node);
          node = span;
        } else {
          const c = changes.get(id);
          if (!c) continue;
          const el = d.createElement(c.kind === "insertion" ? "ins" : "del");
          el.setAttribute("data-change-id", ids.get(key)!);
          if (c.author) el.setAttribute("data-change-author", c.author);
          if (c.date) el.setAttribute("data-change-date", c.date);
          el.appendChild(node);
          node = el;
        }
      }
      parts.push(node);
    };
    for (const m of t.data.matchAll(COMMENT_TOKEN)) {
      push(t.data.slice(last, m.index));
      const key = m[1] + m[3];
      if (m[2] === "S") {
        if (!open.includes(key)) open.push(key);
      } else {
        const i = open.indexOf(key);
        if (i >= 0) open.splice(i, 1);
      }
      last = m.index! + m[0].length;
    }
    push(t.data.slice(last));
    t.replaceWith(...parts);
  }
  return {
    comments: [...ids.keys()].filter((k) => k[0] === "C").length,
    changes: [...ids.keys()].filter((k) => k[0] !== "C").length,
  };
}
