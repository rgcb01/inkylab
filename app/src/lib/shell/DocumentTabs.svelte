<script lang="ts">
  import { Icon } from "../icons";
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
<div
  class="document-tabs"
  role="group"
  aria-label={workspace.documents.length > 0 ? "Documentos abiertos" : undefined}
>
  {#each workspace.documents as doc, index (doc.id)}
    <div class="document-tab-wrapper" class:active={workspace.activeId === doc.id}>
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
          <!-- aria-hidden: es un indicador visual decorativo; el estado
               real ya es accesible por texto en PropertiesInspector
               ("Estado: Cambios sin guardar"). Sin esto, el carácter "●"
               se cuela en el nombre accesible del botón de la pestaña. -->
          <span class="document-tab-dirty" title="Cambios sin guardar" aria-hidden="true">●</span>
        {/if}
      </button>
      <button
        type="button"
        class="document-tab-close"
        aria-label="Cerrar {doc.title}"
        onclick={() => requestCloseDocument(doc.id)}
      >
        <Icon name="close" size={12} />
      </button>
    </div>
  {/each}
  {#if workspace.documents.length === 0}
    <span class="document-tabs-empty">Sin documentos abiertos</span>
  {/if}
</div>

<style>
  .document-tabs {
    display: flex;
    align-items: stretch;
    background: var(--surface-toolbar);
    border-bottom: 1px solid var(--border-default);
    overflow-x: auto;
    min-height: var(--control-height-lg);
  }
  .document-tab-wrapper {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    padding: 0 var(--space-2) 0 var(--space-3);
    border-right: 1px solid var(--border-subtle);
    max-width: 200px;
  }
  .document-tab-wrapper:hover {
    background: var(--state-hover-bg);
  }
  .document-tab-wrapper.active {
    background: var(--surface-document-workspace);
  }
  .document-tab {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    border: none;
    background: transparent;
    padding: 0;
    font-family: inherit;
    font-size: var(--font-size-sm);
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
    font-size: 10px;
  }
  .document-tab-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
  }
  .document-tab-close:hover {
    background: var(--state-pressed-bg);
    color: var(--text-primary);
  }
  .document-tabs-empty {
    display: flex;
    align-items: center;
    padding: 0 var(--space-3);
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
</style>
