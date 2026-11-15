import { workspace, type OpenDocument } from "./workspaceState.svelte";
import { saveDocument, isPersistenceAvailable } from "./persistence";
import { clearRecoveryDraft, saveRecoveryDraft } from "./crashRecovery";
import { notices, describeError } from "./notices.svelte";

/**
 * Cierre de documentos sin pérdida de datos (auditoría, crítico 2).
 *
 * Antes, Ctrl+W / "Cerrar documento" / la "×" de la pestaña cerraban un
 * documento con cambios sin guardar sin preguntar — y para un documento
 * nunca guardado, además borraban su borrador de recuperación, así que el
 * contenido se perdía sin remedio. Ahora todo cierre pasa por
 * `requestCloseDocument`: si hay cambios sin guardar, se pide confirmación
 * explícita (Guardar / No guardar / Cancelar, ver ConfirmCloseDialog) y el
 * borrador solo se borra cuando el usuario eligió descartar.
 */

function createCloseFlow() {
  let pendingId = $state<string | undefined>(undefined);
  let saving = $state(false);
  const pending = $derived(workspace.documents.find((d) => d.id === pendingId));
  return {
    get pending() {
      return pending;
    },
    get saving() {
      return saving;
    },
    set saving(v: boolean) {
      saving = v;
    },
    setPending(id: string | undefined) {
      pendingId = id;
    },
  };
}

export const closeFlow = createCloseFlow();

function finalizeClose(doc: OpenDocument) {
  workspace.closeDocument(doc.id);
  // Un documento sin archivo propio solo vivía en su borrador de
  // recuperación; cerrarlo (ya confirmado o sin cambios) lo descarta.
  if (!doc.filePath) {
    clearRecoveryDraft(doc.id).catch((e: unknown) =>
      notices.reportError(
        `No se pudo borrar la copia de recuperación de «${doc.title}»: ${describeError(e)}`,
      ),
    );
  }
}

export function requestCloseDocument(id: string) {
  const doc = workspace.documents.find((d) => d.id === id);
  if (!doc) return;
  if (!doc.dirty) {
    finalizeClose(doc);
    return;
  }
  closeFlow.setPending(id);
}

export async function confirmCloseWithSave(): Promise<void> {
  const doc = closeFlow.pending;
  if (!doc || closeFlow.saving) return;
  closeFlow.saving = true;
  try {
    const saved = await saveDocument(doc);
    // Si el usuario canceló el diálogo de "Guardar como" o la escritura
    // falló (el error ya se muestra en los avisos), el documento NO se
    // cierra: cerrarlo perdería justo lo que se quiso guardar.
    if (saved && !doc.dirty) {
      closeFlow.setPending(undefined);
      finalizeClose(doc);
    }
  } finally {
    closeFlow.saving = false;
  }
}

export function confirmCloseDiscard() {
  const doc = closeFlow.pending;
  closeFlow.setPending(undefined);
  if (doc) finalizeClose(doc);
}

export function cancelClose() {
  closeFlow.setPending(undefined);
}

export function canSaveOnClose(): boolean {
  return isPersistenceAvailable();
}

/**
 * Al cerrar la ventana: vacía a disco todo cambio pendiente, sin esperar al
 * siguiente ciclo de autoguardado (antes se perdían hasta 15s de cambios).
 * Documentos con archivo propio se guardan en él; los nunca guardados, en
 * su borrador de recuperación (se reabren al próximo arranque). Devuelve
 * `false` si algo no pudo escribirse — el error ya quedó en los avisos.
 */
export async function flushAllBeforeExit(): Promise<boolean> {
  const results = await Promise.all(
    workspace.documents
      .filter((doc) => doc.dirty)
      .map(async (doc) => {
        if (doc.filePath) return saveDocument(doc);
        try {
          await saveRecoveryDraft(doc);
          return true;
        } catch (e) {
          notices.reportError(
            `No se pudo escribir la copia de recuperación de «${doc.title}»: ${describeError(e)}`,
          );
          return false;
        }
      }),
  );
  return results.every(Boolean);
}
