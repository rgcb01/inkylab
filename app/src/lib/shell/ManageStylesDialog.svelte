<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import FigureStylePreview from "$lib/previews/FigureStylePreview.svelte";
  import { figureStyles, type SavedStyle } from "./figureStyles.svelte";
  import { figureDialogs } from "./figureDialogs.svelte";
  import { notices } from "./notices.svelte";

  /** Mis estilos (ADR-0037): renombrar y eliminar. El nombre se guarda al
      salir del campo o con Enter. Los de fábrica no se cambian. */
  let open = $state(true);
  let names = $state<Record<string, string>>({});

  function commitName(style: SavedStyle) {
    const value = (names[style.id] ?? style.name).trim();
    if (!value) {
      names[style.id] = style.name;
      return;
    }
    if (value !== style.name && !figureStyles.rename(style.id, value)) {
      notices.reportError(m.diagram.styles.noSpace);
      names[style.id] = style.name;
    }
  }

  function remove(style: SavedStyle) {
    if (figureStyles.remove(style.id)) notices.reportInfo(m.diagram.styles.removed(style.name));
    else notices.reportError(m.diagram.styles.noSpace);
  }
</script>

<Dialog bind:open title={m.diagram.styles.manageTitle} onclose={() => figureDialogs.closeStyles()}>
  <div class="style-manage">
    {#if figureStyles.saved.length}
      <p class="style-count">{m.diagram.styles.count(figureStyles.saved.length)}</p>
      <ul class="style-list">
        {#each figureStyles.saved as style (style.id)}
          <li class="style-row">
            <span class="style-sample"><FigureStylePreview style={style.style} /></span>
            <form
              onsubmit={(event) => {
                event.preventDefault();
                commitName(style);
              }}
              onfocusout={() => commitName(style)}
            >
              <TextInput
                ariaLabel={m.diagram.styles.rename(style.name)}
                bind:value={() => names[style.id] ?? style.name, (v) => (names[style.id] = v)}
              />
            </form>
            <Button aria-label={m.diagram.styles.remove(style.name)} onclick={() => remove(style)}>
              {m.diagram.styles.delete}
            </Button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="style-count">{m.diagram.styles.empty}</p>
    {/if}
    <div class="style-actions">
      <Button variant="primary" onclick={() => figureDialogs.closeStyles()}>
        {m.common.close}
      </Button>
    </div>
  </div>
</Dialog>

<style>
  .style-manage {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: min(440px, 80vw);
  }
  .style-count {
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .style-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-height: min(420px, 60vh);
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }
  .style-row {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: var(--space-2);
  }
  .style-sample {
    display: flex;
    padding: 2px;
    background: var(--document-page-bg);
    border: 1px solid var(--border-subtle);
  }
  .style-actions {
    display: flex;
    justify-content: flex-end;
  }
</style>
