<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import Select from "$lib/ui/Select.svelte";
  import { citationDialog } from "./citationDialogState.svelte";
  import { bibliographyEntries } from "./references";

  let open = $state(true);
  // Referencias escritas, en orden de la bibliografía.
  const options = $derived.by(() => {
    const editor = citationDialog.editor;
    if (!editor) return [];
    return bibliographyEntries(editor.state.doc)
      .filter((e) => e.text)
      .map((e) => ({ value: e.id, label: `[${e.number}] ${e.text}` }));
  });
  let choice = $state("");
  $effect(() => {
    if (!choice && options.length) choice = options[0].value;
  });
</script>

<Dialog bind:open title={m.references.citeDialog} onclose={() => citationDialog.close()}>
  <div class="cite-fields">
    <Select label={m.references.target} {options} bind:value={choice} />
    <p class="cite-hint">{m.references.citeHint}</p>
    <div class="cite-actions">
      <Button onclick={() => citationDialog.close()}>{m.common.cancel}</Button>
      <Button variant="primary" disabled={!choice} onclick={() => citationDialog.insert(choice)}
        >{m.references.insert}</Button
      >
    </div>
  </div>
</Dialog>

<style>
  .cite-fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: min(480px, 70vw);
  }
  .cite-hint {
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
    margin: 0;
  }
  .cite-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
