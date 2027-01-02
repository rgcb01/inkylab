<script lang="ts">
  import CommandPreview from "../previews/CommandPreview.svelte";
  import type { RibbonGalleryCommand } from "./ribbonTypes";
  import { ribbonTooltip } from "./ribbonTooltip";
  import { Icon } from "../icons";
  import { m } from "$lib/i18n/index.svelte";
  import type { RibbonGalleryItem } from "./ribbonTypes";

  /**
   * Galería de la cinta: muestras del resultado sobre papel (el blanco de
   * la página del documento, en ambos temas), como fichas en una bandeja.
   * - `slip`: una fila de fichas anchas con el estilo real (Estilos).
   * - `tile`: fichas chicas en dos filas con notación real (Matemáticas).
   * Cada ficha es un botón con nombre accesible; en las de estado (estilos)
   * `aria-pressed` dice cuál es el actual.
   *
   * `compact` (galería de fichas que se arrastran, como los símbolos de
   * diagrama, cuando falta ancho): como las galerías de Word, muestra las
   * primeras fichas y un botón "Más" que abre un panel con todas; las
   * del panel también se arrastran al lienzo.
   */
  let {
    gallery,
    keytips,
    compact = false,
    iconOnly = false,
  }: {
    gallery: RibbonGalleryCommand;
    keytips?: Map<string, string>;
    compact?: boolean;
    /** Solo "panel", cinta simplificada: icono y flecha, sin el nombre. */
    iconOnly?: boolean;
  } = $props();

  /** "panel" (Mis figuras, ADR-0034): un desplegable con nombre; sus
      fichas y acciones solo se ven en el panel. */
  const asPanel = $derived(gallery.layout === "panel");

  /** Fichas visibles en modo compacto: dos columnas de dos filas. */
  const COMPACT_VISIBLE = 4;
  /** Columnas del panel desplegado. */
  const PANEL_COLUMNS = 6;
  /** Con encabezados, más ancho: menos alto con muchas fichas. */
  const SECTION_COLUMNS = 8;

  /** Las fichas por encabezado (ADR-0111), en su orden: una galería que
      junta varias disciplinas muestra cada una bajo su nombre en el
      panel «Más». Con una sola, sin encabezados. */
  const sections = $derived.by(() => {
    const out: { label: string; items: RibbonGalleryItem[] }[] = [];
    for (const item of gallery.items) {
      const label = item.section ?? "";
      const last = out.at(-1);
      if (last && last.label === label) last.items.push(item);
      else out.push({ label, items: [item] });
    }
    return out;
  });
  const sectioned = $derived(!asPanel && sections.length > 1 && sections.every((x) => x.label));

  const shown = $derived(compact ? gallery.items.slice(0, COMPACT_VISIBLE) : gallery.items);
  const columns = $derived(gallery.layout === "tile" ? Math.ceil(shown.length / 2) : shown.length);

  let open = $state(false);
  let moreButton: HTMLButtonElement | undefined = $state();
  let panel: HTMLDivElement | undefined = $state();
  let panelPos = $state({ left: 0, top: 0 });

  function openPanel() {
    if (!moreButton) return;
    const anchor = (moreButton.closest(".ribbon-gallery") ?? moreButton).getBoundingClientRect();
    panelPos = { left: anchor.left, top: anchor.bottom + 4 };
    open = true;
    // El foco entra al panel, en su primera ficha (teclado), o en su
    // primera acción si no tiene fichas.
    queueMicrotask(() =>
      panel?.querySelector<HTMLButtonElement>(".gallery-item, .gallery-action")?.focus(),
    );
  }

  function closePanel(returnFocus = false) {
    open = false;
    if (returnFocus) moreButton?.focus();
  }

  function onWindowMouseDown(event: MouseEvent) {
    const target = event.target as Node;
    if (open && !panel?.contains(target) && !moreButton?.contains(target)) closePanel();
  }

  function onWindowKeydown(event: KeyboardEvent) {
    if (!open || !panel?.contains(document.activeElement)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePanel(true);
    }
  }

  /** Una ficha del panel: un clic la agrega y cierra el panel; un
      arrastre lo cierra en cuanto el puntero se mueve, para que el lienzo
      quede a la vista. */
  function panelMouseDown(item: RibbonGalleryItem, event: MouseEvent) {
    if (item.disabled || !item.onDragStart) return;
    item.onDragStart(event);
    const x = event.clientX;
    const y = event.clientY;
    const move = (e: MouseEvent) => {
      if (Math.hypot(e.clientX - x, e.clientY - y) >= 4) {
        closePanel();
        stop();
      }
    };
    const stop = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", stop);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);
  }
</script>

<svelte:window
  onmousedown={onWindowMouseDown}
  onkeydown={onWindowKeydown}
  onfocusin={(event) => {
    // El foco se fue a otro lado (Tab fuera del panel): se cierra.
    const target = event.target as Node;
    if (open && !panel?.contains(target) && !moreButton?.contains(target)) closePanel();
  }}
/>

{#snippet panelTrigger()}
  <button
    bind:this={moreButton}
    type="button"
    class="gallery-dropdown"
    class:icon-only={iconOnly}
    aria-haspopup="true"
    aria-expanded={open}
    aria-label={gallery.label}
    title={gallery.description ? `${gallery.label}\n${gallery.description}` : gallery.label}
    disabled={gallery.disabled}
    data-keytip={keytips?.get(gallery.id)}
    onclick={() => (open ? closePanel() : openPanel())}
  >
    <Icon name={gallery.icon} size={20} />
    {#if !iconOnly}<span class="gallery-dropdown-label">{gallery.label}</span>{/if}
    <span class="gallery-dropdown-caret"><Icon name="chevronDown" size={12} /></span>
  </button>
{/snippet}

{#snippet tile(item: RibbonGalleryItem, inPanel: boolean)}
  <button
    type="button"
    class="gallery-item"
    aria-label={item.label}
    aria-pressed={gallery.layout === "slip" || gallery.pressed ? !!item.checked : undefined}
    title={ribbonTooltip(item)}
    disabled={item.disabled}
    data-keytip={inPanel ? undefined : keytips?.get(item.id)}
    onclick={() => {
      item.onSelect();
      if (inPanel) closePanel();
    }}
    onmousedown={(event) => {
      if (inPanel) panelMouseDown(item, event);
      else if (!item.disabled) item.onDragStart?.(event);
    }}
  >
    <span class="paper"><CommandPreview preview={item.preview} label={item.label} /></span>
    {#if asPanel}
      <!-- Mis figuras: sus nombres son del usuario y las miniaturas se
           parecen; el nombre va a la vista. -->
      <span class="gallery-item-name" aria-hidden="true">{item.label}</span>
    {/if}
  </button>
{/snippet}

{#if asPanel}
  {@render panelTrigger()}
{:else}
  <div
    class="ribbon-gallery {gallery.layout}"
    class:compact
    role="group"
    aria-label={gallery.label}
    style:grid-template-columns="repeat({columns}, auto){compact ? ' auto' : ''}"
  >
    {#each shown as item (item.id)}
      {@render tile(item, false)}
    {/each}
    {#if compact}
      <button
        bind:this={moreButton}
        type="button"
        class="gallery-more"
        aria-label={m.ribbon.galleryMore(gallery.label)}
        aria-haspopup="true"
        aria-expanded={open}
        title={gallery.label}
        data-keytip={keytips?.get(gallery.id)}
        onclick={() => (open ? closePanel() : openPanel())}
      >
        <Icon name="chevronDown" size={12} />
      </button>
    {/if}
  </div>
{/if}

{#if open}
  <div
    bind:this={panel}
    class="gallery-panel {gallery.layout}"
    role="group"
    aria-label={gallery.label}
    style:left="{panelPos.left}px"
    style:top="{panelPos.top}px"
    class:sectioned
    style:grid-template-columns={asPanel || sectioned
      ? undefined
      : `repeat(${Math.min(PANEL_COLUMNS, gallery.items.length)}, auto)`}
  >
    {#if asPanel}
      {#if gallery.items.length}
        <div
          class="gallery-panel-tiles"
          style:grid-template-columns="repeat({Math.min(PANEL_COLUMNS, gallery.items.length)}, auto)"
        >
          {#each gallery.items as item (item.id)}
            {@render tile(item, true)}
          {/each}
        </div>
      {:else if gallery.emptyText}
        <p class="gallery-panel-empty">{gallery.emptyText}</p>
      {/if}
      {#if gallery.actions?.length}
        <div class="gallery-panel-actions">
          {#each gallery.actions as action (action.id)}
            <button
              type="button"
              class="gallery-action"
              disabled={action.disabled}
              title={action.disabled ? action.disabledReason : action.description}
              onclick={() => {
                closePanel();
                action.onSelect();
              }}
            >
              <Icon name={action.icon} size={16} />
              <span>{action.label}</span>
            </button>
          {/each}
        </div>
      {/if}
    {:else if sectioned}
      {#each sections as section (section.label)}
        <div class="gallery-section" role="group" aria-label={section.label}>
          <div class="gallery-section-title" aria-hidden="true">{section.label}</div>
          <div
            class="gallery-panel-tiles"
            style:grid-template-columns="repeat({SECTION_COLUMNS}, auto)"
          >
            {#each section.items as item (item.id)}
              {@render tile(item, true)}
            {/each}
          </div>
        </div>
      {/each}
    {:else}
      {#each gallery.items as item (item.id)}
        {@render tile(item, true)}
      {/each}
    {/if}
  </div>
{/if}

<style>
  .ribbon-gallery {
    display: grid;
    gap: var(--space-2);
    align-content: center;
  }
  .ribbon-gallery.slip {
    grid-template-rows: 1fr;
  }
  .ribbon-gallery.tile {
    grid-template-rows: repeat(2, auto);
    grid-auto-flow: row;
  }
  /* Compacta: las fichas en dos filas y el botón "Más" a la derecha,
     ocupando las dos. */
  .ribbon-gallery.tile.compact {
    grid-auto-flow: column;
  }
  .gallery-more {
    grid-row: 1 / span 2;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    padding: 0;
    background: transparent;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    cursor: pointer;
  }
  .gallery-more:hover,
  .gallery-more[aria-expanded="true"] {
    background: var(--state-hover-bg);
    border-color: var(--border-strong);
  }
  /* Desplegable con panel (Mis figuras): como un desplegable chico. */
  .gallery-dropdown {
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
    white-space: nowrap;
    cursor: pointer;
  }
  .gallery-dropdown:hover:not(:disabled) {
    background: var(--accent-subtle-bg);
    border-color: var(--border-default);
  }
  .gallery-dropdown[aria-expanded="true"] {
    background: var(--state-pressed-bg);
    border-color: var(--border-strong);
  }
  .gallery-dropdown.icon-only {
    gap: 0;
    padding: 0 var(--space-1);
  }
  .gallery-dropdown-caret {
    display: flex;
    color: var(--text-secondary);
  }
  /* Panel con encabezados (ADR-0111): una columna de secciones, con su
     nombre arriba, como los grupos de la galería de formas de Word. */
  .gallery-panel.sectioned {
    max-height: calc(100vh - 160px);
    overflow-y: auto;
  }
  .gallery-section + .gallery-section {
    padding-top: var(--space-1);
    border-top: 1px solid var(--border-subtle);
  }
  .gallery-section-title {
    padding: 0 2px 2px;
    color: var(--text-secondary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-xs, 11px);
    font-weight: 600;
  }
  .gallery-panel-tiles {
    display: grid;
    justify-content: start;
    gap: var(--space-2);
  }
  .gallery-panel.panel .gallery-item {
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: 84px;
  }
  .gallery-panel.panel .paper {
    width: 76px;
    height: 52px;
  }
  .gallery-item-name {
    max-width: 80px;
    overflow: hidden;
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-xs, 11px);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .gallery-panel-empty {
    max-width: 260px;
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .gallery-panel-actions {
    display: flex;
    flex-direction: column;
    padding-top: var(--space-1);
    border-top: 1px solid var(--border-subtle);
  }
  .gallery-action {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    background: transparent;
    border: 0;
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    text-align: start;
    cursor: pointer;
  }
  .gallery-action:hover:not(:disabled),
  .gallery-action:focus-visible {
    background: var(--state-hover-bg);
  }
  .gallery-action:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
  .gallery-panel {
    position: fixed;
    z-index: var(--z-dropdown);
    display: grid;
    gap: var(--space-2);
    padding: var(--space-2);
    background: var(--surface-overlay);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
  }
  .gallery-item {
    display: flex;
    padding: 2px;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    cursor: pointer;
  }
  /* La ficha: papel del documento con el borde fino de la hoja. */
  .paper {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    background: var(--document-page-bg);
    border: 1px solid var(--document-page-border);
    border-radius: 1px;
  }
  .slip .gallery-item {
    width: 88px;
    height: 58px;
  }
  .slip .paper {
    justify-content: flex-start;
    padding: 0 7px;
    overflow: hidden;
  }
  .tile .gallery-item {
    width: 40px;
    height: 34px;
  }
  .gallery-item:hover:not(:disabled) {
    background: var(--state-hover-bg);
    border-color: var(--border-strong);
  }
  .gallery-item:active:not(:disabled) {
    background: var(--state-pressed-bg);
  }
  /* Estilo actual: marco de tinta petróleo de 2 px alrededor de la ficha
     (forma, no solo color: el marco no existe en las demás). */
  .gallery-item[aria-pressed="true"] {
    border-color: var(--accent-default);
    box-shadow: inset 0 0 0 1px var(--accent-default);
    background: var(--state-selected-bg);
  }
  .gallery-item:disabled {
    cursor: not-allowed;
  }
  .gallery-item:disabled .paper {
    opacity: 0.45;
  }
</style>
