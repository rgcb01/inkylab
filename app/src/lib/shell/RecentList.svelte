<!--
  Lista de documentos recientes (D04), compartida por la pantalla de
  inicio, la vista Archivo y el panel de navegación.

  - "full": nombre, carpeta, fecha de última apertura, fijar, quitar y
    marca "No encontrado" (se comprueba en disco al mostrarse; nunca se
    quita la entrada sola).
  - "compact": solo nombre y quitar (panel de navegación).

  Quitar edita solo la lista: el archivo real no se toca.
-->
<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import { onDestroy } from "svelte";
  import IconButton from "$lib/ui/IconButton.svelte";
  import { Icon } from "../icons";
  import {
    getRecentFiles,
    removeRecentFile,
    setRecentFilePinned,
    onRecentFilesChange,
    splitPath,
    type RecentFile,
  } from "./recentFiles";
  import { checkFilesExist, isPersistenceAvailable, openRecentFile } from "./persistence";
  import { workspace } from "./workspaceState.svelte";

  let {
    variant = "full",
    limit,
    onOpened,
  }: {
    variant?: "full" | "compact";
    limit?: number;
    /** Tras abrir con éxito (p. ej. cerrar la vista Archivo). */
    onOpened?: () => void;
  } = $props();

  let files = $state<RecentFile[]>(getRecentFiles());
  let existsByPath = $state<Record<string, boolean | undefined>>({});

  const stop = onRecentFilesChange(() => (files = getRecentFiles()));
  onDestroy(stop);
  $effect(() => {
    // Releer al cambiar los documentos abiertos (abrir/guardar registra).
    void workspace.documents.length;
    files = getRecentFiles();
  });
  $effect(() => {
    if (variant !== "full") return;
    const paths = files.map((f) => f.path);
    void checkFilesExist(paths).then((r) => (existsByPath = r));
  });

  const shown = $derived(limit ? files.slice(0, limit) : files);
  const uid = Math.random().toString(36).slice(2, 8);
  const canOpen = isPersistenceAvailable();
  const dateFormat = $derived(
    new Intl.DateTimeFormat(m.meta.intl, { dateStyle: "medium", timeStyle: "short" }),
  );

  async function open(file: RecentFile) {
    const doc = await openRecentFile(file.path);
    if (doc) onOpened?.();
    else if (canOpen) existsByPath = { ...existsByPath, ...(await checkFilesExist([file.path])) };
  }
</script>

{#if shown.length === 0}
  <p class="recent-empty">{m.recent.empty}</p>
{:else}
  <ul class="recent-list" class:compact={variant === "compact"}>
    {#each shown as file, i (file.path)}
      {@const parts = splitPath(file.path)}
      {@const missing = existsByPath[file.path] === false}
      <li class="recent-row" class:missing>
        <button
          type="button"
          class="recent-item"
          aria-describedby={variant === "full" ? `recent-meta-${i}-${uid}` : undefined}
          disabled={!canOpen || missing}
          title={!canOpen
            ? m.common.desktopOnly
            : missing
              ? m.recent.notFoundPath(file.path)
              : file.path}
          onclick={() => open(file)}
        >
          {#if variant === "full"}
            <span class="recent-icon" aria-hidden="true"
              ><Icon name="documentInfo" size={20} /></span
            >
            <span class="recent-text">
              <span class="recent-title">{file.title}</span>
              <span class="recent-folder" aria-hidden="true">{parts.folder || file.path}</span>
            </span>
          {:else}
            {file.title}
          {/if}
        </button>
        {#if variant === "full"}
          <span class="recent-meta" id={`recent-meta-${i}-${uid}`}>
            <span class="visually-hidden">{parts.folder},</span>
            {#if missing}
              <span class="recent-missing"><Icon name="alert" size={14} /> {m.recent.notFound}</span
              >
            {:else}
              {dateFormat.format(file.lastOpened)}
            {/if}
          </span>
          <IconButton
            label={file.pinned ? m.recent.unpin(file.title) : m.recent.pin(file.title)}
            pressed={!!file.pinned}
            size="sm"
            onclick={() => setRecentFilePinned(file.path, !file.pinned)}
          >
            <!-- "fill" solo aquí: el relleno ES el estado (fijado). -->
            <Icon name="pin" size={14} weight={file.pinned ? "fill" : "regular"} />
          </IconButton>
        {/if}
        <IconButton
          label={m.recent.remove(file.title)}
          size="sm"
          onclick={() => removeRecentFile(file.path)}
        >
          <Icon name="close" size={14} />
        </IconButton>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .recent-empty {
    margin: 0;
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
  .recent-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .recent-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    align-items: center;
    gap: var(--space-2);
    border-bottom: 1px solid var(--border-subtle);
  }
  .compact .recent-row {
    grid-template-columns: minmax(0, 1fr) auto;
    border-bottom: none;
    gap: var(--space-1);
  }
  .recent-item {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    min-height: 44px;
    padding: var(--space-1) var(--space-2);
    border: none;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    text-align: left;
    cursor: pointer;
  }
  .compact .recent-item {
    display: block;
    min-height: 24px;
    font-size: var(--font-size-sm);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .recent-item:hover:not(:disabled) {
    background: var(--state-hover-bg);
  }
  .recent-item:disabled {
    color: var(--text-secondary);
    cursor: not-allowed;
  }
  .recent-icon {
    display: flex;
    color: var(--accent-default);
  }
  .missing .recent-icon {
    color: var(--text-disabled);
  }
  .recent-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .recent-title,
  .recent-folder {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .recent-title {
    font-weight: var(--font-weight-medium);
  }
  .recent-folder {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
  .recent-meta {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .recent-missing {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--warning-text);
  }
</style>
