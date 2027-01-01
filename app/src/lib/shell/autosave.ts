import { workspace } from "./workspaceState.svelte";
import { saveDocument } from "./persistence";
import { saveRecoveryDraft } from "./crashRecovery";
import { notices, describeError } from "./notices.svelte";
import { m } from "../i18n/index.svelte";

/**
 * Autoguardado real (M06, continuación) — ver docs/FILE_FORMAT.md.
 *
 * Dos casos por documento sucio:
 * - Si ya se guardó a mano al menos una vez (`doc.filePath` existe): se
 *   reguarda en su propio archivo real (ver `saveDocument`). Nunca abre un
 *   diálogo — eso interrumpiría al usuario sin que lo pidiera.
 * - Si nunca se guardó a mano: se escribe un borrador de recuperación (ver
 *   crashRecovery.ts) en vez de inventarle una ruta — el documento sigue
 *   marcado como "sin guardar" hasta que el usuario elija dónde guardarlo.
 *
 * `saveDocument`/`saveRecoveryDraft` ya son no-ops seguros fuera del
 * WebView de Tauri, así que este temporizador puede correr siempre sin
 * comprobar el entorno por separado.
 */

export const AUTOSAVE_INTERVAL_MS = 15_000;

let timer: ReturnType<typeof setInterval> | undefined;

function autosaveTick(): void {
  for (const doc of workspace.documents) {
    if (!doc.dirty) continue;
    if (doc.filePath) {
      void saveDocument(doc, { auto: true });
    } else {
      saveRecoveryDraft(doc).catch((e: unknown) =>
        notices.reportError(m.notice.recoveryWriteFailed(doc.title, describeError(e))),
      );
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
