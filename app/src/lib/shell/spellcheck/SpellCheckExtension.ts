import { Extension } from "@tiptap/core";
import { dispatchQuietly } from "../quietDispatch";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import { spellService } from "./spellService.svelte";
import { spellMenu } from "./spellMenu.svelte";

/**
 * Revisión ortográfica en el texto (ADR-0025): subraya (decoración en
 * línea, clase `spell-error`, `aria-invalid="spelling"` para el lector
 * de pantalla) las palabras que el diccionario no conoce. Es de vista,
 * como la paginación: nunca cambia el documento ni el archivo.
 *
 * Qué se revisa: el texto de los bloques de texto del documento, nunca
 * lo de dentro de un nodo átomo (ecuaciones, cálculos, diagramas) ni el
 * texto con formato de código. Se saltan las palabras de una letra (las
 * variables: «x», «y»), las que tienen una mayúscula después de la
 * primera letra (siglas: «SI», «kPa» ya está en el vocabulario técnico)
 * y las pegadas a un número o guion bajo («x2», «3er»). La palabra que
 * se está escribiendo (el cursor justo al final) no se marca hasta salir
 * de ella.
 *
 * Tras cada cambio solo se vuelven a revisar los bloques tocados; las
 * respuestas del diccionario llegan aparte (spellService) y repintan
 * todo, que es barato: es buscar en una tabla.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    spellCheck: {
      /** Selecciona el siguiente error desde el cursor y abre su menú. */
      nextSpellingError: () => ReturnType;
    };
  }
}

export type SpellError = { from: number; to: number; word: string };

export const spellCheckKey = new PluginKey<DecorationSet>("spellCheck");

const WORD = /\p{L}+(?:['’]\p{L}+)*/gu;
const STOP = "\uFFFC";

/** Palabras a revisar de un bloque de texto. `pos`: posición del bloque. */
export function wordsOfBlock(block: PMNode, pos: number): SpellError[] {
  let text = "";
  const at: number[] = [];
  block.forEach((child, offset) => {
    const start = pos + 1 + offset;
    if (child.isText && !child.marks.some((mk) => mk.type.name === "code")) {
      const t = child.text ?? "";
      for (let i = 0; i < t.length; i++) at.push(start + i);
      text += t;
    } else {
      at.push(start);
      text += STOP;
    }
  });
  const out: SpellError[] = [];
  for (const match of text.matchAll(WORD)) {
    const word = match[0];
    const i = match.index ?? 0;
    const before = text[i - 1] ?? "";
    const after = text[i + word.length] ?? "";
    if ([...word].length < 2) continue;
    if (/[\d_]/.test(before) || /[\d_]/.test(after)) continue;
    if (/\p{Lu}/u.test(word.slice(1))) continue;
    out.push({ from: at[i], to: at[i + word.length - 1] + 1, word: word.replace("’", "'") });
  }
  return out;
}

function blockDecorations(block: PMNode, pos: number, head: number | null): Decoration[] {
  const decos: Decoration[] = [];
  for (const w of wordsOfBlock(block, pos)) {
    if (head !== null && head === w.to) continue;
    if (spellService.isWrong(w.word) !== true) continue;
    decos.push(
      Decoration.inline(
        w.from,
        w.to,
        { class: "spell-error", "aria-invalid": "spelling" },
        { word: w.word },
      ),
    );
  }
  return decos;
}

/** Recorre los bloques de texto de `[from, to)` sin entrar a los átomos. */
function eachTextblock(
  doc: PMNode,
  from: number,
  to: number,
  fn: (node: PMNode, pos: number) => void,
) {
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.isAtom && !node.isText) return false;
    if (node.isTextblock) {
      fn(node, pos);
      return false;
    }
    return true;
  });
}

function caret(state: EditorState): number | null {
  return state.selection.empty ? state.selection.head : null;
}

function buildAll(state: EditorState): DecorationSet {
  if (!spellService.enabled) return DecorationSet.empty;
  const decos: Decoration[] = [];
  const head = caret(state);
  eachTextblock(state.doc, 0, state.doc.content.size, (node, pos) =>
    decos.push(...blockDecorations(node, pos, head)),
  );
  return DecorationSet.create(state.doc, decos);
}

/** Vuelve a revisar los bloques que tocan `ranges`. */
function rescan(set: DecorationSet, state: EditorState, ranges: [number, number][]) {
  const head = caret(state);
  const size = state.doc.content.size;
  for (const [a, b] of ranges) {
    eachTextblock(state.doc, Math.max(0, a), Math.min(size, Math.max(a, b)), (node, pos) => {
      const end = pos + node.nodeSize;
      set = set.remove(set.find(pos, end)).add(state.doc, blockDecorations(node, pos, head));
    });
  }
  return set;
}

/** Vuelve a revisar solo los bloques que tienen alguna de `words` (las
    que acaban de llegar del revisor): rehacer todo el libro con cada
    palabra nueva que se escribe costaba decenas de ms por tecla. */
function rescanWords(set: DecorationSet, state: EditorState, words: string[]) {
  const head = caret(state);
  const plain = words.map((w) => w.replace("'", "’"));
  eachTextblock(state.doc, 0, state.doc.content.size, (node, pos) => {
    const text = node.textContent;
    if (!words.some((w, i) => text.includes(w) || text.includes(plain[i]))) return;
    const before = set.find(pos, pos + node.nodeSize);
    const after = blockDecorations(node, pos, head);
    // Lo más común al escribir: la respuesta es de la palabra a medias del
    // cursor y no cambia ninguna marca. El mismo conjunto deja saber que no
    // hace falta una transacción (ADR-0087).
    if (sameMarks(before, after)) return;
    set = set.remove(before).add(state.doc, after);
  });
  return set;
}

function sameMarks(a: Decoration[], b: Decoration[]): boolean {
  if (a.length !== b.length) return false;
  const key = (d: Decoration) => `${d.from}:${d.to}:${(d.spec as { word?: string }).word}`;
  const keys = new Set(a.map(key));
  return b.every((d) => keys.has(key(d)));
}

/** Errores marcados ahora, en orden. */
export function spellingErrors(state: EditorState): SpellError[] {
  const set = spellCheckKey.getState(state);
  if (!set) return [];
  return set
    .find()
    .map((d) => ({ from: d.from, to: d.to, word: (d.spec as { word: string }).word }))
    .sort((a, b) => a.from - b.from);
}

function errorAt(state: EditorState, pos: number): SpellError | null {
  return spellingErrors(state).find((e) => e.from <= pos && pos <= e.to) ?? null;
}

/** Abre el menú del error (ya seleccionado) debajo de él, o en `point`. */
function showMenu(view: EditorView, error: SpellError, point?: { x: number; y: number }) {
  const c = view.coordsAtPos(error.from);
  spellMenu.open({
    view,
    from: error.from,
    to: error.to,
    word: error.word,
    x: point?.x ?? c.left,
    y: point?.y ?? c.bottom + 2,
  });
}

function selectError(state: EditorState, error: SpellError) {
  return state.tr
    .setSelection(TextSelection.create(state.doc, error.from, error.to))
    .scrollIntoView();
}

export const SpellCheck = Extension.create({
  name: "spellCheck",

  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: spellCheckKey,
        state: {
          init: (_config, state) => buildAll(state),
          apply(tr, set, oldState, newState) {
            const meta = tr.getMeta(spellCheckKey) as "refresh" | { words: string[] } | undefined;
            if (meta === "refresh") return buildAll(newState);
            if (meta && spellService.enabled && !tr.docChanged)
              return rescanWords(set, newState, meta.words);
            if (!spellService.enabled) return DecorationSet.empty;
            const ranges: [number, number][] = [];
            if (tr.docChanged) {
              set = set.map(tr.mapping, tr.doc);
              tr.mapping.maps.forEach((map, i) => {
                const rest = tr.mapping.slice(i + 1);
                map.forEach((_a, _b, start, end) => {
                  ranges.push([rest.map(start, -1), rest.map(end, 1)]);
                });
              });
            }
            const oldHead = caret(oldState);
            const newHead = caret(newState);
            if (oldHead !== newHead || tr.docChanged) {
              if (oldHead !== null) {
                const h = tr.mapping.map(oldHead);
                ranges.push([h, h]);
              }
              if (newHead !== null) ranges.push([newHead, newHead]);
            }
            return ranges.length ? rescan(set, newState, ranges) : set;
          },
        },
        props: {
          decorations: (state) => spellCheckKey.getState(state),
          handleDOMEvents: {
            contextmenu: (view, event) => {
              const target = event.target as HTMLElement | null;
              const onError = target?.closest(".spell-error");
              let pos: number | null = null;
              if (onError) {
                pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? null;
              } else if (event.clientX === 0 && event.clientY === 0) {
                // Tecla Menú / Shift+F10: el evento no trae coordenadas.
                pos = view.state.selection.head;
              }
              const error = pos === null ? null : errorAt(view.state, pos);
              if (!error) return false;
              event.preventDefault();
              view.dispatch(selectError(view.state, error));
              showMenu(view, error, onError ? { x: event.clientX, y: event.clientY } : undefined);
              return true;
            },
          },
        },
        view: (view) => {
          let frame = 0;
          // Palabras pendientes de esta vuelta; `null`: hay que rehacer todo.
          let words: Set<string> | null = new Set();
          const unsubscribe = spellService.subscribe((changed) => {
            if (!changed) words = null;
            else if (words) for (const w of changed) words.add(w);
            if (frame) return;
            frame = requestAnimationFrame(() => {
              frame = 0;
              const these = words;
              words = new Set();
              // Nada que marcar distinto: sin transacción (cada una vuelve
              // a dibujar el editor; en un libro grande, una por tecla).
              if (these && spellService.enabled) {
                const set = spellCheckKey.getState(view.state);
                if (set && rescanWords(set, view.state, [...these]) === set) return;
              }
              dispatchQuietly(view, (state) =>
                state.tr.setMeta(spellCheckKey, these ? { words: [...these] } : "refresh"),
              );
            });
          });
          return {
            destroy: () => {
              unsubscribe();
              if (frame) cancelAnimationFrame(frame);
            },
          };
        },
      }),
    ];
  },

  addCommands() {
    return {
      nextSpellingError:
        () =>
        ({ state, tr, view, dispatch }) => {
          const errors = spellingErrors(state);
          if (!errors.length) return false;
          if (!dispatch) return true;
          const from = state.selection.to;
          const next = errors.find((e) => e.from >= from) ?? errors[0];
          // En la transacción del comando (Tiptap la despacha al final: una
          // propia, despachada antes, quedaría pisada por esta).
          tr.setSelection(TextSelection.create(tr.doc, next.from, next.to)).scrollIntoView();
          // Las coordenadas, ya con la selección y el desplazamiento hechos.
          requestAnimationFrame(() => {
            if (!view.isDestroyed) showMenu(view, next);
          });
          return true;
        },
    };
  },
});
