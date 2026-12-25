import type { EditorView } from "@tiptap/pm/view";

/**
 * Menú de sugerencias de una palabra mal escrita (ADR-0025): clic
 * derecho sobre ella, la tecla Menú / Shift+F10 con el cursor dentro, o
 * «Siguiente error» (F7). SpellMenu.svelte lo dibuja; este estado solo
 * dice dónde y para qué palabra.
 */
export type SpellMenuState = {
  view: EditorView;
  from: number;
  to: number;
  word: string;
  x: number;
  y: number;
};

let current = $state<SpellMenuState | null>(null);

export const spellMenu = {
  get current() {
    return current;
  },
  open(state: SpellMenuState) {
    current = state;
  },
  close() {
    current = null;
  },
};
