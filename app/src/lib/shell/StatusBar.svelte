<script lang="ts">
  import { workspace } from "./workspaceState.svelte";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { wordCount } from "./documentInsights";
  import { PAGE_SIZES, MARGIN_PRESETS } from "./pageFormat";
  import ZoomControl from "./ZoomControl.svelte";

  const words = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? wordCount(editor) : 0;
  });
  const numberFormat = new Intl.NumberFormat("es");
</script>

<footer class="status-bar">
  <span class="status-bar-item">
    {#if workspace.active}
      {workspace.active.title}{workspace.active.dirty ? " — cambios sin guardar" : ""}
    {:else}
      Sin documento activo
    {/if}
  </span>
  {#if workspace.active}
    <span class="status-bar-sep" aria-hidden="true"></span>
    <span class="status-bar-item" data-testid="page-indicator">
      Página {workspace.active.currentPage ?? 1} de {workspace.active.pageCount ?? 1}
    </span>
    <span class="status-bar-sep" aria-hidden="true"></span>
    <span class="status-bar-item">
      {numberFormat.format(words)}
      {words === 1 ? "palabra" : "palabras"}
    </span>
    <span class="status-bar-sep" aria-hidden="true"></span>
    <span class="status-bar-item">
      {PAGE_SIZES[workspace.active.pageSize].label} · márgenes {MARGIN_PRESETS[
        workspace.active.margins
      ].mm} mm
    </span>
  {/if}
  <span class="status-bar-spacer"></span>
  <span class="status-bar-item">
    {workspace.documents.length}
    {workspace.documents.length === 1 ? "documento abierto" : "documentos abiertos"}
  </span>
  {#if workspace.active}
    <span class="status-bar-sep" aria-hidden="true"></span>
    <ZoomControl />
  {/if}
</footer>

<style>
  .status-bar {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--control-height-sm);
    padding: 0 var(--space-3);
    background: var(--surface-chrome);
    border-top: 1px solid var(--border-default);
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
  .status-bar-spacer {
    flex: 1;
  }
  .status-bar-item {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .status-bar-sep {
    width: 1px;
    height: 12px;
    background: var(--border-default);
  }
</style>
