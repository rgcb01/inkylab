import { mkdir, readTextFile, writeTextFile, readDir, exists } from "@tauri-apps/plugin-fs";
import { join } from "@tauri-apps/api/path";
import { isTauri } from "@tauri-apps/api/core";
import { notices, describeError } from "./notices.svelte";
import { m } from "../i18n/index.svelte";

/**
 * Proyecto (ADR-0008 §4), primera porción: una carpeta con un manifiesto y
 * una subcarpeta `notebooks/` con los `.engnb` que contiene. De las
 * subcarpetas del documento maestro (`notebooks/`, `models/`, `datasets/`,
 * `simulations/`, `publications/`, `assets/`, `references/`) esta porción
 * solo crea y usa `notebooks/` — las demás no tienen todavía nada que
 * guardar en ellas. Sin paquete comprimido (`.siproj`) ni carpeta "último
 * proyecto abierto": abrir de nuevo es "Abrir proyecto…" otra vez, como
 * con cualquier otra carpeta (ver `docs/adr/0008-project-notebook-and-pages.md`).
 */

export const PROJECT_MANIFEST_FILE = "manifest.json";
export const PROJECT_NOTEBOOKS_DIR = "notebooks";
/** Versión del manifiesto del proyecto — independiente de `schemaVersion`
    de cada `.engnb` (ver `documentPayload.ts`). */
export const PROJECT_MANIFEST_SCHEMA_VERSION = 1;

export type ProjectManifest = { schemaVersion: number; name: string };
export type ProjectNotebook = { name: string; path: string };

export function isProjectSupportAvailable(): boolean {
  return typeof window !== "undefined" && isTauri();
}

/** Crea la carpeta del proyecto (si no existe), su `notebooks/` y el
    manifiesto. `name` es el nombre para mostrar (hoy, el de la carpeta). */
export async function createProject(folder: string, name: string): Promise<boolean> {
  if (!isProjectSupportAvailable()) return false;
  try {
    await mkdir(folder, { recursive: true });
    await mkdir(await join(folder, PROJECT_NOTEBOOKS_DIR), { recursive: true });
    const manifest: ProjectManifest = { schemaVersion: PROJECT_MANIFEST_SCHEMA_VERSION, name };
    await writeTextFile(
      await join(folder, PROJECT_MANIFEST_FILE),
      JSON.stringify(manifest, null, 2),
    );
    return true;
  } catch (e) {
    notices.reportError(m.notice.projectCreateFailed(folder, describeError(e)));
    return false;
  }
}

/** Lee el manifiesto de una carpeta de proyecto ya existente. `undefined`
    (con un aviso) si la carpeta no tiene manifiesto o no se puede leer —
    nunca crea nada: "Abrir" nunca improvisa un proyecto donde no lo hay. */
export async function readProjectManifest(folder: string): Promise<ProjectManifest | undefined> {
  if (!isProjectSupportAvailable()) return undefined;
  const manifestPath = await join(folder, PROJECT_MANIFEST_FILE);
  try {
    if (!(await exists(manifestPath))) {
      notices.reportError(m.notice.projectManifestMissing(folder));
      return undefined;
    }
    const raw = await readTextFile(manifestPath);
    const parsed = JSON.parse(raw) as Partial<ProjectManifest>;
    if (typeof parsed.name !== "string") throw new Error("manifest.json sin «name»");
    return { schemaVersion: parsed.schemaVersion ?? 1, name: parsed.name };
  } catch (e) {
    notices.reportError(m.notice.projectOpenFailed(folder, describeError(e)));
    return undefined;
  }
}

/** Los `.engnb` de `<folder>/notebooks/`, por nombre. Una carpeta vacía o
    que todavía no existe da una lista vacía, sin avisar (un proyecto recién
    creado no tiene cuadernos todavía). */
export async function listProjectNotebooks(folder: string): Promise<ProjectNotebook[]> {
  if (!isProjectSupportAvailable()) return [];
  const notebooksDir = await join(folder, PROJECT_NOTEBOOKS_DIR);
  try {
    const entries = await readDir(notebooksDir);
    const out: ProjectNotebook[] = [];
    for (const entry of entries) {
      if (entry.isFile && entry.name.endsWith(".engnb")) {
        out.push({
          name: entry.name.replace(/\.engnb$/, ""),
          path: await join(notebooksDir, entry.name),
        });
      }
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  } catch {
    return [];
  }
}

/** Nombre de archivo seguro: sin separadores de ruta ni caracteres que
    Windows prohíbe en un nombre de archivo. */
function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "").trim();
}

/** Ruta para un cuaderno nuevo dentro del proyecto, a partir de un título
    (p. ej. "Cuaderno 2" → `<folder>/notebooks/Cuaderno 2.engnb`). */
export async function projectNotebookPath(folder: string, title: string): Promise<string> {
  const safe = sanitizeFileName(title) || "Cuaderno";
  return join(folder, PROJECT_NOTEBOOKS_DIR, `${safe}.engnb`);
}
