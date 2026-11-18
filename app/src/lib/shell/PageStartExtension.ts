import { Node, mergeAttributes } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { m } from "../i18n/index.svelte";
import { insertBlockMarker } from "./PageBreakExtension";
import {
  MARGIN_PRESETS,
  ORIENTATIONS,
  PAGE_SIZES,
  isMarginsPreset,
  isOrientation,
  isPageSize,
  type PageFormatOverrides,
} from "./pageFormat";

/**
 * Página conceptual (ADR-0008, esquema 3). Representación elegida: una
 * marca de bloque, como el salto de sección de Word. El contenido desde la
 * marca hasta la siguiente (o el final) es UNA página conceptual: tiene
 * identidad propia (`id`, estable al editar; se renueva solo si un pegado la
 * duplica), empieza siempre en hoja nueva y puede fijar su tamaño, márgenes
 * y orientación. Lo que no fija (`null`) lo toma del documento. Puede
 * ocupar varias hojas físicas. Un documento sin marcas es una sola página
 * conceptual implícita: los archivos de los esquemas 1 y 2 no cambian.
 *
 * Se guarda en el HTML del contenido como
 * `<div data-page-start data-page-id="…" data-page-size="a4"
 *   data-page-orientation="landscape">`; sin atributo = como el documento.
 * El salto de página manual (PageBreakExtension) sigue siendo solo un
 * corte, sin identidad ni formato.
 */

export type PageStartAttrs = PageFormatOverrides & { id: string | null };

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    pageStart: {
      setPageStart: () => ReturnType;
      updatePageStart: (pos: number, attrs: Partial<PageFormatOverrides>) => ReturnType;
    };
  }
}

const newPageId = () => crypto.randomUUID();

/** Texto de la marca: lo que la página fija («A4 · Horizontal»). */
export function pageStartSummary(a: PageFormatOverrides): string {
  const parts: string[] = [];
  if (a.pageSize) parts.push(PAGE_SIZES[a.pageSize].label);
  if (a.orientation) parts.push(ORIENTATIONS[a.orientation].label);
  if (a.margins) parts.push(m.page.marginsShort(MARGIN_PRESETS[a.margins].mm));
  return parts.join(" · ");
}

/** Marca de la página conceptual que contiene `pos` (o null si es la
    implícita del principio del documento). */
export function pageStartAt(doc: PMNode, pos: number): { pos: number; node: PMNode } | null {
  let found: { pos: number; node: PMNode } | null = null;
  doc.forEach((node, offset) => {
    if (offset <= pos && node.type.name === "pageStart") found = { pos: offset, node };
  });
  return found;
}

/** Atributo de formato: `data-<html>` en el HTML; ausente = como el documento. */
const formatAttr = <T extends string>(key: string, html: string, ok: (v: string) => v is T) => ({
  default: null as T | null,
  parseHTML: (el: HTMLElement) => {
    const v = el.getAttribute(`data-${html}`);
    return v && ok(v) ? v : null;
  },
  renderHTML: (attrs: Record<string, unknown>) =>
    attrs[key] ? { [`data-${html}`]: attrs[key] } : {},
});

const dedupeKey = new PluginKey("pageStartIds");

export const PageStart = Node.create({
  name: "pageStart",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-page-id"),
        renderHTML: (a: Record<string, unknown>) => (a.id ? { "data-page-id": a.id } : {}),
      },
      pageSize: formatAttr("pageSize", "page-size", isPageSize),
      margins: formatAttr("margins", "page-margins", isMarginsPreset),
      orientation: formatAttr("orientation", "page-orientation", isOrientation),
    };
  },

  parseHTML() {
    return [{ tag: "div[data-page-start]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const label = m.document.newPage(pageStartSummary(node.attrs as PageStartAttrs));
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-page-start": "",
        class: "page-start-marker",
        role: "separator",
        "aria-label": label,
      }),
      label,
    ];
  },

  addCommands() {
    return {
      setPageStart: () => insertBlockMarker("pageStart", () => ({ id: newPageId() })),
      updatePageStart:
        (pos, attrs) =>
        ({ state, tr, dispatch }) => {
          const node = state.doc.nodeAt(pos);
          if (!node || node.type.name !== "pageStart") return false;
          if (dispatch) dispatch(tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs }));
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      // Identidad única: una marca sin id (HTML pegado o escrito a mano) o
      // con el id de otra (copiar y pegar) recibe uno nuevo. Las demás
      // conservan el suyo.
      new Plugin({
        key: dedupeKey,
        appendTransaction(trs, _old, state) {
          if (!trs.some((t) => t.docChanged)) return null;
          const seen = new Set<string>();
          const fix: number[] = [];
          state.doc.forEach((node, offset) => {
            if (node.type.name !== "pageStart") return;
            const id = node.attrs.id as string | null;
            if (!id || seen.has(id)) fix.push(offset);
            else seen.add(id);
          });
          if (!fix.length) return null;
          const tr = state.tr;
          for (const pos of fix)
            tr.setNodeMarkup(pos, undefined, { ...state.doc.nodeAt(pos)!.attrs, id: newPageId() });
          return tr.setMeta("addToHistory", false);
        },
      }),
    ];
  },
});
