<script lang="ts">
  let {
    value = $bindable(0),
    min,
    max,
    step = 1,
    disabled = false,
    label,
    ariaLabel,
    unit,
    id = `numeric-input-${Math.random().toString(36).slice(2, 9)}`,
  }: {
    value?: number;
    min?: number;
    max?: number;
    step?: number;
    disabled?: boolean;
    label?: string;
    ariaLabel?: string;
    unit?: string;
    id?: string;
  } = $props();
</script>

<div class="field">
  {#if label}
    <label class="label" for={id}>{label}</label>
  {/if}
  <div class="numeric-input">
    <input {id} type="number" bind:value {min} {max} {step} {disabled} aria-label={ariaLabel} />
    {#if unit}
      <span class="unit">{unit}</span>
    {/if}
  </div>
</div>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .label {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
  .numeric-input {
    display: flex;
    align-items: center;
    height: var(--control-height-md);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--surface-panel-raised);
    padding-right: var(--space-2);
  }
  .numeric-input input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    padding: 0 var(--space-3);
    text-align: right;
  }
  .numeric-input input:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
  .unit {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    pointer-events: none;
  }
</style>
