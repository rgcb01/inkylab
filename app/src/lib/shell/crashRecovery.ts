import {
  mkdir,
  readDir,
  readTextFile,
  writeTextFile,
  remove,
  exists,
  BaseDirectory,
} from "@tauri-apps/plugin-fs";
import { isTauri } from "@tauri-apps/api/core";
import { notices } from "./notices.svelte";
import { workspace, type OpenDocument } from "./workspaceState.svelte";
import {
  buildDocumentPayload,
  migratePayloadFields,
  newerSchemaMessage,
  type DocumentFilePayload,
} from "./documentPayload";

/**
 * Recuperación ante cierre inesperado para documentos que NUNCA se
 * guardaron a mano (M06, continuación) — ver docs/FILE_FORMAT.md.
 *
 * Un documento que ya tiene `filePath` se autoguarda directamente en su
 * propio archivo real (ver autosave.ts/persistence.ts); uno sin `filePath`
 * no tiene dónde — antes de esta porción, cerrar la app (a propósito o por
 * un cierre inesperado) sin haber guardado a mano lo perdía del todo. Ahora
 * se escribe un borrador periódico en una carpeta de recuperación privada
 * de la app (`$APPLOCALDATA/recovery/<id>.engnb`, nunca visible como
 * archivo del usuario), que se relee al arrancar la app y vuelve a abrir
 * como un documento real (todavía sin guardar a mano — el usuario sigue
 * teniendo que elegir dónde guardarlo con "Guardar como").
 */

const RECOVERY_DIR = "recovery";

function recoveryPath(id: string): string {
  return `${RECOVERY_DIR}/${id}.engnb`;
}

async function ensureRecoveryDir(): Promise<void> {
  await mkdir(RECOVERY_DIR, { baseDir: BaseDirectory.AppLocalData, recursive: true });
}

export async function saveRecoveryDraft(doc: OpenDocument): Promise<void> {
  if (!isTauri()) return;
  await ensureRecoveryDir();
  const payload = await buildDocumentPayload(doc);
  await writeTextFile(recoveryPath(doc.id), JSON.stringify(payload, null, 2), {
    baseDir: BaseDirectory.AppLocalData,
  });
}

export async function clearRecoveryDraft(id: string): Promise<void> {
  if (!isTauri()) return;
  const path = recoveryPath(id);
  if (await exists(path, { baseDir: BaseDirectory.AppLocalData })) {
    await remove(path, { baseDir: BaseDirectory.AppLocalData });
  }
}

/**
 * Se llama una vez al arrancar la app (ver AppShell.svelte): busca
 * borradores de recuperación reales en disco y los reabre como documentos.
 * Un borrador corrupto/ilegible se descarta silenciosamente (se borra, no
 * bloquea el arranque) en vez de lanzar una excepción no manejada — es un
 * archivo interno de la app, no algo que el usuario pueda reparar a mano.
 * Devuelve cuántos documentos se recuperaron (0 fuera de Tauri o sin
 * borradores pendientes).
 */
export async function recoverUnsavedDocuments(): Promise<number> {
  if (!isTauri()) return 0;
  await ensureRecoveryDir();
  const entries = await readDir(RECOVERY_DIR, { baseDir: BaseDirectory.AppLocalData });
  let recovered = 0;
  for (const entry of entries) {
    if (!entry.isFile || !entry.name.endsWith(".engnb")) continue;
    const path = `${RECOVERY_DIR}/${entry.name}`;
    try {
      const raw = await readTextFile(path, { baseDir: BaseDirectory.AppLocalData });
      const parsed = JSON.parse(raw) as DocumentFilePayload;
      const fields = migratePayloadFields(parsed);
      workspace.restoreRecoveredDocument({
        id: parsed.id,
        title: fields.title,
        content: fields.content,
        pageSize: fields.pageSize,
        margins: fields.margins,
        headerFooter: fields.headerFooter,
      });
      if (fields.newerSchema) notices.reportError(newerSchemaMessage(fields.title));
      recovered++;
    } catch {
      await remove(path, { baseDir: BaseDirectory.AppLocalData }).catch(() => {});
    }
  }
  return recovered;
}
