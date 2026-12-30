import { Extension, InputRule } from "@tiptap/core";

/**
 * Autocorrección (ADR-0070), como la de Word: al escribir `->` queda →,
 * `+-` queda ±, etc. Ctrl+Z (o Retroceso) justo después regresa lo que
 * se escribió. No actúa en código. Se apaga en Revisar › Revisión.
 */

/** Lo que se escribe → lo que queda. El orden importa: «<->» y «<=>»
    se arman sobre «←» y «≤», que ya se cambiaron al escribir. */
export const AUTOCORRECTIONS: [string, string][] = [
  ["->", "→"],
  ["←>", "↔"],
  ["<-", "←"],
  ["≤>", "⇔"],
  ["=>", "⇒"],
  ["<=", "≤"],
  [">=", "≥"],
  ["!=", "≠"],
  ["+-", "±"],
  ["~=", "≈"],
  ["(c)", "©"],
  ["(r)", "®"],
  ["...", "…"],
];

const AUTOCORRECT_KEY = "ink.autocorrect";

function readEnabled(): boolean {
  try {
    return localStorage.getItem(AUTOCORRECT_KEY) !== "off";
  } catch {
    return true;
  }
}

/** Preferencia de la máquina, como la ortografía (no del documento). */
class AutocorrectPref {
  enabled = $state(readEnabled());
  setEnabled(on: boolean) {
    this.enabled = on;
    try {
      localStorage.setItem(AUTOCORRECT_KEY, on ? "on" : "off");
    } catch {
      // Sin almacenamiento: vale para esta sesión.
    }
  }
}

export const autocorrectPref = new AutocorrectPref();

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const Autocorrect = Extension.create({
  name: "autocorrect",
  // Antes que el historial: Ctrl+Z deshace primero la corrección.
  priority: 1000,

  addInputRules() {
    return AUTOCORRECTIONS.map(
      ([from, to]) =>
        new InputRule({
          find: new RegExp(`${escape(from)}$`),
          handler: ({ state, range }) => {
            if (!autocorrectPref.enabled) return null;
            state.tr.insertText(to, range.from, range.to);
          },
        }),
    );
  },

  addKeyboardShortcuts() {
    return {
      "Mod-z": () => this.editor.commands.undoInputRule(),
    };
  },
});
