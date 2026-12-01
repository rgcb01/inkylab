/* eslint-disable svelte/prefer-svelte-reactivity --
   Mapa interno, no reactivo a propósito: la reactividad la da `version`
   (una sola señal por evaluación, no una por gráfica). */
/**
 * Resultados de muestreo de cada gráfica del documento (M11, ADR-0010), por
 * editor y por id de bloque. Los escribe el plugin compartido
 * (`PlotExtension.ts`, `plotPlugin`) con lo que devuelve el núcleo de Rust
 * (`evaluate_plots`); los lee cada bloque de gráfica para trazar su curva.
 * `version` sube con cada evaluación para que Svelte relea.
 */

export type PlotSample = {
  x: number;
  y: number | null;
  error: string | null;
  /** Etiqueta de una barra (quinta porción, ADR-0010, `kind === "bars"`);
      `undefined`/`null` para una función o un dataset. */
  label?: string | null;
};

export type PlotResult = {
  id: string;
  dimensions?: { x: string; y: string };
  samples: PlotSample[];
  /** Diagnóstico de toda la gráfica (no parsea, o una referencia que no
      resuelve) — a diferencia de un error de dominio en un punto (que va en
      su propio `PlotSample`), este detiene el muestreo entero. */
  error: string | null;
};

const store = new WeakMap<object, Map<string, PlotResult>>();
const listeners = new WeakMap<object, Set<() => void>>();
let version = $state(0);

export const plotResults = {
  get version() {
    return version;
  },
  get(editor: object, id: string): PlotResult | undefined {
    return store.get(editor)?.get(id);
  },
  set(editor: object, results: PlotResult[]) {
    store.set(editor, new Map(results.map((r) => [r.id, r])));
    version += 1;
    listeners.get(editor)?.forEach((fn) => fn());
  },
  subscribe(editor: object, fn: () => void): () => void {
    let set = listeners.get(editor);
    if (!set) listeners.set(editor, (set = new Set()));
    set.add(fn);
    return () => set.delete(fn);
  },
};
