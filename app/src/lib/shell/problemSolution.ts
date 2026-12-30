import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { TextSelection, type EditorState } from "@tiptap/pm/state";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Solución de un problema (ADR-0088). Un contenedor de bloques al final de
 * un problema (el `listItem` de una caja de Problemas): se escribe en la
 * hoja como cualquier texto, con ecuaciones, figuras y tablas. Es de la
 * edición del profesor: en la del alumno no sale en la hoja, ni al
 * imprimir, ni al exportar (`edition.svelte.ts`). «Crear solucionario» la
 * junta con su problema y su respuesta en un documento aparte.
 *
 * Archivo: `<div data-problem-solution data-solution-id="…">…</div>`.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    problemSolution: {
      /** Agrega la solución del problema del cursor (una por problema) y
          deja el cursor adentro. */
      insertProblemSolution: () => ReturnType;
    };
  }
}

/** Profundidad del problema (renglón de la lista de una caja de Problemas)
    que contiene el cursor. */
export function problemDepth(state: EditorState): number | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d >= 3; d--) {
    if (
      $from.node(d).type.name === "listItem" &&
      $from.node(d - 1).type.name === "orderedList" &&
      $from.node(d - 2).type.name === "textbookBox" &&
      $from.node(d - 2).attrs.kind === "problems"
    )
      return d;
  }
  return null;
}

/** La solución de un problema, si la tiene. */
export function solutionOf(problem: PMNode): PMNode | null {
  let found: PMNode | null = null;
  problem.forEach((child) => {
    if (!found && child.type.name === "problemSolution") found = child;
  });
  return found;
}

export const ProblemSolution = Node.create({
  name: "problemSolution",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return { id: idAttribute("solution-id") };
  },

  parseHTML() {
    return [{ tag: "div[data-problem-solution]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ class: "problem-solution", "data-problem-solution": "" }, HTMLAttributes),
      0,
    ];
  },

  addCommands() {
    return {
      insertProblemSolution:
        () =>
        ({ state, dispatch }) => {
          const d = problemDepth(state);
          if (d === null) return false;
          const { $from } = state.selection;
          // Una solución dentro de otra no.
          for (let k = $from.depth; k > d; k--)
            if ($from.node(k).type.name === "problemSolution") return false;
          const problem = $from.node(d);
          if (solutionOf(problem)) return false;
          if (dispatch) {
            const at = $from.end(d);
            const node = state.schema.nodes.problemSolution.create(
              { id: newId() },
              state.schema.nodes.paragraph.create(),
            );
            const tr = state.tr.insert(at, node);
            tr.setSelection(TextSelection.near(tr.doc.resolve(at + 2)));
            dispatch(tr.scrollIntoView());
          }
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name)];
  },
});
