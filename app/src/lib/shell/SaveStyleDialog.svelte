<script lang="ts">
  import { untrack } from "svelte";
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import FigureStylePreview from "$lib/previews/FigureStylePreview.svelte";
  import { figureStyles, MAX_STYLES, type FigureStyle } from "./figureStyles.svelte";
  import { figureDialogs } from "./figureDialogs.svelte";
  import { notices } from "./notices.svelte";

  /** Guardar estilo (ADR-0037): pide el nombre del estilo de la forma
      seleccionada. */
  let { style, initialName }: { style: FigureStyle; initialName: string } = $props();
  let name = $state(untrack(() => initialName));
  let open = $state(true);
  const valid = $derived(name.trim().length > 0);

  function save(event?: SubmitEvent) {
    event?.preventDefault();
    if (!valid) return;
    const result = figureStyles.add(name, style);
    if (result === "full") notices.reportError(m.diagram.styles.full(MAX_STYLES));
    else if (result === "space") notices.reportError(m.diagram.styles.noSpace);
    else notices.reportInfo(m.diagram.styles.saved(result.name));
    figureDialogs.closeSaveStyle();
  }
</script>

<Dialog bind:open title={m.diagram.styles.saveTitle} onclose={() => figureDialogs.closeSaveStyle()}>
  <form class="style-save" onsubmit={save}>
    <span class="style-sample"><FigureStylePreview {style} /></span>
    <TextInput label={m.diagram.styles.name} bind:value={name} />
    <p class="style-hint">{m.diagram.styles.saveHint}</p>
    <div class="style-actions">
      <Button onclick={() => figureDialogs.closeSaveStyle()}>{m.common.cancel}</Button>
      <Button variant="primary" type="submit" disabled={!valid}>{m.common.save}</Button>
    </div>
  </form>
</Dialog>

<style>
  .style-save {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: min(340px, 65vw);
  }
  .style-sample {
    align-self: center;
    padding: var(--space-2);
    background: var(--document-page-bg);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
  }
  .style-sample :global(svg) {
    width: 96px;
    height: 62px;
  }
  .style-hint {
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .style-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
