<script lang="ts">
  import TreeView, { type TreeNodeData } from "$lib/ui/TreeView.svelte";
  import IconButton from "$lib/ui/IconButton.svelte";
  import { Icon } from "../icons";
  import InspectorSection from "$lib/ui/InspectorSection.svelte";
  import { workspace } from "./workspaceState.svelte";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { documentOutline, type OutlineEntry } from "./documentInsights";
  import RecentList from "./RecentList.svelte";
  import { getRecentFiles, clearRecentFiles, onRecentFilesChange } from "./recentFiles";
  import { onDestroy } from "svelte";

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

  // Solo para mostrar/ocultar la sección; la lista en sí la gestiona
  // RecentList (compartida con la pantalla de inicio y la vista Archivo).
  let recentFiles = $state(getRecentFiles());
  onDestroy(onRecentFilesChange(() => (recentFiles = getRecentFiles())));
  $effect(() => {
    void workspace.documents.length;
    recentFiles = getRecentFiles();
  });

  // Esquema real del documento activo (D03): títulos h1–h3 leídos del
  // estado de ProseMirror; se recalcula en cada transacción.
  const outline = $derived.by((): OutlineEntry[] => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? documentOutline(editor) : [];
  });
  // Título "actual": el último cuya posición está antes del cursor.
  const currentHeadingPos = $derived.by(() => {
    void activeEditorState.version;
    const from = activeEditorState.editor?.state.selection.from ?? -1;
    let pos = -1;
    for (const entry of outline) if (entry.pos < from) pos = entry.pos;
    return pos;
  });

  function goToHeading(entry: OutlineEntry) {
    const editor = activeEditorState.editor;
    if (!editor) return;
    editor
      .chain()
      .focus()
      .setTextSelection(entry.pos + 1)
      .scrollIntoView()
      .run();
    editor.view.dom
      .querySelectorAll("h1, h2, h3")
      [outline.indexOf(entry)]?.scrollIntoView({ block: "start", behavior: "auto" });
  }

  let openOutline = $state(true);
  let openRecents = $state(true);

  function clearRecents() {
    clearRecentFiles();
  }
</script>

<nav class="nav-pane" aria-label="Navegación de documentos">
  <header class="nav-pane-header">Navegación</header>

  {#if workspace.active}
    <InspectorSection title="Esquema" bind:open={openOutline}>
      {#if outline.length > 0}
        <ul class="outline-list">
          {#each outline as entry (entry.pos)}
            <li>
              <button
                type="button"
                class="outline-item level-{entry.level}"
                class:current={entry.pos === currentHeadingPos}
                aria-current={entry.pos === currentHeadingPos ? "location" : undefined}
                title={entry.text}
                onclick={() => goToHeading(entry)}>{entry.text}</button
              >
            </li>
          {/each}
        </ul>
      {:else}
        <p class="nav-pane-empty">
          Sin títulos todavía. Los títulos (Título 1–3) aparecen aquí como esquema.
        </p>
      {/if}
    </InspectorSection>
  {/if}

  <div class="nav-pane-tree">
    {#if workspace.documents.length > 0}
      <TreeView {nodes} bind:selected />
    {:else}
      <p class="nav-pane-empty">No hay documentos abiertos. Usa "Nuevo documento" para empezar.</p>
    {/if}
  </div>

  {#if recentFiles.length > 0}
    <InspectorSection title="Recientes" bind:open={openRecents}>
      {#snippet actions()}
        <IconButton label="Limpiar lista de recientes" size="sm" onclick={clearRecents}>
          <Icon name="delete" size={14} />
        </IconButton>
      {/snippet}
      <RecentList variant="compact" />
    </InspectorSection>
  {/if}
</nav>

<style>
  .nav-pane {
    height: 100%;
    background: var(--surface-panel);
    border-right: 1px solid var(--border-default);
    overflow-y: auto;
    box-sizing: border-box;
  }
  .nav-pane-header {
    display: flex;
    align-items: center;
    height: 30px;
    padding: 0 var(--space-3);
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-semibold);
    border-bottom: 1px solid var(--border-subtle);
  }
  .nav-pane-tree {
    padding: var(--space-2) var(--space-2);
    border-bottom: 1px solid var(--border-subtle);
  }
  .nav-pane-empty {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    margin: 0;
  }
  .outline-list {
    list-style: none;
    margin: 0 0 0 calc(-1 * var(--space-3));
    padding: 0;
  }
  /* Esquema: sangría por nivel, línea de acento a la izquierda en el
     título donde está el cursor (no solo color: también la línea). */
  .outline-item {
    display: block;
    width: 100%;
    min-height: 24px;
    padding: 2px var(--space-2) 2px var(--space-3);
    border: none;
    border-left: 2px solid transparent;
    background: transparent;
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    text-align: left;
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .outline-item.level-1 {
    font-weight: var(--font-weight-medium);
  }
  .outline-item.level-2 {
    padding-left: calc(var(--space-3) + 12px);
  }
  .outline-item.level-3 {
    padding-left: calc(var(--space-3) + 24px);
    color: var(--text-secondary);
  }
  .outline-item:hover {
    background: var(--state-hover-bg);
  }
  .outline-item.current {
    background: var(--state-selected-bg);
    color: var(--state-selected-text);
    border-left-color: var(--accent-default);
  }
</style>
