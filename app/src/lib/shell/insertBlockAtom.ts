import type { Command } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";

/**
 * Inserta un nodo atómico de bloque (ecuación en bloque, cálculo, ...) y
 * mueve la selección explícitamente a justo después del nodo insertado.
 *
 * Bug real encontrado durante M08 (ver docs/PROJECT_STATUS.md): usar
 * `commands.insertContent(...)` para un nodo `atom`+`selectable` de grupo
 * "block" deja la selección como un `NodeSelection` sobre el nodo recién
 * insertado (a diferencia de un nodo inline, donde ProseMirror sí coloca
 * el cursor como texto justo después). Con esa `NodeSelection` activa,
 * CUALQUIER inserción o tecleo siguiente reemplaza el nodo entero en vez
 * de insertarse después — reproducible insertando dos ecuaciones en
 * bloque (o dos cálculos) consecutivas sin tocar nada en el medio: la
 * segunda borra la primera. Afectaba ya a `MathBlockExtension` desde M07,
 * sin detectar porque ninguna prueba insertaba dos nodos de bloque
 * seguidos sin interactuar con el primero.
 */
export function insertBlockAtom(nodeName: string, attrs: Record<string, unknown>): Command {
  return ({ state, tr, dispatch }) => {
    const nodeType = state.schema.nodes[nodeName];
    if (!nodeType) return false;
    const node = nodeType.create(attrs);
    const pos = state.selection.to;
    tr.insert(pos, node);
    tr.setSelection(TextSelection.near(tr.doc.resolve(pos + node.nodeSize)));
    if (dispatch) dispatch(tr);
    return true;
  };
}
