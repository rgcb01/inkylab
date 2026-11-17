<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import Button from "$lib/ui/Button.svelte";
  import {
    closeFlow,
    confirmCloseWithSave,
    confirmCloseDiscard,
    cancelClose,
    canSaveOnClose,
  } from "./closeFlow.svelte";

  // `open` se deriva del estado del flujo; cerrar el <dialog> por Escape o
  // con la "×" equivale a "Cancelar" (nunca descarta cambios por omisión).
  let open = $derived(!!closeFlow.pending);
</script>

<Dialog bind:open title={m.closeDialog.title} onclose={() => cancelClose()}>
  {#if closeFlow.pending}
    <p class="confirm-close-text">
      {m.closeDialog.text(closeFlow.pending.title)}
    </p>
    {#if !canSaveOnClose()}
      <p class="confirm-close-note">{m.closeDialog.desktopOnly}</p>
    {/if}
    <div class="confirm-close-actions">
      <Button
        variant="primary"
        disabled={!canSaveOnClose() || closeFlow.saving}
        onclick={() => void confirmCloseWithSave()}
      >
        {m.common.save}
      </Button>
      <Button disabled={closeFlow.saving} onclick={() => confirmCloseDiscard()}
        >{m.common.dontSave}</Button
      >
      <Button disabled={closeFlow.saving} onclick={() => cancelClose()}>{m.common.cancel}</Button>
    </div>
  {/if}
</Dialog>

<style>
  .confirm-close-text {
    margin: 0 0 var(--space-3) 0;
  }
  .confirm-close-note {
    margin: 0 0 var(--space-3) 0;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .confirm-close-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
