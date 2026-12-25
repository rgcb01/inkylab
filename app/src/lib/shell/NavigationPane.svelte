<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import TreeView, { type TreeNodeData } from "$lib/ui/TreeView.svelte";
  import IconButton from "$lib/ui/IconButton.svelte";
  import { Icon } from "../icons";
  import InspectorSection from "$lib/ui/InspectorSection.svelte";
  import { workspace } from "./workspaceState.svelte";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { documentOutline, type OutlineEntry } from "./documentInsights";
  import { documentChapters } from "./ChapterStartExtension";
  import { listComments, selectComment, type CommentInfo } from "./comments";
  import RecentList from "./RecentList.svelte";
  import { getRecentFiles, clearRecentFiles, onRecentFilesChange } from "./recentFiles";
  import { onDestroy } from "svelte";

  const nodes = $derived<TreeNodeData[]>([
    {
      id: "root",
      label: m.nav.openDocuments,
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

  // Capítulos reales del documento activo (ADR-0008): marcas leídas del
  // estado de ProseMirror, en orden; se recalcula en cada transacción.
  const chapters = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? documentChapters(editor.state.doc) : [];
  });

  /** El título del capítulo se edita en su propio campo (como la
      expresión de un cálculo): no es contenido de ProseMirror, así que no
      hay una posición de texto dentro a la que llevar la selección. Se
      busca su nodo de vista real y se enfoca ese campo directamente. */
  function goToChapter(pos: number) {
    const editor = activeEditorState.editor;
    if (!editor) return;
    const dom = editor.view.nodeDOM(pos);
    if (!(dom instanceof HTMLElement)) return;
    dom.scrollIntoView({ block: "start", behavior: "auto" });
    dom.querySelector<HTMLInputElement>(".chapter-title-input")?.focus();
  }

  // Comentarios del documento activo (ADR-0027), en orden.
  const comments = $derived.by((): CommentInfo[] => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? listComments(editor.state.doc) : [];
  });
  const currentComment = $derived.by(() => {
    void activeEditorState.version;
    const sel = activeEditorState.editor?.state.selection;
    if (!sel) return null;
    return comments.find((c) => c.from <= sel.from && sel.to <= c.to)?.id ?? null;
  });

  function goToComment(c: CommentInfo) {
    const editor = activeEditorState.editor;
    if (!editor) return;
    selectComment(editor.view, c);
    editor.view.focus();
  }

  let openComments = $state(true);
  let openChapters = $state(true);
  let openOutline = $state(true);
  let openRecents = $state(true);

  function clearRecents() {
    clearRecentFiles();
  }
</script>

<nav class="nav-pane" aria-label={m.nav.region}>
  <header class="nav-pane-header">{m.nav.title}</header>

  {#if workspace.active}
    <InspectorSection title={m.nav.chapters} bind:open={openChapters}>
      {#if chapters.length > 0}
        <ul class="outline-list">
          {#each chapters as chapter (chapter.id)}
            <li>
              <button
                type="button"
                class="outline-item level-1"
                title={chapter.title || m.nav.untitledChapter}
                onclick={() => goToChapter(chapter.pos)}
                >{chapter.title || m.nav.untitledChapter}</button
              >
            </li>
          {/each}
        </ul>
      {:else}
        <p class="nav-pane-empty">{m.nav.chaptersEmpty}</p>
      {/if}
    </InspectorSection>

    <InspectorSection title={m.nav.outline} bind:open={openOutline}>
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
        <p class="nav-pane-empty">{m.nav.outlineEmpty}</p>
      {/if}
    </InspectorSection>
    <InspectorSection title={m.comments.navTitle} bind:open={openComments}>
      {#if comments.length > 0}
        <ul class="comment-list" aria-label={m.comments.navTitle}>
          {#each comments as c (c.id)}
            <li>
              <button
                type="button"
                class="comment-item"
                class:current={c.id === currentComment}
                class:resolved={c.resolved}
                aria-current={c.id === currentComment ? "true" : undefined}
                onclick={() => goToComment(c)}
              >
                <span class="comment-quote">«{c.quote}»</span>
                <span class="comment-text">{c.text || m.comments.emptyText}</span>
                <span class="comment-author"
                  >{c.author || m.comments.defaultAuthor}{c.resolved
                    ? ` · ${m.comments.resolved}`
                    : ""}</span
                >
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="nav-pane-empty">{m.comments.navEmpty}</p>
      {/if}
    </InspectorSection>
  {/if}

  <div class="nav-pane-tree">
    {#if workspace.documents.length > 0}
      <TreeView {nodes} bind:selected />
    {:else}
      <p class="nav-pane-empty">{m.nav.noDocuments}</p>
    {/if}
  </div>

  {#if recentFiles.length > 0}
    <InspectorSection title={m.nav.recents} bind:open={openRecents}>
      {#snippet actions()}
        <IconButton label={m.nav.clearRecents} size="sm" onclick={clearRecents}>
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
  /* Comentarios (ADR-0027): cita, texto y autor, en tres renglones. */
  .comment-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .comment-item {
    display: flex;
    flex-direction: column;
    gap: 1px;
    width: 100%;
    padding: var(--space-1) var(--space-2) var(--space-1) var(--space-3);
    border: none;
    border-left: 2px solid var(--comment-mark-border);
    background: transparent;
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    text-align: left;
    cursor: pointer;
  }
  li + li .comment-item {
    margin-top: var(--space-1);
  }
  .comment-item:hover {
    background: var(--state-hover-bg);
  }
  .comment-item.current {
    background: var(--state-selected-bg);
    border-left-color: var(--accent-default);
  }
  .comment-item.resolved {
    color: var(--text-secondary);
    border-left-color: var(--border-default);
  }
  .comment-quote,
  .comment-author {
    color: var(--text-secondary);
    font-size: var(--font-size-xs);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .comment-text {
    overflow-wrap: anywhere;
  }
</style>
