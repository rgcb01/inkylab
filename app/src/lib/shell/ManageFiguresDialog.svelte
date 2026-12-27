<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import { diagramLibrary, type LibraryFigure } from "./diagramLibrary.svelte";
  import { libraryThumbnailUrl } from "./DiagramExtension";
  import { figureDialogs } from "./figureDialogs.svelte";
  import { notices } from "./notices.svelte";
  import { exportFigures, importFigures } from "./figureFiles";

  /** Administrar Mis figuras (ADR-0034): renombrar y eliminar. El nombre
      se guarda al salir del campo (o con Enter). */
  let open = $state(true);
  let names = $state<Record<string, string>>(
    Object.fromEntries(diagramLibrary.figures.map((f) => [f.id, f.name])),
  );

  function commitName(figure: LibraryFigure) {
    const value = (names[figure.id] ?? figure.name).trim();
    if (!value) {
      names[figure.id] = figure.name;
      return;
    }
    if (value !== figure.name && !diagramLibrary.rename(figure.id, value)) {
      notices.reportError(m.diagram.library.noSpace);
      names[figure.id] = figure.name;
    }
  }

  function remove(figure: LibraryFigure) {
    if (diagramLibrary.remove(figure.id))
      notices.reportInfo(m.diagram.library.removed(figure.name));
    else notices.reportError(m.diagram.library.noSpace);
  }
</script>

<Dialog bind:open title={m.diagram.library.manageTitle} onclose={() => figureDialogs.closeManage()}>
  <div class="figure-manage">
    {#if diagramLibrary.figures.length}
      <p class="figure-count">{m.diagram.library.count(diagramLibrary.figures.length)}</p>
      <ul class="figure-list">
        {#each diagramLibrary.figures as figure (figure.id)}
          <li class="figure-row">
            <span class="figure-thumb">
              <img src={libraryThumbnailUrl(figure.thumbnail)} alt="" />
            </span>
            <form
              class="figure-name"
              onsubmit={(event) => {
                event.preventDefault();
                commitName(figure);
              }}
              onfocusout={() => commitName(figure)}
            >
              <!-- Las importadas con el diálogo abierto no están en `names`:
                   su campo empieza con su nombre. -->
              <TextInput
                ariaLabel={m.diagram.library.rename(figure.name)}
                bind:value={() => names[figure.id] ?? figure.name, (v) => (names[figure.id] = v)}
              />
            </form>
            <Button
              aria-label={m.diagram.library.remove(figure.name)}
              onclick={() => remove(figure)}
            >
              {m.diagram.library.delete}
            </Button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="figure-empty">{m.diagram.library.empty}</p>
    {/if}
    <div class="figure-actions">
      <Button title={m.diagram.library.importDescription} onclick={() => void importFigures()}>
        {m.diagram.library.importFile}
      </Button>
      <Button
        title={m.diagram.library.exportDescription}
        disabled={!diagramLibrary.figures.length}
        onclick={() => void exportFigures()}
      >
        {m.diagram.library.exportFile}
      </Button>
      <span class="figure-actions-gap"></span>
      <Button variant="primary" onclick={() => figureDialogs.closeManage()}>
        {m.common.close}
      </Button>
    </div>
  </div>
</Dialog>

<style>
  .figure-manage {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: min(480px, 80vw);
  }
  .figure-count,
  .figure-empty {
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .figure-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-height: min(420px, 60vh);
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }
  .figure-row {
    display: grid;
    grid-template-columns: 64px 1fr auto;
    align-items: center;
    gap: var(--space-2);
  }
  .figure-thumb {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 44px;
    background: var(--document-page-bg);
    border: 1px solid var(--document-page-border);
  }
  .figure-thumb img {
    max-width: 58px;
    max-height: 38px;
  }
  .figure-actions {
    display: flex;
    gap: var(--space-2);
  }
  .figure-actions-gap {
    flex: 1;
  }
</style>
