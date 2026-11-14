<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import DropdownMenu from "../ui/DropdownMenu.svelte";
  import type { MenuItem } from "../ui/menu/menuTypes";
  import type { Snippet } from "svelte";

  let {
    label,
    items,
    icon,
  }: {
    label: string;
    items: MenuItem[];
    icon?: Snippet;
  } = $props();
</script>

<DropdownMenu {items}>
  {#snippet trigger(toggle: () => void, open: boolean)}
    <button
      type="button"
      class="ribbon-dropdown"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={label}
      title={label}
      onclick={toggle}
    >
      {#if icon}
        <span class="ribbon-dropdown-icon">{@render icon()}</span>
      {/if}
      <span class="ribbon-dropdown-label">{label}</span>
      <ChevronDown size={12} />
    </button>
  {/snippet}
</DropdownMenu>

<style>
  .ribbon-dropdown {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: var(--control-height-sm);
    padding: 0 var(--space-2);
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    font-size: var(--font-size-sm);
    cursor: pointer;
  }
  .ribbon-dropdown:hover {
    background: var(--state-hover-bg);
    border-color: var(--border-subtle);
  }
  .ribbon-dropdown-icon {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
</style>
