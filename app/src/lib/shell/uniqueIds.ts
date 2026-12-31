import { isPlainTextEdit } from "./editScope";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";

/**
 * Identidad estable de nodos de bloque (páginas conceptuales, ADR-0008;
 * cálculos, ADR-0007). El id se guarda en el HTML (`data-<name>`); un nodo
 * que llega sin id (HTML antiguo o escrito a mano) recibe uno al leerse, y
 * uno que repite el id de otro (copiar y pegar, archivo editado a mano)
 * recibe uno nuevo. Los demás conservan el suyo.
 */

export const newId = () => crypto.randomUUID();

/** Atributo `id` de Tiptap guardado como `data-<html>`. */
export function idAttribute(html: string) {
  return {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => el.getAttribute(`data-${html}`) || newId(),
    renderHTML: (attrs: Record<string, unknown>) =>
      attrs.id ? { [`data-${html}`]: attrs.id } : {},
  };
}

function duplicates(state: EditorState, nodeName: string): number[] {
  const seen = new Set<string>();
  const fix: number[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== nodeName) return;
    const id = node.attrs.id as string | null;
    if (!id || seen.has(id)) fix.push(pos);
    else seen.add(id);
    return false;
  });
  return fix;
}

function fixIds(state: EditorState, positions: number[]) {
  const tr = state.tr;
  for (const pos of positions)
    tr.setNodeMarkup(pos, undefined, { ...state.doc.nodeAt(pos)!.attrs, id: newId() });
  return tr.setMeta("addToHistory", false);
}

/** Plugin que mantiene únicos los ids de `nodeName`. */
export function uniqueIdPlugin(nodeName: string) {
  return new Plugin({
    key: new PluginKey(`uniqueIds-${nodeName}`),
    appendTransaction(trs, _old, state) {
      // Escribir texto no crea ni copia nodos: nada que revisar (recorrer
      // el libro entero en cada tecla costaba, ADR-0087).
      if (trs.every((t) => !t.docChanged || isPlainTextEdit(t))) return null;
      const fix = duplicates(state, nodeName);
      return fix.length ? fixIds(state, fix) : null;
    },
    // Contenido inicial con ids repetidos (archivo editado a mano).
    view(view) {
      const fix = duplicates(view.state, nodeName);
      if (fix.length) queueMicrotask(() => view.dispatch(fixIds(view.state, fix)));
      return {};
    },
  });
}
