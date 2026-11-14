<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    label,
    shortcut,
    size = "small",
    disabled = false,
    disabledReason,
    onclick,
    icon,
  }: {
    label: string;
    shortcut?: string;
    size?: "large" | "small";
    disabled?: boolean;
    disabledReason?: string;
    onclick?: () => void;
    icon: Snippet;
  } = $props();

  const title = $derived(
    disabled && disabledReason ? disabledReason : shortcut ? `${label} (${shortcut})` : label,
  );
</script>

<button
  type="button"
  class="ribbon-button ribbon-button-{size}"
  {disabled}
  {title}
  aria-label={label}
  {onclick}
>
  <span class="ribbon-button-icon">{@render icon()}</span>
  <span class="ribbon-button-label">{label}</span>
</button>

<style>
  .ribbon-button {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    cursor: pointer;
    font-size: var(--font-size-sm);
    font-family: var(--font-family-ui);
  }
  .ribbon-button:hover:not(:disabled) {
    background: var(--state-hover-bg);
    border-color: var(--border-subtle);
  }
  .ribbon-button:active:not(:disabled) {
    background: var(--state-pressed-bg);
  }
  .ribbon-button:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }

  .ribbon-button-small {
    flex-direction: row;
    height: var(--control-height-sm);
    padding: 0 var(--space-2);
  }
  .ribbon-button-small .ribbon-button-icon {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }

  .ribbon-button-large {
    flex-direction: column;
    justify-content: center;
    width: 64px;
    height: 100%;
    padding: var(--space-1);
    text-align: center;
  }
  .ribbon-button-large .ribbon-button-icon {
    width: var(--icon-size-ribbon);
    height: var(--icon-size-ribbon);
  }
  .ribbon-button-large .ribbon-button-label {
    font-size: var(--font-size-xs);
    line-height: var(--line-height-tight);
    white-space: normal;
  }
</style>
