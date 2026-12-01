<script lang="ts">
  import { untrack } from "svelte";
  import type { DatasetMetadata } from "./datasetMetadata";
  import type { StoredDataset } from "./datasetTableStorage";
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Select from "$lib/ui/Select.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import {
    validateDataset,
    type DatasetColumn,
    type DatasetValidation,
    type DatasetCell,
    type TableSnapshot,
  } from "./datasetPreview";

  let {
    snapshot,
    stored,
    onAttach,
  }: {
    snapshot: TableSnapshot["result"];
    stored: StoredDataset;
    onAttach: (metadata: DatasetMetadata) => boolean;
  } = $props();

  // El padre usa la identidad del nodo como key: una edición de la tabla
  // invalida la vista previa y nunca reutiliza tipos por posición.
  const initial = untrack(() => snapshot);
  const existing = untrack(() => (stored.status === "ready" ? stored.metadata : null));
  let fields = $state(
    initial.status === "ready"
      ? Array.from({ length: initial.width }, (_, index) => {
          const column = existing?.columns[index];
          const kind = column?.kind;
          return {
            id: column?.id ?? `column-${index + 1}`,
            label: column?.label ?? m.dataset.column(index + 1),
            type: (kind?.type ?? "text") as "text" | "number",
            unit: kind?.type === "number" ? kind.unit : "",
            decimal: (kind?.type === "number" ? kind.decimal : "dot") as "dot" | "comma",
          };
        })
      : [],
  );
  let header = $state(existing?.firstRowHeader ?? false);
  let editing = $state(false);
  let attachFailed = $state(false);
  let busy = $state(false);
  let failed = $state(false);
  let result = $state<DatasetValidation | null>(null);

  function invalidate() {
    result = null;
    failed = false;
    attachFailed = false;
  }

  function cancelEdit() {
    if (!existing) return;
    header = existing.firstRowHeader;
    fields = existing.columns.map((column) => ({
      id: column.id,
      label: column.label,
      type: column.kind.type,
      unit: column.kind.type === "number" ? column.kind.unit : "",
      decimal: column.kind.type === "number" ? column.kind.decimal : "dot",
    }));
    editing = false;
    invalidate();
  }

  function configuredColumns(rows: string[][]): DatasetColumn[] {
    return fields.map((field, index) => ({
      id: field.id,
      label: existing ? field.label : header ? rows[0][index] : field.label,
      kind:
        field.type === "text"
          ? { type: "text" }
          : { type: "number", unit: field.unit, decimal: field.decimal },
    }));
  }

  async function validate() {
    if (snapshot.status !== "ready" || busy || stored.status === "invalid") return;
    invalidate();
    busy = true;
    const rows = snapshot.rows;
    const columns = configuredColumns(rows);
    try {
      result = await validateDataset(columns, header ? rows.slice(1) : rows);
    } catch {
      failed = true;
    } finally {
      busy = false;
    }
  }

  function attach() {
    if (snapshot.status !== "ready" || result?.status !== "valid" || busy) return;
    if (stored.status === "invalid" || (stored.status === "ready" && !editing)) return;
    const metadata: DatasetMetadata = {
      version: 1,
      id: existing?.id ?? crypto.randomUUID(),
      firstRowHeader: header,
      columns: configuredColumns(snapshot.rows).map((column) => ({
        ...column,
        id: existing ? column.id : crypto.randomUUID(),
      })),
    };
    attachFailed = !onAttach(metadata);
  }

  function cellText(cell: DatasetCell): string {
    if (cell.kind === "missing") return "—";
    if (cell.kind === "text") return cell.text;
    return `${cell.valueSi} ${cell.dimension}`;
  }
</script>

<div class="dataset-preview">
  {#if stored.status === "invalid"}
    <p role="alert">{m.dataset.invalidStored}</p>
  {:else if snapshot.status === "ready"}
    <p>{stored.status === "ready" ? m.dataset.storedHint : m.dataset.previewHint}</p>
    {#if stored.status === "ready"}
      {#if editing}
        <Button size="sm" disabled={busy} onclick={cancelEdit}>{m.dataset.cancelEdit}</Button>
        <p>{m.dataset.editHint}</p>
      {:else}
        <Button
          size="sm"
          disabled={busy}
          onclick={() => {
            editing = true;
            invalidate();
          }}
        >
          {m.dataset.editConfiguration}
        </Button>
      {/if}
    {/if}
    <label class="header-option">
      <input
        type="checkbox"
        bind:checked={header}
        disabled={busy || (stored.status === "ready" && !editing) || snapshot.rows.length < 2}
        onchange={invalidate}
      />
      {m.dataset.firstRowHeader}
    </label>
    {#each fields as field, index (field.id)}
      <fieldset disabled={busy || (stored.status === "ready" && !editing)}>
        <legend>{m.dataset.column(index + 1)}</legend>
        {#if header && !existing}
          <span class="column-label">{snapshot.rows[0][index]}</span>
        {:else}
          <TextInput
            id={`dataset-label-${index}`}
            ariaLabel={m.dataset.columnLabel}
            compact
            bind:value={
              () => field.label,
              (value) => {
                field.label = value;
                invalidate();
              }
            }
          />
        {/if}
        <Select
          id={`dataset-kind-${index}`}
          label={m.dataset.type}
          compact
          value={field.type}
          options={[
            { value: "text", label: m.dataset.text },
            { value: "number", label: m.dataset.number },
          ]}
          onchange={(event) => {
            field.type = (event.target as HTMLSelectElement).value === "number" ? "number" : "text";
            invalidate();
          }}
        />
        {#if field.type === "number"}
          <TextInput
            id={`dataset-unit-${index}`}
            ariaLabel={m.dataset.unit}
            compact
            placeholder={m.dataset.unit}
            bind:value={
              () => field.unit,
              (value) => {
                field.unit = value;
                invalidate();
              }
            }
          />
          <Select
            id={`dataset-decimal-${index}`}
            label={m.dataset.decimal}
            compact
            value={field.decimal}
            options={[
              { value: "dot", label: m.dataset.dot },
              { value: "comma", label: m.dataset.comma },
            ]}
            onchange={(event) => {
              field.decimal =
                (event.target as HTMLSelectElement).value === "comma" ? "comma" : "dot";
              invalidate();
            }}
          />
        {/if}
      </fieldset>
    {/each}
    <Button size="sm" disabled={busy} onclick={validate}
      >{busy ? m.dataset.validating : m.dataset.validate}</Button
    >
    {#if attachFailed}
      <p role="alert">{m.dataset.attachFailed}</p>
    {/if}
    {#if failed}
      <p role="alert">{m.dataset.unavailable}</p>
    {:else if result?.status === "invalid"}
      <p role="alert">
        {m.dataset.errors[result.error.code]}
        {m.dataset.location(
          result.error.row === null ? null : result.error.row + (header ? 1 : 0),
          result.error.column,
        )}
      </p>
    {:else if result?.status === "valid"}
      <p role="status">{m.dataset.valid(result.cells.length)}</p>
      {#if stored.status === "none" || editing}
        <Button size="sm" onclick={attach}>
          {existing ? m.dataset.applyConfiguration : m.dataset.attach}
        </Button>
      {/if}
      <div class="preview-values">
        {#each result.cells.slice(0, 5) as row, index (index)}
          <div>{row.map(cellText).join(" | ")}</div>
        {/each}
      </div>
    {/if}
  {:else}
    <p>{snapshot.status === "tooLarge" ? m.dataset.tooLarge : m.dataset.unsupported}</p>
  {/if}
</div>

<style>
  .dataset-preview {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  p {
    margin: 0;
  }
  .header-option {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
    margin: 0;
    padding: var(--space-2);
    border: 1px solid var(--border-default);
  }
  legend {
    color: var(--text-primary);
  }
  .column-label,
  .preview-values {
    overflow-wrap: anywhere;
  }
</style>
