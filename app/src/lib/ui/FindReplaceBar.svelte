<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import { Icon } from "../icons";
  import { activeEditorState } from "../shell/activeEditorState.svelte";
  import { findBarState } from "../shell/findBarState.svelte";
  import { findReplaceKey } from "../shell/FindReplaceExtension";

  /**
   * Barra flotante NO modal de Buscar/Reemplazar (ADR-0013) — nunca
   * bloquea el documento (sin `role="dialog"`/`aria-modal`, a
   * diferencia de `CommandPalette`/`Dialog.svelte`): el uso real de esta
   * función es iterativo, mirando el documento mientras se busca.
   */

  let query = $state("");
  let caseSensitive = $state(false);
  let replacement = $state("");
  let searchInput: HTMLInputElement | undefined = $state();

  const editorVersion = $derived(activeEditorState.version);
  const findState = $derived.by(() => {
    void editorVersion;
    const editor = activeEditorState.editor;
    return editor ? (findReplaceKey.getState(editor.state) ?? null) : null;
  });

  $effect(() => {
    if (findBarState.open) searchInput?.focus();
  });

  function runQuery() {
    activeEditorState.editor?.commands.setFindQuery(query, caseSensitive);
  }

  function close() {
    findBarState.hide();
    activeEditorState.editor?.commands.clearFind();
    query = "";
    replacement = "";
    // `view.focus()` directo, no `commands.focus()` (que espera a
    // `requestAnimationFrame`, EditorInstance.svelte ya documenta el
    // mismo motivo): sin esto, un usuario que empieza a escribir
    // apenas cierra la barra puede perder las primeras pulsaciones.
    activeEditorState.editor?.view.focus();
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) activeEditorState.editor?.commands.findPrevious();
      else activeEditorState.editor?.commands.findNext();
    }
  }

  /** Igual que `onKeydown`, pero SOLO Escape — los botones ya activan
      Enter de forma nativa (clic), así que repetir esa lógica aquí
      dispararía el comando dos veces. Sin esto, Escape con el foco en
      un botón de la barra (p. ej. justo después de pulsar "Reemplazar
      todo") no la cerraba — encontrado al verificar en la app nativa. */
  function onEscapeOnly(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }
</script>

{#if findBarState.open}
  <div class="find-bar" role="search">
    <div class="find-bar-row">
      <input
        bind:this={searchInput}
        type="text"
        class="find-bar-input"
        placeholder={m.findReplace.searchPlaceholder}
        aria-label={m.findReplace.searchPlaceholder}
        bind:value={query}
        oninput={runQuery}
        onkeydown={onKeydown}
      />
      <span class="find-bar-count" aria-live="polite">
        {#if query === ""}
          &nbsp;
        {:else if findState && findState.matches.length > 0}
          {m.findReplace.resultCount(findState.currentIndex + 1, findState.matches.length)}
        {:else}
          {m.findReplace.noResults}
        {/if}
      </span>
      <button
        type="button"
        class="find-bar-icon-btn"
        aria-label={m.findReplace.previous}
        title={m.findReplace.previous}
        disabled={!findState || findState.matches.length === 0}
        onclick={() => activeEditorState.editor?.commands.findPrevious()}
        onkeydown={onEscapeOnly}
      >
        <Icon name="chevronUp" size={16} />
      </button>
      <button
        type="button"
        class="find-bar-icon-btn"
        aria-label={m.findReplace.next}
        title={m.findReplace.next}
        disabled={!findState || findState.matches.length === 0}
        onclick={() => activeEditorState.editor?.commands.findNext()}
        onkeydown={onEscapeOnly}
      >
        <Icon name="chevronDown" size={16} />
      </button>
      <label class="find-bar-case">
        <input
          type="checkbox"
          bind:checked={caseSensitive}
          onchange={runQuery}
          onkeydown={onEscapeOnly}
        />
        {m.findReplace.matchCase}
      </label>
      <button
        type="button"
        class="find-bar-icon-btn"
        aria-label={m.findReplace.close}
        title={m.findReplace.close}
        onclick={close}
        onkeydown={onEscapeOnly}
      >
        <Icon name="close" size={16} />
      </button>
    </div>
    {#if findBarState.replaceVisible}
      <div class="find-bar-row">
        <input
          type="text"
          class="find-bar-input"
          placeholder={m.findReplace.replacePlaceholder}
          aria-label={m.findReplace.replacePlaceholder}
          bind:value={replacement}
          onkeydown={onKeydown}
        />
        <button
          type="button"
          class="find-bar-text-btn"
          disabled={!findState || findState.currentIndex === -1}
          onclick={() => activeEditorState.editor?.commands.replaceCurrent(replacement)}
          onkeydown={onEscapeOnly}
        >
          {m.findReplace.replace}
        </button>
        <button
          type="button"
          class="find-bar-text-btn"
          disabled={!findState || findState.matches.length === 0}
          onclick={() => activeEditorState.editor?.commands.replaceAll(replacement)}
          onkeydown={onEscapeOnly}
        >
          {m.findReplace.replaceAll}
        </button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .find-bar {
    position: fixed;
    top: calc(var(--ribbon-height, 96px) + var(--space-2));
    right: var(--space-4);
    z-index: var(--z-dropdown);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    background: var(--surface-overlay);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.2);
    padding: var(--space-2);
  }
  .find-bar-row {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .find-bar-input {
    width: 200px;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-sm);
    background: var(--surface-app);
    color: var(--text-primary);
    padding: var(--space-1) var(--space-2);
    font-size: var(--font-size-sm);
  }
  .find-bar-count {
    min-width: 5ch;
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    white-space: nowrap;
  }
  .find-bar-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--control-height-sm);
    height: var(--control-height-sm);
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-primary);
    cursor: pointer;
    padding: 0;
  }
  .find-bar-icon-btn:hover:not(:disabled) {
    background: var(--state-hover-bg);
  }
  .find-bar-icon-btn:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
  .find-bar-case {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    white-space: nowrap;
  }
  .find-bar-text-btn {
    border: 1px solid var(--border-default);
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-primary);
    padding: var(--space-1) var(--space-2);
    font-size: var(--font-size-sm);
    cursor: pointer;
  }
  .find-bar-text-btn:hover:not(:disabled) {
    background: var(--state-hover-bg);
  }
  .find-bar-text-btn:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
</style>
