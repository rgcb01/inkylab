<script lang="ts">
  import { Icon } from "../icons";
  import DropdownMenu from "../ui/DropdownMenu.svelte";
  import type { MenuItem } from "../ui/menu/menuTypes";
  import type { Snippet } from "svelte";

  /**
   * Botón de la cinta que abre un menú (Tamaño, Márgenes, Eliminar…).
   * Grande: icono sobre el nombre y la flecha debajo, como los grandes.
   * Chico: icono, nombre y flecha en una fila. `iconOnly` (cinta
   * simplificada): icono y flecha; el nombre queda en el tooltip y el
   * nombre accesible.
   */
  let {
    label,
    items,
    icon,
    size = "small",
    disabled = false,
    iconOnly = false,
    keytip,
  }: {
    label: string;
    items: MenuItem[];
    icon?: Snippet;
    size?: "large" | "small";
    disabled?: boolean;
    iconOnly?: boolean;
    keytip?: string;
  } = $props();
</script>

<DropdownMenu {items}>
  {#snippet trigger(toggle: () => void, open: boolean)}
    <button
      type="button"
      class="ribbon-dropdown ribbon-dropdown-{size}"
      class:icon-only={iconOnly}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={label}
      title={label}
      {disabled}
      data-keytip={keytip}
      onclick={toggle}
    >
      {#if icon}
        <span class="ribbon-dropdown-icon">{@render icon()}</span>
      {/if}
      {#if !iconOnly}
        <span class="ribbon-dropdown-label">{label}</span>
      {/if}
      <span class="ribbon-dropdown-caret"><Icon name="chevronDown" size={12} /></span>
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
    white-space: nowrap;
  }
  .ribbon-dropdown:hover:not(:disabled) {
    background: var(--accent-subtle-bg);
    border-color: var(--border-default);
  }
  .ribbon-dropdown[aria-expanded="true"] {
    background: var(--state-pressed-bg);
    border-color: var(--border-strong);
  }
  .ribbon-dropdown:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
  .ribbon-dropdown.icon-only {
    gap: 0;
    padding: 0 var(--space-1);
  }
  /* Sin tamaño fijo: el icono trae su propio tamaño (20 px en comandos
     chicos, 32 px en grandes). */
  .ribbon-dropdown-icon {
    --preview-ink: currentColor;
    display: flex;
    flex-shrink: 0;
  }
  .ribbon-dropdown-caret {
    display: flex;
    color: var(--text-secondary);
  }
  .ribbon-dropdown-large {
    flex-direction: column;
    justify-content: flex-start;
    gap: var(--space-1);
    height: 100%;
    min-width: 56px;
    padding: var(--space-2) var(--space-2) var(--space-1);
    white-space: normal;
    text-align: center;
    line-height: var(--line-height-tight);
  }
</style>
