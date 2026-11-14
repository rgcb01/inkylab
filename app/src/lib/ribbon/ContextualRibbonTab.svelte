<script lang="ts">
  import type { Snippet } from "svelte";

  /**
   * Agrupa una o más RibbonTab contextuales bajo una franja de color con
   * etiqueta (p. ej. "Herramientas de tabla"), visible solo cuando el
   * contexto aplica (selección activa de ese tipo de objeto).
   */
  let {
    groupLabel,
    accent = "var(--accent-solid-bg)",
    children,
  }: {
    groupLabel: string;
    accent?: string;
    children: Snippet;
  } = $props();
</script>

<div class="contextual-group">
  <div class="contextual-group-label" style:background={accent}>{groupLabel}</div>
  <div class="contextual-group-tabs" role="tablist" aria-label={groupLabel}>
    {@render children()}
  </div>
</div>

<style>
  .contextual-group {
    display: flex;
    flex-direction: column;
  }
  .contextual-group-label {
    font-size: var(--font-size-xs);
    color: var(--text-on-accent);
    padding: 1px var(--space-3);
    text-align: center;
  }
  .contextual-group-tabs {
    display: flex;
  }
</style>
