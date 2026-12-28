import { gutterMm } from "./headerFooter";
import { PX_PER_MM, sheetSizeMm } from "./pageFormat";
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
  const s = sheetSizeMm(doc.pageSize, doc.orientation);
  const rules = [`@page { size: ${s.widthMm}mm ${s.heightMm}mm; margin: 0; }`];
  // A doble cara (ADR-0039): el medianil del lado de la encuadernación,
  // a la izquierda en las impares (derechas) y a la derecha en las pares.
  // Chromium la página 1 la toma como derecha.
  const g = gutterMm(doc.headerFooter);
  const sides = (name: string) =>
    g > 0
      ? [
          `@page ${name}:right { margin-left: ${g}mm; }`,
          `@page ${name}:left { margin-right: ${g}mm; }`,
        ]
      : [];
  rules.push(...sides(""));
  // Páginas conceptuales (ADR-0008): cada sección con formato propio es una
  // página con nombre de CSS (`page: ink-sec-N` en sus nodos, pagination.ts)
  // y se imprime en su propio papel.
  const seen = new Set<number>();
  for (const sheet of doc.sheets ?? []) {
    if (sheet.sec === 0 || seen.has(sheet.sec)) continue;
    seen.add(sheet.sec);
    const w = (sheet.widthPx / PX_PER_MM).toFixed(2);
    const h = (sheet.heightPx / PX_PER_MM).toFixed(2);
    rules.push(`@page ink-sec-${sheet.sec} { size: ${w}mm ${h}mm; margin: 0; }`);
    rules.push(...sides(`ink-sec-${sheet.sec}`));
  }
  return rules.join("\n");
}
