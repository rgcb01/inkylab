import { activeEditorState } from "./activeEditorState.svelte";

/**
 * Ecuación "actual": la última `<math-field>` del documento que tuvo el
 * foco, mientras el usuario no haya pasado a otra cosa. Decide si se
 * muestra la pestaña contextual "Herramientas de ecuación" y dónde insertan
 * las estructuras de la pestaña Matemáticas.
 *
 * Reglas (docs/RIBBON_SPEC.md §Pestañas contextuales):
 * - Foco en una ecuación → esa es la actual.
 * - Foco en la cinta o en uno de sus menús → se conserva (el usuario va a
 *   usar un comando sobre ella; los botones de la cinta no roban el foco
 *   al pulsarlos con el ratón).
 * - Foco en cualquier otro sitio (texto de la página, paneles, paleta) →
 *   no hay ecuación actual.
 */

let field = $state<HTMLElement | null>(null);

export const mathContext = {
  get field(): HTMLElement | null {
    void activeEditorState.version; // se borró la ecuación → ya no está
    return field?.isConnected ? field : null;
  },
  get isBlock(): boolean {
    return !!this.field?.closest(".math-node-block");
  },
};

/** Una ecuación recién insertada es la actual desde ya, aunque MathLive
    tarde unos milisegundos en darle el foco (sin esto, una estructura
    pulsada en ese intervalo creaba una segunda ecuación). */
export function setCurrentMathField(el: HTMLElement) {
  field = el;
}

export function trackMathContext(): () => void {
  const onFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.tagName === "MATH-FIELD" && target.closest(".editor-slot")) {
      field = target;
      return;
    }
    if (target.closest(".ribbon")) return;
    field = null;
  };
  document.addEventListener("focusin", onFocusIn);
  return () => document.removeEventListener("focusin", onFocusIn);
}
