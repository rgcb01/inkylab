import { BLOCK_CHANGE_TYPES, blockChangeOf } from "../blockChanges";
import { edition } from "../edition.svelte";
import { DOMSerializer, type Node as PMNode, type DOMOutputSpec } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import { convertLatexToMathMl } from "mathlive";
import { diagramSvg } from "../diagramExport";
import type { OpenDocument } from "../workspaceState.svelte";
import { i18n } from "../../i18n/index.svelte";

/**
 * Exportar a HTML (ADR-0084): un solo archivo `.html` que se abre en
 * cualquier navegador sin internet. El texto sale del documento (el
 * `renderHTML` de cada nodo); los números y rótulos que en la hoja pone
 * CSS (`::before`, `::after`: «Tabla 1.1.», «(1.2)», «[3]») se toman de
 * lo que se ve y se vuelven texto; las ecuaciones van en MathML; los
 * diagramas, en SVG dentro del archivo; las imágenes ya van dentro
 * (`data:`). Las referencias cruzadas y las citas son vínculos.
 */

/** Listas del final con título propio. */
const BACK_MATTER = new Set(["bibliography", "answerList", "termList", "documentIndex"]);

interface Labels {
  before?: string;
  after?: string;
  caption?: string;
  svg?: string;
  footnote?: string;
}

/** El texto de `content` calculado (`"Tabla 1.1. " "Propiedades"`). */
function pseudoText(el: Element, which: "::before" | "::after"): string | undefined {
  const content = getComputedStyle(el, which).content;
  if (!content || content === "none" || content === "normal") return undefined;
  const parts = [...content.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) =>
    m[1]
      .replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/\\(.)/g, "$1"),
  );
  const text = parts.join("").trim();
  return text || undefined;
}

/** Lo que se ve de cada nodo y no está en el documento. */
function labelsOf(view: EditorView): Map<PMNode, Labels> {
  const out = new Map<PMNode, Labels>();
  view.state.doc.descendants((node, pos) => {
    if (node.isText) return;
    const dom = view.nodeDOM(pos);
    if (!(dom instanceof Element)) return;
    const l: Labels = {};
    l.before = pseudoText(dom, "::before");
    l.after = pseudoText(dom, "::after");
    const caption = dom.querySelector(".chapter-caption");
    if (caption) l.before = pseudoText(caption, "::before");
    const fig = node.type.name === "portableImage" ? dom.querySelector("figcaption") : null;
    if (fig) l.caption = pseudoText(fig, "::before");
    if (node.type.name === "footnote")
      l.footnote = dom.getAttribute("data-footnote-number") ?? undefined;
    if (node.isAtom && node.isBlock && !["mathBlock", "portableImage"].includes(node.type.name)) {
      const svg = dom.querySelector<SVGSVGElement>("svg.diagram-canvas, svg");
      if (svg) {
        try {
          l.svg = diagramSvg(svg).svg.replace(/^<\?xml[^>]*>\s*/, "");
        } catch {
          /* fuera de la vista: queda sin dibujo */
        }
      }
    }
    if (Object.values(l).some((v) => v !== undefined)) out.set(node, l);
  });
  return out;
}

function mathMl(latex: string, block: boolean): string {
  try {
    const inner = convertLatexToMathMl(latex);
    return `<math xmlns="http://www.w3.org/1998/Math/MathML"${block ? ' display="block"' : ""}>${inner}</math>`;
  } catch {
    return `<code>${latex.replace(/[&<>]/g, (c) => `&${{ "&": "amp", "<": "lt", ">": "gt" }[c]};`)}</code>`;
  }
}

const span = (cls: string, text: string) => {
  const s = document.createElement("span");
  s.className = cls;
  s.textContent = text;
  return s;
};

export interface HtmlResult {
  html: string;
}

/**
 * El libro como HTML: el cuerpo (`main`) y las notas al pie, si hay.
 * Lo usan la exportación a HTML y a ePub (ADR-0086).
 */
export function buildBook(view: EditorView): { main: HTMLElement; notes: HTMLElement | null } {
  const state = view.state;
  const schema = state.schema;
  const labels = labelsOf(view);
  const base = DOMSerializer.fromSchema(schema);
  const footnotes: { n: string; body: HTMLLIElement }[] = [];
  const nodes: Record<string, (node: PMNode) => DOMOutputSpec> = { ...base.nodes };
  const wrap =
    (name: string) =>
    (node: PMNode): DOMOutputSpec => {
      // Una referencia vacía es un hueco del editor, no del libro.
      if (name === "bibEntry" && node.content.size === 0) return ["drop-x"];
      // Solución (ADR-0088): solo en la edición del profesor.
      if (name === "problemSolution" && !edition.showSolutions) return ["drop-x"];
      const orig = base.nodes[name];
      const { dom, contentDOM } = DOMSerializer.renderSpec(document, orig(node));
      // Un renglón vacío no lleva rótulo: el de la hoja es texto de ayuda.
      const l = node.isTextblock && node.content.size === 0 ? undefined : labels.get(node);
      if (dom instanceof HTMLElement && name !== "table") {
        if (l?.before && BACK_MATTER.has(name)) {
          // El título de la bibliografía y las listas del final es un título.
          const h = document.createElement("h2");
          h.textContent = l.before;
          dom.prepend(h);
        } else if (l?.before) dom.prepend(span("label", l.before + " "));
        if (l?.after) dom.append(span("label label-after", " " + l.after));
        if (l?.caption) dom.querySelector("figcaption")?.prepend(span("label", l.caption + " "));
      }
      return contentDOM ? { dom, contentDOM } : { dom };
    };
  for (const name of Object.keys(nodes)) nodes[name] = wrap(name);

  nodes.mathBlock = (node) => {
    const div = document.createElement("div");
    div.className = "equation";
    if (node.attrs.id) div.id = String(node.attrs.id);
    div.innerHTML = mathMl(String(node.attrs.latex ?? ""), true);
    const l = labels.get(node);
    const number = l?.after ?? l?.before;
    if (number) div.append(span("eq-number", number));
    return div;
  };
  nodes.mathInline = (node) => {
    const s = document.createElement("span");
    s.innerHTML = mathMl(String(node.attrs.latex ?? ""), false);
    return s;
  };
  const link = (node: PMNode, target: string) => {
    const a = document.createElement("a");
    a.href = `#${target}`;
    const l = labels.get(node);
    a.textContent = l?.before ?? l?.after ?? "";
    return a;
  };
  nodes.crossRef = (node) => link(node, String(node.attrs.target ?? ""));
  nodes.pageRef = (node) => link(node, String(node.attrs.target ?? ""));
  nodes.citation = (node) => {
    const ids = String(node.attrs.target ?? "").split(/[\s,]+/);
    const a = link(node, ids[0] ?? "");
    a.className = "citation";
    return a;
  };
  nodes.footnote = (node) => {
    const n = labels.get(node)?.footnote ?? String(footnotes.length + 1);
    const body = document.createElement("li");
    body.id = `nota-${n}`;
    footnotes.push({ n, body });
    const sup = document.createElement("sup");
    const a = document.createElement("a");
    a.href = `#nota-${n}`;
    a.id = `ref-nota-${n}`;
    a.textContent = n;
    sup.append(a);
    return { dom: sup, contentDOM: body };
  };
  for (const name of ["diagram", "circuit", "freeBody", "plot"]) {
    if (!nodes[name]) continue;
    nodes[name] = (node) => {
      const div = document.createElement("div");
      div.className = "figure-canvas";
      const l = labels.get(node);
      if (l?.svg) div.innerHTML = l.svg;
      return div;
    };
  }
  nodes.chapterStart = (node) => {
    const h = document.createElement("h1");
    h.className = "chapter";
    const l = labels.get(node);
    if (l?.before) h.append(span("label", l.before), " ", document.createElement("br"));
    h.append(String(node.attrs.title ?? ""));
    return h;
  };

  const marks = { ...base.marks };
  marks.deletion = () => ["del-x", 0];
  for (const name of ["insertion", "formatChange", "comment"])
    if (marks[name]) marks[name] = () => ["span", 0];

  // Cambios de bloque (ADR-0091), como aceptados: lo quitado no sale.
  for (const name of BLOCK_CHANGE_TYPES) {
    const render = nodes[name];
    if (render)
      nodes[name] = (node) =>
        blockChangeOf(node)?.kind === "deletion" ? ["drop-x"] : render(node);
  }
  const serializer = new DOMSerializer(nodes, marks);
  const body = document.createElement("main");
  body.append(serializer.serializeFragment(state.doc.content, { document }));
  // Las notas: su texto quedó en el `li` (contentDOM).
  for (const el of Array.from(body.querySelectorAll("del-x, drop-x"))) el.remove();
  for (const el of Array.from(body.querySelectorAll("[contenteditable]")))
    el.removeAttribute("contenteditable");
  // Cada cosa con identificador es destino de un vínculo.
  for (const el of Array.from(body.querySelectorAll<HTMLElement>("*"))) {
    if (el.id) continue;
    const id =
      el.getAttribute("data-heading-id") ??
      el.getAttribute("data-math-id") ??
      el.getAttribute("data-table-id") ??
      el.getAttribute("data-figure-id") ??
      el.getAttribute("data-box-id") ??
      el.getAttribute("data-ref-id") ??
      el.getAttribute("data-problem-id") ??
      el.getAttribute("data-bookmark-id");
    if (id) el.id = id;
  }
  // La tabla: su título arriba, en una figura (el ancho de un `caption`
  // es el de la tabla, y un título largo se apretaría).
  for (const table of Array.from(body.querySelectorAll("table"))) {
    const id = table.getAttribute("data-table-id");
    const live = id ? view.dom.querySelector(`table[data-table-id="${CSS.escape(id)}"]`) : null;
    const text = live?.parentElement ? pseudoText(live.parentElement, "::before") : undefined;
    if (!text) continue;
    const figure = document.createElement("figure");
    figure.className = "table";
    const caption = document.createElement("figcaption");
    caption.textContent = text;
    table.replaceWith(figure);
    figure.append(caption, table);
  }

  let notes: HTMLElement | null = null;
  if (footnotes.length) {
    const section = document.createElement("section");
    section.className = "footnotes";
    const ol = document.createElement("ol");
    for (const f of footnotes) {
      const back = document.createElement("a");
      back.href = `#ref-nota-${f.n}`;
      back.textContent = " ↩";
      back.setAttribute("aria-label", i18n.locale === "es" ? "Volver al texto" : "Back to text");
      f.body.value = Number(f.n) || 0;
      f.body.append(back);
      ol.append(f.body);
    }
    section.append(document.createElement("hr"), ol);
    notes = section;
  }
  return { main: body, notes };
}

export function documentToHtml(view: EditorView, doc: OpenDocument): HtmlResult {
  const { main: body, notes } = buildBook(view);
  if (notes) body.append(notes);
  const toc = tableOfContents(body);
  const lang = i18n.locale === "es" ? "es" : "en";
  const title = escapeHtml(doc.title);
  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Engineering Notebook">
<title>${title}</title>
<style>${STYLE}</style>
</head>
<body>
${toc}
${body.outerHTML}
</body>
</html>
`;
  return { html };
}

/** Índice con vínculos a capítulos y títulos. */
function tableOfContents(body: HTMLElement): string {
  const items: string[] = [];
  let n = 0;
  for (const h of Array.from(body.querySelectorAll<HTMLElement>("h1, h2, h3"))) {
    if (h.closest(".footnotes")) continue;
    if (!h.id) h.id = `seccion-${++n}`;
    const level = h.classList.contains("chapter") ? 0 : Number(h.tagName[1]);
    const text = (h.textContent ?? "").replace(/\s+/g, " ").trim();
    if (text)
      items.push(`<li class="toc-${level}"><a href="#${h.id}">${escapeHtml(text)}</a></li>`);
  }
  if (items.length < 2) return "";
  const label = i18n.locale === "es" ? "Contenido" : "Contents";
  return `<nav aria-label="${label}"><h2>${label}</h2><ol>${items.join("")}</ol></nav>`;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[c]};`);
}

/** Estilo del libro web: legible en pantalla y en el teléfono. */
export const STYLE = `
:root { color-scheme: light; --ink: #1d2733; --muted: #5b6673; --accent: #2a5d8f; --rule: #d6dbe1; }
body { margin: 0; color: var(--ink); background: #fff; font: 17px/1.6 "Source Serif 4", Georgia, "Times New Roman", serif; display: grid; grid-template-columns: minmax(14rem, 18rem) minmax(0, 46rem); gap: 3rem; justify-content: center; padding: 2rem 1.25rem 4rem; }
nav { position: sticky; top: 1.5rem; align-self: start; max-height: calc(100vh - 3rem); overflow: auto; font: 14px/1.4 system-ui, sans-serif; }
nav h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
nav ol { list-style: none; padding: 0; margin: 0; }
nav li { margin: .3rem 0; } nav .toc-2 { padding-left: .9rem; } nav .toc-3 { padding-left: 1.8rem; font-size: 13px; }
nav a { color: var(--ink); text-decoration: none; } nav a:hover { color: var(--accent); text-decoration: underline; }
@media (max-width: 52rem) { body { display: block; } nav { position: static; max-height: none; margin-bottom: 2rem; border-bottom: 1px solid var(--rule); padding-bottom: 1rem; } }
main { min-width: 0; }
h1, h2, h3, h4 { font-family: system-ui, sans-serif; line-height: 1.25; margin: 2em 0 .6em; }
h1.chapter { font-size: 2rem; border-bottom: 2px solid var(--ink); padding-bottom: .4rem; margin-top: 2.5em; }
h1.chapter .label { font-size: .95rem; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); }
.label { font-weight: 600; }
a { color: var(--accent); }
.equation { display: flex; align-items: center; gap: 1rem; margin: 1rem 0; overflow-x: auto; }
.equation math { flex: 1; }
.eq-number { white-space: nowrap; }
math { font-size: 1.1em; }
figure { margin: 1.5rem auto; text-align: center; }
figure img, .figure-canvas svg { max-width: 100%; height: auto; }
.figure-canvas { text-align: center; margin: 1.5rem 0; }
figcaption, caption { font-size: .92em; color: var(--muted); margin: .5rem 0; }
figure.table { overflow-x: auto; }
figure.table table { margin-top: .5rem; }
table { border-collapse: collapse; margin: 1.5rem auto; font-variant-numeric: tabular-nums; }
th, td { border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); padding: .35rem .8rem; text-align: left; }
th { border-top: 2px solid var(--ink); border-bottom: 1px solid var(--ink); }
td p, th p { margin: 0; }
.problem-solution { border-left: 3px solid var(--accent); padding: .1rem 0 .1rem .8rem; margin: .5rem 0; }
.problem-solution > .label:first-child { display: block; font-weight: 600; }
[data-textbook-box] { border-left: 4px solid var(--accent); background: #f3f6f9; padding: .6rem 1rem; margin: 1.25rem 0; }
[data-textbook-box] > .label:first-child { display: block; font-family: system-ui, sans-serif; }
pre { background: #f5f6f8; padding: .8rem 1rem; overflow-x: auto; font-size: .9em; }
.bib-entry { padding-left: 2.2em; text-indent: -2.2em; }
.footnotes { font-size: .9em; color: var(--muted); margin-top: 3rem; }
.footnote-body { display: none; }
[data-page-break], [data-column-break], .page-break, .column-break { display: none; }
@media print { body { display: block; } nav { display: none; } }
`;
