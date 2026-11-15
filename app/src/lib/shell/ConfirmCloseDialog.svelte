<script lang="ts">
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

<Dialog bind:open title="¿Guardar los cambios?" onclose={() => cancelClose()}>
  {#if closeFlow.pending}
    <p class="confirm-close-text">
      «{closeFlow.pending.title}» tiene cambios sin guardar. Si no los guardas, se perderán.
    </p>
    {#if !canSaveOnClose()}
      <p class="confirm-close-note">Guardar solo está disponible en la aplicación de escritorio.</p>
    {/if}
    <div class="confirm-close-actions">
      <Button
        variant="primary"
        disabled={!canSaveOnClose() || closeFlow.saving}
        onclick={() => void confirmCloseWithSave()}
      >
        Guardar
      </Button>
      <Button disabled={closeFlow.saving} onclick={() => confirmCloseDiscard()}>No guardar</Button>
      <Button disabled={closeFlow.saving} onclick={() => cancelClose()}>Cancelar</Button>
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
