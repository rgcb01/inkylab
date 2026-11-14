<script lang="ts">
  type OptionItem = { value: string; label: string };

  let {
    value = $bindable(""),
    options,
    disabled = false,
    label,
    id = `select-${Math.random().toString(36).slice(2, 9)}`,
    onchange,
  }: {
    value?: string;
    options: OptionItem[];
    disabled?: boolean;
    label?: string;
    id?: string;
    /** Pasa el evento `change` real del `<select>` nativo — útil cuando el
        valor del padre tiene un tipo más estricto que `string` (p. ej. una
        unión de literales) y no puede usar `bind:value` directamente. */
    onchange?: (e: Event) => void;
  } = $props();
</script>

<div class="field">
  {#if label}
    <label class="label" for={id}>{label}</label>
  {/if}
  <select {id} class="select" bind:value {disabled} {onchange}>
    {#each options as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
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
  .select {
    height: var(--control-height-md);
    padding: 0 var(--space-3);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--surface-panel-raised);
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
  }
  .select:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
</style>
