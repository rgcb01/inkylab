<script lang="ts">
  import { Icon } from "../icons";
  import DropdownMenu from "../ui/DropdownMenu.svelte";
  import type { MenuItem } from "../ui/menu/menuTypes";
  import type { Snippet } from "svelte";

  let {
    label,
    items,
    icon,
    keytip,
  }: {
    label: string;
    items: MenuItem[];
    icon?: Snippet;
    keytip?: string;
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
      data-keytip={keytip}
      onclick={toggle}
    >
      {#if icon}
        <span class="ribbon-dropdown-icon">{@render icon()}</span>
      {/if}
      <span class="ribbon-dropdown-label">{label}</span>
      <Icon name="chevronDown" size={12} />
    </button>
  {/snippet}
</DropdownMenu>

<style>
  .ribbon-dropdown {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--control-height-md);
    padding: 0 var(--space-2);
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    cursor: pointer;
  }
  .ribbon-dropdown:hover {
    background: var(--state-hover-bg);
    border-color: var(--border-subtle);
  }
  /* Sin tamaño fijo: el icono trae su propio tamaño (20 px en comandos
     chicos, ver RibbonGroupRenderer); un contenedor de 16 px lo hacía
     desbordar sobre la etiqueta. */
  .ribbon-dropdown-icon {
    display: flex;
    flex-shrink: 0;
  }
</style>
