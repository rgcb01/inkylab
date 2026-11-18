/**
 * Qué abre «Nuevo documento» (Ctrl+N): el documento de demostración
 * (demoDocument.ts, por defecto, pedido del usuario) o una página en
 * blanco. Configuración › Documentos nuevos. «Documento en blanco» de la
 * galería de plantillas siempre crea uno vacío.
 *
 * El valor vive en localStorage y se lee en el momento de crear el
 * documento (no se cachea): así lo que se ve en Configuración y lo que
 * hace el comando nunca divergen.
 */
export type NewDocumentMode = "demo" | "blank";

export const NEW_DOCUMENT_MODE_KEY = "scientific-ink.newDocument";

export function getNewDocumentMode(): NewDocumentMode {
  try {
    return localStorage.getItem(NEW_DOCUMENT_MODE_KEY) === "blank" ? "blank" : "demo";
  } catch {
    return "demo";
  }
}

export function setNewDocumentMode(mode: NewDocumentMode): void {
  try {
    localStorage.setItem(NEW_DOCUMENT_MODE_KEY, mode);
  } catch {
    // Sin almacenamiento (modo privado): vale para esta sesión por defecto.
  }
}
