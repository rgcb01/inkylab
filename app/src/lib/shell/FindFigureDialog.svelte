<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import CommandPreview from "$lib/previews/CommandPreview.svelte";
  import type { DiagramHandle } from "./diagramContext.svelte";
  import { figureDialogs } from "./figureDialogs.svelte";
  import { figureCandidates, searchFigures, type FigureCandidate } from "./figureSearch";

  /**
   * Buscar figura (ADR-0034): escribe parte del nombre (en español o en
   * inglés) y elige; Enter agrega la primera. Las flechas recorren los
   * resultados.
   */
  let { target }: { target: DiagramHandle } = $props();
  let open = $state(true);
  let query = $state("");
  let list: HTMLUListElement | undefined = $state();
  const all = figureCandidates();
  const results = $derived(searchFigures(query, all).slice(0, 60));

  function add(candidate: FigureCandidate) {
    target.addFigure(candidate.item);
    figureDialogs.closeFind();
  }

  function buttons(): HTMLButtonElement[] {
    return Array.from(list?.querySelectorAll<HTMLButtonElement>(".find-result") ?? []);
  }

  function onKeydown(event: KeyboardEvent) {
    const items = buttons();
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const inInput = (event.target as HTMLElement).tagName === "INPUT";
    if (event.key === "Enter" && inInput) {
      event.preventDefault();
      if (results[0]) add(results[0]);
    } else if (event.key === "ArrowDown" || (event.key === "ArrowRight" && !inInput)) {
      event.preventDefault();
      items[Math.min(at + 1, items.length - 1)]?.focus();
    } else if (event.key === "ArrowUp" || (event.key === "ArrowLeft" && !inInput)) {
      if (at === -1) return;
      event.preventDefault();
      if (at === 0) list?.closest(".find-figure")?.querySelector("input")?.focus();
      else items[at - 1].focus();
    }
  }
</script>

<Dialog bind:open title={m.diagram.findTitle} onclose={() => figureDialogs.closeFind()}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="find-figure" onkeydown={onKeydown}>
    <TextInput
      label={m.diagram.findLabel}
      placeholder={m.diagram.findPlaceholder}
      bind:value={query}
    />
    <p class="find-status" role="status">
      {#if query.trim()}
        {results.length ? m.diagram.findResults(results.length) : m.diagram.findNone}
      {:else}
        {m.diagram.findHint}
      {/if}
    </p>
    <ul class="find-results" bind:this={list} aria-label={m.diagram.findTitle}>
      {#each results as result (result.item)}
        <li>
          <button type="button" class="find-result" onclick={() => add(result)}>
            <span class="find-paper">
              <CommandPreview preview={result.preview} label={result.label} />
            </span>
            <span class="find-label">{result.label}</span>
          </button>
        </li>
      {/each}
    </ul>
  </div>
</Dialog>

<style>
  .find-figure {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: min(520px, 80vw);
  }
  .find-status {
    margin: 0;
    min-height: 1.4em;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .find-results {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: var(--space-1);
    max-height: min(360px, 55vh);
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }
  .find-result {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-1);
    color: var(--text-primary);
    font: inherit;
    font-size: var(--font-size-sm);
    text-align: start;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    cursor: pointer;
  }
  .find-result:hover {
    background: var(--state-hover-bg);
  }
  .find-result:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .find-paper {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 32px;
    background: var(--document-page-bg);
    border: 1px solid var(--document-page-border);
  }
  .find-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
