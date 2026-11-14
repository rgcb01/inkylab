<script lang="ts">
  import { workspace } from "./workspaceState.svelte";
</script>

<footer class="status-bar">
  <span class="status-bar-item">
    {#if workspace.active}
      {workspace.active.title}{workspace.active.dirty ? " — cambios sin guardar" : ""}
    {:else}
      Sin documento activo
    {/if}
  </span>
  <span class="status-bar-spacer"></span>
  <span class="status-bar-item">
    {workspace.documents.length}
    {workspace.documents.length === 1 ? "documento abierto" : "documentos abiertos"}
  </span>
</footer>

<style>
  .status-bar {
    display: flex;
    align-items: center;
    height: var(--control-height-sm);
    padding: 0 var(--space-3);
    background: var(--surface-toolbar);
    border-top: 1px solid var(--border-default);
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
  .status-bar-spacer {
    flex: 1;
  }
  .status-bar-item {
    white-space: nowrap;
  }
</style>
