/**
 * Avisos de error visibles para el usuario (auditoría, críticos 3): antes,
 * un guardado o una apertura que fallaba (ruta fuera del `fs:scope`, disco
 * lleno, archivo corrupto...) solo dejaba una promesa rechazada en la
 * consola — el usuario creía que su documento estaba guardado. Ahora cada
 * fallo de persistencia se muestra en una banda `role="alert"` del shell
 * (ver NoticeBar.svelte) hasta que el usuario la descarta.
 */

/** `info`: confirmación de una acción (p. ej. PDF exportado); `error`:
    un fallo que el usuario debe ver. */
export type Notice = { id: number; message: string; kind: "error" | "info" };

let nextId = 1;

function createNotices() {
  const items = $state<Notice[]>([]);

  function reportError(message: string) {
    // El autoguardado reintenta cada 15s: sin esto, el mismo fallo se
    // apilaría una vez por ciclo.
    if (items.some((n) => n.message === message)) return;
    items.push({ id: nextId++, message, kind: "error" });
  }

  function reportInfo(message: string) {
    if (items.some((n) => n.message === message)) return;
    items.push({ id: nextId++, message, kind: "info" });
  }

  function dismiss(id: number) {
    const index = items.findIndex((n) => n.id === id);
    if (index !== -1) items.splice(index, 1);
  }

  return {
    get items() {
      return items;
    },
    reportError,
    reportInfo,
    dismiss,
  };
}

export const notices = createNotices();

/** Mensaje legible de un error desconocido (los plugins de Tauri rechazan
    con strings, no con `Error`). */
export function describeError(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}
