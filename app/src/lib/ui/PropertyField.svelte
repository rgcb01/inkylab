<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    label,
    for: forId,
    children,
  }: {
    label: string;
    /** id del control: con él la etiqueta es un <label> real y le da su
        nombre accesible (sin duplicar `ariaLabel`). */
    for?: string;
    children: Snippet;
  } = $props();
</script>

<div class="property-field">
  {#if forId}
    <label class="property-label" for={forId}>{label}</label>
  {:else}
    <span class="property-label">{label}</span>
  {/if}
  <div class="property-control">
    {@render children()}
  </div>
</div>

<style>
  /* Fila de propiedad de inspector: etiqueta a la izquierda (columna fija
     para que todos los controles queden alineados), control a la derecha. */
  .property-field {
    display: grid;
    grid-template-columns: minmax(84px, 2fr) 3fr;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--control-height-sm);
  }
  /* La etiqueta puede partirse en dos líneas en paneles angostos: cortarla
     con "…" escondía texto real ("Tamaño de pá…"). */
  .property-label {
    font-size: var(--font-size-sm);
    line-height: 1.25;
    color: var(--text-secondary);
    overflow-wrap: anywhere;
  }
  .property-control {
    min-width: 0;
    display: flex;
    flex-direction: column;
    font-size: var(--font-size-sm);
  }
</style>
