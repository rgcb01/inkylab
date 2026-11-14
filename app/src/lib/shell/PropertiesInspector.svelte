<script lang="ts">
  import PropertyField from "$lib/ui/PropertyField.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import { workspace } from "./workspaceState.svelte";
</script>

<aside class="inspector" aria-label="Propiedades del documento">
  {#if workspace.active}
    {@const doc = workspace.active}
    <PropertyField label="Título">
      <TextInput bind:value={doc.title} ariaLabel="Título" />
    </PropertyField>
    <PropertyField label="Identificador">
      <code class="inspector-id">{doc.id.slice(0, 8)}</code>
    </PropertyField>
    <PropertyField label="Estado">
      <span>{doc.dirty ? "Cambios sin guardar" : "Sin cambios"}</span>
    </PropertyField>
    <p class="inspector-note">
      El inspector de propiedades de objetos del documento (fórmulas, diagramas, etc.) llega en M04
      en adelante — hoy solo muestra metadatos del documento como tal.
    </p>
  {:else}
    <p class="inspector-empty">Sin documento activo.</p>
  {/if}
</aside>

<style>
  .inspector {
    height: 100%;
    padding: var(--space-3);
    background: var(--surface-panel);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .inspector-id {
    font-family: var(--font-family-mono);
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
  .inspector-note {
    margin-top: var(--space-4);
    font-size: var(--font-size-xs);
    /* --text-disabled no pasa contraste 4.5:1 sobre --surface-panel para
       texto normal (axe lo exime solo en controles con `disabled`, no en
       texto informativo como este) — ver DocumentTabs para el mismo bug. */
    color: var(--text-secondary);
  }
  .inspector-empty {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    margin: 0;
  }
</style>
