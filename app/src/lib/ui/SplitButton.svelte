<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import { Icon } from "../icons";
  import DropdownMenu from "./DropdownMenu.svelte";
  import type { MenuItem } from "./menu/menuTypes";

  let {
    label,
    disabled = false,
    onclick,
    items,
  }: {
    label: string;
    disabled?: boolean;
    onclick?: () => void;
    items: MenuItem[];
  } = $props();
</script>

<div class="split-button">
  <button class="split-main" type="button" {disabled} {onclick}>
    {label}
  </button>
  <DropdownMenu {items}>
    {#snippet trigger(toggle: () => void, open: boolean)}
      <button
        class="split-chevron"
        type="button"
        {disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={m.common.moreOptions}
        onclick={toggle}
      >
        <Icon name="chevronDown" size={14} />
      </button>
    {/snippet}
  </DropdownMenu>
</div>

<style>
  .split-button {
    display: inline-flex;
    height: var(--control-height-md);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    overflow: visible;
  }
  .split-main,
  .split-chevron {
    background: var(--surface-panel-raised);
    color: var(--text-primary);
    border: none;
    font-size: var(--font-size-md);
    cursor: pointer;
  }
  .split-main {
    padding: 0 var(--space-4);
    border-right: 1px solid var(--border-default);
    border-radius: var(--radius-md) 0 0 var(--radius-md);
  }
  .split-chevron {
    padding: 0 var(--space-2);
    display: flex;
    align-items: center;
    border-radius: 0 var(--radius-md) var(--radius-md) 0;
  }
  .split-main:hover:not(:disabled),
  .split-chevron:hover:not(:disabled) {
    background: var(--state-hover-bg);
  }
  .split-main:disabled,
  .split-chevron:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
</style>
