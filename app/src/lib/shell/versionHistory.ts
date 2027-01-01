import {
  mkdir,
  readDir,
  readTextFile,
  remove,
  writeTextFile,
  BaseDirectory,
} from "@tauri-apps/plugin-fs";
import { isTauri } from "@tauri-apps/api/core";

/**
 * Historial de versiones (ADR-0093), como el de Word pero en el equipo:
 * al guardar en su archivo, el documento deja además una copia fechada
 * en la carpeta privada de la app (`$APPLOCALDATA/history/<clave>/`).
 *
 * - La clave sale de la ruta del archivo (SHA-256): el `id` del documento
 *   cambia en cada sesión, la ruta no. «Guardar como» empieza otro
 *   historial, como en Word.
 * - Ctrl+S deja una copia si la última tiene más de un minuto; el
 *   autoguardado, si tiene más de diez. Quedan las 50 más nuevas.
 * - Un documento que nunca se guardó no tiene historial (lo cubre la
 *   recuperación, crashRecovery.ts).
 *
 * Fuera de la app de escritorio todo es un no-op seguro.
 */

const HISTORY_DIR = "history";
export const MANUAL_GAP_MS = 60_000;
export const AUTO_GAP_MS = 10 * 60_000;
export const MAX_VERSIONS = 50;

const base = { baseDir: BaseDirectory.AppLocalData };

export type VersionEntry = { name: string; date: Date };

/** Carpeta del historial de un archivo. */
export async function historyKey(filePath: string): Promise<string> {
  const normalized = filePath.replace(/\\/g, "/").toLowerCase();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(digest).slice(0, 16), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

const dirOf = (key: string) => `${HISTORY_DIR}/${key}`;

/** `2027-01-01T10-15-30-123Z.engnb` ↔ su fecha. */
const nameOf = (d: Date) => `${d.toISOString().replace(/[:.]/g, "-")}.engnb`;
function dateOf(name: string): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.engnb$/.exec(name);
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Las versiones guardadas de un archivo, la más nueva primero. */
export async function listVersions(filePath: string): Promise<VersionEntry[]> {
  if (!isTauri()) return [];
  const dir = dirOf(await historyKey(filePath));
  let entries: { name: string; isFile: boolean }[];
  try {
    entries = await readDir(dir, base);
  } catch {
    return [];
  }
  return entries
    .filter((e) => e.isFile)
    .flatMap((e) => {
      const date = dateOf(e.name);
      return date ? [{ name: e.name, date }] : [];
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

/** El texto (`.engnb`) de una versión. */
export async function readVersion(filePath: string, name: string): Promise<string> {
  if (!dateOf(name)) throw new Error(`versión desconocida: ${name}`);
  return readTextFile(`${dirOf(await historyKey(filePath))}/${name}`, base);
}

/**
 * Deja una copia de `text` (lo que se acaba de guardar en `filePath`) si
 * la última es más vieja que el intervalo. Devuelve si la dejó.
 */
export async function recordVersion(
  filePath: string,
  text: string,
  auto: boolean,
  now = new Date(),
): Promise<boolean> {
  if (!isTauri()) return false;
  const dir = dirOf(await historyKey(filePath));
  const versions = await listVersions(filePath);
  const gap = auto ? AUTO_GAP_MS : MANUAL_GAP_MS;
  if (versions[0] && now.getTime() - versions[0].date.getTime() < gap) return false;
  await mkdir(dir, { ...base, recursive: true });
  await writeTextFile(`${dir}/${nameOf(now)}`, text, base);
  // Las más viejas se van; un fallo al borrar no es un fallo al guardar.
  for (const old of versions.slice(MAX_VERSIONS - 1)) {
    await remove(`${dir}/${old.name}`, base).catch(() => {});
  }
  return true;
}
