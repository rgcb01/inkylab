<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    label,
    pressed = undefined,
    disabled = false,
    size = "md",
    onclick,
    children,
    keytip,
  }: {
    label: string;
    pressed?: boolean;
    disabled?: boolean;
    size?: "sm" | "md" | "lg";
    onclick?: (e: MouseEvent) => void;
    children: Snippet;
    /** Tecla de acceso de la cinta (barra de acceso rápido). */
    keytip?: string;
  } = $props();
</script>

<button
  class="icon-btn icon-btn-{size}"
  type="button"
  aria-label={label}
  title={label}
  aria-pressed={pressed}
  data-keytip={keytip}
  {disabled}
  {onclick}
>
  {@render children()}
</button>

<style>
  .icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--control-height-md);
    height: var(--control-height-md);
    border: 1px solid transparent;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--text-primary);
    cursor: pointer;
    padding: 0;
  }
  .icon-btn-sm {
    width: var(--control-height-sm);
    height: var(--control-height-sm);
  }
  .icon-btn-lg {
    width: var(--control-height-lg);
    height: var(--control-height-lg);
  }
  .icon-btn:hover:not(:disabled) {
    background-color: var(--state-hover-bg);
  }
  .icon-btn:active:not(:disabled) {
    background-color: var(--state-pressed-bg);
  }
  .icon-btn[aria-pressed="true"] {
    background-color: var(--state-selected-bg);
    color: var(--state-selected-text);
  }
  .icon-btn:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
</style>
