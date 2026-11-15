<script lang="ts">
  import X from "@lucide/svelte/icons/x";
  import CircleAlert from "@lucide/svelte/icons/circle-alert";
  import IconButton from "$lib/ui/IconButton.svelte";
  import { notices } from "./notices.svelte";
</script>

<!-- Fallos reales de persistencia (ver notices.svelte.ts). role="alert" para
     que un lector de pantalla los anuncie al aparecer, no solo al visitarlos. -->
{#each notices.items as notice (notice.id)}
  <div class="notice notice-error" role="alert">
    <CircleAlert size={16} aria-hidden="true" />
    <span class="notice-message">{notice.message}</span>
    <IconButton label="Descartar aviso" onclick={() => notices.dismiss(notice.id)}>
      <X size={14} />
    </IconButton>
  </div>
{/each}

<style>
  .notice {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-3);
    border-bottom: 1px solid var(--border-default);
    font-size: var(--font-size-sm);
  }
  .notice-error {
    background: var(--surface-panel);
    color: var(--error-text);
  }
  .notice-message {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
