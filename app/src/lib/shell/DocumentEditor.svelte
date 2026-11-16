<script lang="ts">
  import { workspace } from "./workspaceState.svelte";
  import EditorInstance from "./EditorInstance.svelte";
  import { PAGE_SIZES, MARGIN_PRESETS } from "./pageFormat";
</script>

<!--
  Un EditorInstance por documento abierto, todos montados a la vez; solo el
  del documento activo se muestra (los demás quedan en display:none, no
  desmontados) — así cada documento conserva su propio historial de
  deshacer/rehacer real de ProseMirror mientras esté abierto, en vez de
  reiniciarse cada vez que se cambia de pestaña (ver docs/DOCUMENT_MODEL.md).

  Tamaño de página real (M05): cada "página" se renderiza con las medidas
  físicas reales en mm del formato elegido para ESE documento (ver
  pageFormat.ts) — no un ancho arbitrario en px igual para todos. El
  contenido que excede una página todavía no se parte en páginas reales
  (paginación real queda fuera de esta porción, ver docs/PROJECT_STATUS.md);
  por ahora la página simplemente crece verticalmente más allá de su alto
  nominal si el contenido no cabe.
-->
{#each workspace.documents as doc (doc.id)}
  {@const size = PAGE_SIZES[doc.pageSize]}
  {@const margin = MARGIN_PRESETS[doc.margins]}
  <div
    class="editor-slot"
    class:active={doc.id === workspace.activeId}
    style="width: {size.widthMm}mm; min-height: {size.heightMm}mm; --page-margin: {margin.mm}mm;"
  >
    <EditorInstance {doc} />
  </div>
{/each}

<style>
  .editor-slot {
    display: none;
  }
  .editor-slot.active {
    display: block;
    /* Sin esto, el flex item se encoge para caber en el contenedor
       (flex-shrink:1 es el default) y la página deja de tener su tamaño
       físico real — dos formatos de página distintos terminaban
       renderizando el mismo ancho visual, recortado al del contenedor. */
    flex-shrink: 0;
    background: var(--document-page-bg);
    border: 1px solid var(--document-page-border);
    box-shadow: var(--document-page-shadow);
  }

  /* El contenido editable es la "página" de papel: tipografía de
     documento, independiente de la UI de la app (ver tokens.css). El
     margen real del formato de página elegido (pageFormat.ts) se aplica
     como padding de verdad, no un espaciado de UI genérico. */
  .editor-slot :global(.tiptap) {
    min-height: 100%;
    padding: var(--page-margin, var(--space-6));
    outline: none;
    font-family: var(--font-family-document);
    font-size: 16px;
    line-height: 1.5;
    color: var(--document-text);
  }
  .editor-slot :global(.tiptap p) {
    margin: 0 0 1em 0;
  }
  .editor-slot :global(.tiptap h1),
  .editor-slot :global(.tiptap h2),
  .editor-slot :global(.tiptap h3) {
    margin: 1.2em 0 0.5em 0;
    line-height: 1.25;
    font-weight: 600;
  }
  .editor-slot :global(.tiptap blockquote) {
    margin: 0 0 1em 0;
    padding-left: var(--space-4);
    border-left: 2px solid var(--document-rule);
    color: var(--document-text-secondary);
  }
  .editor-slot :global(.tiptap ul),
  .editor-slot :global(.tiptap ol) {
    margin: 0 0 1em 0;
    padding-left: 1.4em;
  }

  /* Tablas reales (M04, continuación — @tiptap/extension-table/TableKit):
     sin este CSS, una tabla real no tiene ni bordes ni distinción visual
     de su fila de encabezado — la extensión solo aporta el modelo/
     comportamiento, no estilos, por diseño de Tiptap. */
  .editor-slot :global(.tiptap table) {
    border-collapse: collapse;
    margin: 1em 0;
    width: 100%;
    table-layout: fixed;
  }
  .editor-slot :global(.tiptap th),
  .editor-slot :global(.tiptap td) {
    border: 1px solid var(--document-rule);
    padding: var(--space-2) var(--space-3);
    text-align: left;
    vertical-align: top;
    position: relative;
  }
  .editor-slot :global(.tiptap th) {
    background: var(--document-table-header-bg);
    font-weight: 600;
  }
  .editor-slot :global(.tiptap .selectedCell) {
    background: var(--state-selected-bg);
  }
  .editor-slot :global(.tiptap .column-resize-handle) {
    position: absolute;
    right: -2px;
    top: 0;
    bottom: -2px;
    width: 4px;
    background: var(--accent-default);
    pointer-events: none;
  }

  /* Ecuaciones reales (MathLive, M07) — ver mathNodeView.ts. El NodeView
     reemplaza por completo lo que `renderHTML` generaría para guardar
     (`<div data-math-block>`) — mientras se edita, el DOM real es
     directamente el `<math-field>` en la posición del nodo de bloque, sin
     ningún div envolvente. La ecuación en línea (`math-inline-field`)
     hereda el tamaño de texto normal; la de bloque (`math-block-field`)
     ocupa su propia línea, centrada con `margin: auto` sobre un ancho
     intrínseco, con tipografía más grande — la convención visual habitual
     para una ecuación destacada. */
  .editor-slot :global(.math-block-field) {
    display: block;
    width: fit-content;
    margin: 1em auto;
    font-size: 1.4em;
  }

  /* Bloque de cálculo real (M08, primera porción) — ver
     CalculationExtension.ts. Igual que las ecuaciones, el NodeView
     reemplaza lo que `renderHTML` generaría mientras se edita. */
  .editor-slot :global(.calculation-block) {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: var(--space-2) 0;
    font-family: var(--font-family-mono);
  }
  .editor-slot :global(.calculation-expression) {
    flex: 1;
    min-width: 0;
    background: var(--document-table-header-bg);
    border: 1px solid var(--document-rule);
    border-radius: var(--radius-sm);
    padding: var(--space-1) var(--space-2);
    color: var(--document-text);
    font-family: inherit;
  }
  /* Tokens `--document-*` (no `--text-*`/`--surface-*` temáticos): la
     página del documento es blanca en ambos temas de la UI (cabecera de
     tokens.css) — un color que cambia con el tema oscuro quedaría sin
     contraste sobre esa página. Antes el campo de expresión usaba
     `--surface-panel`/`--text-primary` y en tema oscuro se pintaba como un
     recuadro gris oscuro dentro de la página blanca. */
  .editor-slot :global(.calculation-equals) {
    color: var(--document-text-secondary);
  }
  .editor-slot :global(.calculation-result-error) {
    color: var(--document-error-text);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
  }
</style>
