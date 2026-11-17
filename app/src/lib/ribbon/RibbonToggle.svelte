<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    label,
    pressed = $bindable(false),
    size = "small",
    disabled = false,
    icon,
    keytip,
  }: {
    label: string;
    pressed?: boolean;
    size?: "large" | "small";
    disabled?: boolean;
    icon: Snippet;
    keytip?: string;
  } = $props();
</script>

<button
  type="button"
  class="ribbon-toggle ribbon-toggle-{size}"
  aria-pressed={pressed}
  aria-label={label}
  title={label}
  data-keytip={keytip}
  {disabled}
  onclick={() => (pressed = !pressed)}
>
  <span class="ribbon-toggle-icon">{@render icon()}</span>
  {#if size === "large"}
    <span class="ribbon-toggle-label">{label}</span>
  {/if}
</button>

<style>
  .ribbon-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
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
  /* Ver nota de densidad en RibbonButton.svelte: icono solo en modo
     pequeño, mismo motivo. */
  .ribbon-toggle-small {
    width: var(--control-height-md);
    height: var(--control-height-md);
    padding: 0;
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
