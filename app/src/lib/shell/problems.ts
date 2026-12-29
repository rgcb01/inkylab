import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";
import { documentChapters, type ChapterInfo } from "./ChapterStartExtension";

/**
 * Ejercicios de fin de capítulo (ADR-0045). Un problema es un renglón
 * (`listItem`) de una lista numerada que está directamente en una caja de
 * Problemas (ADR-0018). Su número es el del capítulo (o la letra del
 * apéndice) y su lugar **en todo el capítulo**: si los problemas se
 * reparten en varias cajas, o en varias listas con un subtítulo entre
 * ellas («Sección 3.1»), la numeración sigue (3.1 … 3.12, 3.13 …), como
 * en un libro. Este módulo es la única fuente de esos números: la hoja, las
 * respuestas (ADR-0024), Word y LaTeX los toman de aquí.
 *
 * Cada problema puede tener una dificultad (`difficulty`, 0–3), que se
 * dibuja con estrellas junto al número (★, ★★, ★★★).
 *
 * Archivo: `<li data-difficulty="2">` (ausente o 0: sin estrellas).
 */

export const MAX_DIFFICULTY = 3;
export type Difficulty = 0 | 1 | 2 | 3;

export type ProblemInfo = {
  /** Posición del `listItem`. */
  pos: number;
  /** «3.14», o «14» antes del primer capítulo. */
  number: string;
  difficulty: Difficulty;
  chapter: ChapterInfo | null;
  node: PMNode;
};

export function validDifficulty(value: unknown): Difficulty {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= MAX_DIFFICULTY ? (n as Difficulty) : 0;
}

/** Estrellas de una dificultad («» si es 0). */
export function stars(difficulty: number): string {
  return "★".repeat(validDifficulty(difficulty));
}

/** Todos los problemas del documento, en orden, con su número. */
export function problemInfos(doc: PMNode): ProblemInfo[] {
  const out: ProblemInfo[] = [];
  const chapters = documentChapters(doc);
  let chapter = -1;
  let index = 0;
  doc.descendants((node, pos) => {
    if (node.type.name === "chapterStart") {
      chapter += 1;
      index = 0;
      return false;
    }
    if (node.type.name !== "textbookBox") return true;
    if (node.attrs.kind !== "problems") return false;
    const current = chapter >= 0 ? (chapters[chapter] ?? null) : null;
    const prefix = current ? `${current.label}.` : "";
    node.forEach((list, listOffset) => {
      if (list.type.name !== "orderedList") return;
      list.forEach((item, itemOffset) => {
        index += 1;
        out.push({
          pos: pos + 1 + listOffset + 1 + itemOffset,
          number: `${prefix}${index}`,
          difficulty: validDifficulty(item.attrs.difficulty),
          chapter: current,
          node: item,
        });
      });
    });
    return false;
  });
  return out;
}

/** Problema donde está el cursor, si hay uno. */
export function problemAt(state: EditorState): ProblemInfo | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name !== "listItem") continue;
    const pos = $from.before(d);
    const found = problemInfos(state.doc).find((p) => p.pos === pos);
    if (found) return found;
  }
  return null;
}

/** Dificultad en los renglones de lista (solo cuenta en los problemas). */
export const ProblemDifficulty = Extension.create({
  name: "problemDifficulty",
  addGlobalAttributes() {
    return [
      {
        types: ["listItem"],
        attributes: {
          difficulty: {
            default: 0,
            parseHTML: (el: HTMLElement) => validDifficulty(el.getAttribute("data-difficulty")),
            renderHTML: (attrs: { difficulty?: number }) =>
              validDifficulty(attrs.difficulty)
                ? { "data-difficulty": String(validDifficulty(attrs.difficulty)) }
                : {},
          },
        },
      },
    ];
  },
});
