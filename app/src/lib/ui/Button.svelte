<script lang="ts">
  import type { Snippet } from "svelte";

  type Variant = "primary" | "default" | "subtle";
  type Size = "sm" | "md" | "lg";

  let {
    variant = "default",
    size = "md",
    disabled = false,
    type = "button",
    onclick,
    children,
    ...rest
  }: {
    variant?: Variant;
    size?: Size;
    disabled?: boolean;
    type?: "button" | "submit" | "reset";
    onclick?: (e: MouseEvent) => void;
    children: Snippet;
    [key: string]: unknown;
  } = $props();
</script>

<button class="btn btn-{variant} btn-{size}" {type} {disabled} {onclick} {...rest}>
  {@render children()}
</button>

<style>
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    background-color: var(--surface-panel-raised);
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-medium);
    cursor: pointer;
    padding: 0 var(--space-4);
    line-height: 1;
  }

  .btn-sm {
    height: var(--control-height-sm);
  }
  .btn-md {
    height: var(--control-height-md);
  }
  .btn-lg {
    height: var(--control-height-lg);
  }

  .btn:hover:not(:disabled) {
    background-color: var(--state-hover-bg);
  }
  .btn:active:not(:disabled) {
    background-color: var(--state-pressed-bg);
  }
  .btn:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }

  .btn-primary {
    background-color: var(--accent-solid-bg);
    border-color: var(--accent-solid-bg);
    color: var(--text-on-accent);
  }
  .btn-primary:hover:not(:disabled) {
    background-color: var(--accent-solid-bg-hover);
  }
  .btn-primary:active:not(:disabled) {
    background-color: var(--accent-solid-bg-pressed);
  }
  .btn-primary:disabled {
    background-color: var(--border-subtle);
    border-color: var(--border-subtle);
    color: var(--text-disabled);
  }

  .btn-subtle {
    background-color: transparent;
    border-color: transparent;
  }
  .btn-subtle:hover:not(:disabled) {
    background-color: var(--state-hover-bg);
  }
</style>
