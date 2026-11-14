<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    label,
    children,
  }: {
    label: string;
    children: Snippet;
  } = $props();
</script>

<div class="property-field">
  <span class="property-label">{label}</span>
  <div class="property-control">
    {@render children()}
  </div>
</div>

<style>
  .property-field {
    display: grid;
    grid-template-columns: 2fr 3fr;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-1) 0;
  }
  .property-label {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
  .property-control {
    min-width: 0;
  }
</style>
