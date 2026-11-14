<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    label,
    pressed = $bindable(false),
    size = "small",
    disabled = false,
    icon,
  }: {
    label: string;
    pressed?: boolean;
    size?: "large" | "small";
    disabled?: boolean;
    icon: Snippet;
  } = $props();
</script>

<button
  type="button"
  class="ribbon-toggle ribbon-toggle-{size}"
  aria-pressed={pressed}
  aria-label={label}
  title={label}
  {disabled}
  onclick={() => (pressed = !pressed)}
>
  <span class="ribbon-toggle-icon">{@render icon()}</span>
  <span class="ribbon-toggle-label">{label}</span>
</button>

<style>
  .ribbon-toggle {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    cursor: pointer;
    font-size: var(--font-size-sm);
  }
  .ribbon-toggle:hover:not(:disabled) {
    background: var(--state-hover-bg);
  }
  .ribbon-toggle[aria-pressed="true"] {
    background: var(--state-selected-bg);
    color: var(--state-selected-text);
  }
  .ribbon-toggle:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
  .ribbon-toggle-small {
    height: var(--control-height-sm);
    padding: 0 var(--space-2);
  }
  .ribbon-toggle-small .ribbon-toggle-icon {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
  .ribbon-toggle-large {
    flex-direction: column;
    justify-content: center;
    width: 64px;
    height: 100%;
    text-align: center;
  }
  .ribbon-toggle-large .ribbon-toggle-label {
    font-size: var(--font-size-xs);
  }
</style>
