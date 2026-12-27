<script lang="ts">
  import { untrack } from "svelte";
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import { diagramLibrary, MAX_FIGURES } from "./diagramLibrary.svelte";
  import { libraryThumbnailUrl } from "./DiagramExtension";
  import { figureDialogs } from "./figureDialogs.svelte";
  import { notices } from "./notices.svelte";

  /** Guardar en Mis figuras (ADR-0034): pide el nombre de la figura. */
  let {
    figure,
    initialName,
  }: {
    figure: NonNullable<typeof figureDialogs.saveDraft>["figure"];
    initialName: string;
  } = $props();
  let name = $state(untrack(() => initialName));
  let open = $state(true);
  const valid = $derived(name.trim().length > 0);

  function save(event?: SubmitEvent) {
    event?.preventDefault();
    if (!valid) return;
    const result = diagramLibrary.add({ ...figure, name });
    if (result === "full") notices.reportError(m.diagram.library.full(MAX_FIGURES));
    else if (result === "space") notices.reportError(m.diagram.library.noSpace);
    else notices.reportInfo(m.diagram.library.saved(result.name));
    figureDialogs.closeSave();
  }
</script>

<Dialog bind:open title={m.diagram.library.saveTitle} onclose={() => figureDialogs.closeSave()}>
  <form class="figure-save" onsubmit={save}>
    <img class="figure-thumb" src={libraryThumbnailUrl(figure.thumbnail)} alt="" />
    <TextInput label={m.diagram.library.name} bind:value={name} />
    <p class="figure-hint">{m.diagram.library.saveHint}</p>
    <div class="figure-actions">
      <Button onclick={() => figureDialogs.closeSave()}>{m.common.cancel}</Button>
      <Button variant="primary" type="submit" disabled={!valid}>{m.common.save}</Button>
    </div>
  </form>
</Dialog>

<style>
  .figure-save {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: min(360px, 65vw);
  }
  .figure-thumb {
    align-self: center;
    max-width: 240px;
    max-height: 140px;
    padding: var(--space-2);
    background: var(--document-page-bg);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
  }
  .figure-hint {
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .figure-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
