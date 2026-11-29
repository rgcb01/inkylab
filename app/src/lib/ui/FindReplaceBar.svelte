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
    // Depende de `focusRequest`, no solo de `open`: Ctrl+F con la barra ya
    // abierta debe devolver el foco al campo aunque `open` no cambie.
    void findBarState.focusRequest;
    if (findBarState.open) searchInput?.focus();
  });

  /** `tr.scrollIntoView()` (en FindReplaceExtension.ts) no basta en este
      documento paginado — mismo motivo que `NavigationPane.svelte` ya
      resuelve con un `scrollIntoView` del DOM aparte: sin esto, el
      contador avanzaba ("7 de 12") pero la coincidencia podía quedar fuera
      de la vista en un documento largo (encontrado en revisión final). */
  $effect(() => {
    if (!findState || findState.currentIndex === -1) return;
    activeEditorState.editor?.view.dom
      .querySelector(".find-match-current")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });

  /** Si se cambia de documento activo mientras la barra está abierta (o con
      resaltado pendiente de un documento que ya no es el activo), la
      búsqueda sigue al documento: se limpia el resaltado del editor que se
      deja y, si hay una consulta activa, se vuelve a ejecutar en el nuevo —
      antes cada editor (todos quedan montados, ver DocumentEditor.svelte)
      conservaba su propio estado de búsqueda por separado, así que
      cambiar de pestaña dejaba el resaltado viejo para siempre en el
      documento anterior y mostraba un contador equivocado en el nuevo
      (encontrado en revisión final). */
  let previousEditor: typeof activeEditorState.editor = null;
  $effect(() => {
    const current = activeEditorState.editor;
    const prev = previousEditor;
    previousEditor = current;
    if (prev && prev !== current && findReplaceKey.getState(prev.state)?.query) {
      prev.commands.clearFind();
    }
    if (current && current !== prev && findBarState.open && query !== "") {
      current.commands.setFindQuery(query, caseSensitive);
    }
  });

  /** Escape cierra la barra sin importar qué elemento tenga el foco en
      ese momento — un `onkeydown` por elemento no basta: un botón
      (p. ej. "Reemplazar todo") puede quedar DESHABILITADO por el
      mismo clic que lo activó (ya no quedan coincidencias), y un
      elemento deshabilitado pierde el foco solo, sin que nada quede
      para recibir la tecla siguiente — encontrado al verificar en la
      app nativa: Escape justo después de "Reemplazar todo" no cerraba
      la barra. Activo solo mientras la barra está abierta. */
  $effect(() => {
    if (!findBarState.open) return;
    const onWindowKeydown = (e: KeyboardEvent) => {
      // `!e.defaultPrevented`: otro panel con su propio Escape (paleta de
      // comandos, un menú, un diálogo) ya puede haberlo consumido — sin
      // esto, Escape para cerrar ESE panel cerraba también Buscar/Reemplazar
      // al mismo tiempo (encontrado en revisión final), mismo criterio que
      // CollapsibleRibbon.svelte y Backstage.svelte ya usan.
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onWindowKeydown);
    return () => window.removeEventListener("keydown", onWindowKeydown);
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

  /** Solo Enter (Buscar siguiente/anterior) — Escape ya lo cubre el
      listener global de arriba, sin importar qué elemento tenga el
      foco. */
  function onKeydown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) activeEditorState.editor?.commands.findPrevious();
      else activeEditorState.editor?.commands.findNext();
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
      >
        <Icon name="chevronDown" size={16} />
      </button>
      <label class="find-bar-case">
        <input
          type="checkbox"
          bind:checked={caseSensitive}
          onchange={runQuery}
        />
        {m.findReplace.matchCase}
      </label>
      <button
        type="button"
        class="find-bar-icon-btn"
        aria-label={m.findReplace.close}
        title={m.findReplace.close}
        onclick={close}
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
        >
          {m.findReplace.replace}
        </button>
        <button
          type="button"
          class="find-bar-text-btn"
          disabled={!findState || findState.matches.length === 0}
          onclick={() => activeEditorState.editor?.commands.replaceAll(replacement)}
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
