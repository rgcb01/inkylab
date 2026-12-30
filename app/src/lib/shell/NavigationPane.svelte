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
  import { onDestroy, tick } from "svelte";
  import {
    chapterIndexAt,
    chapterSpan,
    chapterStepTarget,
    headingIndexAt,
    moveChapterTr,
    moveSectionTr,
    sectionSpan,
    stepTarget,
  } from "./sectionMove";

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

  // Reordenar secciones (ADR-0075): solo los títulos de primer nivel del
  // documento (no los de dentro de una caja) se arrastran.
  const movable = (entry: OutlineEntry) => {
    const editor = activeEditorState.editor;
    return !!editor && headingIndexAt(editor.state.doc, entry.pos) !== null;
  };
  let outlineList = $state<HTMLUListElement>();
  let dragging = $state<number | null>(null);
  /** Dónde caería: antes de la entrada `index` del esquema, o después de
      su sección (`after`). */
  let dropAt = $state<{ index: number; after: boolean } | null>(null);

  function moveSection(fromPos: number, target: { pos: number; after: boolean } | number) {
    const editor = activeEditorState.editor;
    if (!editor) return false;
    const { doc } = editor.state;
    const index = headingIndexAt(doc, fromPos);
    if (index === null) return false;
    let to: number | null;
    if (typeof target === "number") to = target;
    else {
      const t = headingIndexAt(doc, target.pos);
      to = t === null ? null : target.after ? (sectionSpan(doc, t)?.[1] ?? null) : t;
    }
    if (to === null) return false;
    const tr = moveSectionTr(editor.state, index, to);
    if (!tr) return false;
    editor.view.dispatch(tr);
    return true;
  }

  function onDragStart(e: DragEvent, entry: OutlineEntry) {
    if (!movable(entry) || !e.dataTransfer) return;
    dragging = entry.pos;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", entry.text);
  }
  function onDragOver(e: DragEvent, index: number) {
    if (dragging === null || !movable(outline[index])) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    dropAt = { index, after: e.clientY > r.top + r.height / 2 };
  }
  function onDrop(e: DragEvent) {
    e.preventDefault();
    if (dragging !== null && dropAt) {
      const entry = outline[dropAt.index];
      moveSection(dragging, { pos: entry.pos, after: dropAt.after });
    }
    dragging = null;
    dropAt = null;
  }
  function onDragEnd() {
    dragging = null;
    dropAt = null;
  }

  /** Alt+Mayús+↑/↓ sobre un título del esquema: sube o baja su sección
      entre sus hermanas; el foco sigue en el mismo título. */
  async function onOutlineKey(e: KeyboardEvent, entry: OutlineEntry) {
    if (!e.altKey || !e.shiftKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    const editor = activeEditorState.editor;
    if (!editor) return;
    e.preventDefault();
    const index = headingIndexAt(editor.state.doc, entry.pos);
    if (index === null) return;
    const to = stepTarget(editor.state.doc, index, e.key === "ArrowUp" ? -1 : 1);
    if (to === null || !moveSection(entry.pos, to)) return;
    const head = editor.state.selection.$from.before(1);
    await tick();
    outlineList
      ?.querySelector<HTMLButtonElement>(`button[data-pos="${head}"]`)
      ?.focus({ preventScroll: true });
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

  // Mover un capítulo entero (ADR-0079): arrastrar en la lista de
  // Capítulos, o Alt+Mayús+↑/↓ sobre él.
  let chapterList = $state<HTMLUListElement>();
  let chapterDragging = $state<number | null>(null);
  let chapterDropAt = $state<{ index: number; after: boolean } | null>(null);

  /** Mueve el capítulo de `fromPos` antes del bloque `to` (índice) o
      antes / después del capítulo de `target`. Devuelve dónde quedó. */
  function moveChapter(
    fromPos: number,
    target: { pos: number; after: boolean } | number,
  ): number | null {
    const editor = activeEditorState.editor;
    if (!editor) return null;
    const { doc } = editor.state;
    const index = chapterIndexAt(doc, fromPos);
    if (index === null) return null;
    let to: number | null;
    if (typeof target === "number") to = target;
    else {
      const t = chapterIndexAt(doc, target.pos);
      to = t === null ? null : target.after ? (chapterSpan(doc, t)?.[1] ?? null) : t;
    }
    if (to === null) return null;
    const tr = moveChapterTr(editor.state, index, to);
    if (!tr) return null;
    editor.view.dispatch(tr);
    return tr.selection.from;
  }

  function onChapterDragStart(e: DragEvent, pos: number, title: string) {
    if (!e.dataTransfer) return;
    chapterDragging = pos;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", title);
  }
  function onChapterDragOver(e: DragEvent, index: number) {
    if (chapterDragging === null) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    chapterDropAt = { index, after: e.clientY > r.top + r.height / 2 };
  }
  function onChapterDrop(e: DragEvent) {
    e.preventDefault();
    if (chapterDragging !== null && chapterDropAt) {
      const target = chapters[chapterDropAt.index];
      moveChapter(chapterDragging, { pos: target.pos, after: chapterDropAt.after });
    }
    onChapterDragEnd();
  }
  function onChapterDragEnd() {
    chapterDragging = null;
    chapterDropAt = null;
  }
  async function onChapterKey(e: KeyboardEvent, pos: number) {
    if (!e.altKey || !e.shiftKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    const editor = activeEditorState.editor;
    if (!editor) return;
    e.preventDefault();
    const index = chapterIndexAt(editor.state.doc, pos);
    if (index === null) return;
    const to = chapterStepTarget(editor.state.doc, index, e.key === "ArrowUp" ? -1 : 1);
    if (to === null) return;
    const at = moveChapter(pos, to);
    if (at === null) return;
    await tick();
    chapterList
      ?.querySelector<HTMLButtonElement>(`button[data-pos="${at}"]`)
      ?.focus({ preventScroll: true });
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
        <ul class="outline-list" bind:this={chapterList} aria-describedby="chapter-move-hint">
          {#each chapters as chapter, i (chapter.id)}
            <li
              class:drop-before={chapterDropAt?.index === i && !chapterDropAt.after}
              class:drop-after={chapterDropAt?.index === i && chapterDropAt.after}
            >
              <button
                type="button"
                class="outline-item level-1"
                class:dragging={chapterDragging === chapter.pos}
                title={chapter.title || m.nav.untitledChapter}
                data-pos={chapter.pos}
                draggable="true"
                ondragstart={(e) =>
                  onChapterDragStart(e, chapter.pos, chapter.title || m.nav.untitledChapter)}
                ondragover={(e) => onChapterDragOver(e, i)}
                ondrop={onChapterDrop}
                ondragend={onChapterDragEnd}
                onkeydown={(e) => onChapterKey(e, chapter.pos)}
                onclick={() => goToChapter(chapter.pos)}
                >{chapter.title || m.nav.untitledChapter}</button
              >
            </li>
          {/each}
        </ul>
        <p id="chapter-move-hint" class="nav-pane-hint">{m.nav.chapterMoveHint}</p>
      {:else}
        <p class="nav-pane-empty">{m.nav.chaptersEmpty}</p>
      {/if}
    </InspectorSection>

    <InspectorSection title={m.nav.outline} bind:open={openOutline}>
      {#if outline.length > 0}
        <ul class="outline-list" bind:this={outlineList} aria-describedby="outline-move-hint">
          {#each outline as entry, i (entry.pos)}
            <li
              class:drop-before={dropAt?.index === i && !dropAt.after}
              class:drop-after={dropAt?.index === i && dropAt.after}
            >
              <button
                type="button"
                class="outline-item level-{entry.level}"
                class:current={entry.pos === currentHeadingPos}
                class:dragging={dragging === entry.pos}
                aria-current={entry.pos === currentHeadingPos ? "location" : undefined}
                title={entry.text}
                data-pos={entry.pos}
                draggable={movable(entry)}
                ondragstart={(e) => onDragStart(e, entry)}
                ondragover={(e) => onDragOver(e, i)}
                ondrop={onDrop}
                ondragend={onDragEnd}
                onkeydown={(e) => onOutlineKey(e, entry)}
                onclick={() => goToHeading(entry)}>{entry.text}</button
              >
            </li>
          {/each}
        </ul>
        <p id="outline-move-hint" class="nav-pane-hint">{m.nav.outlineMoveHint}</p>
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
  .outline-item.dragging {
    opacity: 0.5;
  }
  /* Dónde cae la sección que se arrastra (ADR-0075). */
  li.drop-before {
    box-shadow: inset 0 2px 0 var(--accent-default);
  }
  li.drop-after {
    box-shadow: inset 0 -2px 0 var(--accent-default);
  }
  .nav-pane-hint {
    margin: var(--space-1) 0 0;
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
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
