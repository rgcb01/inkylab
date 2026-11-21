/* eslint-disable svelte/prefer-svelte-reactivity --
   Mapas y conjuntos internos, no reactivos a propósito: la reactividad la
   da `version` (una sola señal por evaluación, no una por bloque). */
/**
 * Resultados del cálculo vivo de cada documento (ADR-0007), por editor y
 * por id de bloque. Los escribe el plugin de la hoja (CalculationExtension)
 * con lo que devuelve el núcleo de Rust; los leen los bloques (para pintar
 * su resultado) y el inspector (qué define, qué usa). `version` sube con
 * cada evaluación para que Svelte relea.
 */

export type CalcResult = {
  id: string;
  /** Nombre que define el bloque (`R` en `R := 4.7`). */
  defines: string | null;
  /** Nombres que usa, en orden. */
  uses: string[];
  /** Valor en SI. */
  value: number | null;
  /** Valor en la unidad mostrada (`29.375` para 0.029375 W) y esa unidad
      (`mW`; "" sin dimensión). Los elige el núcleo (units.rs). */
  displayValue?: number | null;
  unit?: string;
  /** Dimensión en unidades base SI (`kg·m²/s³`; `1` sin dimensión). */
  dimension?: string;
  /** Diagnóstico en el idioma de la interfaz. */
  error: string | null;
};

const store = new WeakMap<object, Map<string, CalcResult>>();
// Callbacks de los bloques de un editor (código fuera de Svelte).
const listeners = new WeakMap<object, Set<() => void>>();
let version = $state(0);

export const calculationResults = {
  get version() {
    return version;
  },
  get(editor: object, id: string): CalcResult | undefined {
    return store.get(editor)?.get(id);
  },
  /** Bloque que define `name` en ese editor, si hay exactamente uno. */
  definer(editor: object, name: string): CalcResult | undefined {
    const all = [...(store.get(editor)?.values() ?? [])].filter((r) => r.defines === name);
    return all.length === 1 ? all[0] : undefined;
  },
  /** Bloques que usan `name`. */
  usersOf(editor: object, name: string): CalcResult[] {
    return [...(store.get(editor)?.values() ?? [])].filter((r) => r.uses.includes(name));
  },
  set(editor: object, results: CalcResult[]) {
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

/**
 * Valor para mostrar: 6 cifras significativas, punto decimal (el mismo que
 * se escribe en las expresiones). El valor completo va en el título y en el
 * inspector: lo mostrado nunca cambia lo calculado (ADR-0007 §7).
 */
export function formatValue(v: number): string {
  return String(Number(v.toPrecision(6)));
}

/** Resultado para mostrar: valor redondeado y su unidad (`29.375 mW`). */
export function formatResult(r: CalcResult): string {
  const v = r.displayValue ?? r.value;
  if (v === null || v === undefined) return "";
  return r.unit ? `${formatValue(v)} ${r.unit}` : formatValue(v);
}

/** Lo mismo con todas las cifras. */
export function fullResult(r: CalcResult): string {
  const v = r.displayValue ?? r.value;
  if (v === null || v === undefined) return "";
  return r.unit ? `${v} ${r.unit}` : String(v);
}
