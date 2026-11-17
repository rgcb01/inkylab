<script lang="ts">
  import type { Snippet } from "svelte";

  /**
   * Grupo de la cinta: comandos arriba, rótulo de 11 px abajo, alineado
   * con el de los demás grupos (todos los grupos miden lo mismo de alto).
   * Sin caja ni tarjeta: lo separa de los vecinos un filete vertical
   * (RibbonSeparator). `showLabel={false}` en la cinta simplificada.
   */
  let {
    label,
    showLabel = true,
    children,
  }: {
    label: string;
    showLabel?: boolean;
    children: Snippet;
  } = $props();
</script>

<div class="ribbon-group" class:no-label={!showLabel} role="group" aria-label={label}>
  <div class="ribbon-group-commands">
    {@render children()}
  </div>
  {#if showLabel}
    <span class="ribbon-group-label">{label}</span>
  {/if}
</div>

<style>
  .ribbon-group {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 100%;
    padding: 0 var(--space-2);
    flex-shrink: 0;
  }
  .ribbon-group-commands {
    display: flex;
    align-items: stretch;
    gap: var(--space-1);
    flex: 1;
    min-height: 0;
  }
  .no-label .ribbon-group-commands {
    align-items: center;
  }
  .ribbon-group-label {
    height: 16px;
    line-height: 16px;
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
    white-space: nowrap;
  }
</style>
