import { PAGE_SIZES } from "./pageFormat";
import type { OpenDocument } from "./workspaceState.svelte";

/**
 * Regla `@page` del documento activo (M05, docs/DOCUMENT_DESIGN.md
 * §Impresión y PDF): tamaño del papel y margen 0 — los márgenes del
 * documento ya están dentro de cada hoja. DocumentEditor.svelte la escribe
 * en un `<style id="page-rule">`, así cualquier impresión (Imprimir,
 * Exportar a PDF o el Ctrl+P del propio WebView2) usa el papel correcto.
 */
export function pageRule(doc: OpenDocument | undefined): string {
  if (!doc) return "";
  const s = PAGE_SIZES[doc.pageSize];
  return `@page { size: ${s.widthMm}mm ${s.heightMm}mm; margin: 0; }`;
}
