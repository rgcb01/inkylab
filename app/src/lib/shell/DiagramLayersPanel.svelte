<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import { Icon } from "$lib/icons";
  import Button from "$lib/ui/Button.svelte";
  import IconButton from "$lib/ui/IconButton.svelte";
  import { activeEditorState } from "./activeEditorState.svelte";
  import type { DiagramHandle } from "./diagramContext.svelte";

  /**
   * Capas del diagrama actual en el Inspector (ADR-0035), como el panel
   * Capas de draw.io: la de arriba primero. Cada una: en cuál se dibuja
   * (radio), su nombre (se cambia al salir del campo o con Enter),
   * ocultar, bloquear, subir, bajar y eliminar.
   */
  let { handle }: { handle: DiagramHandle } = $props();

  // El diagrama no es estado de Svelte: se relee con cada transacción
  // o cambio de selección (`activeEditorState.version`).
  const layers = $derived.by(() => {
    void activeEditorState.version;
    return [...handle.layers].reverse();
  });
  const active = $derived.by(() => {
    void activeEditorState.version;
    return handle.activeLayer;
  });
  const selectionLayer = $derived.by(() => {
    void activeEditorState.version;
    return handle.canDelete ? handle.selectionLayer : undefined;
  });
  const radioName = `diagram-layer-${Math.random().toString(36).slice(2, 9)}`;

  function rename(id: string, input: HTMLInputElement, current: string) {
    const value = input.value.trim();
    if (!value) {
      input.value = current;
      return;
    }
    if (value !== current) handle.renameLayer(id, value);
  }
</script>

<p class="layers-hint">{m.diagram.layers.activeHint}</p>
<ul class="layer-list" aria-label={m.diagram.layers.section}>
  {#each layers as layer, i (layer.id)}
    <li class="layer-row" class:active={layer.id === active} class:hidden={layer.hidden}>
      <div class="layer-main">
        <input
          type="radio"
          name={radioName}
          checked={layer.id === active}
          aria-label={m.diagram.layers.active(layer.name)}
          title={m.diagram.layers.active(layer.name)}
          onchange={() => handle.setActiveLayer(layer.id)}
        />
        <input
          class="layer-name"
          type="text"
          value={layer.name}
          maxlength="60"
          aria-label={m.diagram.layers.name(layer.name)}
          onchange={(e) => rename(layer.id, e.currentTarget, layer.name)}
          onkeydown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              e.currentTarget.value = layer.name;
              e.currentTarget.blur();
            }
          }}
        />
      </div>
      <div class="layer-tools">
        <span class="layer-count">{m.diagram.layers.count(layer.count)}</span>
        <IconButton
          size="sm"
          label={m.diagram.layers.hide(layer.name)}
          pressed={layer.hidden}
          onclick={() => handle.setLayerHidden(layer.id, !layer.hidden)}
        >
          <Icon name="layerHidden" size={16} />
        </IconButton>
        <IconButton
          size="sm"
          label={m.diagram.layers.lock(layer.name)}
          pressed={layer.locked}
          onclick={() => handle.setLayerLocked(layer.id, !layer.locked)}
        >
          <Icon name="layerLocked" size={16} />
        </IconButton>
        <IconButton
          size="sm"
          label={m.diagram.layers.up(layer.name)}
          disabled={i === 0}
          onclick={() => handle.moveLayer(layer.id, 1)}
        >
          <Icon name="layerUp" size={16} />
        </IconButton>
        <IconButton
          size="sm"
          label={m.diagram.layers.down(layer.name)}
          disabled={i === layers.length - 1}
          onclick={() => handle.moveLayer(layer.id, -1)}
        >
          <Icon name="layerDown" size={16} />
        </IconButton>
        <IconButton
          size="sm"
          label={m.diagram.layers.remove(layer.name)}
          disabled={layers.length === 1}
          onclick={() => handle.deleteLayer(layer.id)}
        >
          <Icon name="delete" size={16} />
        </IconButton>
      </div>
    </li>
  {/each}
</ul>
<div class="layer-actions">
  <Button id="inspector-layers-new" onclick={() => handle.addLayer()}>
    <Icon name="newLayer" size={16} />
    {m.diagram.layers.add}
  </Button>
  {#if layers.length > 1 && selectionLayer !== undefined && selectionLayer !== active}
    <Button onclick={() => handle.moveSelectionToLayer(active)}>
      <Icon name="toLayer" size={16} />
      {m.diagram.layers.moveSelection}
    </Button>
  {/if}
</div>

<style>
  .layers-hint {
    margin: 0 0 var(--space-2);
    font-size: var(--font-size-xs);
    line-height: var(--line-height-normal);
    color: var(--text-secondary);
  }
  .layer-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .layer-row {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: var(--space-1);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
  }
  .layer-row.active {
    border-color: var(--accent-default);
    background: var(--accent-subtle-bg);
  }
  .layer-main {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .layer-main input[type="radio"] {
    margin: 0;
    accent-color: var(--accent-default);
  }
  .layer-name {
    flex: 1;
    min-width: 0;
    height: var(--control-height-sm);
    padding: 0 var(--space-2);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-sm);
    background: var(--surface-panel-raised);
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
  }
  .layer-row.hidden .layer-name {
    color: var(--text-secondary);
    font-style: italic;
  }
  .layer-tools {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .layer-count {
    flex: 1;
    padding-left: var(--space-1);
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
  .layer-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
</style>
