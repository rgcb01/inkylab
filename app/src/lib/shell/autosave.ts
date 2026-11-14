import { workspace } from "./workspaceState.svelte";
import { saveDocument } from "./persistence";

/**
 * Autoguardado real (M06, continuación) — ver docs/FILE_FORMAT.md.
 *
 * Alcance deliberadamente acotado: solo reguarda en su propio archivo los
 * documentos que YA se guardaron al menos una vez (`doc.filePath` existe) y
 * tienen cambios sin guardar. Nunca abre un diálogo (eso interrumpiría al
 * usuario sin que lo pidiera) y nunca inventa una ruta nueva para un
 * documento que nunca se guardó — ese caso (recuperación tras cierre
 * inesperado de un documento sin guardar) queda fuera de esta porción, ver
 * docs/PROJECT_STATUS.md.
 *
 * `saveDocument` ya es un no-op seguro fuera del WebView de Tauri
 * (`isPersistenceAvailable()` devuelve false), así que este temporizador
 * puede correr siempre sin comprobar el entorno por separado.
 */

export const AUTOSAVE_INTERVAL_MS = 15_000;

let timer: ReturnType<typeof setInterval> | undefined;

function autosaveTick(): void {
  for (const doc of workspace.documents) {
    if (doc.dirty && doc.filePath) {
      void saveDocument(doc);
    }
  }
}

export function startAutosave(): void {
  if (timer) return;
  timer = setInterval(autosaveTick, AUTOSAVE_INTERVAL_MS);
}

export function stopAutosave(): void {
  if (timer) {
    clearInterval(timer);
    timer = undefined;
  }
}
