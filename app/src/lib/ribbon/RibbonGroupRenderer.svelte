<script lang="ts">
  import { Icon } from "../icons";
  import RibbonGroup from "./RibbonGroup.svelte";
  import RibbonButton from "./RibbonButton.svelte";
  import RibbonToggle from "./RibbonToggle.svelte";
  import RibbonDropdown from "./RibbonDropdown.svelte";
  import DropdownMenu from "../ui/DropdownMenu.svelte";
  import type { MenuItem } from "../ui/menu/menuTypes";
  import type { RibbonGroupDef, RibbonGroupMode } from "./ribbonTypes";
  import { groupKeytipId } from "./keytips";

  let {
    group,
    mode,
    keytips,
  }: {
    group: RibbonGroupDef;
    mode: RibbonGroupMode;
    /** Teclas de acceso por id de comando/grupo (ver keytips.ts); la capa
        de medición no las recibe. */
    keytips?: Map<string, string>;
  } = $props();

  function toMenuItem(cmd: RibbonGroupDef["commands"][number]): MenuItem {
    if (cmd.kind === "button") {
      return { id: cmd.id, label: cmd.label, disabled: cmd.disabled, onSelect: cmd.onSelect };
    }
    if (cmd.kind === "toggle") {
      return {
        id: cmd.id,
        label: cmd.label,
        disabled: cmd.disabled,
        checked: cmd.pressed,
        onSelect: () => {
          cmd.pressed = !cmd.pressed;
        },
      };
    }
    // dropdown: se convierte en un submenú anidado (ver infraestructura de
    // menú compartida en app/src/lib/ui/menu/).
    return { id: cmd.id, label: cmd.label, disabled: cmd.disabled, items: cmd.items };
  }

  const collapsedItems = $derived(group.commands.map(toMenuItem));
</script>

{#if mode === "collapsed"}
  <DropdownMenu items={collapsedItems}>
    {#snippet trigger(toggle: () => void, open: boolean)}
      <button
        type="button"
        class="ribbon-group-collapsed"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={group.label}
        title={group.label}
        data-keytip={keytips?.get(groupKeytipId(group.id))}
        onclick={toggle}
      >
        <span class="ribbon-group-collapsed-label">{group.label}</span>
        <Icon name="chevronDown" size={12} />
      </button>
    {/snippet}
  </DropdownMenu>
{:else}
  <RibbonGroup label={group.label}>
    {#each group.commands as cmd (cmd.id)}
      {@const effectiveSize = mode === "compact" ? "small" : (cmd.size ?? "small")}
      {#snippet cmdIcon()}
        <!-- Grandes: 32 px Light; chicos: 20 px Regular (ver Icon.svelte). -->
        <Icon name={cmd.icon} size={effectiveSize === "large" ? 32 : 20} />
      {/snippet}
      {#if cmd.kind === "button"}
        <RibbonButton
          label={cmd.label}
          size={effectiveSize}
          disabled={cmd.disabled}
          disabledReason={cmd.disabledReason}
          shortcut={cmd.shortcut}
          onclick={cmd.onSelect}
          icon={cmdIcon}
          keytip={keytips?.get(cmd.id)}
        />
      {:else if cmd.kind === "toggle"}
        <RibbonToggle
          label={cmd.label}
          size={effectiveSize}
          disabled={cmd.disabled}
          bind:pressed={cmd.pressed}
          icon={cmdIcon}
          keytip={keytips?.get(cmd.id)}
        />
      {:else}
        <RibbonDropdown
          label={cmd.label}
          items={cmd.items}
          icon={cmdIcon}
          keytip={keytips?.get(cmd.id)}
        />
      {/if}
    {/each}
  </RibbonGroup>
{/if}

<style>
  .ribbon-group-collapsed {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: var(--control-height-md);
    padding: 0 var(--space-2);
    margin: 0 var(--space-1);
    background: transparent;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    font-size: var(--font-size-sm);
    cursor: pointer;
    white-space: nowrap;
  }
  .ribbon-group-collapsed:hover {
    background: var(--state-hover-bg);
  }
</style>
