<script lang="ts">
  import type { Snippet } from "svelte";
  import { Icon } from "../icons";
  import IconButton from "../ui/IconButton.svelte";
  import RibbonGroupRenderer from "./RibbonGroupRenderer.svelte";
  import RibbonSeparator from "./RibbonSeparator.svelte";
  import type { RibbonGroupDef, RibbonGroupMode } from "./ribbonTypes";

  type Tab = { id: string; label: string; contextual?: boolean };

  /**
   * Ribbon responsivo con overflow real (ver docs/DESIGN_SYSTEM.md, M02B):
   * cada grupo se mide en sus 3 modos posibles (full/compact/collapsed) en
   * una capa oculta, y según el ancho disponible del contenedor se decide,
   * en orden de prioridad (los grupos con prioridad más baja ceden
   * primero), qué modo usa cada grupo. Nunca se pierde un comando: el que
   * no cabe queda dentro del menú del grupo colapsado, no desaparece.
   */
  let {
    tabs,
    groupsByTab,
    active = $bindable(tabs[0]?.id ?? ""),
    collapsed = $bindable(false),
    leading,
    trailing,
  }: {
    tabs: Tab[];
    groupsByTab: Record<string, RibbonGroupDef[]>;
    active?: string;
    collapsed?: boolean;
    /** Antes de las pestañas: la pestaña Archivo (D04), que abre una vista
        y no un panel de comandos, por eso no es un `role="tab"`. */
    leading?: Snippet;
    /** A la derecha de la fila de pestañas: barra de acceso rápido (D04). */
    trailing?: Snippet;
  } = $props();

  const SEPARATOR_WIDTH = 17;

  let containerWidth = $state(0);
  let fullWidths = $state<Record<string, number>>({});
  let compactWidths = $state<Record<string, number>>({});
  let collapsedWidths = $state<Record<string, number>>({});

  const groups = $derived(groupsByTab[active] ?? []);

  const modeByGroup = $derived.by(() => {
    const state: Record<string, RibbonGroupMode> = {};
    for (const g of groups) state[g.id] = "full";

    const widthOf = (g: RibbonGroupDef): number => {
      const mode = state[g.id];
      if (mode === "collapsed") return collapsedWidths[g.id] ?? 80;
      if (mode === "compact") return compactWidths[g.id] ?? fullWidths[g.id] ?? 0;
      return fullWidths[g.id] ?? 0;
    };
    const totalWidth = (): number =>
      groups.reduce(
        (sum, g, i) => sum + widthOf(g) + (i < groups.length - 1 ? SEPARATOR_WIDTH : 0),
        0,
      );

    const byPriorityAsc = [...groups].sort((a, b) => a.priority - b.priority);

    for (const g of byPriorityAsc) {
      if (totalWidth() <= containerWidth) break;
      if (state[g.id] === "full") state[g.id] = "compact";
    }
    for (const g of byPriorityAsc) {
      if (totalWidth() <= containerWidth) break;
      state[g.id] = "collapsed";
    }
    return state;
  });

  function onKeydown(e: KeyboardEvent, index: number) {
    let target: number;
    if (e.key === "ArrowRight") target = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") target = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = tabs.length - 1;
    else return;
    e.preventDefault();
    active = tabs[target].id;
    // Patrón de pestañas WAI-ARIA: el foco acompaña a la selección (sin
    // esto, la flecha cambiaba la pestaña pero el foco quedaba en la
    // anterior, con tabindex=-1).
    const tablist = (e.currentTarget as HTMLElement).parentElement;
    tablist?.querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus();
  }
</script>

<div class="ribbon" role="region" aria-label="Cinta de opciones">
  <div class="ribbon-tabstrip">
    {#if leading}{@render leading()}{/if}
    <div class="ribbon-tabstrip-tabs" role="tablist">
      {#each tabs as tab, index (tab.id)}
        <button
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          class="ribbon-tabstrip-tab"
          class:active={active === tab.id}
          class:contextual={tab.contextual}
          tabindex={active === tab.id ? 0 : -1}
          onclick={() => (active = tab.id)}
          onkeydown={(e) => onKeydown(e, index)}
        >
          {tab.label}
        </button>
      {/each}
    </div>
    <div class="ribbon-tabstrip-spacer"></div>
    {#if trailing}{@render trailing()}{/if}
    <IconButton
      label={collapsed ? "Expandir cinta" : "Contraer cinta"}
      size="sm"
      onclick={() => (collapsed = !collapsed)}
    >
      {#if collapsed}
        <Icon name="chevronDown" size={14} />
      {:else}
        <Icon name="chevronUp" size={14} />
      {/if}
    </IconButton>
  </div>

  {#if !collapsed}
    <div class="ribbon-content" role="tabpanel" bind:clientWidth={containerWidth}>
      {#each groups as group, index (group.id)}
        <RibbonGroupRenderer {group} mode={modeByGroup[group.id] ?? "full"} />
        {#if index < groups.length - 1}
          <RibbonSeparator />
        {/if}
      {/each}
    </div>
  {/if}
</div>

<!-- Capa de medición oculta: cada grupo se renderiza en sus 3 modos para
     conocer su ancho natural real, sin adivinarlo con constantes. -->
<div class="ribbon-measure" inert aria-hidden="true">
  {#each groups as group (group.id)}
    <div bind:clientWidth={fullWidths[group.id]}>
      <RibbonGroupRenderer {group} mode="full" />
    </div>
    <div bind:clientWidth={compactWidths[group.id]}>
      <RibbonGroupRenderer {group} mode="compact" />
    </div>
    <div bind:clientWidth={collapsedWidths[group.id]}>
      <RibbonGroupRenderer {group} mode="collapsed" />
    </div>
  {/each}
</div>

<style>
  /* Composición tipo Office: la fila de pestañas vive en la superficie de
     "cromo" y el cuerpo de comandos en una superficie propia, separada por
     un borde — así el ribbon se lee como una banda de herramientas y no se
     funde con las pestañas de documento ni con los paneles. */
  .ribbon {
    display: flex;
    flex-direction: column;
    background: var(--surface-chrome);
    border-bottom: 1px solid var(--border-default);
    z-index: var(--z-ribbon);
  }
  .ribbon-tabstrip {
    display: flex;
    align-items: center;
    padding: 0 var(--space-2);
  }
  .ribbon-tabstrip-tabs {
    display: flex;
  }
  .ribbon-tabstrip-spacer {
    flex: 1;
  }
  .ribbon-tabstrip-tab {
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    padding: 0 var(--space-4);
    height: var(--control-height-lg);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    color: var(--text-secondary);
    cursor: pointer;
  }
  .ribbon-tabstrip-tab:hover {
    background: var(--state-hover-bg);
  }
  .ribbon-tabstrip-tab.active {
    color: var(--text-primary);
    border-bottom-color: var(--accent-default);
    font-weight: var(--font-weight-semibold);
  }
  .ribbon-tabstrip-tab.contextual {
    color: var(--accent-default);
  }
  .ribbon-content {
    display: flex;
    align-items: stretch;
    height: 92px;
    padding: var(--space-1) var(--space-2);
    overflow: hidden;
    background: var(--surface-ribbon);
    border-top: 1px solid var(--border-default);
  }
  .ribbon-measure {
    position: fixed;
    top: 0;
    left: 0;
    visibility: hidden;
    pointer-events: none;
    display: flex;
  }
</style>
