<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import { Icon } from "../icons";
  import DropdownMenu from "../ui/DropdownMenu.svelte";
  import type { MenuItem } from "../ui/menu/menuTypes";
  import { workspace } from "./workspaceState.svelte";
  import { requestCloseDocument } from "./closeFlow.svelte";

  function onKeydown(e: KeyboardEvent, index: number, id: string) {
    if (e.key === "ArrowRight") {
      const next = workspace.documents[index + 1];
      if (next) workspace.setActive(next.id);
      e.preventDefault();
    } else if (e.key === "ArrowLeft") {
      const prev = workspace.documents[index - 1];
      if (prev) workspace.setActive(prev.id);
      e.preventDefault();
    } else if (e.key === "Delete" || e.key === "w") {
      if (e.ctrlKey || e.key === "Delete") {
        requestCloseDocument(id);
        e.preventDefault();
      }
    }
  }

  // Desborde (D03): la tira NO muestra barra de scroll horizontal. El
  // desborde se resuelve con (1) la rueda del mouse desplazando en
  // horizontal, (2) la pestaña activa siempre traída a la vista y (3) un
  // menú "Todos los documentos" que aparece solo cuando hay pestañas
  // ocultas. Ningún documento queda inaccesible.
  let scroller: HTMLDivElement | undefined = $state();
  let overflowing = $state(false);

  function measure() {
    if (scroller) overflowing = scroller.scrollWidth > scroller.clientWidth + 1;
  }

  $effect(() => {
    if (!scroller) return;
    const ro = new ResizeObserver(measure);
    ro.observe(scroller);
    return () => ro.disconnect();
  });

  $effect(() => {
    void workspace.documents.length;
    const id = workspace.activeId;
    queueMicrotask(() => {
      measure();
      if (!scroller || !id) return;
      scroller
        .querySelector<HTMLElement>(`[data-doc-id="${id}"]`)
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  });

  function onWheel(e: WheelEvent) {
    if (!scroller || !overflowing || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    scroller.scrollLeft += e.deltaY;
    e.preventDefault();
  }

  const allDocsItems = $derived<MenuItem[]>(
    workspace.documents.map((d) => ({
      id: d.id,
      label: d.dirty ? m.tabs.unsavedTitle(d.title) : d.title,
      checked: d.id === workspace.activeId,
      onSelect: () => workspace.setActive(d.id),
    })),
  );
</script>

<!--
  Nota de diseño (M03): NO se usa el patrón ARIA tablist/tab. Un tablist
  solo puede tener tabs como hijos directos, y un tab no puede contener
  un control enfocable anidado (axe: aria-required-children /
  nested-interactive) — ninguna de las dos reglas convive bien con un
  botón de cerrar por pestaña, que es un requisito real del producto. Se
  usa en su lugar un grupo simple de botones con aria-pressed para el
  estado "activo"; la navegación por flechas se maneja a mano (onKeydown),
  igual que la haría un tablist nativo.
-->
<div class="document-tabs-bar">
  <div
    class="document-tabs"
    role="group"
    aria-label={workspace.documents.length > 0 ? m.tabs.openDocuments : undefined}
    bind:this={scroller}
    onwheel={onWheel}
  >
    {#each workspace.documents as doc, index (doc.id)}
      <div
        class="document-tab-wrapper"
        class:active={workspace.activeId === doc.id}
        data-doc-id={doc.id}
        title={doc.filePath ?? doc.title}
      >
        <button
          type="button"
          aria-pressed={workspace.activeId === doc.id}
          tabindex={workspace.activeId === doc.id ? 0 : -1}
          class="document-tab"
          onclick={() => workspace.setActive(doc.id)}
          onkeydown={(e) => onKeydown(e, index, doc.id)}
        >
          <span class="document-tab-title">{doc.title}</span>
          {#if doc.dirty}
            <!-- aria-hidden: indicador visual decorativo; el estado real ya
                 es accesible por texto en PropertiesInspector ("Estado:
                 Cambios sin guardar"). Sin esto, el carácter se cuela en el
                 nombre accesible del botón de la pestaña. -->
            <span class="document-tab-dirty" title={m.common.unsavedChanges} aria-hidden="true"
              >●</span
            >
          {/if}
        </button>
        <button
          type="button"
          class="document-tab-close"
          aria-label={m.tabs.close(doc.title)}
          onclick={() => requestCloseDocument(doc.id)}
        >
          <Icon name="close" size={12} />
        </button>
      </div>
    {/each}
    {#if workspace.documents.length === 0}
      <span class="document-tabs-empty">{m.tabs.none}</span>
    {/if}
  </div>
  {#if overflowing}
    <DropdownMenu items={allDocsItems}>
      {#snippet trigger(toggle: () => void, open: boolean)}
        <button
          type="button"
          class="document-tabs-overflow"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={m.tabs.all(workspace.documents.length)}
          title={m.tabs.allTitle}
          onclick={toggle}
        >
          <span class="document-tabs-count">{workspace.documents.length}</span>
          <Icon name="chevronDown" size={12} />
        </button>
      {/snippet}
    </DropdownMenu>
  {/if}
</div>

<style>
  .document-tabs-bar {
    display: flex;
    align-items: stretch;
    height: 30px;
    background: var(--surface-chrome);
    border-bottom: 1px solid var(--border-default);
  }
  .document-tabs {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: stretch;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .document-tabs::-webkit-scrollbar {
    display: none;
  }
  .document-tab-wrapper {
    position: relative;
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: var(--space-1);
    min-width: 96px;
    max-width: 200px;
    padding: 0 var(--space-1) 0 var(--space-4);
    border-right: 1px solid var(--border-subtle);
  }
  .document-tab-wrapper:hover {
    background: var(--state-hover-bg);
  }
  /* Activa: misma superficie que el área de trabajo, con una línea de
     acento arriba — la pestaña "se abre" hacia el documento, como en
     Office/VS Code. */
  .document-tab-wrapper.active {
    background: var(--surface-document-workspace);
  }
  .document-tab-wrapper.active::before {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 2px;
    background: var(--accent-default);
  }
  .document-tab {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    height: 100%;
    border: none;
    background: transparent;
    padding: 0;
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    color: var(--text-secondary);
    cursor: pointer;
    white-space: nowrap;
  }
  .document-tab-wrapper.active .document-tab {
    color: var(--text-primary);
    font-weight: var(--font-weight-medium);
  }
  .document-tab-title {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .document-tab-dirty {
    color: var(--accent-default);
    font-size: 9px;
  }
  /* Cerrar: visible en la pestaña activa y al pasar el mouse; siempre
     alcanzable por teclado (al recibir foco se muestra). */
  .document-tab-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    flex-shrink: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    opacity: 0;
  }
  .document-tab-wrapper:hover .document-tab-close,
  .document-tab-wrapper.active .document-tab-close,
  .document-tab-close:focus-visible {
    opacity: 1;
  }
  .document-tab-close:hover {
    background: var(--state-pressed-bg);
    color: var(--text-primary);
  }
  .document-tabs-overflow {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: 100%;
    padding: 0 var(--space-3);
    border: none;
    border-left: 1px solid var(--border-default);
    background: transparent;
    color: var(--text-secondary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    cursor: pointer;
  }
  .document-tabs-overflow:hover {
    background: var(--state-hover-bg);
    color: var(--text-primary);
  }
  .document-tabs-count {
    font-variant-numeric: tabular-nums;
  }
  .document-tabs-empty {
    display: flex;
    align-items: center;
    padding: 0 var(--space-3);
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
</style>
