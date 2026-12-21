/* eslint-disable svelte/prefer-svelte-reactivity --
   Mapa interno, no reactivo a propósito: la reactividad la da `version`
   (una sola señal por resolución) — mismo criterio que
   circuitSolutions.svelte.ts. */
/**
 * Reacciones de cada bloque `freeBody` del documento (M14, ADR-0015), por
 * editor y por id de bloque. Lo escribe el plugin de resolución de
 * `FreeBodyExtension.ts` con lo que devuelve `solve_free_bodies` (Rust);
 * lo lee la misma `NodeView` para dibujar las reacciones o el
 * diagnóstico.
 */

export type ShownQuantity = { value: number; displayValue: number; unit: string };

export type FreeBodyReaction = {
  id: string;
  fx: ShownQuantity;
  fy: ShownQuantity;
  /** Solo un empotramiento. */
  moment: ShownQuantity | null;
  /** Solo un rodillo: reacción con signo a lo largo de su dirección. */
  normal: ShownQuantity | null;
};

/** Punto de los diagramas, en SI (m, N, N·m): solo para dibujar la forma. */
export type DiagramPoint = { x: number; shear: number; moment: number };
/** Extremo de un diagrama con su posición, ambos ya presentados por Rust. */
export type DiagramExtreme = { x: ShownQuantity; value: ShownQuantity };
export type BeamDiagram = {
  points: DiagramPoint[];
  maxShear: DiagramExtreme;
  maxMoment: DiagramExtreme;
  minMoment: DiagramExtreme;
};

export type FreeBodySolution = {
  id: string;
  /** Valor ya presentado de cada carga (un par en N·m, nunca en J); `null`
      si su definición falló. Llega aunque la estática dé un diagnóstico. */
  loads: { id: string; value: ShownQuantity | null; endValue: ShownQuantity | null }[];
  reactions: FreeBodyReaction[];
  residualForce: ShownQuantity | null;
  residualMoment: ShownQuantity | null;
  /** Diagramas de cortante y momento (solo con solución). */
  diagram: BeamDiagram | null;
  error: string | null;
};

const store = new WeakMap<object, Map<string, FreeBodySolution>>();
const listeners = new WeakMap<object, Set<() => void>>();
let version = $state(0);

export const freeBodySolutions = {
  get version() {
    return version;
  },
  get(editor: object, id: string): FreeBodySolution | undefined {
    return store.get(editor)?.get(id);
  },
  set(editor: object, results: FreeBodySolution[]) {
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
