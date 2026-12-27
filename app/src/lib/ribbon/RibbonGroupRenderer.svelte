<script lang="ts">
  import { Icon } from "../icons";
  import RibbonGroup from "./RibbonGroup.svelte";
  import RibbonButton from "./RibbonButton.svelte";
  import RibbonToggle from "./RibbonToggle.svelte";
  import RibbonDropdown from "./RibbonDropdown.svelte";
  import RibbonGallery from "./RibbonGallery.svelte";
  import CommandPreview from "../previews/CommandPreview.svelte";
  import DropdownMenu from "../ui/DropdownMenu.svelte";
  import type { MenuItem } from "../ui/menu/menuTypes";
  import type { RibbonCommand, RibbonGroupDef, RibbonGroupMode } from "./ribbonTypes";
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

  /** Un comando como opción de menú (grupo plegado o galería compacta). */
  function toMenuItem(cmd: RibbonCommand): MenuItem {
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
    if (cmd.kind === "gallery") {
      // Un panel (Mis figuras) lleva también sus acciones al final.
      const actions = (cmd.actions ?? []).map(toMenuItem);
      return {
        id: cmd.id,
        label: cmd.label,
        disabled: cmd.disabled,
        items: [...galleryItems(cmd), ...actions],
      };
    }
    // dropdown: submenú anidado (infraestructura de menú compartida).
    return { id: cmd.id, label: cmd.label, disabled: cmd.disabled, items: cmd.items };
  }

  function galleryItems(cmd: Extract<RibbonCommand, { kind: "gallery" }>): MenuItem[] {
    return cmd.items.map((i) => ({
      id: i.id,
      label: i.label,
      disabled: i.disabled,
      checked: cmd.layout === "slip" ? i.checked : undefined,
      onSelect: i.onSelect,
    }));
  }

  const collapsedItems = $derived(group.commands.map(toMenuItem));

  /**
   * Tramos de presentación en modo completo: cada comando grande y cada
   * galería va solo; los chicos seguidos se apilan en dos filas (como los
   * de Fuente en Word), en vez de alinearse todos en una fila larga.
   */
  type Segment = { kind: "single"; cmd: RibbonCommand } | { kind: "stack"; cmds: RibbonCommand[] };
  const segments = $derived.by((): Segment[] => {
    const out: Segment[] = [];
    for (const cmd of group.commands) {
      // Un desplegable con panel (Mis figuras) va con los chicos.
      const goesInStack =
        (cmd.kind !== "gallery" || cmd.layout === "panel") &&
        (mode !== "full" || cmd.size !== "large");
      const last = out[out.length - 1];
      if (goesInStack) {
        if (last?.kind === "stack") last.cmds.push(cmd);
        else out.push({ kind: "stack", cmds: [cmd] });
      } else out.push({ kind: "single", cmd });
    }
    return out;
  });

  const sizeOf = (cmd: RibbonCommand): "large" | "small" =>
    mode === "full" ? (cmd.size ?? "small") : "small";
</script>

{#snippet command(cmd: RibbonCommand)}
  {@const size = sizeOf(cmd)}
  {#snippet cmdIcon()}
    <!-- Grandes: 32 px Light; chicos: 20 px Regular (ver Icon.svelte). -->
    <Icon name={cmd.icon} size={size === "large" ? 32 : 20} />
  {/snippet}
  {#if cmd.kind === "button"}
    <RibbonButton
      label={cmd.label}
      {size}
      disabled={cmd.disabled}
      disabledReason={cmd.disabledReason}
      shortcut={cmd.shortcut}
      description={cmd.description}
      onclick={cmd.onSelect}
      icon={cmdIcon}
      keytip={keytips?.get(cmd.id)}
    />
  {:else if cmd.kind === "toggle"}
    <RibbonToggle
      label={cmd.label}
      {size}
      disabled={cmd.disabled}
      disabledReason={cmd.disabledReason}
      shortcut={cmd.shortcut}
      description={cmd.description}
      bind:pressed={cmd.pressed}
      icon={cmdIcon}
      keytip={keytips?.get(cmd.id)}
    />
  {:else if cmd.kind === "gallery"}
    {#if cmd.layout === "panel"}
      <RibbonGallery gallery={cmd} {keytips} iconOnly={mode === "simplified"} />
    {:else if mode === "full"}
      <RibbonGallery gallery={cmd} {keytips} />
    {:else if mode === "compact" && cmd.layout === "tile" && cmd.items.some((i) => i.onDragStart)}
      <!-- Fichas que se arrastran al lienzo (símbolos de diagrama): un
           menú de texto perdería el dibujo y el arrastre. -->
      <RibbonGallery gallery={cmd} {keytips} compact />
    {:else}
      <!-- Galería de notación compacta: el desplegable muestra la primera
           muestra (p. ej. la fracción) en vez de un icono genérico. -->
      {#snippet galleryPreview()}
        {#if cmd.kind === "gallery"}
          <CommandPreview preview={cmd.items[0].preview} label={cmd.items[0].label} />
        {/if}
      {/snippet}
      <RibbonDropdown
        label={cmd.label}
        items={galleryItems(cmd)}
        icon={cmd.layout === "tile" ? galleryPreview : cmdIcon}
        disabled={cmd.disabled}
        iconOnly={mode === "simplified"}
        keytip={keytips?.get(cmd.id)}
      />
    {/if}
  {:else}
    {#snippet menuPreview()}
      {#if cmd.kind === "dropdown" && cmd.preview}
        <CommandPreview preview={cmd.preview} label={cmd.label} />
      {/if}
    {/snippet}
    <RibbonDropdown
      label={cmd.label}
      items={cmd.items}
      icon={cmd.preview ? menuPreview : cmdIcon}
      {size}
      disabled={cmd.disabled}
      iconOnly={mode === "simplified"}
      keytip={keytips?.get(cmd.id)}
    />
  {/if}
{/snippet}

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
{:else if mode === "simplified"}
  <RibbonGroup label={group.label} showLabel={false}>
    {#each group.commands as cmd (cmd.id)}
      {@render command(cmd)}
    {/each}
  </RibbonGroup>
{:else}
  <RibbonGroup label={group.label}>
    {#each segments as seg, i (i)}
      {#if seg.kind === "single"}
        {@render command(seg.cmd)}
      {:else}
        <div
          class="ribbon-stack"
          style:grid-template-columns="repeat({Math.ceil(seg.cmds.length / 2)}, auto)"
        >
          {#each seg.cmds as cmd (cmd.id)}
            {@render command(cmd)}
          {/each}
        </div>
      {/if}
    {/each}
  </RibbonGroup>
{/if}

<style>
  /* Chicos apilados en dos filas, de izquierda a derecha y de arriba
     abajo (B I U / S borrar…). */
  .ribbon-stack {
    display: grid;
    grid-template-rows: repeat(2, auto);
    grid-auto-flow: row;
    gap: var(--space-2) var(--space-1);
    align-content: center;
    justify-items: start;
  }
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
