<script lang="ts">
  import type { Node as PMNode } from "@tiptap/pm/model";
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import { planDatasetRepair, type DatasetRepairPlan } from "./datasetTableStorage";
  import { validateDataset, type DatasetDiagnostic } from "./datasetPreview";

  let {
    table,
    onApply,
  }: {
    table: PMNode;
    onApply: (plan: DatasetRepairPlan) => boolean;
  } = $props();

  let plan = $state.raw<DatasetRepairPlan | null>(null);
  let busy = $state(false);
  let valid = $state(false);
  let failed = $state(false);
  let diagnostic = $state<DatasetDiagnostic | null>(null);

  async function prepare() {
    if (busy) return;
    plan = planDatasetRepair(table);
    valid = false;
    failed = false;
    diagnostic = null;
    if (!plan) {
      failed = true;
      return;
    }
    busy = true;
    try {
      const result = await validateDataset(plan.metadata.columns, plan.rows);
      if (result.status === "valid") valid = true;
      else diagnostic = result.error;
    } catch {
      failed = true;
    } finally {
      busy = false;
    }
  }

  function apply() {
    if (!plan || !valid || busy) return;
    failed = !onApply(plan);
    valid = false;
  }
</script>

<div class="dataset-repair">
  <Button size="sm" disabled={busy} onclick={prepare}>
    {busy ? m.dataset.validating : m.dataset.prepareRepair}
  </Button>
  {#if plan}
    <p>{m.dataset.repairSummary(plan.added.length, plan.removed.length, plan.missingMarks)}</p>
    {#if plan.removed.length > 0}
      <p>{m.dataset.repairRemoved}</p>
      <p>{plan.removed.join(", ")}</p>
    {/if}
    {#if valid}
      <Button size="sm" onclick={apply}>{m.dataset.applyRepair}</Button>
    {/if}
  {/if}
  {#if diagnostic}
    <p role="alert">
      {m.dataset.errors[diagnostic.code]}
      {m.dataset.location(
        diagnostic.row === null ? null : diagnostic.row + (plan?.metadata.firstRowHeader ? 1 : 0),
        diagnostic.column,
      )}
    </p>
  {/if}
  {#if failed}
    <p role="alert">{m.dataset.repairFailed}</p>
  {/if}
</div>

<style>
  .dataset-repair {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
  }
</style>
