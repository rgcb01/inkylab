import { save, open } from "@tauri-apps/plugin-dialog";
import { writeTextFile, readTextFile, rename } from "@tauri-apps/plugin-fs";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { workspace, type OpenDocument } from "./workspaceState.svelte";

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
const FILE_FILTER = { name: "Engineering Notebook", extensions: [FILE_EXTENSION] };

type DocumentFilePayload = {
  schemaVersion: number;
  id: string;
  title: string;
  content: string;
};

export function isPersistenceAvailable(): boolean {
  return typeof window !== "undefined" && isTauri();
}

function basenameWithoutExtension(path: string): string {
  const base = path.split(/[\\/]/).pop() ?? path;
  return base.replace(/\.[^.]+$/, "");
}

async function writeDocumentAtomically(path: string, doc: OpenDocument): Promise<void> {
  const payload: DocumentFilePayload = {
    schemaVersion: await invoke<number>("file_schema_version"),
    id: doc.id,
    title: doc.title,
    content: doc.content,
  };
  const tmpPath = `${path}.tmp`;
  await writeTextFile(tmpPath, JSON.stringify(payload, null, 2));
  // Escritura atómica (ADR-0002): se escribe aparte y se renombra, nunca
  // se sobrescribe el archivo original directamente.
  await rename(tmpPath, path);
}

export async function saveDocument(doc: OpenDocument): Promise<boolean> {
  if (!isPersistenceAvailable()) return false;
  if (!doc.filePath) return saveDocumentAs(doc);
  await writeDocumentAtomically(doc.filePath, doc);
  doc.dirty = false;
  return true;
}

export async function saveDocumentAs(doc: OpenDocument): Promise<boolean> {
  if (!isPersistenceAvailable()) return false;
  const path = await save({
    filters: [FILE_FILTER],
    defaultPath: `${doc.title}.${FILE_EXTENSION}`,
  });
  if (!path) return false;
  // El título se renombra ANTES de escribir: así el `title` guardado dentro
  // del archivo coincide con el nombre real en disco (detectado por
  // verificación nativa real — antes el archivo quedaba con el título
  // viejo, y al reabrirlo mostraba un nombre distinto al de su propio
  // nombre de archivo).
  doc.title = basenameWithoutExtension(path);
  await writeDocumentAtomically(path, doc);
  doc.filePath = path;
  doc.dirty = false;
  return true;
}

export async function openDocumentFromDisk(): Promise<OpenDocument | undefined> {
  if (!isPersistenceAvailable()) return undefined;
  const picked = await open({ multiple: false, filters: [FILE_FILTER] });
  if (!picked || Array.isArray(picked)) return undefined;
  const raw = await readTextFile(picked);
  const parsed = JSON.parse(raw) as DocumentFilePayload;
  // Migraciones de esquema futuras irían aquí (ver docs/FILE_FORMAT.md);
  // por ahora solo existe la versión 0.
  return workspace.openFromFile({
    title: parsed.title,
    content: parsed.content,
    filePath: picked,
  });
}
