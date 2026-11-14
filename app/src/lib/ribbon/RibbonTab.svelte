<script lang="ts">
  let {
    label,
    active = false,
    contextual = false,
    tabindex = -1,
    onclick,
    onkeydown,
  }: {
    label: string;
    active?: boolean;
    contextual?: boolean;
    tabindex?: number;
    onclick?: () => void;
    onkeydown?: (e: KeyboardEvent) => void;
  } = $props();
</script>

<button
  type="button"
  role="tab"
  aria-selected={active}
  class="ribbon-tab"
  class:active
  class:contextual
  {tabindex}
  {onclick}
  {onkeydown}
>
  {label}
</button>

<style>
  .ribbon-tab {
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    padding: 0 var(--space-4);
    height: var(--control-height-lg);
    font-size: var(--font-size-md);
    color: var(--text-secondary);
    cursor: pointer;
  }
  .ribbon-tab:hover {
    background: var(--state-hover-bg);
  }
  .ribbon-tab.active {
    color: var(--text-primary);
    border-bottom-color: var(--accent-default);
    font-weight: var(--font-weight-medium);
  }
  .ribbon-tab.contextual {
    color: var(--accent-default);
  }
  .ribbon-tab.contextual.active {
    border-bottom-color: var(--accent-default);
  }
</style>
