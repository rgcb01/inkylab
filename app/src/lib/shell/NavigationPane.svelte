<script lang="ts">
  import TreeView, { type TreeNodeData } from "$lib/ui/TreeView.svelte";
  import IconButton from "$lib/ui/IconButton.svelte";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import X from "@lucide/svelte/icons/x";
  import { workspace } from "./workspaceState.svelte";
  import { getRecentFiles, removeRecentFile, clearRecentFiles } from "./recentFiles";
  import { isPersistenceAvailable, openRecentFile } from "./persistence";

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

  // La lista de recientes vive en localStorage, no en `workspace` (ver
  // recentFiles.ts) — se vuelve a leer cada vez que se abre/guarda un
  // documento, releyendo el valor tras cada acción en vez de suscribirse a
  // localStorage (no dispara eventos reactivos de Svelte).
  let recentFiles = $state(getRecentFiles());
  $effect(() => {
    // Se re-lee cuando cambia el conjunto de documentos abiertos (abrir uno
    // nuevo es el evento que más probablemente añadió un reciente).
    void workspace.documents.length;
    recentFiles = getRecentFiles();
  });

  async function openRecent(path: string) {
    await openRecentFile(path);
    recentFiles = getRecentFiles();
  }

  function removeRecent(path: string) {
    removeRecentFile(path);
    recentFiles = getRecentFiles();
  }

  function clearRecents() {
    clearRecentFiles();
    recentFiles = getRecentFiles();
  }
</script>

<nav class="nav-pane" aria-label="Navegación de documentos">
  {#if workspace.documents.length > 0}
    <TreeView {nodes} bind:selected />
  {:else}
    <p class="nav-pane-empty">No hay documentos abiertos. Usa "Nuevo documento" para empezar.</p>
  {/if}

  {#if recentFiles.length > 0}
    <div class="nav-pane-section-header">
      <h3 class="nav-pane-section">Recientes</h3>
      <IconButton label="Limpiar lista de recientes" size="sm" onclick={clearRecents}>
        <Trash2 size={14} />
      </IconButton>
    </div>
    <ul class="recent-list">
      {#each recentFiles as file (file.path)}
        <li class="recent-list-item">
          <button
            type="button"
            class="recent-item"
            disabled={!isPersistenceAvailable()}
            title={isPersistenceAvailable()
              ? file.path
              : "Solo disponible en la aplicación de escritorio"}
            onclick={() => openRecent(file.path)}
          >
            {file.title}
          </button>
          <IconButton
            label={`Quitar "${file.title}" de recientes`}
            size="sm"
            onclick={() => removeRecent(file.path)}
          >
            <X size={14} />
          </IconButton>
        </li>
      {/each}
    </ul>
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
  .nav-pane-section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: var(--space-4) 0 var(--space-1) 0;
  }
  .nav-pane-section {
    margin: 0;
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-medium);
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .recent-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .recent-list-item {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .recent-item {
    flex: 1;
    min-width: 0;
    text-align: left;
    background: transparent;
    border: none;
    border-radius: var(--radius-sm);
    padding: var(--space-1) var(--space-2);
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .recent-item:hover:not(:disabled) {
    background: var(--state-hover-bg);
  }
  .recent-item:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
</style>
