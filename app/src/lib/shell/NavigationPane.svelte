<script lang="ts">
  import TreeView, { type TreeNodeData } from "$lib/ui/TreeView.svelte";
  import { workspace } from "./workspaceState.svelte";

  const nodes = $derived<TreeNodeData[]>([
    {
      id: "root",
      label: "Documentos abiertos",
      children: workspace.documents.map((d) => ({ id: d.id, label: d.title })),
    },
  ]);

  let selected = $state("");
  $effect(() => {
    if (workspace.activeId) selected = workspace.activeId;
  });
  $effect(() => {
    if (selected && selected !== "root") workspace.setActive(selected);
  });
</script>

<nav class="nav-pane" aria-label="Navegación de documentos">
  {#if workspace.documents.length > 0}
    <TreeView {nodes} bind:selected />
  {:else}
    <p class="nav-pane-empty">No hay documentos abiertos. Usa "Nuevo documento" para empezar.</p>
  {/if}
</nav>

<style>
  .nav-pane {
    height: 100%;
    padding: var(--space-3);
    background: var(--surface-panel);
    overflow-y: auto;
  }
  .nav-pane-empty {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    margin: 0;
  }
</style>
