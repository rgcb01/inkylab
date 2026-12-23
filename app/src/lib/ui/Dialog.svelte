<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import type { Snippet } from "svelte";
  import { Icon } from "../icons";
  import IconButton from "./IconButton.svelte";

  let {
    open = $bindable(false),
    title,
    children,
    onclose,
  }: {
    open?: boolean;
    title: string;
    children: Snippet;
    onclose?: () => void;
  } = $props();
  // Id propio por diálogo: con dos montados a la vez (Guardar cambios
  // siempre está), un id fijo les daba a ambos el mismo nombre accesible.
  const titleId = `dialog-title-${Math.random().toString(36).slice(2, 9)}`;

  let dialogEl: HTMLDialogElement | undefined = $state();

  $effect(() => {
    if (!dialogEl) return;
    if (open && !dialogEl.open) dialogEl.showModal();
    if (!open && dialogEl.open) dialogEl.close();
  });

  function handleClose() {
    open = false;
    onclose?.();
  }
</script>

<!-- Usa <dialog> nativo: foco atrapado y cierre con Escape vienen gratis del
     navegador/WebView, en vez de reimplementarlo (ver skill accessibility). -->
<dialog bind:this={dialogEl} class="dialog" onclose={handleClose} aria-labelledby={titleId}>
  <header class="dialog-header">
    <h2 id={titleId} class="dialog-title">{title}</h2>
    <IconButton label={m.common.close} onclick={handleClose}>
      <Icon name="close" size={16} />
    </IconButton>
  </header>
  <div class="dialog-body">
    {@render children()}
  </div>
</dialog>

<style>
  .dialog {
    padding: 0;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--surface-overlay);
    color: var(--text-primary);
    min-width: 320px;
    max-width: min(640px, 90vw);
  }
  .dialog::backdrop {
    background: var(--surface-scrim);
  }
  .dialog-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--border-subtle);
  }
  .dialog-title {
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-semibold);
    margin: 0;
  }
  .dialog-body {
    padding: var(--space-4);
  }
</style>
