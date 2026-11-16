<script lang="ts">
  import PropertyField from "$lib/ui/PropertyField.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import Select from "$lib/ui/Select.svelte";
  import NumericInput from "$lib/ui/NumericInput.svelte";
  import InspectorSection from "$lib/ui/InspectorSection.svelte";
  import { workspace } from "./workspaceState.svelte";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { describeSelection, wordCount, type SelectionContext } from "./documentInsights";
  import { PAGE_SIZES, MARGIN_PRESETS, isPageSize, isMarginsPreset } from "./pageFormat";

  const pageSizeOptions = Object.entries(PAGE_SIZES).map(([value, def]) => ({
    value,
    label: def.label,
  }));
  const marginsOptions = Object.entries(MARGIN_PRESETS).map(([value, def]) => ({
    value,
    label: def.label,
  }));

  // Contexto real de la selección del editor activo (D03). `version` sube
  // en cada transacción, incluidos cambios de selección.
  const selection = $derived.by((): SelectionContext | undefined => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? describeSelection(editor) : undefined;
  });
  const words = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? wordCount(editor) : 0;
  });

  const selectionTitle: Record<SelectionContext["kind"], string> = {
    table: "Tabla",
    mathInline: "Ecuación en línea",
    mathBlock: "Ecuación en bloque",
    calculation: "Cálculo",
    heading: "Título",
    listItem: "Elemento de lista",
    blockquote: "Cita",
    paragraph: "Párrafo",
  };

  const fmt = (mm: number) => Math.round(mm * 10) / 10;
  let openDoc = $state(true);
  let openPage = $state(true);
  let openSel = $state(true);
</script>

<aside class="inspector" aria-label="Propiedades del documento">
  <header class="inspector-header">Propiedades</header>
  {#if workspace.active}
    {@const doc = workspace.active}
    {@const size = PAGE_SIZES[doc.pageSize]}
    {@const margin = MARGIN_PRESETS[doc.margins].mm}

    {#if selection}
      <InspectorSection title={`Selección: ${selectionTitle[selection.kind]}`} bind:open={openSel}>
        {#if selection.kind === "table"}
          <PropertyField label="Filas">
            <NumericInput value={selection.rows} readonly compact ariaLabel="Filas" />
          </PropertyField>
          <PropertyField label="Columnas">
            <NumericInput value={selection.columns} readonly compact ariaLabel="Columnas" />
          </PropertyField>
          <PropertyField label="Celda activa">
            <span class="inspector-value">Fila {selection.row}, columna {selection.column}</span>
          </PropertyField>
        {:else if selection.kind === "mathInline" || selection.kind === "mathBlock"}
          <PropertyField label="Notación">
            <span class="inspector-value">LaTeX</span>
          </PropertyField>
          <PropertyField label="Fuente">
            <code class="inspector-code" title={selection.latex}>{selection.latex || "—"}</code>
          </PropertyField>
        {:else if selection.kind === "calculation"}
          <PropertyField label="Expresión">
            <code class="inspector-code" title={selection.expression}
              >{selection.expression || "—"}</code
            >
          </PropertyField>
          <PropertyField label="Unidades">
            <span class="inspector-value muted">Sin unidades (aritmética pura)</span>
          </PropertyField>
        {:else if selection.kind === "heading"}
          <PropertyField label="Nivel">
            <NumericInput value={selection.level} readonly compact ariaLabel="Nivel de título" />
          </PropertyField>
        {:else if selection.kind === "listItem"}
          <PropertyField label="Tipo">
            <span class="inspector-value">{selection.ordered ? "Numerada" : "Con viñetas"}</span>
          </PropertyField>
        {:else}
          <PropertyField label="Estilo">
            <span class="inspector-value"
              >{selection.kind === "blockquote" ? "Cita" : "Texto normal"}</span
            >
          </PropertyField>
        {/if}
      </InspectorSection>
    {/if}

    <InspectorSection title="Documento" bind:open={openDoc}>
      <PropertyField label="Título" for="inspector-title">
        <TextInput id="inspector-title" bind:value={doc.title} compact />
      </PropertyField>
      <PropertyField label="Estado">
        <span class="inspector-value" class:dirty={doc.dirty}
          >{doc.dirty ? "Cambios sin guardar" : "Sin cambios"}</span
        >
      </PropertyField>
      <PropertyField label="Palabras">
        <NumericInput value={words} readonly compact ariaLabel="Palabras" />
      </PropertyField>
      <PropertyField label="Ubicación">
        <span class="inspector-value muted" title={doc.filePath ?? ""}
          >{doc.filePath ?? "Sin guardar en disco"}</span
        >
      </PropertyField>
      <PropertyField label="Identificador">
        <code class="inspector-code">{doc.id.slice(0, 8)}</code>
      </PropertyField>
    </InspectorSection>

    <InspectorSection title="Página" bind:open={openPage}>
      <PropertyField label="Tamaño de página" for="inspector-page-size">
        <Select
          id="inspector-page-size"
          compact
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
      </PropertyField>
      <PropertyField label="Márgenes" for="inspector-margins">
        <Select
          id="inspector-margins"
          compact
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
      </PropertyField>
      <!-- Derivados del formato: solo lectura, sin caja de edición. -->
      <PropertyField label="Ancho">
        <NumericInput value={fmt(size.widthMm)} unit="mm" readonly compact ariaLabel="Ancho" />
      </PropertyField>
      <PropertyField label="Alto">
        <NumericInput value={fmt(size.heightMm)} unit="mm" readonly compact ariaLabel="Alto" />
      </PropertyField>
      <PropertyField label="Ancho de texto">
        <NumericInput
          value={fmt(size.widthMm - 2 * margin)}
          unit="mm"
          readonly
          compact
          ariaLabel="Ancho de texto"
        />
      </PropertyField>
    </InspectorSection>
  {:else}
    <p class="inspector-empty">Sin documento activo.</p>
  {/if}
</aside>

<style>
  .inspector {
    height: 100%;
    background: var(--surface-panel);
    border-left: 1px solid var(--border-default);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
  }
  .inspector-header {
    display: flex;
    align-items: center;
    height: 30px;
    padding: 0 var(--space-3);
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-semibold);
    border-bottom: 1px solid var(--border-subtle);
    flex-shrink: 0;
  }
  .inspector-value {
    font-size: var(--font-size-sm);
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .inspector-value.muted {
    color: var(--text-secondary);
  }
  .inspector-value.dirty {
    color: var(--warning-text);
  }
  .inspector-code {
    font-family: var(--font-family-mono);
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .inspector-empty {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    margin: 0;
    padding: var(--space-3);
  }
</style>
