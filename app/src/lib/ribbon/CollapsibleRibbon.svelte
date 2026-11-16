<script lang="ts">
  import type { Snippet } from "svelte";
  import { Icon } from "../icons";
  import IconButton from "../ui/IconButton.svelte";
  import RibbonGroupRenderer from "./RibbonGroupRenderer.svelte";
  import RibbonSeparator from "./RibbonSeparator.svelte";
  import type { RibbonGroupDef, RibbonGroupMode } from "./ribbonTypes";

  /** `contextual`: pestaña que solo aparece en un contexto (p. ej. cursor
      en una tabla); `contextLabel` es su rótulo de grupo ("Herramientas de
      tabla"), como en Office. */
  type Tab = { id: string; label: string; contextual?: boolean; contextLabel?: string };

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

  // Cinta contraída (como Office): pulsar una pestaña la muestra
  // TEMPORALMENTE, superpuesta sobre el documento (no lo desplaza). Se
  // cierra al ejecutar un comando, con Escape (el foco vuelve a la
  // pestaña), al pulsar fuera o cuando el foco sale de la cinta.
  let peek = $state(false);
  let ribbonEl: HTMLDivElement | undefined = $state();
  $effect(() => {
    if (!collapsed) peek = false;
  });
  $effect(() => {
    if (!peek) return;
    const onPointerDown = (e: PointerEvent) => {
      if (ribbonEl && !ribbonEl.contains(e.target as Node)) peek = false;
    };
    const el = ribbonEl;
    document.addEventListener("pointerdown", onPointerDown, true);
    el?.addEventListener("keydown", onPeekKeydown);
    el?.addEventListener("click", onPeekClick);
    el?.addEventListener("focusout", onRibbonFocusOut);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      el?.removeEventListener("keydown", onPeekKeydown);
      el?.removeEventListener("click", onPeekClick);
      el?.removeEventListener("focusout", onRibbonFocusOut);
    };
  });

  function onTabClick(id: string) {
    if (collapsed) peek = !(peek && active === id);
    active = id;
  }

  function closePeekAndRefocusTab() {
    peek = false;
    ribbonEl?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }

  function onPeekKeydown(e: KeyboardEvent) {
    if (e.key === "Escape" && !e.defaultPrevented) {
      e.preventDefault();
      closePeekAndRefocusTab();
    }
  }

  function onPeekClick(e: MouseEvent) {
    // Un comando ejecutado cierra la cinta temporal; abrir el menú de un
    // grupo plegado o un desplegable, no.
    const target = e.target as HTMLElement;
    if (!target.closest(".ribbon-content")) return;
    const button = target.closest("button, [role^='menuitem']");
    if (!button || button.getAttribute("aria-haspopup")) return;
    peek = false;
  }

  function onRibbonFocusOut(e: FocusEvent) {
    if (!peek) return;
    const next = e.relatedTarget as Node | null;
    if (next && ribbonEl?.contains(next)) return;
    // Sin destino (clic en zona no enfocable): lo resuelve pointerdown.
    if (next) peek = false;
  }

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

<div
  class="ribbon"
  class:peeking={peek}
  role="region"
  aria-label="Cinta de opciones"
  bind:this={ribbonEl}
>
  <div class="ribbon-tabstrip">
    {#if leading}{@render leading()}{/if}
    <div class="ribbon-tabstrip-tabs" role="tablist">
      {#each tabs as tab, index (tab.id)}
        <button
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          aria-expanded={collapsed ? peek && active === tab.id : undefined}
          class="ribbon-tabstrip-tab"
          class:active={active === tab.id}
          class:contextual={tab.contextual}
          tabindex={active === tab.id ? 0 : -1}
          title={tab.contextLabel}
          onclick={() => onTabClick(tab.id)}
          onkeydown={(e) => onKeydown(e, index)}
        >
          {#if tab.contextLabel}
            <span class="ribbon-tab-context">{tab.contextLabel}</span>
          {/if}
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

  {#if !collapsed || peek}
    <div class="ribbon-content" class:peek role="tabpanel" bind:clientWidth={containerWidth}>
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
  /* Pestaña contextual: rótulo de grupo encima y barra de acento arriba,
     para distinguirla de las fijas sin depender solo del color. */
  .ribbon-tabstrip-tab.contextual {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    line-height: 1.1;
    padding-top: 3px;
    color: var(--accent-default);
    box-shadow: inset 0 3px 0 var(--accent-default);
  }
  /* El rótulo va en el flujo: la pestaña mide al menos lo que él. */
  .ribbon-tab-context {
    font-size: 9px;
    font-weight: 400;
    color: var(--text-secondary);
    white-space: nowrap;
  }
  .ribbon {
    position: relative;
  }
  /* Cinta temporal (cinta contraída + pestaña pulsada): superpuesta. */
  .ribbon-content.peek {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
    border-bottom: 1px solid var(--border-default);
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
