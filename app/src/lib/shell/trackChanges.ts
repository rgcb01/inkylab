import { Extension, Mark, mergeAttributes } from "@tiptap/core";
import { Fragment, Slice, type Mark as PMMark, type Node as PMNode } from "@tiptap/pm/model";
import {
  NodeSelection,
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { AddMarkStep, Mapping, RemoveMarkStep, ReplaceStep } from "@tiptap/pm/transform";
import { closeHistory, isHistoryTransaction } from "@tiptap/pm/history";
import type { EditorView } from "@tiptap/pm/view";
import { newId } from "./uniqueIds";
import { blockChangeOf, blockLabel, withBlockChange } from "./blockChanges";
import { m } from "../i18n/index.svelte";

/**
 * Control de cambios (ADR-0031), como el de Word: con el seguimiento
 * activado, lo que se escribe queda marcado como insertado y lo que se
 * borra no se quita, queda tachado como eliminado. Cada cambio lleva su
 * autor y su fecha. Después se acepta o se rechaza (Revisar › Cambios).
 *
 * Son dos marcas sobre el texto, `insertion` y `deletion`, que se guardan
 * con el documento. El seguimiento lo hace un `appendTransaction`: mira
 * cada paso que reemplaza texto y, en la misma transacción para el
 * historial (un solo Deshacer), marca lo insertado y vuelve a poner lo
 * borrado con la marca de eliminado. Borrar lo que uno mismo insertó sí
 * lo quita, como en Word.
 *
 * No se siguen los cambios de estructura sin texto (unir o partir
 * párrafos) ni los de bloques enteros (tablas, diagramas, ecuaciones en
 * bloque): esos se hacen sin marca.
 */

/** `replace`: un bloque que cambió (ADR-0091). */
export type ChangeKind = "insertion" | "deletion" | "format" | "replace";

/** Cómo se ven los cambios: con marcas, como quedaría (final) o como
    estaba (original). Solo cambia la vista, no el documento. */
export type ChangesView = "markup" | "final" | "original";

const CHANGE_MARKS = new Set(["insertion", "deletion", "formatChange"]);
const isChangeMark = (mk: PMMark) => CHANGE_MARKS.has(mk.type.name);

/** Marcas que no son formato: no cuentan como cambio de formato. */
const NOT_FORMAT = new Set([
  "insertion",
  "deletion",
  "formatChange",
  "comment",
  "indexTerm",
  "link",
]);
const isFormatMark = (mk: PMMark) => !NOT_FORMAT.has(mk.type.name);

const kindOf = (mk: PMMark): ChangeKind | null =>
  mk.type.name === "insertion"
    ? "insertion"
    : mk.type.name === "deletion"
      ? "deletion"
      : mk.type.name === "formatChange"
        ? "format"
        : null;

export type ChangeInfo = {
  id: string;
  kind: ChangeKind;
  author: string;
  date: string;
  from: number;
  to: number;
  /** El texto del cambio (para la lista y el aviso). */
  text: string;
};

/** Meta de las transacciones que no se siguen (aceptar, rechazar, cargar). */
export const SKIP_TRACKING = "trackChanges.skip";

type TrackState = { on: boolean; view: ChangesView };
const trackKey = new PluginKey<TrackState>("trackChanges");

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    trackChanges: {
      /** Activa o desactiva el seguimiento de cambios de este documento. */
      setTrackChanges: (on: boolean) => ReturnType;
      /** Cambia la vista de los cambios (no el documento). */
      setChangesView: (view: ChangesView) => ReturnType;
    };
  }
}

function changeMark(kind: ChangeKind, tag: "ins" | "del") {
  return Mark.create({
    name: kind,
    inclusive: false,
    excludes: "insertion deletion",
    spanning: true,

    addAttributes() {
      const attr = (name: string, html: string, max: number) => ({
        default: "",
        parseHTML: (el: HTMLElement) => (el.getAttribute(html) ?? "").slice(0, max),
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs[name] ? { [html]: String(attrs[name]) } : {},
      });
      return {
        id: {
          default: null,
          parseHTML: (el: HTMLElement) => el.getAttribute("data-change-id"),
          renderHTML: (attrs: Record<string, unknown>) => ({
            "data-change-id": String(attrs.id ?? ""),
          }),
        },
        author: attr("author", "data-change-author", 200),
        date: attr("date", "data-change-date", 40),
        // Solo mientras se arma un borrado (ver `track`); no se guarda.
        pending: { default: false, rendered: false, parseHTML: () => false },
      };
    },

    parseHTML() {
      return [{ tag: `${tag}[data-change-id]` }];
    },

    renderHTML({ mark, HTMLAttributes }) {
      // Al pasar el ratón: quién y cuándo.
      const date = Date.parse(String(mark.attrs.date ?? ""));
      const when = Number.isNaN(date) ? "" : new Date(date).toLocaleString();
      const author = String(mark.attrs.author ?? "") || "?";
      const title =
        kind === "insertion" ? m.changes.inserted(author, when) : m.changes.deleted(author, when);
      return ["span", mergeAttributes({ class: `change-${tag}`, title }, HTMLAttributes), 0];
    },
  });
}

/** Lo insertado con el seguimiento activo: subrayado y de color. */
export const Insertion = changeMark("insertion", "ins").extend({
  parseHTML() {
    // Antes que el subrayado y el tachado, que también leen `ins`/`del`.
    return [
      { tag: "ins[data-change-id]", priority: 60 },
      { tag: "span.change-ins[data-change-id]", priority: 60 },
    ];
  },
});

/** Lo eliminado con el seguimiento activo: tachado, sigue en el texto
    hasta que se acepta. */
export const Deletion = changeMark("deletion", "del").extend({
  parseHTML() {
    return [
      { tag: "del[data-change-id]", priority: 60 },
      { tag: "span.change-del[data-change-id]", priority: 60 },
    ];
  },
});

/**
 * Cambio de formato con el seguimiento activo (negrita, cursiva, color…):
 * guarda las marcas de formato que tenía el texto antes, para poder
 * rechazarlo. Se ve con un subrayado punteado.
 */
export const FormatChange = Mark.create({
  name: "formatChange",
  inclusive: false,
  spanning: true,

  addAttributes() {
    const attr = (name: string, html: string, max: number) => ({
      default: "",
      parseHTML: (el: HTMLElement) => (el.getAttribute(html) ?? "").slice(0, max),
      renderHTML: (attrs: Record<string, unknown>) =>
        attrs[name] ? { [html]: String(attrs[name]) } : {},
    });
    return {
      id: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-change-id"),
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-change-id": String(attrs.id ?? ""),
        }),
      },
      author: attr("author", "data-change-author", 200),
      date: attr("date", "data-change-date", 40),
      // Las marcas de formato de antes, en JSON de ProseMirror.
      before: {
        default: "[]",
        parseHTML: (el: HTMLElement) =>
          (el.getAttribute("data-change-before") ?? "[]").slice(0, 2000),
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-change-before": String(attrs.before ?? "[]"),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span.change-fmt[data-change-id]", priority: 60 }];
  },

  renderHTML({ mark, HTMLAttributes }) {
    const date = Date.parse(String(mark.attrs.date ?? ""));
    const when = Number.isNaN(date) ? "" : new Date(date).toLocaleString();
    const title = m.changes.formatted(String(mark.attrs.author ?? "") || "?", when);
    return ["span", mergeAttributes({ class: "change-fmt", title }, HTMLAttributes), 0];
  },
});

export type TrackChangesOptions = {
  /** Nombre con el que se firman los cambios (el de los comentarios). */
  author: () => string;
};

export const TrackChanges = Extension.create<TrackChangesOptions>({
  name: "trackChanges",

  addOptions() {
    return { author: () => "" };
  },

  addCommands() {
    return {
      setTrackChanges:
        (on: boolean) =>
        ({ tr, dispatch }) => {
          if (dispatch) tr.setMeta(trackKey, { on }).setMeta("addToHistory", false);
          return true;
        },
      setChangesView:
        (view: ChangesView) =>
        ({ tr, dispatch }) => {
          if (dispatch) tr.setMeta(trackKey, { view }).setMeta("addToHistory", false);
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const author = this.options.author;
    return [
      new Plugin({
        key: trackKey,
        state: {
          init: (): TrackState => ({ on: false, view: "markup" }),
          apply(tr, value): TrackState {
            const meta = tr.getMeta(trackKey) as Partial<TrackState> | undefined;
            return meta ? { ...value, ...meta } : value;
          },
        },
        props: {
          // La vista (con marcas, final u original) es una clase del editor.
          attributes: (state) => ({ class: `changes-${changesView(state)}` }),
          // Con el seguimiento activo, lo pegado entra como inserción: sin
          // las marcas que traía (ni su texto eliminado). Sin él, se pega
          // tal cual, con sus cambios.
          transformPasted: (slice, view) =>
            isTracking(view.state) ? stripChangeMarks(slice) : slice,
        },
        appendTransaction(trs, oldState, newState) {
          if (!trackKey.getState(newState)?.on) return null;
          return track(trs, oldState, newState, author() || "?");
        },
      }),
    ];
  },
});

export function isTracking(state: EditorState): boolean {
  return !!trackKey.getState(state)?.on;
}

export function changesView(state: EditorState): ChangesView {
  return trackKey.getState(state)?.view ?? "markup";
}

// ─── Seguimiento ──────────────────────────────────────────────────────────

function track(
  trs: readonly Transaction[],
  oldState: EditorState,
  newState: EditorState,
  author: string,
): Transaction | null {
  const { insertion, deletion, formatChange } = newState.schema.marks;
  if (!insertion || !deletion || !formatChange) return null;
  let formatTouched = false;
  const atr = newState.tr;
  const date = new Date().toISOString();
  let caret: { pos: number; end: number; backward: boolean } | null = null;
  const before = oldState.selection;

  trs.forEach((tr, k) => {
    if (
      !tr.docChanged ||
      tr.getMeta(SKIP_TRACKING) ||
      tr.getMeta("appendedTransaction") ||
      isHistoryTransaction(tr)
    )
      return;
    // Lo que pasa después de este paso: el resto de esta transacción, las
    // que siguen y lo que este seguimiento ya hizo.
    const rest = new Mapping();
    for (const later of trs.slice(k + 1)) rest.appendMapping(later.mapping);
    const replaceSteps = tr.steps.filter((s) => s instanceof ReplaceStep).length;
    tr.steps.forEach((step, i) => {
      if (step instanceof AddMarkStep || step instanceof RemoveMarkStep) {
        if (!isFormatMark(step.mark)) return;
        const id = newId();
        const toFinalMark = (pos: number, assoc: number) =>
          atr.mapping.map(rest.map(tr.mapping.slice(i + 1).map(pos, assoc), assoc), assoc);
        tr.docs[i].nodesBetween(step.from, step.to, (node, pos) => {
          if (!node.isInline) return true;
          // Lo insertado o eliminado ya es un cambio; y si ya hay un cambio
          // de formato, se queda con el formato de antes de ese.
          if (node.marks.some(isChangeMark)) return false;
          const a = toFinalMark(Math.max(pos, step.from), 1);
          const b = toFinalMark(Math.min(pos + node.nodeSize, step.to), -1);
          if (b <= a) return false;
          const before = JSON.stringify(node.marks.filter(isFormatMark).map((mk) => mk.toJSON()));
          atr.addMark(a, b, formatChange.create({ id, author, date, before }));
          return false;
        });
        formatTouched = true;
        return;
      }
      if (!(step instanceof ReplaceStep)) return;
      const { from, to } = step as unknown as { from: number; to: number };
      const inserted = step.slice.size;
      const toFinal = (pos: number, assoc: number) =>
        atr.mapping.map(rest.map(tr.mapping.slice(i + 1).map(pos, assoc), assoc), assoc);

      // Lo insertado: con la marca (siguiendo el cambio de al lado si es
      // del mismo autor, para que escribir una palabra sea un cambio).
      if (inserted > 0) {
        const a = toFinal(from, 1);
        const b = toFinal(from + inserted, -1);
        if (b > a && hasInline(atr.doc, a, b)) {
          const attrs = neighbourAttrs(atr.doc, a, b, "insertion", author) ?? {
            id: newId(),
            author,
            date,
          };
          atr.addMark(a, b, insertion.create(attrs));
        }
      }

      // Lo borrado vuelve, tachado (menos lo que uno mismo insertó).
      if (to > from) {
        const removed = tr.docs[i].slice(from, to);
        const kept = keepDeleted(removed.content, insertion, deletion);
        if (!kept || !fragmentHasInline(kept)) return;
        const slice = new Slice(kept, removed.openStart, removed.openEnd);
        const at = toFinal(from, -1);
        const sizeBefore = atr.doc.content.size;
        atr.replace(at, at, slice);
        const end = at + (atr.doc.content.size - sizeBefore);
        const attrs = neighbourAttrs(atr.doc, at, end, "deletion", author) ?? {
          id: newId(),
          author,
          date,
        };
        // Lo nuevo de este borrado lleva la marca de este cambio; lo que
        // ya estaba eliminado conserva la suya.
        atr.doc.nodesBetween(at, end, (node, pos) => {
          if (!node.isInline) return true;
          if (node.marks.some((mk) => mk.type === deletion && mk.attrs.pending)) {
            const s = Math.max(pos, at);
            const e = Math.min(pos + node.nodeSize, end);
            atr.addMark(s, e, deletion.create(attrs));
          }
          return false;
        });
        if (inserted === 0 && replaceSteps === 1 && trs.length === 1) {
          caret = { pos: at, end, backward: before.empty && before.head === to };
        }
      }
    });
  });

  // Un formato que volvió a ser el de antes ya no es un cambio.
  if (formatTouched) {
    atr.doc.descendants((node, pos) => {
      if (!node.isInline) return true;
      const fc = node.marks.find((mk) => mk.type === formatChange);
      if (fc && sameFormat(node.marks, String(fc.attrs.before ?? "[]")))
        atr.removeMark(pos, pos + node.nodeSize, fc);
      return false;
    });
  }
  if (!atr.docChanged) return null;
  if (caret) {
    const c = caret as { pos: number; end: number; backward: boolean };
    // Retroceso: el cursor queda antes de lo tachado; Supr: después.
    atr.setSelection(TextSelection.create(atr.doc, c.backward ? c.pos : c.end));
  }
  return atr;
}

function sameFormat(marks: readonly PMMark[], before: string): boolean {
  const now = marks
    .filter(isFormatMark)
    .map((mk) => JSON.stringify(mk.toJSON()))
    .sort();
  let then: string[] = [];
  try {
    then = (JSON.parse(before) as unknown[]).map((x) => JSON.stringify(x)).sort();
  } catch {
    return false;
  }
  return now.length === then.length && now.every((x, i) => x === then[i]);
}

/** Marca provisional: «eliminado en este paso» (se cambia enseguida por
    la marca con autor e id). */
const PENDING = { id: "", author: "", date: "", pending: true };

/** El contenido borrado que vuelve: sin lo insertado (se va de verdad) y
    sin bloques enteros sin texto (diagramas, tablas: se borran). */
function keepDeleted(
  fragment: Fragment,
  insertion: PMMark["type"],
  deletion: PMMark["type"],
): Fragment | null {
  const out: PMNode[] = [];
  fragment.forEach((node) => {
    if (node.isInline) {
      if (node.marks.some((mk) => mk.type === insertion)) return;
      if (node.marks.some((mk) => mk.type === deletion)) out.push(node);
      else out.push(node.mark(deletion.create(PENDING).addToSet(node.marks)));
      return;
    }
    if (node.isLeaf || (node.isAtom && !node.isTextblock)) return;
    const inner = keepDeleted(node.content, insertion, deletion);
    out.push(node.copy(inner ?? Fragment.empty));
  });
  return Fragment.from(out);
}

function fragmentHasInline(fragment: Fragment): boolean {
  let found = false;
  fragment.descendants((node) => {
    if (found) return false;
    if (node.isInline) found = true;
    return !found;
  });
  return found;
}

function hasInline(doc: PMNode, from: number, to: number): boolean {
  let found = false;
  doc.nodesBetween(from, to, (node) => {
    if (found) return false;
    if (node.isInline) found = true;
    return !found;
  });
  return found;
}

/** Los datos del cambio pegado a [from, to] del mismo tipo y autor. */
function neighbourAttrs(
  doc: PMNode,
  from: number,
  to: number,
  kind: ChangeKind,
  author: string,
): { id: string; author: string; date: string } | null {
  const near = [doc.resolve(from).nodeBefore, doc.resolve(to).nodeAfter];
  for (const node of near) {
    const mk = node?.marks.find(
      (x) => x.type.name === kind && !x.attrs.pending && x.attrs.author === author,
    );
    if (mk) return { id: String(mk.attrs.id), author, date: String(mk.attrs.date ?? "") };
  }
  return null;
}

// ─── Lista, aceptar y rechazar ────────────────────────────────────────────

/** Todos los cambios del documento, en orden de aparición. */
export function listChanges(doc: PMNode): ChangeInfo[] {
  const byId = new Map<string, ChangeInfo>();
  doc.descendants((node, pos) => {
    // Cambio de bloque (ADR-0091): el bloque entero.
    const block = blockChangeOf(node);
    if (block) {
      const key = `${block.kind}:${block.id}`;
      const found = byId.get(key);
      if (found) found.to = Math.max(found.to, pos + node.nodeSize);
      else
        byId.set(key, {
          id: block.id,
          kind: block.kind,
          author: block.author,
          date: block.date,
          from: pos,
          to: pos + node.nodeSize,
          text: blockLabel(node),
        });
      return false;
    }
    if (!node.isInline) return true;
    for (const mk of node.marks) {
      const kind = kindOf(mk);
      if (!kind) continue;
      const id = String(mk.attrs.id ?? "");
      if (!id) continue;
      const end = pos + node.nodeSize;
      const text = node.isText ? (node.text ?? "") : "\uFFFC";
      const found = byId.get(`${kind}:${id}`);
      if (found) {
        found.to = Math.max(found.to, end);
        found.text += text;
      } else {
        byId.set(`${kind}:${id}`, {
          id,
          kind,
          author: String(mk.attrs.author ?? ""),
          date: String(mk.attrs.date ?? ""),
          from: pos,
          to: end,
          text,
        });
      }
    }
    return true;
  });
  return [...byId.values()].sort((a, b) => a.from - b.from);
}

/** El cambio donde está el cursor (o el primero de la selección). */
export function changeAt(state: EditorState): ChangeInfo | null {
  const { from, to, $from, empty } = state.selection;
  // Atajo (en cada tecla): sin una marca de cambio junto al cursor no hace
  // falta recorrer el documento.
  const near = [...($from.nodeAfter?.marks ?? []), ...($from.nodeBefore?.marks ?? [])];
  const inBlock =
    blockChangeOf($from.nodeAfter) ||
    Array.from({ length: $from.depth + 1 }, (_, d) => $from.node(d)).some(blockChangeOf);
  if (empty && !inBlock && !near.some(isChangeMark)) return null;
  const all = listChanges(state.doc);
  return (
    all.find((c) => (from === to ? c.from <= from && from <= c.to : c.from < to && from < c.to)) ??
    null
  );
}

/** El cambio siguiente (o anterior) al cursor, dando la vuelta. */
export function neighbourChange(state: EditorState, dir: 1 | -1): ChangeInfo | null {
  const all = listChanges(state.doc);
  if (!all.length) return null;
  const { from, to } = state.selection;
  if (dir === 1) return all.find((c) => c.from >= to && c.from !== from) ?? all[0];
  return [...all].reverse().find((c) => c.from < from) ?? all[all.length - 1];
}

/** Lleva el cursor al cambio (lo selecciona). */
export function selectChange(view: EditorView, c: Pick<ChangeInfo, "from" | "to">) {
  const { doc } = view.state;
  // Un cambio de bloque (ADR-0091): el bloque seleccionado (el código, su
  // texto).
  const node = doc.nodeAt(c.from);
  const block = node && blockChangeOf(node) && c.from + node.nodeSize === c.to ? node : null;
  const sel = !block
    ? TextSelection.create(doc, c.from, c.to)
    : block.isTextblock
      ? TextSelection.create(doc, c.from + 1, c.to - 1)
      : NodeSelection.create(doc, c.from);
  view.dispatch(view.state.tr.setSelection(sel).scrollIntoView());
}

/**
 * Acepta o rechaza los cambios dados (todos si no se dan). Aceptar una
 * inserción o rechazar una eliminación quita la marca; aceptar una
 * eliminación o rechazar una inserción quita el texto. Un solo Deshacer.
 */
export function resolveChanges(
  view: EditorView,
  accept: boolean,
  only?: Pick<ChangeInfo, "id" | "kind">[],
): number {
  const { state } = view;
  const wanted = only ? new Set(only.map((c) => `${c.kind}:${c.id}`)) : null;
  const removeText: { from: number; to: number; key: string }[] = [];
  const unmark: { from: number; to: number; mark: PMMark }[] = [];
  const restore: { from: number; to: number; before: string; mark: PMMark }[] = [];
  const ids = new Set<string>();
  // Cambios de bloque (ADR-0091): quitar la marca, quitar el bloque o
  // volver al de antes.
  const blocks: { pos: number; node: PMNode; op: "unmark" | "remove" | "restore" }[] = [];
  state.doc.descendants((node, pos) => {
    const block = blockChangeOf(node);
    if (block) {
      const key = `${block.kind}:${block.id}`;
      if (wanted && !wanted.has(key)) return false;
      ids.add(key);
      const op =
        block.kind === "replace"
          ? accept
            ? "unmark"
            : "restore"
          : (block.kind === "insertion") === accept
            ? "unmark"
            : "remove";
      blocks.push({ pos, node, op });
      return false;
    }
    if (!node.isInline) return true;
    for (const mk of node.marks) {
      const kind = kindOf(mk);
      if (!kind) continue;
      const key = `${kind}:${String(mk.attrs.id)}`;
      if (wanted && !wanted.has(key)) continue;
      ids.add(key);
      const range = { from: pos, to: pos + node.nodeSize };
      if (kind === "format") {
        // Aceptar: queda el formato nuevo. Rechazar: vuelve el de antes.
        if (accept) unmark.push({ ...range, mark: mk });
        else restore.push({ ...range, before: String(mk.attrs.before ?? "[]"), mark: mk });
      } else if ((kind === "insertion") === accept) unmark.push({ ...range, mark: mk });
      else removeText.push({ ...range, key });
    }
    return true;
  });
  if (!ids.size) return 0;
  const tr = state.tr.setMeta(SKIP_TRACKING, true);
  for (const u of unmark) tr.removeMark(u.from, u.to, u.mark);
  for (const r of restore) {
    state.doc.nodesBetween(r.from, r.to, (node) => {
      for (const mk of node.marks.filter(isFormatMark)) tr.removeMark(r.from, r.to, mk);
      return false;
    });
    try {
      for (const json of JSON.parse(r.before) as Record<string, unknown>[])
        tr.addMark(r.from, r.to, state.schema.markFromJSON(json));
    } catch {
      // Un formato de antes ilegible: se queda el de ahora.
    }
    tr.removeMark(r.from, r.to, r.mark);
  }
  for (const r of joinAcrossBlocks(state.doc, removeText).sort((a, b) => b.from - a.from)) {
    const whole = wholeBlocks(state.doc, r.from, r.to);
    tr.delete(whole?.from ?? r.from, whole?.to ?? r.to);
  }
  for (const b of blocks.reverse()) {
    const at = tr.mapping.mapResult(b.pos, 1);
    if (at.deleted) continue;
    const end = at.pos + b.node.nodeSize;
    if (b.op === "unmark")
      tr.setNodeMarkup(at.pos, undefined, { ...b.node.attrs, blockChange: null });
    else if (b.op === "remove") tr.delete(at.pos, end);
    else {
      let before: PMNode | null;
      try {
        before = state.schema.nodeFromJSON(blockChangeOf(b.node)!.before);
        before.check();
      } catch {
        before = null; // Ilegible: se queda el de ahora, sin marca.
      }
      tr.replaceWith(at.pos, end, before ?? withBlockChange(b.node, null));
    }
  }
  // Un paso de deshacer propio (aceptar o rechazar justo después de
  // comparar se deshacía junto con la comparación).
  view.dispatch(closeHistory(tr).scrollIntoView());
  return ids.size;
}

/**
 * Si lo que se quita es todo el texto de uno o más párrafos seguidos (un
 * párrafo insertado que se rechaza, uno borrado que se acepta), se quitan
 * los párrafos, no solo su texto: no queda un renglón vacío (ADR-0085).
 * No si son todo lo que hay en su contenedor (una celda, una caja).
 */
function wholeBlocks(doc: PMNode, from: number, to: number): { from: number; to: number } | null {
  const $from = doc.resolve(from);
  const $to = doc.resolve(to);
  if (!$from.parent.isTextblock || !$to.parent.isTextblock) return null;
  if ($from.depth !== $to.depth || $from.depth < 1) return null;
  if (from !== $from.start() || to !== $to.end()) return null;
  if (!$from.sameParent($to) && $from.node(-1) !== $to.node(-1)) return null;
  const container = $from.node(-1);
  const first = $from.index(-1);
  const last = $to.index(-1);
  if (last - first + 1 >= container.childCount) return null;
  return { from: $from.before(), to: $to.after() };
}

/**
 * Los tramos de un mismo cambio separados solo por el límite entre dos
 * párrafos se quitan juntos: así, aceptar un borrado que cruzaba párrafos
 * los vuelve a unir, como en Word.
 */
function joinAcrossBlocks(
  doc: PMNode,
  ranges: { from: number; to: number; key: string }[],
): { from: number; to: number }[] {
  const sorted = [...ranges].sort((a, b) => a.from - b.from);
  const out: { from: number; to: number; key: string }[] = [];
  for (const r of sorted) {
    const last = out.at(-1);
    if (last && last.key === r.key && r.from >= last.to && !hasInline(doc, last.to, r.from)) {
      last.to = Math.max(last.to, r.to);
    } else out.push({ ...r });
  }
  return out;
}

/** Lo pegado con el seguimiento activo: el texto final, sin marcas de
    cambio (enseguida se marca entero como insertado). */
export function stripChangeMarks(slice: Slice): Slice {
  const strip = (fragment: Fragment): Fragment => {
    const out: PMNode[] = [];
    fragment.forEach((node) => {
      if (node.isInline) {
        if (node.marks.some((mk) => mk.type.name === "deletion")) return;
        out.push(
          node.mark(
            node.marks.filter(
              (mk) => mk.type.name !== "insertion" && mk.type.name !== "formatChange",
            ),
          ),
        );
      } else out.push(node.copy(strip(node.content)));
    });
    return Fragment.from(out);
  };
  return new Slice(strip(slice.content), slice.openStart, slice.openEnd);
}
