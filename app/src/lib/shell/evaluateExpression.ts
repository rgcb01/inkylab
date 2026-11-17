import { invoke, isTauri } from "@tauri-apps/api/core";
import { m, i18n } from "../i18n/index.svelte";

/**
 * Primera porción real de M08 (motor de expresiones científicas): evalúa
 * una expresión aritmética invocando el comando real `evaluate_expression`
 * del core de Rust (`crates/engineering-core/src/expression.rs`) — nunca
 * reimplementado en TypeScript, por CLAUDE.md ("nunca duplicar lógica
 * científica/de negocio en TypeScript").
 *
 * Solo funciona dentro de la app empaquetada de Tauri — igual que
 * `persistence.ts`, fuera de Tauri (navegador plano / Playwright) no hay
 * comando IPC real al que llamar, así que se devuelve un error visible en
 * vez de fallar en silencio o inventar un evaluador en JS.
 */

export type EvaluationOutcome = { ok: true; value: number } | { ok: false; error: string };

export function isEvaluationAvailable(): boolean {
  return typeof window !== "undefined" && isTauri();
}

export async function evaluateExpression(expression: string): Promise<EvaluationOutcome> {
  if (!isEvaluationAvailable()) {
    return { ok: false, error: m.math.evaluationDesktopOnly };
  }
  try {
    const value = await invoke<number>("evaluate_expression", { expression, locale: i18n.locale });
    return { ok: true, value };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}
