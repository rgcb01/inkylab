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

<div class="ribbon-group" role="group" aria-label={label}>
  <div class="ribbon-group-commands">
    {@render children()}
  </div>
  <span class="ribbon-group-label">{label}</span>
</div>

<style>
  .ribbon-group {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 100%;
    padding: var(--space-1) var(--space-2);
    flex-shrink: 0;
  }
  .ribbon-group-commands {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    flex: 1;
  }
  .ribbon-group-label {
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
    margin-top: var(--space-1);
  }
</style>
