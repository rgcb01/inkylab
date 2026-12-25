/**
 * Nombre con el que se firman los comentarios (ADR-0027). Configuración ›
 * Comentarios. Es del equipo, no del documento: vive en localStorage,
 * como las demás preferencias, y se lee al crear cada comentario.
 */
export const COMMENT_AUTHOR_KEY = "scientific-ink.commentAuthor";

export function getCommentAuthor(): string {
  try {
    return (localStorage.getItem(COMMENT_AUTHOR_KEY) ?? "").trim().slice(0, 80);
  } catch {
    return "";
  }
}

export function setCommentAuthor(name: string): void {
  try {
    localStorage.setItem(COMMENT_AUTHOR_KEY, name.trim().slice(0, 80));
  } catch {
    // Sin almacenamiento: vale el nombre por defecto.
  }
}
