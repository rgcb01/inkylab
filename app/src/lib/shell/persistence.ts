import { save, open } from "@tauri-apps/plugin-dialog";
import { writeTextFile, readTextFile, rename, exists } from "@tauri-apps/plugin-fs";
import { recordVersion } from "./versionHistory";
import { isTauri } from "@tauri-apps/api/core";
import { workspace, type OpenDocument } from "./workspaceState.svelte";
import { recordRecentFile } from "./recentFiles";
import { clearRecoveryDraft } from "./crashRecovery";
import { notices, describeError } from "./notices.svelte";
import {
  buildDocumentPayload,
  migratePayloadFields,
  newerSchemaMessage,
  type DocumentFilePayload,
} from "./documentPayload";
import { m } from "../i18n/index.svelte";

/**
 * Persistencia local real (M06, ver ADR-0002 y docs/FILE_FORMAT.md):
 * guardar/abrir el documento activo como un archivo `.engnb` de verdad en
 * disco, con escritura atómica (temp + rename) y versión de esquema real
 * (tomada del propio core de Rust vía `file_schema_version`, el mismo
 * comando que existe desde M01).
 *
 * Solo funciona dentro de la app empaquetada de Tauri — en un navegador
 * plano (`npm run dev`/Playwright) no hay filesystem real, así que estas
 * funciones devuelven `false`/`undefined` en vez de fallar. Los comandos
 * que las usan (ver appCommands.ts) se deshabilitan explícitamente fuera
 * de Tauri, con un motivo visible, en vez de fallar en silencio.
 */

const FILE_EXTENSION = "engnb";
const FILE_FILTER = { name: "Scientific Ink", extensions: [FILE_EXTENSION] };

export function isPersistenceAvailable(): boolean {
  return typeof window !== "undefined" && isTauri();
}

function basenameWithoutExtension(path: string): string {
  const base = path.split(/[\\/]/).pop() ?? path;
  return base.replace(/\.[^.]+$/, "");
}

async function writeDocumentAtomically(path: string, doc: OpenDocument, title: string) {
  const payload = { ...(await buildDocumentPayload(doc)), title };
  const tmpPath = `${path}.tmp`;
  const text = JSON.stringify(payload, null, 2);
  await writeTextFile(tmpPath, text);
  // Escritura atómica (ADR-0002): se escribe aparte y se renombra, nunca
  // se sobrescribe el archivo original directamente.
  await rename(tmpPath, path);
  return text;
}

/**
 * Cola de escrituras por documento (auditoría, crítico 4): sin esto, un
 * tick de autoguardado y un Ctrl+S simultáneos escribían a la vez el mismo
 * `<ruta>.tmp` y competían por el `rename`. Cada escritura de un documento
 * espera a que termine la anterior del mismo documento.
 */
const writeQueues = new Map<string, Promise<unknown>>();

function enqueueWrite<T>(docId: string, task: () => Promise<T>): Promise<T> {
  const previous = writeQueues.get(docId) ?? Promise.resolve();
  const next = previous.then(task, task);
  const settled = next.catch(() => {});
  writeQueues.set(docId, settled);
  void settled.then(() => {
    if (writeQueues.get(docId) === settled) writeQueues.delete(docId);
  });
  return next;
}

/**
 * Escribe `doc` en `path` y solo lo marca limpio si nadie lo modificó
 * durante la escritura (comparando `revision`). Si el usuario editó
 * mientras tanto, queda sucio y el siguiente guardado incluye esos
 * cambios — antes, `dirty = false` se aplicaba después y los ocultaba.
 */
async function writeAndMarkClean(path: string, doc: OpenDocument, title: string, auto = false) {
  const revisionAtStart = doc.revision;
  const text = await writeDocumentAtomically(path, doc, title);
  if (doc.revision === revisionAtStart) doc.dirty = false;
  // Historial de versiones (ADR-0093): si falla, el archivo ya quedó
  // guardado; solo se avisa.
  await recordVersion(path, text, auto).catch((e: unknown) =>
    notices.reportError(m.notice.versionFailed(title, describeError(e))),
  );
}

/**
 * Guarda el documento en su archivo (o pide ruta si nunca se guardó).
 * Nunca lanza: un fallo se muestra al usuario (ver notices.svelte.ts) y se
 * devuelve `false`, para que quien llama (p. ej. cerrar el documento) no
 * actúe como si estuviera guardado.
 */
export async function saveDocument(
  doc: OpenDocument,
  opts: { auto?: boolean } = {},
): Promise<boolean> {
  if (!isPersistenceAvailable()) return false;
  if (!doc.filePath) return saveDocumentAs(doc);
  const path = doc.filePath;
  try {
    await enqueueWrite(doc.id, () => writeAndMarkClean(path, doc, doc.title, opts.auto));
    return true;
  } catch (e) {
    notices.reportError(m.notice.saveFailed(doc.title, path, describeError(e)));
    return false;
  }
}

/**
 * Primera escritura de `doc` en `path` (nunca guardado antes, o a una ruta
 * nueva): el archivo se escribe ya con el título que da la ruta, pero
 * `doc.title`/`doc.filePath` solo cambian si la escritura tuvo éxito — antes
 * el título se renombraba aunque el guardado fallara, aparentando un
 * guardado que no ocurrió. Comparte lógica entre `saveDocumentAs` (ruta del
 * diálogo nativo) y `saveNewDocumentToPath` (ruta ya decidida, p. ej. un
 * cuaderno nuevo dentro de un proyecto — ver `projectFiles.ts`, ADR-0008).
 */
async function saveAsNewFile(doc: OpenDocument, path: string): Promise<boolean> {
  const newTitle = basenameWithoutExtension(path);
  try {
    await enqueueWrite(doc.id, () => writeAndMarkClean(path, doc, newTitle));
  } catch (e) {
    notices.reportError(m.notice.saveFailed(newTitle, path, describeError(e)));
    return false;
  }
  doc.title = newTitle;
  doc.filePath = path;
  doc.recovered = false;
  recordRecentFile(path, doc.title);
  // Ahora el documento tiene un archivo real propio — cualquier borrador de
  // recuperación de cuando todavía no se había guardado a mano ya no hace
  // falta (ver crashRecovery.ts).
  void clearRecoveryDraft(doc.id);
  return true;
}

export async function saveDocumentAs(doc: OpenDocument): Promise<boolean> {
  if (!isPersistenceAvailable()) return false;
  let path: string | null;
  try {
    path = await save({
      filters: [FILE_FILTER],
      defaultPath: `${doc.title}.${FILE_EXTENSION}`,
    });
  } catch (e) {
    notices.reportError(m.notice.saveDialogFailed(describeError(e)));
    return false;
  }
  if (!path) return false;
  return saveAsNewFile(doc, path);
}

/** Guarda un documento recién creado directamente en `path`, sin pasar por
    el diálogo nativo (ADR-0008: un cuaderno nuevo dentro de un proyecto ya
    sabe dónde va, en `<proyecto>/notebooks/`). */
export async function saveNewDocumentToPath(doc: OpenDocument, path: string): Promise<boolean> {
  if (!isPersistenceAvailable()) return false;
  return saveAsNewFile(doc, path);
}

/**
 * Abre un archivo `.engnb` dado directamente su ruta, sin pasar por el
 * diálogo nativo — usado tanto después de elegir el archivo en
 * `openDocumentFromDisk` como al reabrir uno de "Recientes"
 * (`openRecentFile`), para no duplicar el parseo/migración de esquema.
 * Si el archivo ya no existe (se borró, se movió o está en una unidad
 * desconectada), se avisa al usuario y se devuelve `undefined`. La entrada
 * de recientes NO se quita sola (D04): una unidad USB o de red puede volver
 * a estar disponible; quitarla es decisión del usuario (botón "Quitar" en
 * Recientes, que nunca toca el archivo real).
 */
async function openDocumentFromPath(path: string): Promise<OpenDocument | undefined> {
  let found: boolean;
  try {
    found = await exists(path);
  } catch (e) {
    notices.reportError(m.notice.openFailed(path, describeError(e)));
    return undefined;
  }
  if (!found) {
    notices.reportError(m.notice.notFound(path));
    return undefined;
  }
  let fields: ReturnType<typeof migratePayloadFields>;
  try {
    const raw = await readTextFile(path);
    const parsed = JSON.parse(raw) as DocumentFilePayload;
    fields = migratePayloadFields(parsed);
  } catch (e) {
    notices.reportError(m.notice.openFailed(path, describeError(e)));
    return undefined;
  }
  const doc = workspace.openFromFile({
    title: fields.title,
    content: fields.content,
    filePath: path,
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
  if (fields.newerSchema) notices.reportError(newerSchemaMessage(path));
  recordRecentFile(path, doc.title);
  return doc;
}

export async function openDocumentFromDisk(): Promise<OpenDocument | undefined> {
  if (!isPersistenceAvailable()) return undefined;
  let picked: string | string[] | null;
  try {
    picked = await open({ multiple: false, filters: [FILE_FILTER] });
  } catch (e) {
    notices.reportError(m.notice.openDialogFailed(describeError(e)));
    return undefined;
  }
  if (!picked || Array.isArray(picked)) return undefined;
  return openDocumentFromPath(picked);
}

export async function openRecentFile(path: string): Promise<OpenDocument | undefined> {
  if (!isPersistenceAvailable()) return undefined;
  return openDocumentFromPath(path);
}

/**
 * D04 — estado de existencia de los recientes, para marcar "No
 * encontrado" en la lista sin quitarlos. `undefined` = no se puede saber
 * (fuera de la app de escritorio o error de permisos): la UI no debe
 * afirmar que falta.
 */
export async function checkFilesExist(
  paths: string[],
): Promise<Record<string, boolean | undefined>> {
  const result: Record<string, boolean | undefined> = {};
  if (!isPersistenceAvailable()) return result;
  await Promise.all(
    paths.map(async (p) => {
      try {
        result[p] = await exists(p);
      } catch {
        result[p] = undefined;
      }
    }),
  );
  return result;
}
