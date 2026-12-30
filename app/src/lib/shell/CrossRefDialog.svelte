<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import Select from "$lib/ui/Select.svelte";
  import { crossRefDialog } from "./crossRefDialogState.svelte";
  import { numberingOf, referenceLabel } from "./numbering";

  let open = $state(true);
  // Figuras, tablas y ecuaciones numeradas, en orden del documento.
  const options = $derived.by(() => {
    const editor = crossRefDialog.editor;
    if (!editor) return [];
    // Sin el alias del bloque de una ecuación por renglones (ADR-0058):
    // se ofrece cada renglón.
    return [...numberingOf(editor.state).entries()]
      .filter(([, n]) => !n.alias)
      .map(([id, n]) => ({
        value: id,
        label:
          n.kind === "equation"
            ? `${m.numbering.equation} ${referenceLabel(n)}${n.caption ? `: ${n.caption}` : ""}`
            : `${referenceLabel(n)}: ${n.caption}`,
      }));
  });
  let choice = $state("");
  $effect(() => {
    if (!choice && options.length) choice = options[0].value;
  });
</script>

<Dialog bind:open title={m.numbering.dialogTitle} onclose={() => crossRefDialog.close()}>
  <div class="xref-fields">
    <Select label={m.numbering.target} {options} bind:value={choice} />
    <p class="xref-hint">{m.numbering.dialogHint}</p>
    <div class="xref-actions">
      <Button onclick={() => crossRefDialog.close()}>{m.common.cancel}</Button>
      <Button variant="primary" disabled={!choice} onclick={() => crossRefDialog.insert(choice)}
        >{m.numbering.insert}</Button
      >
    </div>
  </div>
</Dialog>

<style>
  .xref-fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: min(440px, 70vw);
  }
  .xref-hint {
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
    margin: 0;
  }
  .xref-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
