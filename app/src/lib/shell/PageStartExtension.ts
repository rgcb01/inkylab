import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { m } from "../i18n/index.svelte";
import { insertBlockMarker } from "./PageBreakExtension";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";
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

const newPageId = newId;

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

export const PageStart = Node.create({
  name: "pageStart",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: idAttribute("page-id"),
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
    // Identidad única (uniqueIds.ts): sin id o repetida → una nueva.
    return [uniqueIdPlugin(this.name)];
  },
});
