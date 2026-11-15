<script lang="ts">
  import PropertyField from "$lib/ui/PropertyField.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import Select from "$lib/ui/Select.svelte";
  import { workspace } from "./workspaceState.svelte";
  import { PAGE_SIZES, MARGIN_PRESETS, isPageSize, isMarginsPreset } from "./pageFormat";

  const pageSizeOptions = Object.entries(PAGE_SIZES).map(([value, def]) => ({
    value,
    label: def.label,
  }));
  const marginsOptions = Object.entries(MARGIN_PRESETS).map(([value, def]) => ({
    value,
    label: def.label,
  }));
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
    <h3 class="inspector-section">Página</h3>
    <Select
      label="Tamaño de página"
      options={pageSizeOptions}
      value={doc.pageSize}
      onchange={(e: Event) => {
        const v = (e.target as HTMLSelectElement).value;
        if (isPageSize(v) && v !== doc.pageSize) {
          doc.pageSize = v;
          workspace.markChanged(doc);
        }
      }}
    />
    <Select
      label="Márgenes"
      options={marginsOptions}
      value={doc.margins}
      onchange={(e: Event) => {
        const v = (e.target as HTMLSelectElement).value;
        if (isMarginsPreset(v) && v !== doc.margins) {
          doc.margins = v;
          workspace.markChanged(doc);
        }
      }}
    />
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
