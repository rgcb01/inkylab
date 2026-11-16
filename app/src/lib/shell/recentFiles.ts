/**
 * Lista de archivos recientes (M06, continuación; D04: fijar y marca de
 * archivo faltante) — ver docs/FILE_FORMAT.md.
 *
 * Guardada en `localStorage` (persiste entre reinicios de la app real, ya
 * que el WebView2 empaquetado mantiene su propio perfil de almacenamiento),
 * no en el archivo `.engnb` — es metadato de la aplicación, no del
 * documento. Funciona igual dentro y fuera de Tauri (es solo
 * `localStorage`); lo que sí depende de Tauri es poder volver a *abrir* una
 * de estas rutas (ver `openRecentFile` en `persistence.ts`).
 *
 * Quitar una entrada (o limpiar la lista) SOLO edita esta lista: nunca
 * borra, mueve ni toca el archivo real del usuario.
 */

const STORAGE_KEY = "engnb-recent-files";
/** Máximo de entradas NO fijadas; las fijadas nunca se descartan solas. */
const MAX_RECENT = 10;

export type RecentFile = {
  path: string;
  title: string;
  lastOpened: number;
  /** D04. Ausente en entradas guardadas por versiones anteriores = false. */
  pinned?: boolean;
};

function read(): RecentFile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (f): f is RecentFile =>
        typeof f === "object" &&
        f !== null &&
        typeof (f as RecentFile).path === "string" &&
        typeof (f as RecentFile).title === "string" &&
        typeof (f as RecentFile).lastOpened === "number",
    );
  } catch {
    // localStorage puede no estar disponible (modo privado, cuota, etc.) —
    // sin recientes es un fallback seguro, no un error fatal.
    return [];
  }
}

function write(list: RecentFile[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ver nota en read() */
  }
  notify();
}

/** Fijados primero; dentro de cada grupo, el más reciente primero. */
export function getRecentFiles(): RecentFile[] {
  return read().sort(
    (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.lastOpened - a.lastOpened,
  );
}

export function recordRecentFile(path: string, title: string): void {
  const all = read();
  const previous = all.find((f) => f.path === path);
  const others = all.filter((f) => f.path !== path);
  const entry: RecentFile = { path, title, lastOpened: Date.now(), pinned: previous?.pinned };
  const pinned = others.filter((f) => f.pinned);
  const unpinned = others
    .filter((f) => !f.pinned)
    .sort((a, b) => b.lastOpened - a.lastOpened)
    .slice(0, entry.pinned ? MAX_RECENT : MAX_RECENT - 1);
  write([entry, ...pinned, ...unpinned]);
}

export function setRecentFilePinned(path: string, pinned: boolean): void {
  write(read().map((f) => (f.path === path ? { ...f, pinned } : f)));
}

export function removeRecentFile(path: string): void {
  write(read().filter((f) => f.path !== path));
}

export function clearRecentFiles(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ver nota en read() */
  }
  notify();
}

// Suscripción mínima para que varias vistas (panel de navegación, inicio,
// vista Archivo) se actualicen cuando cualquiera cambia la lista.
const listeners = new Set<() => void>();
function notify() {
  for (const l of listeners) l();
}
export function onRecentFilesChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Carpeta y nombre de archivo de una ruta (Windows o POSIX). */
export function splitPath(path: string): { folder: string; fileName: string } {
  const i = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
  return i === -1
    ? { folder: "", fileName: path }
    : { folder: path.slice(0, i), fileName: path.slice(i + 1) };
}
