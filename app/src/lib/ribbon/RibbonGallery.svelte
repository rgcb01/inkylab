<script lang="ts">
  import CommandPreview from "../previews/CommandPreview.svelte";
  import type { RibbonGalleryCommand } from "./ribbonTypes";
  import { ribbonTooltip } from "./ribbonTooltip";

  /**
   * Galería de la cinta: muestras del resultado sobre papel (el blanco de
   * la página del documento, en ambos temas), como fichas en una bandeja.
   * - `slip`: una fila de fichas anchas con el estilo real (Estilos).
   * - `tile`: fichas chicas en dos filas con notación real (Matemáticas).
   * Cada ficha es un botón con nombre accesible; en las de estado (estilos)
   * `aria-pressed` dice cuál es el actual.
   */
  let {
    gallery,
    keytips,
  }: {
    gallery: RibbonGalleryCommand;
    keytips?: Map<string, string>;
  } = $props();

  const columns = $derived(
    gallery.layout === "tile" ? Math.ceil(gallery.items.length / 2) : gallery.items.length,
  );
</script>

<div
  class="ribbon-gallery {gallery.layout}"
  role="group"
  aria-label={gallery.label}
  style:grid-template-columns="repeat({columns}, auto)"
>
  {#each gallery.items as item (item.id)}
    <button
      type="button"
      class="gallery-item"
      aria-label={item.label}
      aria-pressed={gallery.layout === "slip" ? !!item.checked : undefined}
      title={ribbonTooltip(item)}
      disabled={item.disabled}
      data-keytip={keytips?.get(item.id)}
      onclick={item.onSelect}
      onmousedown={(event) => {
        if (!item.disabled) item.onDragStart?.(event);
      }}
    >
      <span class="paper"><CommandPreview preview={item.preview} label={item.label} /></span>
    </button>
  {/each}
</div>

<style>
  .ribbon-gallery {
    display: grid;
    gap: var(--space-2);
    align-content: center;
  }
  .ribbon-gallery.slip {
    grid-template-rows: 1fr;
  }
  .ribbon-gallery.tile {
    grid-template-rows: repeat(2, auto);
    grid-auto-flow: row;
  }
  .gallery-item {
    display: flex;
    padding: 2px;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    cursor: pointer;
  }
  /* La ficha: papel del documento con el borde fino de la hoja. */
  .paper {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    background: var(--document-page-bg);
    border: 1px solid var(--document-page-border);
    border-radius: 1px;
  }
  .slip .gallery-item {
    width: 88px;
    height: 58px;
  }
  .slip .paper {
    justify-content: flex-start;
    padding: 0 7px;
    overflow: hidden;
  }
  .tile .gallery-item {
    width: 40px;
    height: 34px;
  }
  .gallery-item:hover:not(:disabled) {
    background: var(--state-hover-bg);
    border-color: var(--border-strong);
  }
  .gallery-item:active:not(:disabled) {
    background: var(--state-pressed-bg);
  }
  /* Estilo actual: marco de tinta petróleo de 2 px alrededor de la ficha
     (forma, no solo color: el marco no existe en las demás). */
  .gallery-item[aria-pressed="true"] {
    border-color: var(--accent-default);
    box-shadow: inset 0 0 0 1px var(--accent-default);
    background: var(--state-selected-bg);
  }
  .gallery-item:disabled {
    cursor: not-allowed;
  }
  .gallery-item:disabled .paper {
    opacity: 0.45;
  }
</style>
