/* eslint-disable svelte/prefer-svelte-reactivity --
   Mapa interno, no reactivo a propósito: la reactividad la da `version`
   (una sola señal por evaluación, no una por circuito) — mismo criterio
   que plotResults.svelte.ts. */
/**
 * Resultado de resolver cada bloque `circuit` del documento (M13, segunda
 * porción, ADR-0014 §Pendiente), por editor y por id de bloque. Lo escribe
 * `circuitSolvePlugin` (CircuitExtension.ts) con lo que devuelve el núcleo
 * de Rust (`solve_circuits`); lo lee la misma `NodeView` para dibujar la
 * corriente del lazo y la caída de cada resistencia, o el diagnóstico si
 * la topología no es una malla serie válida.
 */

/** `phaseDeg` solo está presente cuando el lazo tiene fuente AC
    (décima-segunda porción, ADR-0014 §Pendiente): `solve_series` (DC)
    nunca lo manda, `solve_series_ac` siempre lo manda — nunca inferido
    ni asumido 0 por default, para que un consumidor no pueda confundir
    "sin fase" con "fase cero" (una corriente puramente resistiva en AC
    SÍ tiene fase 0°, pero sigue siendo AC). */
export type FormattedQuantity = {
  value: number;
  displayValue: number;
  unit: string;
  phaseDeg?: number;
};

export type CircuitComponentSolution = {
  id: string;
  current: FormattedQuantity;
  /** Solo una resistencia tiene caída de tensión propia; `undefined` para
      la fuente. */
  voltageDrop?: FormattedQuantity;
};

export type CircuitSolution = {
  id: string;
  /** Ausente mientras no hay resultado (p. ej. el circuito no tiene
      cables todavía — `circuitSolvePlugin` nunca lo manda a resolver).
      También ausente con un resultado de análisis nodal (décima-quinta
      porción, ramas en paralelo o varias fuentes): ahí no existe una sola
      corriente del lazo, cada componente trae la suya. */
  current?: FormattedQuantity;
  components: CircuitComponentSolution[];
  error: string | null;
};

const store = new WeakMap<object, Map<string, CircuitSolution>>();
const listeners = new WeakMap<object, Set<() => void>>();
let version = $state(0);

export const circuitSolutions = {
  get version() {
    return version;
  },
  get(editor: object, id: string): CircuitSolution | undefined {
    return store.get(editor)?.get(id);
  },
  set(editor: object, results: CircuitSolution[]) {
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
