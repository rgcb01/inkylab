<!--
  M05 — control de zoom de la barra de estado (como Word): Alejar, control
  deslizante, Acercar, porcentaje editable y "Ajustar al ancho". Todo pasa
  por los comandos del registro (view.zoom*) o por zoomState; nunca toca
  el formato de la página.
-->
<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import IconButton from "$lib/ui/IconButton.svelte";
  import { Icon } from "../icons";
  import { workspace } from "./workspaceState.svelte";
  import { effectiveZoom, setZoom } from "./zoomState.svelte";
  import { commandRegistry, isCommandEnabled } from "../commands/commandRegistry.svelte";
  import { ZOOM_MAX, ZOOM_MIN, parseZoomInput } from "./zoom";

  const zoom = $derived(effectiveZoom(workspace.active));
  const fit = $derived(!!workspace.active?.fitWidth);

  // Campo de porcentaje: se edita como texto; Enter (o salir) aplica,
  // Escape descarta. Mientras no se edita, muestra el zoom real.
  let draft = $state<string | undefined>(undefined);
  const shown = $derived(draft ?? `${zoom} %`);

  function run(id: string) {
    const cmd = commandRegistry.get(id);
    if (cmd && isCommandEnabled(cmd)) cmd.execute();
  }
  function enabled(id: string) {
    void zoom;
    const cmd = commandRegistry.get(id);
    return !!cmd && isCommandEnabled(cmd);
  }
  function commitDraft() {
    if (draft === undefined) return;
    const value = parseZoomInput(draft);
    if (value !== undefined) setZoom(value);
    draft = undefined;
  }
  function onInputKeydown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      commitDraft();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      draft = undefined;
    }
  }
</script>

<div class="zoom-control" role="group" aria-label={m.zoom.group}>
  <IconButton
    label={m.zoom.zoomOut}
    size="sm"
    disabled={!enabled("view.zoomOut")}
    onclick={() => run("view.zoomOut")}
  >
    <Icon name="zoomOut" size={14} />
  </IconButton>
  <input
    class="zoom-slider"
    type="range"
    min={ZOOM_MIN}
    max={ZOOM_MAX}
    step="1"
    value={zoom}
    aria-label={m.zoom.group}
    aria-valuetext={`${zoom} %`}
    oninput={(e) => setZoom(Number((e.currentTarget as HTMLInputElement).value))}
  />
  <IconButton
    label={m.zoom.zoomIn}
    size="sm"
    disabled={!enabled("view.zoomIn")}
    onclick={() => run("view.zoomIn")}
  >
    <Icon name="zoomIn" size={14} />
  </IconButton>
  <input
    class="zoom-value"
    type="text"
    inputmode="numeric"
    aria-label={m.zoom.percent}
    value={shown}
    onfocus={(e) => {
      const input = e.currentTarget as HTMLInputElement;
      draft = String(zoom);
      queueMicrotask(() => input.select());
    }}
    oninput={(e) => (draft = (e.currentTarget as HTMLInputElement).value)}
    onkeydown={onInputKeydown}
    onblur={commitDraft}
  />
  <IconButton label={m.zoom.fitWidth} size="sm" pressed={fit} onclick={() => run("view.fitWidth")}>
    <Icon name="fitWidth" size={14} />
  </IconButton>
</div>

<style>
  .zoom-control {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .zoom-slider {
    width: 96px;
    height: 16px;
    margin: 0 var(--space-1);
    accent-color: var(--accent-default);
    cursor: pointer;
  }
  .zoom-value {
    width: 5ch;
    height: 20px;
    padding: 0 var(--space-1);
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-secondary);
    font: inherit;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .zoom-value:hover {
    border-color: var(--border-default);
  }
  .zoom-value:focus {
    border-color: var(--accent-default);
    background: var(--surface-panel);
    color: var(--text-primary);
  }
</style>
