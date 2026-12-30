import type { EditorState } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { FIGURE_TYPES, numberingOf, referenceLabel } from "./numbering";
import { bibliographyEntries } from "./references";
import { listChanges } from "./trackChanges";
import { listComments } from "./comments";
import { m } from "$lib/i18n/index.svelte";

/**
 * Revisión antes de publicar (ADR-0089): lo que un editor de libros revisa
 * a mano antes de mandar a imprenta. Función pura sobre el documento; el
 * diálogo lista lo que encuentra y lleva a cada lugar.
 */

export type IssueKind =
  | "brokenRef"
  | "brokenCite"
  | "uncitedFigure"
  | "uncitedTable"
  | "noCaption"
  | "uncitedReference"
  | "emptyReference"
  | "emptyHeading"
  | "emptyFootnote"
  | "pendingChange"
  | "openComment";

export interface Issue {
  kind: IssueKind;
  pos: number;
  /** Qué es, para la lista: «Figura 2.3», el texto citado, etc. */
  detail: string;
}

/** Orden en que se muestran: primero lo que se ve mal en el libro. */
export const ISSUE_ORDER: IssueKind[] = [
  "brokenRef",
  "brokenCite",
  "noCaption",
  "emptyHeading",
  "emptyFootnote",
  "emptyReference",
  "uncitedFigure",
  "uncitedTable",
  "uncitedReference",
  "pendingChange",
  "openComment",
];

const short = (text: string, max = 60) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

export function publishCheck(state: EditorState): Issue[] {
  const doc: PMNode = state.doc;
  const numbers = numberingOf(state);
  const entries = bibliographyEntries(doc);
  const refIds = new Set(entries.map((e) => e.id));
  const issues: Issue[] = [];
  const cited = new Set<string>();
  const citedRefs = new Set<string>();
  const ids = new Set<string>();

  doc.descendants((node) => {
    const id = node.attrs?.id;
    if (typeof id === "string" && id) ids.add(id);
    return true;
  });

  doc.descendants((node, pos) => {
    const name = node.type.name;
    if (name === "crossRef") {
      const target = String(node.attrs.target ?? "");
      cited.add(target);
      const ok = node.attrs.page ? ids.has(target.split("#")[0]) : numbers.has(target);
      if (!ok) issues.push({ kind: "brokenRef", pos, detail: target || "?" });
      return false;
    }
    if (name === "pageRef") {
      cited.add(String(node.attrs.target ?? ""));
      return false;
    }
    if (name === "citation") {
      const target = String(node.attrs.target ?? "");
      citedRefs.add(target);
      if (!refIds.has(target)) issues.push({ kind: "brokenCite", pos, detail: target || "?" });
      return false;
    }
    // Sin título no llevan número (numbering.ts): en un libro casi
    // siempre es un descuido. Las subfiguras van sin título a propósito.
    const figure = (FIGURE_TYPES as readonly string[]).includes(name);
    if (figure || name === "table" || name === "figureGroup") {
      if (!String(node.attrs.caption ?? "").trim())
        issues.push({
          kind: "noCaption",
          pos,
          detail: name === "table" ? m.numbering.table : m.numbering.figure,
        });
      return name === "table";
    }
    if (name === "heading" && !node.textContent.trim()) {
      issues.push({ kind: "emptyHeading", pos, detail: `H${node.attrs.level ?? ""}` });
      return false;
    }
    if (name === "footnote" && !node.textContent.trim()) {
      issues.push({ kind: "emptyFootnote", pos, detail: "" });
      return false;
    }
    return true;
  });

  for (const [id, n] of numbers) {
    if (n.alias || n.row !== undefined || n.sub) continue;
    if (n.kind !== "figure" && n.kind !== "table") continue;
    const label = referenceLabel(n);
    if (!cited.has(id))
      issues.push({
        kind: n.kind === "figure" ? "uncitedFigure" : "uncitedTable",
        pos: n.pos,
        detail: n.caption.trim() ? `${label}. ${short(n.caption)}` : label,
      });
  }

  for (const e of entries) {
    if (!e.text) issues.push({ kind: "emptyReference", pos: e.pos, detail: `[${e.number}]` });
    else if (!citedRefs.has(e.id))
      issues.push({
        kind: "uncitedReference",
        pos: e.pos,
        detail: `[${e.number}] ${short(e.text)}`,
      });
  }

  const changes = new Map<string, { from: number; text: string }>();
  for (const c of listChanges(doc)) if (!changes.has(c.id)) changes.set(c.id, c);
  for (const c of changes.values())
    issues.push({ kind: "pendingChange", pos: c.from, detail: short(c.text) });
  for (const c of listComments(doc))
    if (!c.resolved)
      issues.push({ kind: "openComment", pos: c.from, detail: short(c.text ?? c.quote) });

  const rank = new Map(ISSUE_ORDER.map((k, i) => [k, i]));
  return issues.sort((a, b) => rank.get(a.kind)! - rank.get(b.kind)! || a.pos - b.pos);
}
