import type { Node as PMNode } from "@tiptap/pm/model";

/** Ayudas de la referencia a página (ADR-0066), sin dependencias: las
    usan numbering.ts y pageRef.ts. */

/** Id del nodo que se cita: un renglón de ecuación («e1#2») vive en su
    ecuación («e1»). */
export const targetNodeId = (target: string) => target.replace(/#\d+$/, "");

/** Posición de cada nodo con id del documento. */
export function idPositions(doc: PMNode): Map<string, number> {
  const out = new Map<string, number>();
  doc.descendants((node, pos) => {
    const id = node.attrs.id;
    if (typeof id === "string" && id && !out.has(id)) out.set(id, pos);
    return true;
  });
  return out;
}

/** ¿Hay alguna referencia a página en el documento? */
export function hasPageRefs(doc: PMNode): boolean {
  let found = false;
  doc.descendants((node) => {
    if (found) return false;
    if (node.type.name === "crossRef" && node.attrs.page) found = true;
    return !found;
  });
  return found;
}
