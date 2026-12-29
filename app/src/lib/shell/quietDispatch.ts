import type { EditorState, Transaction } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/**
 * Despacha una transacción de fondo (paginación, ortografía) sin perder
 * una selección que el navegador acaba de cambiar.
 *
 * Mayús+Fin mueve la selección del navegador en el `keydown`, pero
 * ProseMirror solo la lee al llegar `selectionchange`, que es otra tarea.
 * Si entre las dos llega una transacción que cambia decoraciones,
 * ProseMirror redibuja y vuelve a escribir en el navegador la selección
 * vieja de su estado: la de Mayús+Fin se pierde. Leer antes lo pendiente
 * del navegador (`domObserver.flush`, lo mismo que hace ProseMirror al
 * llegar el evento) mete esa selección al estado; la transacción se arma
 * después, sobre el estado ya al día.
 */
export function dispatchQuietly(view: EditorView, make: (state: EditorState) => Transaction): void {
  if (view.isDestroyed) return;
  // `domObserver` no es parte de la API pública de prosemirror-view.
  (view as unknown as { domObserver?: { flush(): void } }).domObserver?.flush();
  if (view.isDestroyed) return;
  view.dispatch(make(view.state));
}
