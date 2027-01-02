<script lang="ts">
  import { cellsFor, chapterField, gutterMm, pageLabels, renderCell } from "./headerFooter";
  import { styleOverrideVariables, styleProfileVariables } from "./documentStyles";
  import { pageRule } from "./printPage";
  import { m } from "$lib/i18n/index.svelte";

  // Regla @page con el tamaño del documento activo (print.css): así
  // cualquier impresión usa el papel correcto, también Exportar a PDF.
  $effect(() => {
    const css = pageRule(workspace.active);
    let el = document.getElementById("page-rule") as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = "page-rule";
      document.head.appendChild(el);
    }
    el.textContent = css;
  });
  import { workspace } from "./workspaceState.svelte";
  import EditorInstance from "./EditorInstance.svelte";
  import PageRulers from "./PageRulers.svelte";
  import {
    MARGIN_PRESETS,
    PAGE_GAP_PX,
    PX_PER_MM,
    formatGeometry,
    sheetSizeMm,
  } from "./pageFormat";
  import type { OpenDocument } from "./workspaceState.svelte";
  import type { SheetBox, SheetMarginNote } from "./pagination";

  /** Hojas a dibujar: las de la paginación o, antes de la primera medición,
      una con el formato del documento. */
  function sheetsOf(doc: OpenDocument): SheetBox[] {
    if (doc.sheets?.length) return doc.sheets;
    const g = formatGeometry(doc);
    return [
      {
        top: 0,
        heightsBefore: 0,
        heightPx: g.pageHeightPx,
        widthPx: g.pageWidthPx,
        marginPx: g.marginPx,
        sec: 0,
        front: false,
        cover: false,
        footnotes: [],
      },
    ];
  }
  import { effectiveZoom } from "./zoomState.svelte";
  import { formatPainter } from "./formatPainter.svelte";
  import { watermarkGeometry } from "./watermark";
  import { validWatermark } from "./workspaceState.svelte";

  /**
   * Coloca cada nota al margen a la altura de su ancla y, si la anterior
   * todavía no termina, justo debajo de ella (ADR-0044): dos anclas en
   * renglones vecinos no encima sus notas. Se mide en px de maquetación
   * (`offsetHeight`), sin zoom.
   */
  const MARGIN_NOTE_GAP_PX = 2 * PX_PER_MM;
  function stackMarginNotes(notes: SheetMarginNote[]) {
    return (box: HTMLElement) => {
      void notes;
      let bottom = -Infinity;
      for (const el of box.querySelectorAll<HTMLElement>(".page-margin-note")) {
        const top = Math.max(Number(el.dataset.top) || 0, bottom + MARGIN_NOTE_GAP_PX);
        el.style.top = `${top}px`;
        bottom = top + el.offsetHeight;
      }
    };
  }
</script>

<!--
  Un EditorInstance por documento abierto, todos montados a la vez; solo el
  del documento activo se muestra (los demás quedan en display:none, no
  desmontados) — así cada documento conserva su propio historial de
  deshacer/rehacer real de ProseMirror mientras esté abierto, en vez de
  reiniciarse cada vez que se cambia de pestaña (ver docs/DOCUMENT_MODEL.md).

  Zoom (M05): `zoom` de CSS sobre la página — solo la ESCALA con que se
  pinta; las medidas en mm del estilo (y del modelo) no cambian. Se usa
  `zoom` y no `transform: scale` porque `zoom` sí afecta al layout: el
  área de trabajo desplaza exactamente la página escalada y el caret y la
  selección de ProseMirror siguen alineados (zoom estandarizado de
  Chromium ≥ 128, que es el motor de WebView2).

  Tamaño de página real (M05): cada "página" se renderiza con las medidas
  físicas reales en mm del formato elegido para ESE documento (ver
  pageFormat.ts) — no un ancho arbitrario en px igual para todos.

  Paginación (M05): el slot ya no es la hoja; dibuja detrás una hoja por
  página (`page-sheets`) y el editor, transparente, va encima. Los cortes
  los decide pagination.ts empujando la unidad que no cabe al área útil de
  la hoja siguiente (clase `page-start`).
-->
{#each workspace.documents as doc (doc.id)}
  {@const size = sheetSizeMm(doc.pageSize, doc.orientation)}
  {@const margin = MARGIN_PRESETS[doc.margins]}
  {@const sheets = sheetsOf(doc)}
  {@const pages = sheets.length}
  {@const numbering = pageLabels(
    sheets,
    doc.headerFooter.frontMatterRoman,
    doc.headerFooter.pageStart,
  )}
  {@const last = sheets[pages - 1]}
  {@const baseWidthPx = size.widthMm * PX_PER_MM}
  <!-- Medianil (ADR-0039): a doble cara, el texto queda corrido `gutter`
       a la derecha del borde de la hoja impar; la hoja par se dibuja
       corrida `gutter` a la derecha, así su margen grande queda adentro.
       Al imprimir lo hacen las reglas @page :left / :right. -->
  {@const gutter = gutterMm(doc.headerFooter)}
  {@const watermarkText = validWatermark(doc.watermark)}
  <!-- Ancho del lienzo: la hoja más ancha (las hojas se alinean a la
       izquierda). El relleno derecho del texto es el del formato del
       documento; las secciones con otro ancho lo ajustan por nodo
       (pagination.ts). Al imprimir el lienzo vuelve al ancho del papel del
       documento (print.css). -->
  {@const widthPx = Math.max(baseWidthPx, doc.layoutWidthPx ?? baseWidthPx)}
  {@const activeSheet = sheets[(doc.currentPage ?? 1) - 1] ?? sheets[0]}
  {@const activeVerso = gutter > 0 && (doc.currentPage ?? 1) % 2 === 0}
  <div
    class="editor-slot"
    class:active={doc.id === workspace.activeId}
    class:hyphenate={doc.hyphenation}
    class:format-painter={formatPainter.armed}
    style="width: {widthPx + gutter * PX_PER_MM}px; min-height: calc({last.heightsBefore +
      last.heightPx}px + {pages -
      1} * var(--sheet-gap)); --page-margin: {margin.mm}mm; --page-gutter: {gutter}mm; --sheet-gap: {PAGE_GAP_PX}px; --page-inset-right: calc({widthPx -
      baseWidthPx}px + {margin.mm}mm); --print-width: {size.widthMm -
      gutter}mm; --cover-height: calc({size.heightMm}mm - {2 *
      margin.mm}mm - 8px); {styleProfileVariables(doc.styleProfile)} {styleOverrideVariables(
      doc.styleOverrides,
    )}"
    style:zoom={doc.id === workspace.activeId ? effectiveZoom(doc) / 100 : undefined}
    style:--solution-label={JSON.stringify(m.problemSolution.label)}
    data-style-profile={doc.styleProfile}
    data-zoom={effectiveZoom(doc)}
    data-pages={pages}
  >
    <!-- Reglas (M05, continuación): hoja del cursor, ver PageRulers.svelte.
         Redondeadas a 1 px: sin esto, un resto de subpíxel que cambia de
         pasada en pasada (sin que la hoja cambie de verdad) le bastaba a
         Svelte para recrear las marcas de centímetro en cada pasada de
         paginación — de sobra en cada tecla mientras se escribe. Reduce
         el reflujo pero no lo elimina del todo: la carrera real contra
         una pasada de paginación pendiente (zoom.spec.ts, clic/selección
         con coordenadas exactas) se corrigió aparte, con una espera
         explícita en la propia prueba — ver su comentario. -->
    <PageRulers
      widthPx={Math.round(activeSheet.widthPx)}
      heightPx={Math.round(activeSheet.heightPx)}
      marginPx={Math.round(activeSheet.marginPx)}
      gutterStartPx={activeVerso ? 0 : Math.round(gutter * PX_PER_MM)}
      gutterEndPx={activeVerso ? Math.round(gutter * PX_PER_MM) : 0}
      shiftPx={activeVerso ? Math.round(gutter * PX_PER_MM) : 0}
    />
    <!-- Hojas de papel detrás del texto (paginación de vista, pagination.ts):
         decorativas para el lector de pantalla — el texto es uno solo. -->
    <div class="page-sheets" aria-hidden="true">
      {#each sheets as sheet, i (i)}
        {@const verso = gutter > 0 && i % 2 === 1}
        {@const printTop = sheets.slice(0, i).reduce((t, x) => t + Math.ceil(x.heightPx), 0)}
        <div
          class="page-sheet"
          class:page-sheet-other={sheet.sec !== 0}
          class:page-sheet-blank={sheet.blank}
          data-sheet-width={Math.round(sheet.widthPx / PX_PER_MM)}
          data-sheet-height={Math.round(sheet.heightPx / PX_PER_MM)}
          data-page-label={numbering.labels[i] ?? String(i + 1)}
          style="top: calc({sheet.heightsBefore}px + {i} * var(--sheet-gap)); --print-top: {printTop}px; height: {sheet.heightPx}px; width: {sheet.widthPx}px; --sheet-margin: {sheet.marginPx}px; --sheet-extra: {sheet.widthPx -
            baseWidthPx}px; --sheet-shift: {verso
            ? gutter
            : 0}mm; --sheet-margin-left: calc({sheet.marginPx}px + {verso
            ? 0
            : gutter}mm); --sheet-margin-right: calc({sheet.marginPx}px + {verso ? gutter : 0}mm);"
        >
          <!-- Encabezado y pie (headerFooter.ts) en los márgenes de cada
               hoja, con sus campos ya sustituidos. Ocupan solo el margen:
               nunca mueven el texto ni cambian la paginación. -->
          {#if !sheet.cover && !sheet.blank && !(i === 0 && doc.headerFooter.differentFirstPage)}
            {#each ["header", "footer"] as const as band (band)}
              {@const cells = cellsFor(doc.headerFooter, band, i)}
              {#if cells.left || cells.center || cells.right}
                <div class="page-band page-{band}" data-page={i + 1}>
                  {#each ["left", "center", "right"] as const as slot (slot)}
                    <span class="page-cell {slot}"
                      >{renderCell(cells[slot], {
                        page: numbering.labels[i] ?? String(i + 1),
                        pages: numbering.total,
                        title: doc.title,
                        chapter: chapterField(sheet.chapter),
                      })}</span
                    >
                  {/each}
                </div>
              {/if}
            {/each}
          {/if}
          <!-- Marca de agua (ADR-0050): detrás del texto, en la diagonal. -->
          {#if watermarkText && !sheet.blank}
            {@const g = watermarkGeometry(sheet.widthPx, sheet.heightPx, watermarkText)}
            <div
              class="page-watermark"
              style="font-size: {g.fontPx}px; transform: translate(-50%, -50%) rotate({g.angleDeg}deg);"
            >
              {watermarkText}
            </div>
          {/if}
          <!-- Números de renglón (ADR-0051), en el margen izquierdo. -->
          {#if sheet.lineNumbers?.length}
            <div class="page-line-numbers">
              {#each sheet.lineNumbers as line (line.top)}
                <span style="top: {line.top}px; height: {line.height}px;">{line.n}</span>
              {/each}
            </div>
          {/if}
          <!-- Notas al pie de esta hoja (ADR-0020): sobre el margen
               inferior, en el alto que la paginación les reservó. El
               lector de pantalla lee cada nota en su número (aria-label). -->
          {#if sheet.footnotes.length}
            <div class="page-footnotes">
              {#each sheet.footnotes as note (note.number)}
                <!-- note.html sale de footnoteHtml: el serializado del esquema
                     del documento (texto escapado), no HTML del usuario. -->
                <div class="page-footnote">
                  <sup>{note.number}</sup>
                  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                  {@html note.html}
                </div>
              {/each}
            </div>
          {/if}
          <!-- Notas al margen (ADR-0044): en el margen exterior, a la altura
               del renglón de su ancla. Las lee el lector de pantalla en el
               ancla (aria-label); aquí son solo la versión impresa. -->
          {#if sheet.marginNotes?.length}
            <div
              class="page-margin-notes"
              class:page-margin-notes-left={verso}
              {@attach stackMarginNotes(sheet.marginNotes)}
            >
              {#each sheet.marginNotes as note (note.id)}
                <!-- note.html sale de footnoteHtml (serializado del esquema). -->
                <div class="page-margin-note" data-top={note.top} data-note-id={note.id}>
                  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                  {@html note.html}
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {/each}
    </div>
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
    position: relative;
  }
  .page-sheets {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  /* Hoja en blanco antes de un capítulo (ADR-0039): en pantalla, solo
     la hoja de papel; el salto lo hace el relleno del capítulo. Al
     imprimir es un salto de papel (print.css). */
  .editor-slot :global(.page-blank-sheet) {
    display: none;
  }
  .page-sheet {
    position: absolute;
    left: var(--sheet-shift, 0px);
    box-sizing: border-box;
    background: var(--document-page-bg);
    border: 1px solid var(--document-page-border);
    box-shadow: var(--document-page-shadow);
  }
  /* Encabezado y pie: una línea en el margen superior / inferior, a la
     mitad de su alto, con el ancho del área de texto. Tipografía del
     documento en tamaño de nota y tinta secundaria (como un folio de
     libro). */
  .page-band {
    position: absolute;
    left: var(--sheet-margin-left, var(--sheet-margin, var(--page-margin)));
    right: var(--sheet-margin-right, var(--sheet-margin, var(--page-margin)));
    height: var(--sheet-margin, var(--page-margin));
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 4mm;
    font-family: var(--font-family-document);
    font-size: 9pt;
    line-height: 1.2;
    color: var(--document-text-secondary);
  }
  .page-header {
    top: 0;
  }
  .page-footer {
    bottom: 0;
  }
  .page-cell {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .page-cell.left {
    text-align: left;
  }
  .page-cell.center {
    text-align: center;
  }
  .page-cell.right {
    text-align: right;
  }
  .editor-slot :global(.editor-instance) {
    position: relative;
  }
  /* Corte de página: el relleno lleva el contenido de la unidad al área
     útil de la hoja siguiente (pagination.ts). */
  .editor-slot :global(.tiptap .page-start) {
    padding-top: var(--page-break-pad) !important;
  }
  /* Resto de un párrafo que no cabe entero (M05, partir párrafos largos,
     pagination.ts): decoración EN LÍNEA (no hay nodo por línea — es solo
     ajuste visual) que envuelve desde la línea que sigue hasta la
     siguiente o el final del párrafo. El hueco es un `::before` de bloque:
     corta el renglón y baja el resto, pero la decoración sigue en línea,
     así que lo que viene después en el párrafo (una llamada de nota, el
     `<br>` final de ProseMirror) sigue en su mismo renglón. Con la
     decoración entera en bloque (antes) eso formaba renglones de más y la
     paginación no se estabilizaba (ADR-0087). */
  .editor-slot :global(.tiptap .page-start-line::before) {
    content: "";
    display: block;
    height: var(--page-break-pad);
  }
  /* Fila de tabla: una fila (`<tr>`) ignora su propio relleno (CSS2
     §17.6.1.1, comprobado). La decoración sigue en la fila; el relleno de
     corte se hereda (variable CSS) y se aplica a sus celdas, que sí lo
     respetan — el efecto visual es el mismo: el contenido de esa fila
     baja hasta el margen superior de la hoja siguiente. El relleno de
     corte se SUMA al propio de la celda: si lo reemplazara, la fila
     mediría 2 px menos de alto natural al empezar hoja que en medio de
     ella, y la paginación oscilaba entre dos filas (ADR-0087). */
  .editor-slot :global(.tiptap tr.page-start > td),
  .editor-slot :global(.tiptap tr.page-start > th) {
    padding-top: calc(var(--space-1) + var(--page-break-pad)) !important;
  }
  /* Encabezado de tabla repetido (M05, continuación, pagination.ts): clon
     visual de la fila de encabezado insertado como widget, no contenido
     real — no se selecciona ni se interactúa con él, solo se ve. */
  .editor-slot :global(.tiptap tr.page-table-header-repeat) {
    user-select: none;
    pointer-events: none;
  }
  /* «Tabla 3.1 (continuación)» (ADR-0064): en el renglón que la
     paginación reserva arriba del encabezado repetido, centrado sobre la
     tabla. */
  .editor-slot :global(.tiptap tr.page-table-header-repeat > [data-continued]) {
    position: relative;
  }
  .editor-slot :global(.tiptap tr.page-table-header-repeat > [data-continued]::before) {
    content: attr(data-continued);
    position: absolute;
    left: 0;
    top: var(--continued-top, 0px);
    width: var(--continued-width, 100%);
    height: 22px;
    line-height: 22px;
    text-align: center;
    font-size: 0.875em;
    font-weight: normal;
    font-style: italic;
    white-space: nowrap;
    color: var(--document-text-secondary);
  }
  /* Texto de una página conceptual con otro ancho o margen que el
     documento (pagination.ts): márgenes laterales relativos al relleno del
     editor. */
  .editor-slot :global(.tiptap > .page-section) {
    margin-left: var(--section-inset-left) !important;
    margin-right: var(--section-inset-right) !important;
  }
  /* Salto de página manual y página nueva: marcas de formato en pantalla,
     como Word. */
  .editor-slot :global(.tiptap .page-start-marker) {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0 0 0.5em 0;
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    line-height: 1.4;
    color: var(--document-text-secondary);
    cursor: default;
  }
  .editor-slot :global(.tiptap .page-start-marker::after) {
    content: "";
    flex: 1;
    border-top: 1px solid var(--document-text-secondary);
  }
  .editor-slot :global(.tiptap .page-start-marker.ProseMirror-selectednode) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }
  /* Capítulo (ADR-0008): marca prominente — título grande editable con una
     regla de acento encima, como la portadilla de un capítulo impreso. */
  .editor-slot :global(.tiptap .chapter-start-marker) {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0 0 0.75em 0;
  }
  /* La raya del capítulo va en `::before`, no como borde: el relleno de
     corte (`page-start`) que lleva el capítulo a su hoja nueva queda
     entre el borde y el contenido, y un borde se quedaba solo al pie de la
     hoja anterior (ADR-0019, encontrado al revisar el índice). */
  .editor-slot :global(.tiptap .chapter-start-marker::before) {
    content: "";
    display: block;
    border-top: 3px solid var(--document-accent);
    padding-top: calc(var(--space-2) - 2px);
  }
  .editor-slot :global(.tiptap .chapter-caption) {
    font-family: var(--font-family-ui);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-semibold);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--document-text-secondary);
  }
  /* «Capítulo 3», «Apéndice A» (ADR-0024): lo pone una decoración. */
  .editor-slot :global(.tiptap .chapter-caption::before) {
    content: var(--chapter-caption, "");
  }
  .editor-slot :global(.tiptap .chapter-title-input) {
    width: 100%;
    border: none;
    background: transparent;
    padding: 1px 0;
    font-family: var(--font-family-document);
    font-size: 1.8em;
    font-weight: var(--font-weight-semibold);
    color: var(--document-text);
  }
  .editor-slot :global(.tiptap .chapter-title-input::placeholder) {
    color: var(--document-text-secondary);
    opacity: 1;
  }
  .editor-slot :global(.tiptap .chapter-title-input:focus) {
    outline: none;
    border-radius: var(--radius-sm);
    box-shadow: 0 0 0 1px var(--document-accent);
  }
  .editor-slot :global(.tiptap .chapter-start-marker.ProseMirror-selectednode) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }
  .editor-slot :global(.tiptap .page-break) {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0.25em 0;
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    line-height: 1.4;
    color: var(--document-text-secondary);
    cursor: default;
  }
  .editor-slot :global(.tiptap .page-break::before),
  .editor-slot :global(.tiptap .page-break::after) {
    content: "";
    flex: 1;
    border-top: 1px dashed var(--document-text-secondary);
  }
  .editor-slot :global(.tiptap .page-break.ProseMirror-selectednode) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }

  /* El contenido editable es la "página" de papel: tipografía de
     documento, independiente de la UI de la app (ver tokens.css). El
     margen real del formato de página elegido (pageFormat.ts) se aplica
     como padding de verdad, no un espaciado de UI genérico. */
  .editor-slot :global(.tiptap) {
    min-height: 100%;
    padding: var(--page-margin, var(--space-6));
    /* El medianil (ADR-0039) corre el texto; a una cara vale 0. */
    padding-left: calc(var(--page-margin, var(--space-6)) + var(--page-gutter, 0mm));
    padding-right: calc(
      var(--page-inset-right, var(--page-margin, var(--space-6))) + var(--page-gutter, 0mm)
    );
    outline: none;
    font-family: var(--ink-body-font, var(--font-family-document));
    font-size: var(--ink-body-size, 16px);
    line-height: var(--ink-body-leading, 1.5);
    color: var(--document-text);
  }
  .editor-slot :global(.tiptap img[data-ink-image]) {
    display: block;
    max-width: 100%;
    max-height: 100mm;
    object-fit: contain;
    height: auto;
    margin: 0.65em auto;
    cursor: default;
  }
  .editor-slot :global(.tiptap figure[data-ink-figure]) {
    margin: 0.65em 0;
    max-width: 100%;
    break-inside: avoid;
  }
  .editor-slot :global(.tiptap figure[data-ink-figure] figcaption) {
    text-align: center;
    font-size: 0.875em;
    color: var(--document-text-secondary);
    overflow-wrap: anywhere;
  }
  .editor-slot :global(.ink-image-stage) {
    width: 100%;
  }
  /* Figura con el texto alrededor (ADR-0040): flota a un lado y el texto
     corre junto a ella. El ancho lo pone la figura (% de la columna). */
  .editor-slot :global(.tiptap) {
    display: flow-root;
  }
  .editor-slot :global(.tiptap figure[data-ink-figure][data-ink-wrap="left"]),
  .editor-slot :global(.tiptap .diagram-block[data-ink-wrap="left"]) {
    float: left;
    clear: left;
    margin: 0.25em 5mm 0.5em 0;
  }
  .editor-slot :global(.tiptap figure[data-ink-figure][data-ink-wrap="right"]),
  .editor-slot :global(.tiptap .diagram-block[data-ink-wrap="right"]) {
    float: right;
    clear: right;
    margin: 0.25em 0 0.5em 5mm;
  }
  .editor-slot :global(.tiptap figure[data-ink-wrap="left"] .ink-image-frame),
  .editor-slot :global(.tiptap figure[data-ink-wrap="right"] .ink-image-frame) {
    margin: 0;
  }
  /* Arriba o abajo de la página (ADR-0074): fuera del flujo, en el lugar
     que le da la paginación, a todo el ancho del texto. */
  .editor-slot :global(.tiptap) {
    position: relative;
  }
  .editor-slot :global(.tiptap > [data-ink-wrap="top"]),
  .editor-slot :global(.tiptap > [data-ink-wrap="bottom"]),
  .editor-slot :global(.tiptap > [data-ink-wrap="page"]) {
    position: absolute;
    top: var(--page-place-top, 0px);
    left: calc(var(--page-margin, var(--space-6)) + var(--page-gutter, 0mm));
    right: calc(
      var(--page-inset-right, var(--page-margin, var(--space-6))) + var(--page-gutter, 0mm)
    );
    /* Gana al margen de una figura en línea (`figure[data-ink-figure]`):
       la paginación ya deja el aire. */
    margin: 0 !important;
    box-sizing: border-box;
  }
  .editor-slot :global(.tiptap > [data-ink-wrap="top"] .ink-image-frame),
  .editor-slot :global(.tiptap > [data-ink-wrap="bottom"] .ink-image-frame),
  .editor-slot :global(.tiptap > [data-ink-wrap="page"] .ink-image-frame),
  .editor-slot :global(.tiptap > [data-ink-wrap="page"] img[data-ink-image]),
  .editor-slot :global(.tiptap > [data-ink-wrap="top"] img[data-ink-image]),
  .editor-slot :global(.tiptap > [data-ink-wrap="bottom"] img[data-ink-image]) {
    margin-top: 0;
    margin-bottom: 0;
  }
  @media print {
    .editor-slot :global(.tiptap > [data-ink-wrap="top"]),
    .editor-slot :global(.tiptap > [data-ink-wrap="bottom"]),
    .editor-slot :global(.tiptap > [data-ink-wrap="page"]) {
      top: var(--page-place-print-top, 0px);
    }
  }
  .editor-slot :global(.tiptap .diagram-block[data-ink-wrap="left"]),
  .editor-slot :global(.tiptap .diagram-block[data-ink-wrap="right"]) {
    width: min(var(--diagram-width, 100%), 100%);
    padding-left: 0;
  }
  /* Mover una figura flotante (ADR-0073): la manija de cuatro flechas
     en su esquina y la línea de donde va a caer. Fuera del texto (no se
     imprime ni se exporta). */
  .editor-slot :global(.float-move-handle) {
    position: absolute;
    z-index: 5;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 1px solid var(--border-strong, #8a8f93);
    border-radius: 4px;
    background: var(--surface, #fff);
    color: var(--text-primary, #1c2427);
    cursor: move;
    touch-action: none;
  }
  .editor-slot :global(.float-move-handle[hidden]),
  .editor-slot :global(.float-move-guide[hidden]) {
    display: none;
  }
  .editor-slot :global(.float-move-guide) {
    position: absolute;
    z-index: 5;
    height: 2px;
    background: var(--document-accent, #2f6fd6);
    pointer-events: none;
  }
  @media print {
    .editor-slot :global(.float-move-handle),
    .editor-slot :global(.float-move-guide) {
      display: none;
    }
  }
  /* Vínculo a un lugar del documento (ADR-0071); roto, tachado en rojo
     como una referencia rota. */
  .editor-slot :global(.tiptap a .link-broken),
  .editor-slot :global(.tiptap .link-broken) {
    text-decoration: underline wavy var(--danger, #b3261e);
  }
  /* Cuadro de texto (ADR-0069): flota a un lado con el texto alrededor,
     del ancho elegido; borde fino y aire adentro, como en Word. */
  .editor-slot :global(.tiptap aside.text-box) {
    box-sizing: border-box;
    width: var(--text-box-width, 40%);
    border: 1px solid var(--document-text);
    padding: 2mm 3mm;
  }
  .editor-slot :global(.tiptap aside.text-box[data-ink-wrap="left"]) {
    float: left;
    clear: left;
    margin: 0.25em 5mm 0.5em 0;
  }
  .editor-slot :global(.tiptap aside.text-box[data-ink-wrap="right"]) {
    float: right;
    clear: right;
    margin: 0.25em 0 0.5em 5mm;
  }
  .editor-slot :global(.tiptap aside.text-box > :first-child) {
    margin-top: 0;
  }
  .editor-slot :global(.tiptap aside.text-box > :last-child) {
    margin-bottom: 0;
  }
  /* Corte de una figura flotante: espaciador en el flujo (pagination.ts). */
  .editor-slot :global(.tiptap .page-float-spacer) {
    display: block;
  }
  /* Lo que empieza hoja o capítulo nunca queda al lado de una figura. */
  .editor-slot :global(.tiptap > .chapter-start-marker),
  .editor-slot :global(.tiptap > .page-start-marker),
  .editor-slot :global(.tiptap > .page-break),
  .editor-slot :global(.tiptap > .title-page) {
    clear: both;
  }
  /* Numeración (ADR-0017): el número lo calcula una decoración (variables
     --number-label y --number-caption); el pie va debajo de una figura,
     el título arriba de una tabla y el número de una ecuación a la
     derecha, como en un libro. */
  .editor-slot :global(.numbered-figure:not([data-ink-figure])::after),
  .editor-slot :global(.tableWrapper.numbered-table::before) {
    display: block;
    content: var(--number-label) var(--number-caption);
    text-align: center;
    font-size: 0.875em;
    color: var(--document-text-secondary);
    overflow-wrap: anywhere;
  }
  .editor-slot :global(.numbered-figure:not([data-ink-figure])::after) {
    margin-top: 0.4em;
  }
  .editor-slot :global(.tableWrapper.numbered-table::before) {
    margin-bottom: 0.35em;
  }
  .editor-slot :global(figure.numbered-figure figcaption::before) {
    content: var(--number-label);
  }
  /* Alinear al punto decimal (ADR-0065): a la derecha, con el relleno
     que mide decimalAlign.ts para que los puntos queden alineados; cifras
     del mismo ancho. */
  .editor-slot :global(.tiptap td[data-decimal-align]) {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .editor-slot :global(.tiptap td[data-decimal-align] > p) {
    text-align: right;
    padding-right: var(--decimal-pad, 0px);
  }
  /* Listas numeradas (ADR-0063): una lista dentro de otra sigue el ciclo
     de Word (1. › a. › i.), y el estilo elegido manda sobre él. Los
     estilos con paréntesis son @counter-style propios. */
  .editor-slot :global(.tiptap ol ol) {
    list-style-type: lower-alpha;
  }
  .editor-slot :global(.tiptap ol ol ol) {
    list-style-type: lower-roman;
  }
  .editor-slot :global(.tiptap ol[data-list-style="decimal"]) {
    list-style-type: decimal;
  }
  .editor-slot :global(.tiptap ol[data-list-style="decimalParen"]) {
    list-style-type: ink-decimal-paren;
  }
  .editor-slot :global(.tiptap ol[data-list-style="lowerAlpha"]) {
    list-style-type: ink-lower-alpha-paren;
  }
  .editor-slot :global(.tiptap ol[data-list-style="lowerRoman"]) {
    list-style-type: ink-lower-roman-paren;
  }
  .editor-slot :global(.tiptap ol[data-list-style="upperAlpha"]) {
    list-style-type: upper-alpha;
  }
  .editor-slot :global(.tiptap ol[data-list-style="upperRoman"]) {
    list-style-type: upper-roman;
  }
  @counter-style ink-decimal-paren {
    system: extends decimal;
    suffix: ") ";
  }
  @counter-style ink-lower-alpha-paren {
    system: extends lower-alpha;
    suffix: ") ";
  }
  @counter-style ink-lower-roman-paren {
    system: extends lower-roman;
    suffix: ") ";
  }
  /* Subfiguras (ADR-0060): lado a lado, alineadas abajo; el pie del
     conjunto en su propio renglón. */
  .editor-slot :global(.tiptap .figure-group) {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: center;
    gap: 0.5em 1.2em;
    margin: 1em 0;
  }
  .editor-slot :global(.tiptap .figure-group > *) {
    flex: 1 1 0;
    min-width: 0;
    margin: 0;
  }
  .editor-slot :global(.tiptap .figure-group.numbered-figure::after) {
    flex-basis: 100%;
  }
  .editor-slot :global(.numbered-equation) {
    position: relative;
  }
  .editor-slot :global(.numbered-equation::after) {
    content: var(--number-label);
    position: absolute;
    right: 0;
    top: 0.6em;
    color: var(--document-text);
  }
  /* Un número por renglón (ADR-0058): los pone la vista de la ecuación,
     cada uno centrado en su renglón. */
  .editor-slot :global(.numbered-rows::after) {
    content: none;
  }
  .editor-slot :global(.math-row-numbers span) {
    position: absolute;
    right: 0;
    transform: translateY(-50%);
    color: var(--document-text);
  }
  /* Cajas de libro (ADR-0018): Ejemplo y Problemas. Sin borde ni fondo
     en la caja misma: el relleno de corte de página (`page-start`) la
     empuja entera, y un borde o un fondo quedarían cruzando el hueco entre
     hojas cuando su contenido sigue en la siguiente. La raya de arriba y
     el encabezado van en `::before` (bajan con el relleno); la de abajo,
     en `::after`. */
  .editor-slot :global(.tiptap .textbook-box) {
    margin: 1em 0;
    padding: 0 0.25em;
  }
  .editor-slot :global(.tiptap .textbook-box::before) {
    display: block;
    content: var(--box-label) var(--box-title);
    white-space: pre-wrap;
    border-top: 2px solid var(--document-accent);
    padding-top: 0.3em;
    margin-bottom: 0.45em;
    font-weight: 700;
    color: var(--document-accent);
    font-size: 0.95em;
  }
  .editor-slot :global(.tiptap .textbook-box::after) {
    display: block;
    content: "";
    border-bottom: 1px solid var(--document-accent);
    margin-top: 0.35em;
  }
  .editor-slot :global(.tiptap .textbook-box > :first-child) {
    margin-top: 0;
  }
  /* Teorema (ADR-0026): enunciado en cursiva, como en un libro; lo que se
     marque con cursiva adentro se ve recto. Definición: texto normal (el
     término definido se pone en negrita a mano, como en un libro). */
  .editor-slot :global(.tiptap .textbook-box-theorem > *) {
    font-style: italic;
  }
  .editor-slot :global(.tiptap .textbook-box-theorem em) {
    font-style: normal;
  }
  /* Nota, Advertencia, Objetivos y Resumen (ADR-0042), sin número.
     Nota: más discreta (raya fina, encabezado gris). Advertencia: ámbar,
     con el signo delante. Objetivos y Resumen: como las demás, con la
     lista ceñida. */
  .editor-slot :global(.tiptap .textbook-box-note::before) {
    border-top-width: 1px;
    color: var(--document-text-secondary);
  }
  .editor-slot :global(.tiptap .textbook-box-warning::before) {
    content: "⚠ " var(--box-label) var(--box-title);
    border-top-color: var(--document-caution);
    color: var(--document-caution);
  }
  .editor-slot :global(.tiptap .textbook-box-warning::after) {
    border-bottom-color: var(--document-caution);
  }
  .editor-slot :global(.tiptap .textbook-box-objectives > ul),
  .editor-slot :global(.tiptap .textbook-box-summary > ul) {
    margin: 0.2em 0;
    padding-left: 1.4em;
  }
  /* Solución de un problema (ADR-0088): de la edición del profesor; en la
     del alumno no ocupa lugar (la paginación la salta). Raya a la
     izquierda y su nombre arriba, en el color de lo que no es del libro
     del alumno. */
  .editor-slot :global(.tiptap .problem-solution) {
    border-left: 3px solid var(--document-accent);
    padding: 0.1em 0 0.1em 0.8em;
    margin: 0.4em 0;
  }
  .editor-slot :global(.tiptap .problem-solution::before) {
    content: var(--solution-label);
    display: block;
    font-weight: 600;
    font-size: 0.9em;
    color: var(--document-accent);
  }
  .editor-slot :global(.tiptap .problem-solution > :first-child) {
    margin-top: 0;
  }
  :global(html[data-edition="student"]) .editor-slot :global(.tiptap .problem-solution) {
    display: none;
  }
  /* Problemas: 3.1, 3.2… por todo el capítulo, con su dificultad en
     estrellas (ADR-0045). El número lo pone una decoración (numbering.ts). */
  .editor-slot :global(.tiptap .textbook-box-problems > ol) {
    list-style: none;
    padding-left: 2.6em;
  }
  .editor-slot :global(.tiptap .textbook-box-problems > ol > li) {
    position: relative;
  }
  .editor-slot :global(.tiptap .textbook-box-problems > ol > li::before) {
    content: var(--problem-number, "");
    position: absolute;
    left: -2.6em;
    font-weight: 700;
    color: var(--document-accent);
  }
  /* Las estrellas, debajo del número: no le quitan ancho al enunciado. */
  .editor-slot :global(.tiptap .textbook-box-problems > ol > li::after) {
    content: var(--problem-stars, "");
    position: absolute;
    /* -2.6em del texto, medido con la letra de las estrellas (0.55). */
    left: calc(-2.6em / 0.55);
    /* En ems de las estrellas: ~1.2em del texto, bajo el número. */
    top: 2.2em;
    font-size: 0.55em;
    line-height: 1;
    letter-spacing: 0.08em;
    color: var(--document-accent);
    white-space: nowrap;
  }
  /* Índices automáticos (ADR-0019): título, entradas con puntos guía
     hasta el número de hoja, como en un libro. Cada entrada es un botón
     (lleva a su lugar) pero se ve como texto. */
  .editor-slot :global(.tiptap .document-index) {
    margin: 0.5em 0 1em;
  }
  .editor-slot :global(.tiptap .document-index-title) {
    font-size: 1.35em;
    font-weight: 700;
    color: var(--document-text);
    border-bottom: 2px solid var(--document-accent);
    padding-bottom: 0.2em;
    margin-bottom: 0.6em;
  }
  .editor-slot :global(.tiptap .document-index-list) {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .editor-slot :global(.tiptap .document-index-link) {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: baseline;
    width: 100%;
    gap: 0.5em;
    padding: 0.12em 0;
    cursor: pointer;
    color: var(--document-text);
  }
  .editor-slot :global(.tiptap .document-index-link:hover .document-index-text) {
    color: var(--document-accent);
  }
  .editor-slot :global(.tiptap .document-index-link:focus-visible) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }
  .editor-slot :global(.tiptap .document-index-level-0) {
    font-weight: 600;
    margin-top: 0.35em;
  }
  .editor-slot
    :global(.tiptap .document-index[data-document-index="figures"] .document-index-level-0),
  .editor-slot
    :global(.tiptap .document-index[data-document-index="tables"] .document-index-level-0) {
    font-weight: 400;
    margin-top: 0;
  }
  .editor-slot :global(.tiptap .document-index-level-1) {
    padding-left: 1.6em;
  }
  .editor-slot :global(.tiptap .document-index-level-2) {
    padding-left: 3.2em;
  }
  .editor-slot :global(.tiptap .document-index-level-3) {
    padding-left: 4.8em;
  }
  .editor-slot :global(.tiptap .document-index-label) {
    flex: none;
    min-width: 1.6em;
  }
  .editor-slot :global(.tiptap .document-index-leader) {
    flex: 1;
    min-width: 1.5em;
    border-bottom: 1px dotted var(--document-text-secondary);
    transform: translateY(-0.25em);
  }
  .editor-slot :global(.tiptap .document-index-page) {
    flex: none;
    font-variant-numeric: tabular-nums;
  }
  /* Notas al pie (ADR-0020). Las mismas reglas sirven a la hoja y al
     clon con que pagination.ts mide su alto (por eso :global): si
     cambian aquí, la reserva de alto las sigue. El relleno superior es el
     espacio de la raya, que se dibuja en ::before. */
  .editor-slot :global(.page-footnotes) {
    position: absolute;
    left: var(--sheet-margin-left, var(--sheet-margin, var(--page-margin)));
    right: var(--sheet-margin-right, var(--sheet-margin, var(--page-margin)));
    bottom: var(--sheet-margin, var(--page-margin));
    box-sizing: border-box;
    padding-top: 3mm;
    font-family: var(--font-family-document);
    font-size: 9pt;
    line-height: 1.3;
    color: var(--document-text);
  }
  .editor-slot :global(.page-footnotes::before) {
    content: "";
    position: absolute;
    top: 1.5mm;
    left: 0;
    width: 30%;
    border-top: 0.5pt solid var(--document-text-secondary);
  }
  .editor-slot :global(.page-footnote) {
    padding-left: 1.2em;
    text-indent: -1.2em;
    overflow-wrap: anywhere;
  }
  .editor-slot :global(.page-footnote sup) {
    font-size: 0.75em;
    line-height: 0;
  }
  /* Número volado en el texto: lo pone una decoración (no se guarda). */
  /* Ecuaciones en el texto de una nota (math-span de MathLive). */
  .editor-slot :global(.page-footnote math-span) {
    font-size: 1em;
  }
  .editor-slot :global(.tiptap sup.footnote-ref) {
    font-size: 0.7em;
    line-height: 0;
    padding: 0 0.05em;
    color: var(--document-accent);
    cursor: pointer;
  }
  .editor-slot :global(.tiptap sup.footnote-ref::after) {
    content: attr(data-footnote-number);
  }
  .editor-slot :global(.tiptap sup.footnote-ref.footnote-empty) {
    background: color-mix(in srgb, var(--document-accent) 14%, transparent);
  }
  .editor-slot :global(.tiptap sup.footnote-ref.ProseMirror-selectednode) {
    outline: 1px solid var(--document-accent);
  }

  /* Marca de agua (ADR-0050): clara, detrás del texto, sale al imprimir. */
  .page-watermark {
    position: absolute;
    left: 50%;
    top: 50%;
    white-space: nowrap;
    font-family: var(--font-family-ui);
    font-weight: 600;
    letter-spacing: 0.04em;
    line-height: 1;
    color: color-mix(in srgb, var(--document-text) 11%, transparent);
    pointer-events: none;
    user-select: none;
  }
  /* Números de renglón (ADR-0051): a 4 mm del texto, en el margen. */
  .page-line-numbers {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .page-line-numbers span {
    position: absolute;
    right: calc(100% - var(--sheet-margin-left, var(--sheet-margin)) + 4mm);
    display: flex;
    align-items: center;
    font-family: var(--font-family-document);
    font-size: 7.5pt;
    color: var(--document-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  /* Letra capitular (ADR-0052). */
  .editor-slot :global(.tiptap p[data-drop-cap="2"]::first-letter) {
    -webkit-initial-letter: 2;
    initial-letter: 2;
    margin-right: 0.08em;
  }
  .editor-slot :global(.tiptap p[data-drop-cap="3"]::first-letter) {
    -webkit-initial-letter: 3;
    initial-letter: 3;
    margin-right: 0.1em;
  }

  /* Copiar formato (ADR-0049): la brocha puesta. */
  .editor-slot.format-painter :global(.tiptap) {
    cursor:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 20 20'%3E%3Cpath d='M3 1v12' stroke='%23000' stroke-width='3'/%3E%3Cpath d='M3 1v12' stroke='%23fff' stroke-width='1'/%3E%3Crect x='7' y='2' width='11' height='6' rx='1' fill='%23fff' stroke='%23000'/%3E%3Cpath d='M12 8v3h-2v7h3v-7' fill='%23fff' stroke='%23000'/%3E%3C/svg%3E")
        3 1,
      text;
  }

  /* Cantidad con unidad (ADR-0046): nunca se parte al final del renglón. */
  .editor-slot :global(.tiptap .quantity) {
    white-space: nowrap;
    cursor: pointer;
  }
  .editor-slot :global(.tiptap .quantity sup) {
    font-size: 0.7em;
    line-height: 0;
  }
  .editor-slot :global(.tiptap .quantity.quantity-empty) {
    color: var(--document-text-secondary);
    font-style: italic;
    background: color-mix(in srgb, var(--document-accent) 14%, transparent);
  }
  .editor-slot :global(.tiptap .quantity.ProseMirror-selectednode) {
    outline: 1px solid var(--document-accent);
  }

  /* Fórmula de tabla (ADR-0096): el resultado, como un campo de Word. */
  .editor-slot :global(.tiptap .table-formula) {
    white-space: nowrap;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
    background: color-mix(in srgb, var(--document-accent) 8%, transparent);
    border-radius: 2px;
  }
  .editor-slot :global(.tiptap .table-formula.table-formula-pending) {
    color: var(--document-text-secondary);
    font-style: italic;
  }
  .editor-slot :global(.tiptap .table-formula.table-formula-error) {
    color: var(--document-error-text);
    font-weight: 600;
  }
  .editor-slot :global(.tiptap .table-formula.ProseMirror-selectednode) {
    outline: 1px solid var(--document-accent);
  }

  /* Bloques de código con colores (ADR-0047). Las clases las pone
     lowlight (decoraciones); los colores son los de CODE_COLORS en
     codeBlock.ts, que usan también Word y LaTeX. */
  .editor-slot :global(.tiptap pre) {
    margin: 0.8em 0;
    padding: 2.5mm 3mm;
    background: var(--document-code-bg, #f6f5f1);
    border-left: 2px solid var(--document-page-border);
    font-family: var(--font-family-mono);
    font-size: 9pt;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    hyphens: manual;
    tab-size: 4;
  }
  .editor-slot :global(.tiptap pre code) {
    font: inherit;
    background: none;
  }
  .editor-slot :global(.tiptap pre .hljs-keyword) {
    color: #1f4e8c;
    font-weight: 600;
  }
  .editor-slot :global(.tiptap pre .hljs-built_in) {
    color: #1f4e8c;
  }
  .editor-slot :global(.tiptap pre .hljs-type) {
    color: #1f4e8c;
  }
  .editor-slot :global(.tiptap pre .hljs-literal) {
    color: #8a4510;
  }
  .editor-slot :global(.tiptap pre .hljs-number) {
    color: #8a4510;
  }
  .editor-slot :global(.tiptap pre .hljs-string) {
    color: #2e6b30;
  }
  .editor-slot :global(.tiptap pre .hljs-regexp) {
    color: #2e6b30;
  }
  .editor-slot :global(.tiptap pre .hljs-comment) {
    color: #6b6b6b;
    font-style: italic;
  }
  .editor-slot :global(.tiptap pre .hljs-meta) {
    color: #6b6b6b;
  }
  .editor-slot :global(.tiptap pre .hljs-title) {
    color: #6a2c82;
  }
  .editor-slot :global(.tiptap pre .hljs-params) {
    color: #333333;
  }
  .editor-slot :global(.tiptap pre .hljs-attr) {
    color: #1f4e8c;
  }
  .editor-slot :global(.tiptap pre .hljs-variable) {
    color: #333333;
  }
  .editor-slot :global(.tiptap pre .hljs-symbol) {
    color: #8a4510;
  }

  /* Separación con guion (ADR-0048), en el idioma de la página (`lang`
     del documento HTML). Se hereda: el clon con que la paginación mide los
     renglones corta igual. Los títulos no se parten. */
  .editor-slot.hyphenate :global(.tiptap) {
    hyphens: auto;
  }
  .editor-slot.hyphenate :global(.tiptap :is(h1, h2, h3, figcaption, th)) {
    hyphens: manual;
  }

  /* Notas al margen (ADR-0044): columna en el margen exterior, con 3 mm a
     cada lado; letra de nota, tinta secundaria. `top` lo pone
     stackMarginNotes. */
  .editor-slot :global(.page-margin-notes) {
    position: absolute;
    inset: 0;
  }
  .editor-slot :global(.page-margin-note) {
    position: absolute;
    right: 3mm;
    width: calc(var(--sheet-margin-right, var(--sheet-margin, var(--page-margin))) - 6mm);
    box-sizing: border-box;
    padding-left: 2mm;
    border-left: 0.75pt solid var(--document-accent);
    font-family: var(--font-family-document);
    font-size: 8pt;
    line-height: 1.3;
    color: var(--document-text-secondary);
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .editor-slot :global(.page-margin-notes-left .page-margin-note) {
    right: auto;
    left: 3mm;
    width: calc(var(--sheet-margin-left, var(--sheet-margin, var(--page-margin))) - 6mm);
    padding-left: 0;
    padding-right: 2mm;
    border-left: 0;
    border-right: 0.75pt solid var(--document-accent);
    text-align: right;
  }
  /* El ancla en el texto: una marca pequeña que no se imprime. */
  .editor-slot :global(.tiptap .margin-note-ref) {
    display: inline-block;
    width: 0.55em;
    height: 0.8em;
    margin: 0 0.05em;
    vertical-align: baseline;
    border-right: 2px solid var(--document-accent);
    cursor: pointer;
  }
  .editor-slot :global(.tiptap .margin-note-ref.margin-note-empty) {
    background: color-mix(in srgb, var(--document-accent) 14%, transparent);
  }
  .editor-slot :global(.tiptap .margin-note-ref.ProseMirror-selectednode) {
    outline: 1px solid var(--document-accent);
  }

  /* Bibliografía y citas (ADR-0020). */
  .editor-slot :global(.tiptap .bibliography) {
    margin: 1em 0;
  }
  .editor-slot :global(.tiptap .bibliography::before) {
    content: var(--bib-title);
    display: block;
    font-size: 1.25em;
    font-weight: 600;
    margin-bottom: 0.5em;
  }
  .editor-slot :global(.tiptap .bibliography > p.bib-entry) {
    padding-left: 2.4em;
    text-indent: -2.4em;
    margin: 0 0 0.35em;
  }
  .editor-slot :global(.tiptap .bibliography > p.bib-entry::before) {
    content: var(--ref-number);
    display: inline-block;
    width: 2.4em;
    text-indent: 0;
    color: var(--document-text-secondary);
  }
  .editor-slot :global(.tiptap .bibliography > p.bib-entry:empty::after),
  .editor-slot :global(.tiptap .bibliography > p.bib-entry:has(> br:only-child)::after) {
    content: var(--ref-empty);
    color: var(--document-text-secondary);
    font-style: italic;
  }
  /* Autor-año (ADR-0022): sin número; sangría francesa, como en APA. */
  .editor-slot :global(.tiptap .bibliography.bib-author-year > p.bib-entry) {
    padding-left: 1.5em;
    text-indent: -1.5em;
  }
  .editor-slot :global(.tiptap .bibliography.bib-author-year > p.bib-entry::before) {
    content: none;
  }
  .editor-slot :global(.tiptap span.citation::after) {
    content: var(--cite-label);
  }
  .editor-slot :global(.tiptap span.citation.citation-broken) {
    color: var(--document-error-text);
  }
  .editor-slot :global(.tiptap span.citation.ProseMirror-selectednode) {
    outline: 1px solid var(--document-accent);
  }

  /* Dos columnas (ADR-0020, ADR-0021): cada bloque mide media columna y
     la paginación (pagination.ts::layoutColumns) decide en qué columna va
     en cada hoja: la derecha sube con un margen negativo (--col-mt) y el
     último de cada hoja lleva el margen que falta (--col-extra). Así un
     tramo largo sigue en la hoja siguiente, cosa que las columnas de CSS
     no hacen en pantalla. `row-gap` no separa nada (no es grilla): es el
     espacio entre bloques, que la paginación lee de aquí. */
  .editor-slot :global(.tiptap .two-columns) {
    --col-gap: 0.5em;
    display: flow-root;
    row-gap: var(--col-gap);
    margin: 0.5em 0;
    outline: 1px dashed transparent;
  }
  .editor-slot :global(.tiptap .two-columns > *) {
    box-sizing: border-box;
    width: calc(50% - 4mm);
    margin-top: var(--col-mt, 0px) !important;
    margin-bottom: calc(var(--col-gap) + var(--col-extra, 0px)) !important;
  }
  /* Salto de columna (ADR-0067): con la letra del texto, así su espacio
     de abajo (0.5em) es el que la paginación supone para cada bloque. */
  .editor-slot :global(.tiptap .two-columns > .column-break) {
    font-size: inherit;
  }
  .editor-slot :global(.tiptap .two-columns > .col-right) {
    margin-left: calc(50% + 4mm);
  }
  .editor-slot :global(.tiptap .two-columns:focus-within) {
    outline-color: var(--document-page-border);
    outline-offset: 2mm;
  }

  .editor-slot :global(.tiptap .document-index-sr) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .editor-slot :global(.tiptap .document-index-empty) {
    color: var(--document-text-secondary);
    font-style: italic;
  }
  /* Índice alfabético (ADR-0023): letra, término con sus hojas, y
     subentradas con sangría. Los números son botones que se ven como texto. */
  .editor-slot :global(.tiptap .document-index-letter) {
    font-weight: 700;
    color: var(--document-accent);
    margin-top: 0.6em;
  }
  .editor-slot :global(.tiptap .document-index-term),
  .editor-slot :global(.tiptap .document-index-subterm) {
    padding: 0.05em 0 0.05em 1.5em;
    text-indent: -1.5em;
  }
  .editor-slot :global(.tiptap .document-index-subterm) {
    padding-left: 3em;
  }
  .editor-slot :global(.tiptap .document-index-ref) {
    all: unset;
    /* Un botón arma su propio renglón: sin esto heredaba la sangría
       negativa del término y quedaba de ancho 0. */
    display: inline-block;
    text-indent: 0;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
    color: var(--document-text);
  }
  .editor-slot :global(.tiptap .document-index-ref:hover) {
    color: var(--document-accent);
    text-decoration: underline;
  }
  .editor-slot :global(.tiptap .document-index-ref:focus-visible) {
    outline: 2px solid var(--document-accent);
    outline-offset: 1px;
  }
  /* Texto marcado para el índice: subrayado de puntos en pantalla (no se
     imprime: print.css). */
  .editor-slot :global(.tiptap .index-term) {
    text-decoration: underline dotted var(--document-text-secondary);
    text-underline-offset: 3px;
  }
  /* Nomenclatura y glosario (ADR-0023): título como la bibliografía; en la
     nomenclatura, el símbolo (la primera ecuación) en su propia columna. */
  .editor-slot :global(.tiptap .term-list) {
    margin: 1em 0;
  }
  .editor-slot :global(.tiptap .term-list::before) {
    content: var(--term-title);
    display: block;
    font-size: 1.25em;
    font-weight: 600;
    margin-bottom: 0.5em;
  }
  .editor-slot :global(.tiptap .term-list > p.term-entry) {
    margin: 0 0 0.3em;
  }
  .editor-slot :global(.tiptap .term-list[data-term-list="symbols"] > p.term-entry) {
    padding-left: 4em;
    text-indent: -4em;
  }
  /* El símbolo: la primera ecuación del renglón (ProseMirror pone una
     imagen separadora delante de un átomo al principio). */
  .editor-slot
    :global(
      .tiptap
        .term-list[data-term-list="symbols"]
        > p.term-entry
        > :is(.math-node:first-child, img.ProseMirror-separator:first-child + .math-node)
    ) {
    display: inline-block;
    min-width: 4em;
  }
  .editor-slot :global(.tiptap .term-list[data-term-list="glossary"] > p.term-entry) {
    padding-left: 1.5em;
    text-indent: -1.5em;
  }
  .editor-slot :global(.tiptap .term-list > p.term-entry:empty::after),
  .editor-slot :global(.tiptap .term-list > p.term-entry:has(> br:only-child)::after) {
    content: var(--term-empty);
    color: var(--document-text-secondary);
    font-style: italic;
  }

  /* Notas al final del capítulo (ADR-0022): como el título de un índice;
     cada nota con su número a la izquierda, en letra algo menor. */
  .editor-slot :global(.tiptap .chapter-notes) {
    margin: 1em 0;
  }
  .editor-slot :global(.tiptap .chapter-notes-title) {
    font-size: 1.2em;
    font-weight: 700;
    color: var(--document-text);
    border-bottom: 1px solid var(--document-text-secondary);
    padding-bottom: 0.2em;
    margin-bottom: 0.5em;
  }
  .editor-slot :global(.tiptap .chapter-notes-list) {
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 0.92em;
  }
  .editor-slot :global(.tiptap .chapter-note-link) {
    all: unset;
    box-sizing: border-box;
    display: flex;
    gap: 0.6em;
    width: 100%;
    padding: 0.15em 0;
    cursor: pointer;
    color: var(--document-text);
    overflow-wrap: anywhere;
  }
  .editor-slot :global(.tiptap .chapter-note-number) {
    flex: none;
    min-width: 1.4em;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .editor-slot :global(.tiptap .chapter-note-link:hover .chapter-note-number) {
    color: var(--document-accent);
  }
  .editor-slot :global(.tiptap .chapter-note-link:focus-visible) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }
  .editor-slot :global(.tiptap .chapter-notes-empty) {
    color: var(--document-text-secondary);
    font-style: italic;
  }
  .editor-slot :global(.tiptap .chapter-notes.ProseMirror-selectednode) {
    outline: 2px solid var(--document-accent);
    outline-offset: 4px;
  }
  .editor-slot :global(.tiptap .document-index.ProseMirror-selectednode) {
    outline: 2px solid var(--document-accent);
    outline-offset: 4px;
  }
  /* Respuestas a problemas seleccionados (ADR-0024): como las notas del
     capítulo, agrupadas por capítulo, con el número del problema. */
  .editor-slot :global(.tiptap .answer-list) {
    margin: 1em 0;
  }
  .editor-slot :global(.tiptap .answer-list-title) {
    font-size: 1.35em;
    font-weight: 700;
    color: var(--document-text);
    border-bottom: 2px solid var(--document-accent);
    padding-bottom: 0.25em;
    margin-bottom: 0.6em;
  }
  .editor-slot :global(.tiptap .answer-list-items) {
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 0.95em;
  }
  .editor-slot :global(.tiptap .answer-list-chapter) {
    font-weight: 700;
    color: var(--document-accent);
    margin: 0.7em 0 0.25em;
  }
  .editor-slot :global(.tiptap .answer-list-chapter:first-child) {
    margin-top: 0;
  }
  .editor-slot :global(.tiptap .answer-list-link) {
    all: unset;
    box-sizing: border-box;
    display: flex;
    gap: 0.7em;
    width: 100%;
    padding: 0.15em 0;
    cursor: pointer;
    color: var(--document-text);
    overflow-wrap: anywhere;
  }
  .editor-slot :global(.tiptap .answer-list-number) {
    flex: none;
    min-width: 2.4em;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .editor-slot :global(.tiptap .answer-list-link:hover .answer-list-number) {
    color: var(--document-accent);
  }
  .editor-slot :global(.tiptap .answer-list-link:focus-visible) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }
  .editor-slot :global(.tiptap .answer-list-empty) {
    color: var(--document-text-secondary);
    font-style: italic;
  }
  .editor-slot :global(.tiptap .answer-list.ProseMirror-selectednode) {
    outline: 2px solid var(--document-accent);
    outline-offset: 4px;
  }
  /* La respuesta en su problema: ancho cero en el renglón (la paginación
     es la misma al imprimir, donde no se ve) y una etiqueta en el margen
     derecho, a la altura de su renglón. */
  .editor-slot :global(.tiptap .problem-answer) {
    display: inline;
  }
  .editor-slot :global(.tiptap .problem-answer-tag) {
    position: absolute;
    left: 100%;
    margin-left: 0.8em;
    padding: 0 0.4em;
    border: 1px solid var(--document-accent);
    border-radius: var(--radius-sm);
    font-family: var(--font-family-ui);
    font-size: 0.7em;
    line-height: 1.5;
    white-space: nowrap;
    color: var(--document-accent);
    background: var(--document-page-bg);
    cursor: pointer;
    user-select: none;
  }
  .editor-slot :global(.tiptap .problem-answer-empty .problem-answer-tag) {
    border-style: dashed;
    color: var(--document-text-secondary);
    border-color: var(--document-text-secondary);
  }
  .editor-slot :global(.tiptap .problem-answer.ProseMirror-selectednode .problem-answer-tag) {
    outline: 2px solid var(--document-accent);
    outline-offset: 1px;
  }
  /* Portada (ADR-0024): ocupa el área de texto de su hoja; título,
     subtítulo y autor arriba, centrados; lo demás, al pie. */
  .editor-slot :global(.tiptap .title-page) {
    display: flex;
    flex-direction: column;
    min-height: var(--cover-height);
    box-sizing: border-box;
    padding-top: 18%;
    text-align: center;
  }
  .editor-slot :global(.tiptap .title-page > *) {
    margin: 0 0 0.4em;
  }
  .editor-slot :global(.tiptap .title-page-title) {
    font-size: 2.4em;
    font-weight: 700;
    line-height: 1.2;
    color: var(--document-text);
    margin-bottom: 0.3em;
  }
  .editor-slot :global(.tiptap .title-page-subtitle) {
    font-size: 1.45em;
    color: var(--document-text-secondary);
    margin-bottom: 2.2em;
  }
  .editor-slot :global(.tiptap .title-page-author) {
    font-size: 1.3em;
    font-weight: 600;
  }
  .editor-slot :global(.tiptap .title-page-first-note) {
    margin-top: auto;
  }
  .editor-slot :global(.tiptap .title-page-empty::before) {
    content: attr(data-placeholder);
    color: var(--document-text-secondary);
    opacity: 0.7;
    pointer-events: none;
  }
  /* Referencia cruzada: el número vigente de lo citado. */
  .editor-slot :global(.xref::before) {
    content: var(--xref-label);
  }
  /* Referencia a página (ADR-0066): el número de la hoja, medido. */
  .editor-slot :global(.xref[data-xref-page].xref-ok::before) {
    content: var(--xref-page, "…");
  }
  .editor-slot :global(.xref) {
    color: var(--document-accent);
  }
  .editor-slot :global(.xref.xref-broken) {
    color: var(--document-error-text);
    text-decoration: underline wavy;
  }
  .editor-slot :global(.xref.ProseMirror-selectednode) {
    outline: 2px solid var(--document-accent);
    border-radius: 2px;
  }
  .editor-slot :global(.ink-image-frame) {
    position: relative;
    margin: 0.65em auto;
    max-width: 100%;
  }
  .editor-slot :global(.ink-image-frame img[data-ink-image]) {
    width: 100%;
    max-height: none;
    margin: 0;
  }
  .editor-slot :global(.ProseMirror-selectednode .ink-image-frame) {
    outline: 1px solid var(--document-accent);
  }
  .editor-slot :global(.ink-image-handle) {
    display: none;
    position: absolute;
    width: 12px;
    height: 12px;
    padding: 0;
    border: 1px solid var(--document-accent);
    background: var(--surface-panel-raised);
    border-radius: 2px;
    touch-action: none;
  }
  .editor-slot :global(.ProseMirror-selectednode .ink-image-handle) {
    display: block;
  }
  .editor-slot :global(.ink-image-handle-nw) {
    top: -6px;
    left: -6px;
    cursor: nwse-resize;
  }
  .editor-slot :global(.ink-image-handle-ne) {
    top: -6px;
    right: -6px;
    cursor: nesw-resize;
  }
  .editor-slot :global(.ink-image-handle-sw) {
    bottom: -6px;
    left: -6px;
    cursor: nesw-resize;
  }
  .editor-slot :global(.ink-image-handle-se) {
    bottom: -6px;
    right: -6px;
    cursor: nwse-resize;
  }
  /* Recorte (ADR-0041): una ventana con la proporción de lo visible; la
     imagen entera adentro, corrida y más grande. */
  .editor-slot :global(.ink-image-clip.ink-image-cropped) {
    position: relative;
    overflow: hidden;
  }
  .editor-slot :global(.ink-image-clip.ink-image-cropped img[data-ink-image]) {
    position: absolute;
    max-width: none;
  }
  /* Modo «Recortar»: barras negras en el medio de cada lado (como Word);
     las esquinas de tamaño se esconden. */
  .editor-slot :global(.ink-image-crop-handle) {
    display: none;
    position: absolute;
    padding: 0;
    border: 1.5px solid var(--surface-document-page, #fff);
    border-radius: 1px;
    background: var(--document-text, #263238);
  }
  .editor-slot :global(.ink-image-cropping .ink-image-crop-handle) {
    display: block;
  }
  .editor-slot :global(.ink-image-cropping .ink-image-handle) {
    display: none;
  }
  .editor-slot :global(.ink-image-cropping .ink-image-frame) {
    outline: 1px dashed var(--document-accent);
  }
  .editor-slot :global(.ink-image-crop-handle-n),
  .editor-slot :global(.ink-image-crop-handle-s) {
    left: calc(50% - 12px);
    width: 24px;
    height: 7px;
    cursor: ns-resize;
  }
  .editor-slot :global(.ink-image-crop-handle-n) {
    top: -4px;
  }
  .editor-slot :global(.ink-image-crop-handle-s) {
    bottom: -4px;
  }
  .editor-slot :global(.ink-image-crop-handle-e),
  .editor-slot :global(.ink-image-crop-handle-w) {
    top: calc(50% - 12px);
    width: 7px;
    height: 24px;
    cursor: ew-resize;
  }
  .editor-slot :global(.ink-image-crop-handle-e) {
    right: -4px;
  }
  .editor-slot :global(.ink-image-crop-handle-w) {
    left: -4px;
  }
  .editor-slot :global(.ink-image-crop-handle:focus-visible) {
    outline: 2px solid var(--document-accent);
    outline-offset: 1px;
  }
  .editor-slot :global(.tiptap a[href]) {
    color: var(--document-accent);
    text-decoration: underline;
    text-underline-offset: 0.12em;
  }
  .editor-slot :global(.tiptap p) {
    margin: 0 0 var(--ink-paragraph-spacing, 0.65em) 0;
  }
  /* Jerarquía de libro técnico (D03): títulos contenidos, no de página
     web — h1 1.6em, h2 1.25em, h3 1.1em, todos seminegrita STIX. */
  .editor-slot :global(.tiptap h1),
  .editor-slot :global(.tiptap h2),
  .editor-slot :global(.tiptap h3) {
    margin: 1.2em 0 0.5em 0;
    line-height: 1.25;
    font-weight: var(--ink-heading-weight, 600);
  }
  .editor-slot :global(.tiptap h1) {
    font-size: var(--ink-h1-size, 1.6em);
    margin-top: 0;
  }
  .editor-slot :global(.tiptap h2) {
    font-size: var(--ink-h2-size, 1.25em);
  }
  .editor-slot :global(.tiptap h3) {
    font-size: var(--ink-h3-size, 1.1em);
  }
  .editor-slot :global(.tiptap p) {
    font-family: var(--ink-style-p-family, inherit);
    font-size: var(--ink-style-p-size, inherit);
    font-weight: var(--ink-style-p-weight, inherit);
    color: var(--ink-style-p-color, inherit);
    text-align: var(--ink-style-p-align, inherit);
    line-height: var(--ink-style-p-leading, inherit);
    margin-top: var(--ink-style-p-before, 0);
    margin-bottom: var(--ink-style-p-after, var(--ink-paragraph-spacing, 0.65em));
  }
  .editor-slot :global(.tiptap h1) {
    font-family: var(--ink-style-h1-family, inherit);
    font-size: var(--ink-style-h1-size, var(--ink-h1-size, 1.6em));
    font-weight: var(--ink-style-h1-weight, var(--ink-heading-weight, 600));
    color: var(--ink-style-h1-color, inherit);
    text-align: var(--ink-style-h1-align, inherit);
    line-height: var(--ink-style-h1-leading, 1.25);
    margin-top: var(--ink-style-h1-before, 0);
    margin-bottom: var(--ink-style-h1-after, 0.5em);
  }
  .editor-slot :global(.tiptap h2) {
    font-family: var(--ink-style-h2-family, inherit);
    font-size: var(--ink-style-h2-size, var(--ink-h2-size, 1.25em));
    font-weight: var(--ink-style-h2-weight, var(--ink-heading-weight, 600));
    color: var(--ink-style-h2-color, inherit);
    text-align: var(--ink-style-h2-align, inherit);
    line-height: var(--ink-style-h2-leading, 1.25);
    margin-top: var(--ink-style-h2-before, 1.2em);
    margin-bottom: var(--ink-style-h2-after, 0.5em);
  }
  .editor-slot :global(.tiptap h3) {
    font-family: var(--ink-style-h3-family, inherit);
    font-size: var(--ink-style-h3-size, var(--ink-h3-size, 1.1em));
    font-weight: var(--ink-style-h3-weight, var(--ink-heading-weight, 600));
    color: var(--ink-style-h3-color, inherit);
    text-align: var(--ink-style-h3-align, inherit);
    line-height: var(--ink-style-h3-leading, 1.25);
    margin-top: var(--ink-style-h3-before, 1.2em);
    margin-bottom: var(--ink-style-h3-after, 0.5em);
  }
  /* Títulos numerados (ADR-0054): «3.1  Primera ley», como en LaTeX. */
  .editor-slot :global(.tiptap .numbered-heading::before) {
    content: var(--heading-number);
    margin-right: 0.8em;
    font-variant-numeric: tabular-nums;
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
  /* Tablas científicas estilo "booktabs" (D03): filete superior e
     inferior gruesos en tinta, filete bajo el encabezado, separadores de
     fila tenues y sin líneas verticales — la convención de las
     publicaciones técnicas. Las líneas verticales tenues solo aparecen al
     pasar el mouse, para ver la grilla mientras se edita. */
  .editor-slot :global(.tiptap table) {
    border-collapse: collapse;
    margin: 1em 0;
    width: 100%;
    table-layout: fixed;
    border-top: 1.5px solid var(--document-text);
    border-bottom: 1.5px solid var(--document-text);
    font-size: 0.94em;
  }
  .editor-slot :global(.tiptap th),
  .editor-slot :global(.tiptap td) {
    border: none;
    border-bottom: 1px solid var(--document-rule);
    padding: var(--space-1) var(--space-3);
    text-align: left;
    vertical-align: top;
    position: relative;
  }
  /* Guía de columnas al pasar el ratón: sombra, no borde (un borde,
     aun transparente, cortaba las reglas en cada unión). */
  .editor-slot :global(.tiptap table:hover td + td),
  .editor-slot :global(.tiptap table:hover th + th),
  .editor-slot :global(.tiptap table:hover td + th),
  .editor-slot :global(.tiptap table:hover th + td) {
    box-shadow: inset 1px 0 0 var(--document-rule);
  }
  .editor-slot :global(.tiptap th) {
    font-weight: 600;
    border-bottom: 1px solid var(--document-text);
  }
  .editor-slot :global(.tiptap th p),
  .editor-slot :global(.tiptap td p) {
    margin: 0;
  }
  /* Estilos de tabla (ADR-0055). Cuadrícula: todas las líneas. */
  .editor-slot :global(.tiptap table[data-table-style="grid"]) {
    border: 1px solid var(--document-text);
  }
  .editor-slot :global(.tiptap table[data-table-style="grid"] td),
  .editor-slot :global(.tiptap table[data-table-style="grid"] th) {
    border: 1px solid var(--document-text);
  }
  /* De libro (booktabs): arriba, bajo los títulos y abajo; nada más. */
  .editor-slot :global(.tiptap table[data-table-style="book"]) {
    border-top: 1.5px solid var(--document-text);
    border-bottom: 1.5px solid var(--document-text);
  }
  .editor-slot :global(.tiptap table[data-table-style="book"] td) {
    border-bottom: none;
  }
  .editor-slot :global(.tiptap table[data-table-style="book"] th) {
    border-bottom: 0.75px solid var(--document-text);
  }
  /* La de libro no lleva guía de columnas ni al pasar el ratón. */
  .editor-slot :global(.tiptap table[data-table-style="book"]:hover td),
  .editor-slot :global(.tiptap table[data-table-style="book"]:hover th) {
    box-shadow: none;
  }
  /* Sombreado de celda: tonos fijos de papel, también en tema oscuro (la
     hoja es blanca en los dos). */
  .editor-slot :global(.tiptap [data-cell-bg="gray"]) {
    background: #ecebe7;
  }
  .editor-slot :global(.tiptap [data-cell-bg="blue"]) {
    background: #e3edf2;
  }
  .editor-slot :global(.tiptap [data-cell-bg="amber"]) {
    background: #f7ebd9;
  }
  .editor-slot :global(.tiptap [data-cell-bg="green"]) {
    background: #e4efe3;
  }
  /* Token de documento, no `--state-selected-bg`: en tema oscuro ese es
     gris petróleo oscuro y se pintaba sobre la página blanca. */
  .editor-slot :global(.tiptap .selectedCell) {
    background: var(--document-selection-bg);
  }
  .editor-slot :global(.tiptap .column-resize-handle) {
    position: absolute;
    right: -2px;
    top: 0;
    bottom: -2px;
    width: 4px;
    background: var(--document-accent);
    pointer-events: none;
  }

  /* Buscar/Reemplazar (ADR-0013): todas las coincidencias resaltadas,
     la actual con más contraste (misma selección real de ProseMirror
     que ya se ve con el color de selección, esto solo la refuerza). */
  .editor-slot :global(.tiptap .find-match) {
    background: var(--document-table-header-bg);
  }
  .editor-slot :global(.tiptap .find-match-current) {
    background: var(--document-accent);
    color: var(--document-page-bg);
  }

  /* Ecuaciones reales (MathLive, M07) — ver mathNodeView.ts. El NodeView
     reemplaza por completo lo que `renderHTML` generaría para guardar
     (`<div data-math-block>`) — mientras se edita, el DOM real es un
     contenedor (`.math-node`, que ProseMirror marca contenteditable=false)
     con el `<math-field>` dentro; el contenedor existe solo para que
     MathLive no quede de solo lectura (ver mathNodeView.ts) y no tiene
     estilo propio. La ecuación en línea (`math-inline-field`)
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
  /* En el documento, el margen de arriba va en el contenedor de la
     ecuación (el mismo: 1em de la ecuación es 1.4em del texto). Dentro de
     él, el relleno de corte de página impedía que el margen del campo se
     juntara con el del párrafo anterior, y la ecuación crecía más que el
     relleno: la paginación no se estabilizaba (ADR-0087). */
  .editor-slot :global(.tiptap .math-node-block) {
    margin-top: 1.4em;
  }
  .editor-slot :global(.tiptap .math-node-block > .math-block-field) {
    margin-top: 0;
  }

  .editor-slot :global(.math-live-controls) {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: var(--space-2);
    font-size: 12px;
    color: var(--document-text-secondary);
  }
  .editor-slot :global(.math-live-toggle) {
    border: 1px solid var(--document-rule);
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--document-text);
    padding: 2px var(--space-2);
    cursor: pointer;
  }
  .editor-slot :global(.math-live-toggle[aria-pressed="true"]) {
    border-color: var(--document-accent);
    color: var(--document-accent);
  }
  .editor-slot :global(.math-live-result) {
    overflow-wrap: anywhere;
  }

  /* D03 — lectura limpia: en reposo una ecuación es tipografía, no un
     control. El borde y el botón de menú de MathLive solo aparecen al
     pasar el mouse (borde tenue) o con foco (borde de acento + menú); el
     menú sigue disponible por teclado en cuanto el campo tiene foco. */
  .editor-slot :global(math-field) {
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    padding: 0 var(--space-1);
    color: var(--document-text);
    --caret-color: var(--document-text);
    --selection-background-color: var(--document-selection-bg);
    --contains-highlight-background-color: transparent;
  }
  /* Sin esto, el relleno interno de MathLive hace que una ecuación en
     línea mida ~33 px dentro de una línea de 24 px y abra el interlineado
     del párrafo entero (medido en D03). */
  .editor-slot :global(.math-inline-field) {
    display: inline-block;
    line-height: 1;
    /* Medido en el binario nativo: con `baseline` la base del glifo queda a
       ~1 px de la del texto; con -0.25em quedaba 3 px por debajo y se leía
       como subíndice. */
    vertical-align: baseline;
    padding: 0 1px;
  }
  /* Una ecuación es un bloque en línea: heredaba la sangría del párrafo
     (francesa en bibliografía y nomenclatura, de primera línea en un
     estilo de párrafo) y su contenido se corría fuera de la vista. */
  .editor-slot :global(.tiptap .math-node),
  .editor-slot :global(.tiptap math-field) {
    text-indent: 0;
  }
  /* Texto comentado (ADR-0027): resaltado de pantalla, no del libro. */
  .editor-slot :global(.tiptap .comment-mark) {
    background: var(--comment-mark-bg);
    border-bottom: 2px solid var(--comment-mark-border);
  }
  .editor-slot :global(.tiptap .comment-mark.comment-resolved) {
    background: transparent;
    border-bottom: 1px dotted var(--comment-mark-border);
  }
  .editor-slot :global(.tiptap .comment-active) {
    background: var(--comment-mark-active-bg);
  }
  /* Control de cambios (ADR-0031): insertado subrayado y de color;
     eliminado tachado. Se imprime igual, como el marcado de Word. */
  .editor-slot :global(.tiptap .change-ins) {
    color: var(--change-ins-fg);
    text-decoration: underline;
    text-decoration-thickness: 1px;
  }
  .editor-slot :global(.tiptap .change-del) {
    color: var(--change-del-fg);
    text-decoration: line-through;
  }
  /* Cambio de formato: subrayado punteado debajo (no se confunde con el
     subrayado del texto). */
  .editor-slot :global(.tiptap .change-fmt) {
    border-bottom: 2px dotted var(--change-fmt-fg);
  }
  /* Vista final: sin lo eliminado y sin marcas. Original: sin lo
     insertado y sin marcas. Solo la vista; el documento no cambia. */
  .editor-slot :global(.tiptap.changes-final .change-del),
  .editor-slot :global(.tiptap.changes-original .change-ins) {
    display: none;
  }
  .editor-slot :global(.tiptap.changes-final .change-ins),
  .editor-slot :global(.tiptap.changes-original .change-del) {
    color: inherit;
    text-decoration: none;
  }
  .editor-slot :global(.tiptap.changes-final .change-fmt),
  .editor-slot :global(.tiptap.changes-original .change-fmt) {
    border-bottom: none;
  }
  /* Cambio de bloque (ADR-0091): un filete al costado, del color del
     cambio, y un rótulo arriba («Agregado», «Quitado», «Cambió»); sin
     atenuar, que el rótulo perdería contraste. Se imprime igual. Final y Original
     esconden lo que no va en esa versión (de lo cambiado solo se tiene el
     bloque nuevo: queda, sin marca). */
  .editor-slot :global(.tiptap .block-change) {
    position: relative;
    box-shadow: -6px 0 0 -3px var(--block-change-fg);
  }
  .editor-slot :global(.tiptap .block-change::before) {
    content: attr(data-block-change-label);
    position: absolute;
    top: -1.1em;
    left: 0;
    font: 600 0.7rem/1 var(--font-family-ui);
    color: var(--block-change-fg);
    pointer-events: none;
  }
  .editor-slot :global(.tiptap .block-change-insertion) {
    --block-change-fg: var(--change-ins-fg);
  }
  .editor-slot :global(.tiptap .block-change-deletion) {
    --block-change-fg: var(--change-del-fg);
  }
  .editor-slot :global(.tiptap .block-change-replace) {
    --block-change-fg: var(--change-fmt-fg);
  }
  .editor-slot :global(.tiptap.changes-final .block-change-deletion),
  .editor-slot :global(.tiptap.changes-original .block-change-insertion) {
    display: none;
  }
  .editor-slot :global(.tiptap.changes-final .block-change),
  .editor-slot :global(.tiptap.changes-original .block-change) {
    box-shadow: none;
  }
  .editor-slot :global(.tiptap.changes-final .block-change::before),
  .editor-slot :global(.tiptap.changes-original .block-change::before) {
    content: none;
  }
  /* Palabra que el diccionario no conoce (ADR-0025): ondulada roja, como
     en cualquier procesador de textos; de pantalla, no del libro. */
  .editor-slot :global(.tiptap .spell-error) {
    text-decoration: underline wavy var(--error-border);
    text-decoration-skip-ink: none;
    text-underline-offset: 3px;
  }
  .editor-slot :global(.math-inline-field::part(content)),
  .editor-slot :global(.math-inline-field::part(container)) {
    padding: 0;
    min-height: 0;
  }
  .editor-slot :global(math-field:hover) {
    border-color: var(--document-rule);
  }
  .editor-slot :global(math-field:focus-within) {
    border-color: var(--document-accent);
  }
  /* Ecuación vacía: hueco punteado visible (si no, en reposo medía 4 px y
     no se veía). Al enfocarla manda el borde de foco. */
  .editor-slot :global(math-field.empty) {
    min-width: 1.6em;
  }
  .editor-slot :global(math-field.empty:not(:focus-within)) {
    /* text-secondary (#555f5a): 6.6:1 sobre blanco, ≥3:1 de WCAG 1.4.11. */
    border: 1px dashed var(--document-text-secondary);
  }
  .editor-slot :global(math-field:not(:focus-within)::part(menu-toggle)),
  .editor-slot :global(math-field::part(virtual-keyboard-toggle)) {
    display: none;
  }

  /* Bloque de cálculo real (M08, primera porción) — ver
     CalculationExtension.ts. Igual que las ecuaciones, el NodeView
     reemplaza lo que `renderHTML` generaría mientras se edita. */
  /* D03 — región de cálculo integrada al texto (estilo Mathcad): la
     expresión se ve como texto técnico, sin caja, hasta que se pasa el
     mouse o se edita; el resultado (derivado, de solo lectura) va a la
     derecha del "=" con peso medio para distinguirlo de lo editable. */
  .editor-slot :global(.calculation-block) {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    /* Sangría como relleno, no margen: el margen lateral lo usan las
       páginas con otro ancho (.page-section). */
    margin: 0.5em 0 0.75em 0;
    padding-left: var(--space-5);
    font-family: var(--font-family-mono);
    font-size: 14px;
  }
  .editor-slot :global(.calculation-expression) {
    field-sizing: content;
    min-width: 6ch;
    max-width: 100%;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    padding: 1px var(--space-1);
    color: var(--document-text);
    font-family: inherit;
    font-size: inherit;
  }
  .editor-slot :global(.calculation-expression:hover) {
    border-color: var(--document-rule);
  }
  .editor-slot :global(.calculation-expression:focus) {
    border-color: var(--document-accent);
    background: var(--document-table-header-bg);
    /* Indicador de foco de 2 px (borde + anillo), no solo cambio de color. */
    box-shadow: 0 0 0 1px var(--document-accent);
    outline: none;
  }
  .editor-slot :global(.calculation-result-ok) {
    font-weight: 500;
    color: var(--document-text);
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
  /* Pendiente/obsoleto (ADR-0007 §5): mientras se escribe, hasta que
     llega el resultado nuevo, lo que se ve en pantalla podría ya no ser
     correcto. "pending": el propio bloque que se edita (acento, el color
     que ya usa la insignia Global — breve, con el cursor justo ahí).
     "stale": sus dependientes, con el color de aviso del documento y un
     subrayado discontinuo (ADR-0007: estado "obsoleto"), sin tocar el
     texto (no interrumpe a un lector de pantalla en cada tecla, ver
     calculationResults.svelte.ts). */
  .editor-slot :global(.calculation-block.calculation-pending .calculation-result) {
    color: var(--document-accent);
  }
  .editor-slot :global(.calculation-block.calculation-stale .calculation-result) {
    color: var(--document-outdated-text);
    text-decoration: underline dashed;
    text-underline-offset: 2px;
  }
  /* Visibilidad global (ADR-0007 §3): insignia discreta, visible desde
     cualquier capítulo (si no, solo lo sabe el suyo). */
  .editor-slot :global(.calculation-global-badge) {
    flex-shrink: 0;
    padding: 0 var(--space-1);
    border-radius: var(--radius-sm);
    border: 1px solid var(--document-accent);
    color: var(--document-accent);
    font-family: var(--font-family-ui);
    font-size: 10px;
    font-weight: var(--font-weight-semibold);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    cursor: default;
  }

  /* Gráfica de función (M11, primera porción) — misma sangría que un
     cálculo (es contenido vivo, igual que él), pero con su propio lienzo
     SVG debajo de la cabecera con la expresión y el rango. */
  .editor-slot :global(.plot-block) {
    margin: 0.5em 0 0.75em 0;
    padding-left: var(--space-5);
  }
  .editor-slot :global(.plot-header) {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: var(--space-2);
    font-family: var(--font-family-mono);
    font-size: 14px;
    margin-bottom: var(--space-2);
  }
  .editor-slot :global(.plot-label) {
    color: var(--document-text-secondary);
  }
  .editor-slot :global(.plot-expression) {
    field-sizing: content;
    min-width: 6ch;
    max-width: 100%;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    padding: 1px var(--space-1);
    color: var(--document-text);
    font-family: inherit;
    font-size: inherit;
  }
  .editor-slot :global(.plot-range-input) {
    field-sizing: content;
    width: 5ch;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    padding: 1px var(--space-1);
    color: var(--document-text);
    font-family: inherit;
    font-size: inherit;
  }
  .editor-slot :global(.plot-expression:hover),
  .editor-slot :global(.plot-range-input:hover) {
    border-color: var(--document-rule);
  }
  .editor-slot :global(.plot-expression:focus),
  .editor-slot :global(.plot-range-input:focus) {
    border-color: var(--document-accent);
    background: var(--document-table-header-bg);
    box-shadow: 0 0 0 1px var(--document-accent);
    outline: none;
  }
  /* Dataset (tercera porción, ADR-0010): mismo estilo que el resto de la
     cabecera de la gráfica, con el campo de puntos ocupando su propia
     línea (no cabe inline como la expresión o el rango). */
  .editor-slot :global(.plot-kind) {
    background: transparent;
    border: 1px solid var(--document-rule);
    border-radius: var(--radius-sm);
    padding: 1px var(--space-1);
    color: var(--document-text);
    font-family: inherit;
    font-size: inherit;
  }
  .editor-slot :global(.plot-function-fields:not([hidden])),
  .editor-slot :global(.plot-dataset-fields:not([hidden])) {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .editor-slot :global(.plot-points) {
    width: 100%;
    max-width: 320px;
    resize: vertical;
    background: transparent;
    border: 1px solid var(--document-rule);
    border-radius: var(--radius-sm);
    padding: var(--space-1);
    color: var(--document-text);
    font-family: inherit;
    font-size: inherit;
  }
  .editor-slot :global(.plot-points:focus) {
    border-color: var(--document-accent);
    background: var(--document-table-header-bg);
    box-shadow: 0 0 0 1px var(--document-accent);
    outline: none;
  }
  .editor-slot :global(.plot-connect-label:not([hidden])) {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--document-text-secondary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
  }
  /* Personalización (M11, cuarta porción, ADR-0010): misma familia visual
     que el resto de la cabecera — inputs de texto con el estilo de
     `.plot-expression`, el color usa el widget nativo del navegador. */
  .editor-slot :global(.plot-personalization-fields:not([hidden])) {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .editor-slot :global(.plot-title) {
    field-sizing: content;
    min-width: 8ch;
    max-width: 100%;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    padding: 1px var(--space-1);
    color: var(--document-text);
    font-family: inherit;
    font-size: inherit;
  }
  .editor-slot :global(.plot-x-label),
  .editor-slot :global(.plot-y-label) {
    field-sizing: content;
    width: 10ch;
    max-width: 100%;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    padding: 1px var(--space-1);
    color: var(--document-text);
    font-family: inherit;
    font-size: inherit;
  }
  .editor-slot :global(.plot-title:hover),
  .editor-slot :global(.plot-x-label:hover),
  .editor-slot :global(.plot-y-label:hover) {
    border-color: var(--document-rule);
  }
  .editor-slot :global(.plot-title:focus),
  .editor-slot :global(.plot-x-label:focus),
  .editor-slot :global(.plot-y-label:focus) {
    border-color: var(--document-accent);
    background: var(--document-table-header-bg);
    box-shadow: 0 0 0 1px var(--document-accent);
    outline: none;
  }
  .editor-slot :global(.plot-color) {
    width: 24px;
    height: 24px;
    padding: 0;
    border: 1px solid var(--document-rule);
    border-radius: var(--radius-sm);
    background: transparent;
    cursor: pointer;
  }
  .editor-slot :global(.plot-canvas) {
    display: block;
    width: 100%;
    max-width: 560px;
    height: auto;
  }
  .editor-slot :global(.plot-border) {
    fill: none;
    stroke: var(--document-rule);
  }
  .editor-slot :global(.plot-axis) {
    stroke: var(--document-text-secondary);
    stroke-width: 1;
  }
  .editor-slot :global(.plot-curve) {
    fill: none;
    stroke: var(--document-accent);
    stroke-width: 1.75;
  }
  .editor-slot :global(.plot-point) {
    fill: var(--document-accent);
  }
  .editor-slot :global(.plot-bar) {
    fill: var(--document-accent);
  }

  /* Diagrama vectorial (M12, primera porción) — misma sangría y familia
     visual que una gráfica: cabecera con controles, lienzo SVG debajo. */
  .editor-slot :global(.diagram-block) {
    margin: 0.5em 0 0.75em 0;
    padding-left: var(--space-5);
  }
  /* Los valores de la forma se editan en el Inspector (como circuito y
     cuerpo libre); en el bloque solo queda el lienzo y, al escribir en un
     rectángulo, su editor de texto encima. */
  /* El ancho máximo es el del lienzo de cada diagrama (en línea, ADR-0016
     §Tamaño del lienzo): a tamaño natural, o más chico si no cabe. */
  .editor-slot :global(.diagram-stage) {
    position: relative;
  }
  .editor-slot :global(.diagram-text-box) {
    pointer-events: none;
    /* Una fórmula alta (fracción) sale de la caja de la etiqueta. */
    overflow: visible;
  }
  /* Fórmula LaTeX en una etiqueta (ADR-0033): STIX Two Math, la pareja de
     la tipografía del documento; MathML pone su propia cursiva. */
  .editor-slot :global(.diagram-label math),
  .editor-slot :global(.diagram-text math) {
    font-family: "STIX Two Math", math;
    font-style: normal;
    font-size: 1.05em;
  }
  .editor-slot :global(.diagram-text) {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    padding: 4px 6px;
    overflow: hidden;
    text-align: center;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: var(--document-text);
    font-family: var(--font-family-ui);
    font-size: 13px;
    line-height: 1.25;
  }
  .editor-slot :global(.diagram-text-editor) {
    position: absolute;
    box-sizing: border-box;
    margin: 0;
    padding: 4px 6px;
    resize: none;
    text-align: center;
    color: var(--document-text);
    background: var(--document-page-bg);
    border: 2px solid var(--document-accent);
    border-radius: var(--radius-sm);
    font-family: var(--font-family-ui);
    font-size: 13px;
    line-height: 1.25;
    outline: none;
  }
  .editor-slot :global(.diagram-canvas) {
    display: block;
    width: 100%;
    height: auto;
  }
  .editor-slot :global(.diagram-border) {
    fill: none;
    stroke: var(--document-rule);
  }
  .editor-slot :global(.diagram-grid-dot) {
    fill: var(--document-rule);
    opacity: 0.6;
  }
  /* Estilo de libro (ADR-0016): tinta del documento sobre papel; el
     acento solo marca la selección y lo que se está por conectar. */
  .editor-slot :global(.diagram-shape) {
    fill: var(--document-page-bg);
    stroke: var(--document-text);
    stroke-width: 1.5;
    cursor: move;
  }
  .editor-slot :global(.diagram-line) {
    fill: none;
  }
  .editor-slot :global(.diagram-dashed) {
    stroke-dasharray: 6 4;
  }
  /* Trazo y relleno (ADR-0016 §Trazo y relleno); la selección, abajo,
     los tapa mientras dura. */
  .editor-slot :global(.diagram-stroke-thin) {
    stroke-width: 0.9;
  }
  .editor-slot :global(.diagram-stroke-thick) {
    stroke-width: 2.75;
  }
  .editor-slot
    :global(.diagram-stroke-thin :is(.diagram-sym-ink, .diagram-sym-solid, .diagram-sym-dash)) {
    stroke-width: 0.9;
  }
  .editor-slot
    :global(.diagram-stroke-thick :is(.diagram-sym-ink, .diagram-sym-solid, .diagram-sym-dash)) {
    stroke-width: 2.75;
  }
  .editor-slot :global(.diagram-fill-none) {
    fill: transparent;
  }
  .editor-slot :global(.diagram-fill-gray) {
    fill: color-mix(in srgb, var(--document-text) 14%, var(--document-page-bg));
  }
  .editor-slot :global(.diagram-fill-blue) {
    fill: color-mix(in srgb, #2f6fd6 20%, var(--document-page-bg));
  }
  .editor-slot :global(.diagram-fill-green) {
    fill: color-mix(in srgb, #2e9e5b 20%, var(--document-page-bg));
  }
  .editor-slot :global(.diagram-fill-yellow) {
    fill: color-mix(in srgb, #e3b41b 26%, var(--document-page-bg));
  }
  .editor-slot :global(.diagram-fill-red) {
    fill: color-mix(in srgb, #d0453a 20%, var(--document-page-bg));
  }
  /* Rayado de material (ADR-0072): líneas finas de tinta a 45°. */
  .editor-slot :global(.diagram-hatch-line) {
    stroke: var(--document-text);
    stroke-width: 0.8;
  }
  .editor-slot :global(.diagram-shape-selected) {
    stroke: var(--document-accent);
    stroke-width: 2.5;
    stroke-dasharray: 4 2;
  }
  /* Símbolos de biblioteca: dibujo con clases propias y, encima, la caja
     que recibe los clics (invisible salvo al seleccionarlo). */
  .editor-slot :global(.diagram-symbol) {
    pointer-events: none;
  }
  .editor-slot :global(.diagram-sym-ink) {
    fill: none;
    stroke: var(--document-text);
    stroke-width: 1.5;
  }
  .editor-slot :global(.diagram-sym-solid) {
    fill: var(--document-page-bg);
    stroke: var(--document-text);
    stroke-width: 1.5;
  }
  .editor-slot :global(.diagram-sym-fill) {
    fill: var(--document-text);
    stroke: none;
  }
  .editor-slot :global(.diagram-sym-dash) {
    fill: none;
    stroke: var(--document-text);
    stroke-width: 1.25;
    stroke-dasharray: 6 4;
  }
  /* Línea de centro del dibujo técnico (ADR-0108): raya y punto, fina,
     como pide ISO 128. */
  /* Molécula (ADR-0112): cada clic dibuja un enlace. */
  /* Cuña llena de estereoquímica (ADR-0113): rellena con la tinta. */
  .editor-slot :global(.diagram-line.diagram-bond-wedge) {
    fill: var(--document-text);
    stroke-linejoin: round;
  }
  /* Modo Molécula: lo que haría el clic, tenue, y el átomo o enlace bajo
     el puntero, resaltado con el acento (ADR-0113). */
  .editor-slot :global(.diagram-canvas [data-shape-id^="__ghost"]) {
    opacity: 0.45;
    pointer-events: none;
  }
  /* Par de electrones (ADR-0114): dos puntos con la tinta. */
  .editor-slot :global(.diagram-pair circle) {
    fill: var(--document-text);
    stroke: none;
  }
  /* Cuántos enlaces lleva la cadena que se arrastra (ADR-0114). */
  .editor-slot :global(.diagram-bond-count) {
    fill: var(--accent-default);
    font: 600 11px var(--font-family-ui);
    pointer-events: none;
  }
  .editor-slot :global(.diagram-bond-hover) {
    fill: color-mix(in srgb, var(--accent-default) 25%, transparent);
    stroke: var(--accent-default);
    stroke-width: 6;
    stroke-opacity: 0.35;
    stroke-linecap: round;
    pointer-events: none;
  }
  .editor-slot :global(.diagram-canvas.diagram-bond-mode) {
    cursor: crosshair;
  }
  .editor-slot :global(.diagram-sym-center) {
    fill: none;
    stroke: var(--document-text);
    stroke-width: 0.9;
    stroke-dasharray: 12 3 2 3;
  }
  .editor-slot :global(.diagram-sym-hatch) {
    fill: none;
    stroke: var(--document-text);
    stroke-width: 0.9;
  }
  .editor-slot :global(text.diagram-sym-fill) {
    font-family: var(--font-family-document);
  }
  .editor-slot :global(.diagram-symbol-hit) {
    fill: transparent;
    stroke: none;
    cursor: move;
  }
  .editor-slot :global(.diagram-symbol-hit.diagram-shape-selected),
  .editor-slot :global(.diagram-symbol-hit.diagram-shape-pending) {
    stroke: var(--document-accent);
    stroke-width: 1;
    stroke-dasharray: 3 3;
  }
  /* Etiqueta de un símbolo o de una línea: notación de libro, en la
     tipografía del documento y en cursiva como una variable. */
  .editor-slot :global(.diagram-label) {
    display: flex;
    align-items: center;
    width: 100%;
    height: 100%;
    white-space: nowrap;
    color: var(--document-text);
    font-family: var(--font-family-document);
    font-style: italic;
    font-size: 15px;
    line-height: 1;
  }
  .editor-slot :global(.diagram-label-start) {
    justify-content: flex-start;
  }
  .editor-slot :global(.diagram-label-center) {
    justify-content: center;
  }
  .editor-slot :global(.diagram-label-end) {
    justify-content: flex-end;
  }
  .editor-slot :global(.diagram-label sub),
  .editor-slot :global(.diagram-label sup),
  .editor-slot :global(.diagram-text sub),
  .editor-slot :global(.diagram-text sup) {
    font-size: 0.7em;
    font-style: normal;
  }
  .editor-slot :global(.diagram-text-editor.diagram-label-editor) {
    padding: 0 4px;
    font-family: var(--font-family-document);
    font-style: italic;
    font-size: 15px;
    line-height: 18px;
    white-space: nowrap;
  }
  .editor-slot :global(.diagram-shape-hitarea) {
    fill: none;
    stroke: transparent;
    stroke-width: 14px;
    pointer-events: stroke;
    cursor: move;
  }
  /* Conectores (M12, cuarta porción, ADR-0011) */
  .editor-slot :global(.diagram-shape-pending) {
    stroke: var(--document-accent);
    stroke-width: 2.5;
    stroke-dasharray: 2 2;
  }
  .editor-slot :global(.diagram-shape-text) {
    fill: transparent;
    stroke: transparent;
  }
  .editor-slot :global(.diagram-shape-text.diagram-shape-selected),
  .editor-slot :global(.diagram-shape-text.diagram-shape-pending) {
    stroke: var(--document-accent);
    stroke-width: 1;
  }
  .editor-slot :global(.diagram-connect-handle) {
    fill: var(--document-page-bg);
    stroke: var(--document-accent);
    stroke-width: 1.5;
    cursor: crosshair;
  }
  .editor-slot :global(.diagram-connect-handle:hover) {
    fill: var(--document-accent);
  }
  .editor-slot :global(.diagram-connect-preview) {
    stroke-dasharray: 4 3;
    pointer-events: none;
  }
  .editor-slot :global(.diagram-arrowhead) {
    fill: var(--document-text);
  }
  .editor-slot :global(.diagram-connector) {
    fill: none;
    stroke: var(--document-text);
    stroke-width: 1.5;
    cursor: default;
  }
  .editor-slot :global(.diagram-connector.diagram-shape-selected) {
    stroke: var(--document-accent);
  }
  /* Manijas de extremo de una línea (M12, quinta porción, ADR-0011) */
  /* Zona sombreada bajo una curva: un tono suave de la tinta. */
  .editor-slot :global(.diagram-shade) {
    fill: var(--document-text);
    fill-opacity: 0.14;
    stroke: none;
    pointer-events: none;
  }
  /* Giro libre: la manija redonda arriba del símbolo y su palito. */
  .editor-slot :global(.diagram-rotate-handle) {
    fill: var(--document-page-bg);
    stroke: var(--document-accent);
    stroke-width: 1.5;
    cursor: grab;
  }
  .editor-slot :global(.diagram-rotate-stem) {
    stroke: var(--document-accent);
    stroke-width: 1;
    pointer-events: none;
  }
  /* Punto del medio de una curva: arrastrarlo la dobla. */
  .editor-slot :global(.diagram-bend-handle) {
    fill: var(--document-accent);
    stroke: var(--document-page-bg);
    stroke-width: 1.5;
    cursor: grab;
  }
  /* Vértices de una polilínea o curva libre (ADR-0038), y el punto del
     medio de cada tramo para agregar uno: más tenue. */
  .editor-slot :global(.diagram-vertex-handle) {
    fill: var(--document-accent);
    stroke: var(--document-page-bg);
    stroke-width: 1.5;
    cursor: move;
  }
  .editor-slot :global(.diagram-vertex-add) {
    fill: var(--document-page-bg);
    stroke: var(--document-accent);
    stroke-width: 1;
    opacity: 0.8;
    cursor: copy;
  }
  .editor-slot :global(.diagram-line-handle) {
    fill: var(--document-page-bg);
    stroke: var(--document-accent);
    stroke-width: 1.5;
    cursor: move;
  }
  /* Manijas de redimensionar un rectángulo (M12, sexta porción,
     ADR-0011) — un cursor por dirección, igual convención que
     Word/Fusion 360 (skill professional-desktop-ui). */
  .editor-slot :global(.diagram-rect-handle) {
    fill: var(--document-page-bg);
    stroke: var(--document-accent);
    stroke-width: 1.5;
  }
  .editor-slot :global(.diagram-rect-handle[data-resize-handle="nw"]),
  .editor-slot :global(.diagram-rect-handle[data-resize-handle="se"]) {
    cursor: nwse-resize;
  }
  .editor-slot :global(.diagram-rect-handle[data-resize-handle="ne"]),
  .editor-slot :global(.diagram-rect-handle[data-resize-handle="sw"]) {
    cursor: nesw-resize;
  }
  .editor-slot :global(.diagram-rect-handle[data-resize-handle="n"]),
  .editor-slot :global(.diagram-rect-handle[data-resize-handle="s"]) {
    cursor: ns-resize;
  }
  .editor-slot :global(.diagram-rect-handle[data-resize-handle="e"]),
  .editor-slot :global(.diagram-rect-handle[data-resize-handle="w"]) {
    cursor: ew-resize;
  }
  /* Tramo del medio de un conector con codos: se corre en un solo eje. */
  .editor-slot :global(.diagram-mid-handle) {
    fill: var(--document-accent);
    stroke: var(--document-page-bg);
    stroke-width: 1.5;
  }
  .editor-slot :global(.diagram-mid-handle[data-axis="x"]) {
    cursor: ew-resize;
  }
  .editor-slot :global(.diagram-mid-handle[data-axis="y"]) {
    cursor: ns-resize;
  }
  /* Cada forma de una selección múltiple. */
  .editor-slot :global(.diagram-group-outline) {
    fill: none;
    stroke: var(--document-accent);
    stroke-width: 1.5;
    stroke-dasharray: 4 3;
    pointer-events: none;
  }
  /* Caja entera de un grupo (Agrupar) seleccionado. */
  /* Manijas del lienzo: agrandarlo o achicarlo arrastrando su borde. */
  .editor-slot :global(.diagram-canvas-handle) {
    fill: var(--document-page-bg);
    stroke: var(--document-accent);
    stroke-width: 1.5;
  }
  .editor-slot :global(.diagram-canvas-handle-e) {
    cursor: ew-resize;
  }
  .editor-slot :global(.diagram-canvas-handle-s) {
    cursor: ns-resize;
  }
  .editor-slot :global(.diagram-canvas-handle-se) {
    cursor: nwse-resize;
  }
  /* Guía de alineación al arrastrar (ADR-0016 §Guías de alineación). */
  .editor-slot :global(.diagram-guide) {
    stroke: var(--document-accent);
    stroke-width: 1;
    stroke-dasharray: 4 3;
    pointer-events: none;
  }
  /* Hueco igual al arrastrar (ADR-0078). */
  .editor-slot :global(.diagram-gap) {
    stroke: var(--document-accent);
    stroke-width: 1.5;
    fill: none;
    pointer-events: none;
  }
  /* Punto pegado (ADR-0016 §Pegado): de la forma seleccionada y, al
     arrastrar, donde quedaría pegada. */
  .editor-slot :global(.diagram-glue-mark) {
    fill: var(--document-accent);
    stroke: var(--document-page-bg);
    stroke-width: 1.5;
    pointer-events: none;
  }
  .editor-slot :global(.diagram-group-bounds) {
    fill: none;
    stroke: var(--document-accent);
    stroke-width: 1;
    pointer-events: none;
  }
  /* Recuadro de selección (arrastrar sobre el lienzo vacío). */
  .editor-slot :global(.diagram-marquee) {
    fill: var(--document-accent);
    fill-opacity: 0.08;
    stroke: var(--document-accent);
    stroke-width: 1;
    stroke-dasharray: 4 3;
    pointer-events: none;
  }

  /* Circuito eléctrico (M13, primera porción, ADR-0014) — mismas reglas
     visuales que un diagrama (M12), prefijo propio porque es un bloque
     independiente. */
  .editor-slot :global(.circuit-block) {
    position: relative;
    margin: 0.5em 0 0.75em 0;
    padding-left: var(--space-5);
  }
  .editor-slot :global(.circuit-canvas) {
    display: block;
    width: 100%;
    max-width: 400px;
    height: auto;
  }
  /* `svg.tabIndex = -1` (CircuitExtension.ts) lo vuelve blanco de foco
     programático real cuando se borra el último componente — no solo
     teórico, como el resto de elementos enfocables del esquemático
     necesita su propio anillo, nunca quedar sin ninguno. */
  .editor-slot :global(.circuit-canvas:focus-visible) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }
  .editor-slot :global(.circuit-resistor),
  .editor-slot :global(.circuit-source),
  .editor-slot :global(.circuit-capacitor),
  .editor-slot :global(.circuit-inductor),
  .editor-slot :global(.circuit-ac-source),
  .editor-slot :global(.circuit-ground) {
    stroke: var(--document-accent);
    stroke-width: 1.5;
    cursor: move;
  }
  .editor-slot :global(.circuit-selected) {
    stroke-width: 2.5;
  }
  .editor-slot :global(.circuit-shape-hitarea) {
    fill: none;
    stroke: transparent;
    stroke-width: 14px;
    pointer-events: stroke;
    cursor: move;
  }
  /* Foco de teclado (M13, cuarta porción) — el hit-area es invisible por
     defecto; enfocarlo debe dejar un indicador visible propio, nunca
     solo el cambio sutil de grosor de `.circuit-selected` (regla del
     proyecto: ningún estado solo con un cambio apenas perceptible),
     mismo criterio de "anillo de foco" que el resto de la app. */
  .editor-slot :global(.circuit-shape-hitarea:focus-visible) {
    stroke: var(--document-accent);
    stroke-width: 2px;
    stroke-dasharray: 4 2;
    outline: none;
  }
  .editor-slot :global(.circuit-wire) {
    stroke: var(--document-accent);
    stroke-width: 1.5;
    cursor: default;
  }
  /* Revisión final, cuarta porción (hallazgo Importante de la revisión
     fresca): un cable ya es `.circuit-selected` apenas se lo enfoca
     (selección = foco), así que el único cambio que el foco agregaba por
     sí solo era 0.5px de más de stroke-width — justo el "cambio apenas
     perceptible" que la Global Constraint del plan prohíbe. Mismo anillo
     de 2px que el resto de la app (ACCESSIBILITY.md), nunca solo grosor. */
  .editor-slot :global(.circuit-wire:focus-visible) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }
  /* Terminales (M13, segunda porción) — visibles solo con el modo
     "Cable" activo. */
  .editor-slot :global(.circuit-terminal) {
    fill: var(--document-page-bg);
    stroke: var(--document-accent);
    stroke-width: 1.5;
    cursor: crosshair;
  }
  .editor-slot :global(.circuit-terminal-pending) {
    fill: var(--document-accent);
  }
  /* Guía al pasar el mouse (M13, décima-tercera porción, ADR-0014
     §Pendiente "guía visual al enganchar un cable a un terminal"): cuál
     terminal recibiría el clic, visible ANTES de clickear — distinta de
     `.circuit-terminal-pending` (relleno opaco, el origen YA elegido). */
  .editor-slot :global(.circuit-terminal:hover) {
    fill: var(--document-accent);
    opacity: 0.5;
  }
  /* Mismo motivo que `.circuit-wire:focus-visible` arriba: 1.5px → 3px de
     stroke-width solo era un cambio de grosor, no un anillo real. */
  .editor-slot :global(.circuit-terminal:focus-visible) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }
  /* Punto de unión (M13, quinta porción) — decorativo (aria-hidden),
     misma tinta que el resto del esquemático, radio menor que la manija
     de terminal (r=5) para no confundir los dos elementos. */
  .editor-slot :global(.circuit-junction-dot) {
    fill: var(--document-accent);
  }
  /* Guía de enganche durante el arrastre de un componente completo (M13,
     décima-tercera porción, ADR-0014 §Pendiente) — anillo hueco, nunca
     relleno, para no confundirse con una terminal o un punto de unión
     reales; puramente visual, nunca un blanco de clic. */
  .editor-slot :global(.circuit-snap-guide) {
    fill: none;
    stroke: var(--document-accent);
    stroke-width: 2;
    pointer-events: none;
  }
  .editor-slot :global(.circuit-value) {
    font-family: var(--font-family-ui);
    font-size: 11px;
    fill: var(--document-text);
  }
  .editor-slot :global(.circuit-value-error) {
    fill: var(--document-error-text);
  }
  /* Resultado de resolver el lazo (segunda porción, ADR-0014 §Pendiente):
     corriente/caída de tensión calculadas, nunca la definición del
     componente — tono secundario para distinguirla de `.circuit-value`. */
  .editor-slot :global(.circuit-result) {
    font-family: var(--font-family-ui);
    font-size: 10px;
    fill: var(--document-text-secondary);
  }
  .editor-slot :global(.circuit-diagnostic) {
    font-family: var(--font-family-ui);
    font-size: 11px;
    font-weight: 600;
    fill: var(--document-error-text);
  }
  /* Mismo resultado/diagnóstico que .circuit-diagnostic/.circuit-result,
     pero como texto real (no dentro del SVG, cuyos hijos un lector de
     pantalla ignora bajo role="img") — visualmente oculto, solo para
     tecnología de asistencia. Revisión final de esta porción. */
  .editor-slot :global(.circuit-live-region) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* Cuerpo libre (M14, ADR-0015): cargas dadas en el color del texto,
     reacciones calculadas en el acento — la distinción entre dato y
     resultado nunca depende solo del color: las reacciones además se
     listan en texto debajo del dibujo. */
  .editor-slot :global(.freebody-block) {
    position: relative;
    margin: 0.5em 0 0.75em 0;
    padding-left: var(--space-5);
  }
  .editor-slot :global(.freebody-canvas) {
    display: block;
    width: 100%;
    max-width: 480px;
    height: auto;
  }
  .editor-slot :global(.freebody-canvas:focus-visible) {
    outline: 2px solid var(--document-accent);
    outline-offset: 2px;
  }
  .editor-slot :global(.freebody-bar) {
    fill: var(--document-page-bg);
    stroke: var(--document-text);
    stroke-width: 1.5;
  }
  .editor-slot :global(.freebody-load),
  .editor-slot :global(.freebody-support) {
    stroke: var(--document-text);
    fill: var(--document-text);
    stroke-width: 1.5;
  }
  .editor-slot :global(.freebody-support polygon),
  .editor-slot :global(.freebody-support circle) {
    fill: var(--document-page-bg);
  }
  .editor-slot :global(.freebody-load path) {
    fill: none;
  }
  .editor-slot :global(.freebody-selected) {
    stroke-width: 2.5;
  }
  .editor-slot :global(.freebody-reaction) {
    stroke: var(--document-accent);
    fill: var(--document-accent);
    stroke-width: 1.5;
    stroke-dasharray: 5 3;
  }
  .editor-slot :global(.freebody-reaction polygon) {
    stroke-dasharray: none;
  }
  .editor-slot :global(.freebody-reaction path) {
    fill: none;
  }
  .editor-slot :global(.freebody-hitarea) {
    fill: transparent;
    stroke: transparent;
    cursor: pointer;
  }
  .editor-slot :global(.freebody-hitarea:focus-visible),
  .editor-slot :global(.freebody-hitarea[aria-pressed="true"]) {
    stroke: var(--document-accent);
    stroke-width: 2px;
    stroke-dasharray: 4 2;
    outline: none;
  }
  .editor-slot :global(.freebody-value),
  .editor-slot :global(.freebody-dimension) {
    font-family: var(--font-family-ui);
    font-size: 11px;
    fill: var(--document-text);
  }
  .editor-slot :global(.freebody-dimension) {
    fill: var(--document-text-secondary);
  }
  .editor-slot :global(.freebody-value-error) {
    fill: var(--document-error-text);
  }
  .editor-slot :global(.freebody-result) {
    font-family: var(--font-family-ui);
    font-size: 11px;
    fill: var(--document-accent);
  }
  .editor-slot :global(.freebody-residual) {
    font-family: var(--font-family-ui);
    font-size: 10px;
    fill: var(--document-text-secondary);
  }
  .editor-slot :global(.freebody-diagnostic) {
    font-family: var(--font-family-ui);
    font-size: 11px;
    font-weight: 600;
    fill: var(--document-error-text);
  }
  /* Diagramas de cortante y momento (segunda porción): resultado, así que
     en el acento como las reacciones; área tenue para leer el signo. */
  .editor-slot :global(.freebody-diagram-area) {
    fill: var(--document-accent);
    fill-opacity: 0.12;
    stroke: none;
  }
  .editor-slot :global(.freebody-diagram-curve) {
    stroke: var(--document-accent);
    stroke-width: 1.5;
  }
  .editor-slot :global(.freebody-diagram-axis) {
    stroke: var(--document-text-secondary);
    stroke-width: 1;
  }
  .editor-slot :global(.freebody-diagram-label) {
    font-family: var(--font-family-ui);
    font-size: 12px;
    font-weight: 600;
    fill: var(--document-text);
  }
  .editor-slot :global(.freebody-diagram-value) {
    font-family: var(--font-family-ui);
    font-size: 10px;
    fill: var(--document-accent);
  }
  .editor-slot :global(.freebody-live-region) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .editor-slot :global(.plot-title-text) {
    fill: var(--document-text);
    font-family: var(--font-family-ui);
    font-size: 13px;
    font-weight: 600;
  }
  .editor-slot :global(.plot-axis-label) {
    fill: var(--document-text-secondary);
    font-family: var(--font-family-ui);
    font-size: 11px;
  }
  .editor-slot :global(.plot-tick) {
    font-family: var(--font-family-ui);
    font-size: 10px;
    fill: var(--document-text-secondary);
  }
  .editor-slot :global(.plot-error) {
    color: var(--document-error-text);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    margin-top: var(--space-1);
  }
</style>
