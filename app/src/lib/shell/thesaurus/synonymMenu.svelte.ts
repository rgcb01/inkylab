import type { EditorView } from "@tiptap/pm/view";

/**
 * Menú de sinónimos (ADR-0095): Revisar › Sinónimos o Mayús+F7 con el
 * cursor en una palabra. SynonymMenu.svelte lo dibuja; este estado dice
 * dónde y para qué palabra.
 */
export type SynonymMenuState = {
  view: EditorView;
  from: number;
  to: number;
  word: string;
  x: number;
  y: number;
};

let current = $state<SynonymMenuState | null>(null);

export const synonymMenu = {
  get current() {
    return current;
  },
  open(state: SynonymMenuState) {
    current = state;
  },
  close() {
    current = null;
  },
};
