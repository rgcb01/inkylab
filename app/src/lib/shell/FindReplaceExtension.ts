import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";

/**
 * Buscar/Reemplazar (ADR-0013): motor de búsqueda puro ProseMirror, sin
 * modal — la barra flotante (`FindReplaceBar.svelte`) solo lee este
 * estado y llama a estos comandos, nunca mantiene su propia copia.
 *
 * Las coincidencias se calculan por BLOQUE (`node.isTextblock`), no nodo
 * de texto suelto: dentro de un párrafo, una marca distinta (negrita,
 * cursiva) parte el contenido en varios nodos de texto adyacentes, y
 * buscar nodo por nodo perdería una coincidencia que cruza esa frontera
 * ("hola **mun**do" buscando "mundo"). Aplanar cada bloque a una cadena
 * con su propio mapa de posiciones absolutas resuelve esto sin cruzar
 * nunca dos bloques distintos (igual criterio que Word/VS Code: un
 * párrafo es la unidad natural de búsqueda). Los nodos átomo (ecuación,
 * cálculo, gráfica, diagrama) no aportan texto — su contenido real
 * (LaTeX, expresión, puntos) no es prosa del documento (ADR-0013 §Por
 * qué), así que nunca aparecen como coincidencia.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    findReplace: {
      setFindQuery: (query: string, caseSensitive?: boolean) => ReturnType;
      findNext: () => ReturnType;
      findPrevious: () => ReturnType;
      clearFind: () => ReturnType;
      replaceCurrent: (replacement: string) => ReturnType;
      replaceAll: (replacement: string) => ReturnType;
    };
  }
}

export type FindMatch = { from: number; to: number };

export type FindReplaceState = {
  query: string;
  caseSensitive: boolean;
  matches: FindMatch[];
  currentIndex: number;
};

type FindReplaceMeta =
  | { type: "setQuery"; query: string; caseSensitive: boolean }
  | { type: "setIndex"; index: number }
  | { type: "replaceAt"; position: number }
  | { type: "clear" };

export const findReplaceKey = new PluginKey<FindReplaceState>("findReplace");

/** Busca en una corrida contigua de texto, separada de los nodos átomo.
    El mapa contiene solo límites de caracteres completos del texto
    original. Una minúscula puede ocupar más unidades UTF-16 (İ → i + ̇);
    nunca se usa un índice de la cadena transformada directamente como
    posición de ProseMirror ni se reemplaza una fracción de un carácter. */
function findInRun(
  text: string,
  start: number,
  needle: string,
  caseSensitive: boolean,
  matches: FindMatch[],
) {
  if (!text) return;
  const hay = caseSensitive ? text : text.toLowerCase();
  const boundaries = new Map<number, number>();
  let original = start;
  let folded = 0;
  boundaries.set(0, original);
  for (const char of text) {
    original += char.length;
    folded += caseSensitive ? char.length : char.toLowerCase().length;
    boundaries.set(folded, original);
  }
  // Si una futura transformación Unicode cambia la longitud de manera
  // contextual, es preferible omitir la corrida antes que editar mal.
  if (folded !== hay.length) return;
  let searchFrom = 0;
  while (true) {
    const found = hay.indexOf(needle, searchFrom);
    if (found === -1) break;
    const end = found + needle.length;
    const from = boundaries.get(found);
    const to = boundaries.get(end);
    if (from !== undefined && to !== undefined) {
      matches.push({ from, to });
      searchFrom = end;
    } else {
      searchFrom = found + 1;
    }
  }
}

/** Coincidencias no solapadas dentro de cada bloque de texto; las marcas
    no interrumpen la búsqueda, pero sí cualquier nodo que no sea texto. */
export function findMatchesInDoc(
  doc: PMNode,
  query: string,
  caseSensitive: boolean,
): FindMatch[] {
  if (!query) return [];
  const needle = caseSensitive ? query : query.toLowerCase();
  const matches: FindMatch[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let text = "";
    let start = pos + 1;
    const flush = () => {
      findInRun(text, start, needle, caseSensitive, matches);
      text = "";
    };
    node.forEach((child, offset) => {
      if (child.isText && child.text) {
        if (!text) start = pos + 1 + offset;
        text += child.text;
      } else {
        flush();
      }
    });
    flush();
    return false;
  });
  return matches;
}

function buildDecorations(doc: PMNode, state: FindReplaceState): DecorationSet {
  const decos = state.matches.map((match, i) =>
    Decoration.inline(match.from, match.to, {
      class: i === state.currentIndex ? "find-match find-match-current" : "find-match",
    }),
  );
  return DecorationSet.create(doc, decos);
}

const EMPTY_STATE: FindReplaceState = {
  query: "",
  caseSensitive: false,
  matches: [],
  currentIndex: -1,
};

export const FindReplace = Extension.create({
  name: "findReplace",

  addProseMirrorPlugins() {
    // Reusar las decoraciones si ni el documento ni el estado de
    // búsqueda cambiaron (p. ej. mover el cursor o actualizar la cinta).
    let cachedDoc: PMNode | undefined;
    let cachedState: FindReplaceState | undefined;
    let cachedDecorations = DecorationSet.empty;
    return [
      new Plugin<FindReplaceState>({
        key: findReplaceKey,
        state: {
          init: () => EMPTY_STATE,
          apply(tr, value, _old, newState) {
            const meta = tr.getMeta(findReplaceKey) as FindReplaceMeta | undefined;
            if (meta?.type === "clear") return EMPTY_STATE;
            if (meta?.type === "setQuery") {
              const matches = findMatchesInDoc(newState.doc, meta.query, meta.caseSensitive);
              return {
                query: meta.query,
                caseSensitive: meta.caseSensitive,
                matches,
                currentIndex: matches.length ? 0 : -1,
              };
            }
            if (meta?.type === "setIndex") return { ...value, currentIndex: meta.index };
            if (meta?.type === "replaceAt") {
              const matches = findMatchesInDoc(newState.doc, value.query, value.caseSensitive);
              // Primera coincidencia que empieza en o después del final del
              // texto recién insertado — nunca la que se acaba de
              // reemplazar, aunque el reemplazo siga coincidiendo con la
              // búsqueda (p. ej. corregir mayúsculas: "gato" -> "Gato" con
              // "no distingue mayúsculas" sigue coincidiendo consigo misma;
              // encontrado en revisión final, antes "Reemplazar" se quedaba
              // en la misma coincidencia para siempre). Sin ninguna después,
              // da la vuelta a la primera (mismo criterio cíclico que
              // Siguiente/Anterior).
              let idx = matches.findIndex((m) => m.from >= meta.position);
              if (idx === -1) idx = matches.length ? 0 : -1;
              return { ...value, matches, currentIndex: idx };
            }
            if (!tr.docChanged || !value.query) return value;
            const matches = findMatchesInDoc(newState.doc, value.query, value.caseSensitive);
            return {
              ...value,
              matches,
              currentIndex: matches.length
                ? Math.max(0, Math.min(value.currentIndex, matches.length - 1))
                : -1,
            };
          },
        },
        props: {
          decorations(state) {
            const pluginState = findReplaceKey.getState(state);
            if (!pluginState || !pluginState.matches.length) return DecorationSet.empty;
            if (cachedDoc !== state.doc || cachedState !== pluginState) {
              cachedDoc = state.doc;
              cachedState = pluginState;
              cachedDecorations = buildDecorations(state.doc, pluginState);
            }
            return cachedDecorations;
          },
        },
      }),
    ];
  },

  addCommands() {
    return {
      setFindQuery:
        (query: string, caseSensitive = false) =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            tr.setMeta(findReplaceKey, { type: "setQuery", query, caseSensitive });
            const matches = findMatchesInDoc(tr.doc, query, caseSensitive);
            if (matches.length) {
              const m = matches[0];
              tr.setSelection(TextSelection.create(tr.doc, m.from, m.to));
              tr.scrollIntoView();
            }
            dispatch(tr);
          }
          return true;
        },
      findNext:
        () =>
        ({ state, tr, dispatch }) => {
          const s = findReplaceKey.getState(state);
          if (!s || s.matches.length === 0) return false;
          const next = (s.currentIndex + 1) % s.matches.length;
          if (dispatch) {
            const m = s.matches[next];
            tr.setMeta(findReplaceKey, { type: "setIndex", index: next });
            tr.setSelection(TextSelection.create(tr.doc, m.from, m.to));
            tr.scrollIntoView();
            dispatch(tr);
          }
          return true;
        },
      findPrevious:
        () =>
        ({ state, tr, dispatch }) => {
          const s = findReplaceKey.getState(state);
          if (!s || s.matches.length === 0) return false;
          const prev = (s.currentIndex - 1 + s.matches.length) % s.matches.length;
          if (dispatch) {
            const m = s.matches[prev];
            tr.setMeta(findReplaceKey, { type: "setIndex", index: prev });
            tr.setSelection(TextSelection.create(tr.doc, m.from, m.to));
            tr.scrollIntoView();
            dispatch(tr);
          }
          return true;
        },
      clearFind:
        () =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            tr.setMeta(findReplaceKey, { type: "clear" });
            // Colapsar la selección (si quedó un rango de una
            // coincidencia resaltada): cerrar Buscar nunca debe dejar
            // texto seleccionado listo para que la próxima tecla lo
            // borre sin que el usuario lo haya pedido.
            if (!tr.selection.empty) {
              tr.setSelection(TextSelection.create(tr.doc, tr.selection.to));
            }
            dispatch(tr);
          }
          return true;
        },
      replaceCurrent:
        (replacement: string) =>
        ({ state, tr, dispatch }) => {
          const s = findReplaceKey.getState(state);
          if (!s || s.currentIndex === -1) return false;
          const match = s.matches[s.currentIndex];
          if (dispatch) {
            // insertText("") usa deleteRange y puede expandir el borrado
            // al párrafo completo. delete conserva el límite del bloque.
            if (replacement === "") tr.delete(match.from, match.to);
            else tr.insertText(replacement, match.from, match.to);
            tr.setMeta(findReplaceKey, {
              type: "replaceAt",
              position: match.from + replacement.length,
            });
            dispatch(tr);
          }
          return true;
        },
      replaceAll:
        (replacement: string) =>
        ({ state, tr, dispatch }) => {
          const s = findReplaceKey.getState(state);
          if (!s || s.matches.length === 0) return false;
          if (dispatch) {
            // De ATRÁS hacia ADELANTE (ADR-0013 §Review Focus): reemplazar
            // una coincidencia anterior no debe correr las posiciones de
            // las que quedan por reemplazar.
            for (let i = s.matches.length - 1; i >= 0; i--) {
              const m = s.matches[i];
              if (replacement === "") tr.delete(m.from, m.to);
              else tr.insertText(replacement, m.from, m.to);
            }
            dispatch(tr);
          }
          return true;
        },
    };
  },
});
