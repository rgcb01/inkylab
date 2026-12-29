import {
  mkdir,
  readDir,
  readTextFile,
  writeTextFile,
  remove,
  rename,
  exists,
  BaseDirectory,
} from "@tauri-apps/plugin-fs";
import { isTauri } from "@tauri-apps/api/core";
import { appLocalDataDir, join } from "@tauri-apps/api/path";
import { m } from "../i18n/index.svelte";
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
/** Borradores que no se pudieron leer: apartados, nunca borrados. */
export const UNREADABLE_DIR = `${RECOVERY_DIR}/unreadable`;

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
 * Aparta un borrador ilegible a `recovery/unreadable/` con un sufijo de
 * fecha (nunca reemplaza a otro apartado antes). Devuelve si se pudo.
 */
async function moveAside(name: string): Promise<boolean> {
  try {
    await mkdir(UNREADABLE_DIR, { baseDir: BaseDirectory.AppLocalData, recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await rename(`${RECOVERY_DIR}/${name}`, `${UNREADABLE_DIR}/${stamp}-${name}`, {
      oldPathBaseDir: BaseDirectory.AppLocalData,
      newPathBaseDir: BaseDirectory.AppLocalData,
    });
    return true;
  } catch {
    return false;
  }
}

async function unreadableFolderForDisplay(): Promise<string> {
  try {
    return await join(await appLocalDataDir(), RECOVERY_DIR, "unreadable");
  } catch {
    return UNREADABLE_DIR;
  }
}

/**
 * Se llama una vez al arrancar la app (ver AppShell.svelte): busca
 * borradores de recuperación reales en disco y los reabre como documentos.
 * Un borrador ilegible (JSON roto, esquema imposible…) no bloquea el
 * arranque y **nunca se borra**: puede contener el único rastro del trabajo
 * del usuario. Se aparta a `recovery/unreadable/` y se avisa con la ruta;
 * si ni siquiera se puede apartar, se deja donde está (se reintenta al
 * próximo arranque) y también se avisa. Devuelve cuántos documentos se
 * recuperaron (0 fuera de Tauri o sin borradores pendientes).
 */
export async function recoverUnsavedDocuments(): Promise<number> {
  if (!isTauri()) return 0;
  await ensureRecoveryDir();
  const entries = await readDir(RECOVERY_DIR, { baseDir: BaseDirectory.AppLocalData });
  let recovered = 0;
  let movedAside = 0;
  let stuck = 0;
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
        orientation: fields.orientation,
        headerFooter: fields.headerFooter,
        styleProfile: fields.styleProfile,
        styleOverrides: fields.styleOverrides,
        hyphenation: fields.hyphenation,
        sectionNumbers: fields.sectionNumbers,
        watermark: fields.watermark,
        lineNumbers: fields.lineNumbers,
      });
      if (fields.newerSchema) notices.reportError(newerSchemaMessage(fields.title));
      recovered++;
    } catch {
      if (await moveAside(entry.name)) movedAside++;
      else stuck++;
    }
  }
  if (movedAside > 0)
    notices.reportError(m.notice.unreadableDrafts(movedAside, await unreadableFolderForDisplay()));
  if (stuck > 0) notices.reportError(m.notice.unreadableDraftsStuck(stuck));
  return recovered;
}
