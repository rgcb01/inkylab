<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    pressed = $bindable(false),
    disabled = false,
    children,
  }: {
    pressed?: boolean;
    disabled?: boolean;
    children: Snippet;
  } = $props();

  function toggle() {
    if (!disabled) pressed = !pressed;
  }
</script>

<button class="toggle-btn" type="button" aria-pressed={pressed} {disabled} onclick={toggle}>
  {@render children()}
</button>

<style>
  .toggle-btn {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--control-height-md);
    padding: 0 var(--space-3);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--surface-panel-raised);
    color: var(--text-primary);
    font-size: var(--font-size-md);
    cursor: pointer;
  }
  .toggle-btn:hover:not(:disabled) {
    background-color: var(--state-hover-bg);
  }
  .toggle-btn[aria-pressed="true"] {
    background-color: var(--state-selected-bg);
    color: var(--state-selected-text);
    border-color: var(--accent-default);
  }
  .toggle-btn:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
</style>
