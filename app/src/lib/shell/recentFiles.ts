/**
 * Lista de archivos recientes (M06, continuación) — ver docs/FILE_FORMAT.md.
 *
 * Guardada en `localStorage` (persiste entre reinicios de la app real, ya
 * que el WebView2 empaquetado mantiene su propio perfil de almacenamiento),
 * no en el archivo `.engnb` — es metadato de la aplicación, no del
 * documento. Funciona igual dentro y fuera de Tauri (es solo
 * `localStorage`); lo que sí depende de Tauri es poder volver a *abrir* una
 * de estas rutas (ver `openRecentFile` en `persistence.ts`).
 */

const STORAGE_KEY = "engnb-recent-files";
const MAX_RECENT = 10;

export type RecentFile = {
  path: string;
  title: string;
  lastOpened: number;
};

export function getRecentFiles(): RecentFile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (f): f is RecentFile =>
          typeof f === "object" &&
          f !== null &&
          typeof (f as RecentFile).path === "string" &&
          typeof (f as RecentFile).title === "string" &&
          typeof (f as RecentFile).lastOpened === "number",
      )
      .sort((a, b) => b.lastOpened - a.lastOpened);
  } catch {
    // localStorage puede no estar disponible (modo privado, cuota, etc.) —
    // sin recientes es un fallback seguro, no un error fatal.
    return [];
  }
}

export function recordRecentFile(path: string, title: string): void {
  try {
    const next = getRecentFiles().filter((f) => f.path !== path);
    next.unshift({ path, title, lastOpened: Date.now() });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, MAX_RECENT)));
  } catch {
    /* ver nota en getRecentFiles */
  }
}

export function removeRecentFile(path: string): void {
  try {
    const next = getRecentFiles().filter((f) => f.path !== path);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ver nota en getRecentFiles */
  }
}

export function clearRecentFiles(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ver nota en getRecentFiles */
  }
}
