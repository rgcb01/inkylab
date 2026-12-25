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

export type WordComment = { text: string; author: string; date: string; resolved: boolean };

export const COMMENT_TOKEN = /⟦C([SE]):(\d+)⟧/g;
const token = (kind: "S" | "E", id: string) => `⟦C${kind}:${id}⟧`;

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
    });
    if (lastPara) byPara.set(lastPara, id);
    const parentPara = parentOf.get(lastPara);
    if (parentPara) replies.push({ id, parentPara });
  }
  // Respuestas: al final del comentario que responden.
  for (const r of replies) {
    const parentId = byPara.get(r.parentPara);
    const parent = parentId ? out.get(parentId) : undefined;
    const reply = out.get(r.id);
    if (!parent || !reply) continue;
    parent.text = `${parent.text}\n— ${reply.author || "?"}: ${reply.text}`.slice(0, MAX_TEXT);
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
 * En el HTML ya convertido: lo que hay entre las fichas de un comentario
 * se envuelve en `span[data-comment-id]` (el formato del editor), un
 * tramo por nodo de texto, aunque cruce párrafos.
 */
export function applyCommentTokens(root: DocumentFragment, comments: Map<string, WordComment>) {
  const d = root.ownerDocument;
  const ids = new Map<string, string>();
  const open: string[] = [];
  const walker = d.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
  for (const t of texts) {
    if (!t.data.includes("⟦C") && !open.length) continue;
    const parts: Node[] = [];
    let last = 0;
    const push = (text: string) => {
      if (!text) return;
      let node: Node = d.createTextNode(text);
      for (const id of open) {
        const c = comments.get(id);
        if (!c) continue;
        if (!ids.has(id)) ids.set(id, crypto.randomUUID());
        const span = d.createElement("span");
        span.setAttribute("data-comment-id", ids.get(id)!);
        if (c.text) span.setAttribute("data-comment-text", c.text);
        if (c.author) span.setAttribute("data-comment-author", c.author);
        if (c.date) span.setAttribute("data-comment-date", c.date);
        if (c.resolved) span.setAttribute("data-comment-resolved", "true");
        span.appendChild(node);
        node = span;
      }
      parts.push(node);
    };
    for (const m of t.data.matchAll(COMMENT_TOKEN)) {
      push(t.data.slice(last, m.index));
      const id = m[2];
      if (m[1] === "S") {
        if (!open.includes(id)) open.push(id);
      } else {
        const i = open.indexOf(id);
        if (i >= 0) open.splice(i, 1);
      }
      last = m.index! + m[0].length;
    }
    push(t.data.slice(last));
    t.replaceWith(...parts);
  }
  return ids.size;
}
