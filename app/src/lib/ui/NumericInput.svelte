<script lang="ts">
  let {
    value = $bindable(0),
    min,
    max,
    step = 1,
    disabled = false,
    readonly = false,
    compact = false,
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
    /** Valor derivado/calculado: se muestra, no se edita (sin caja de
        edición, pero seleccionable y legible por lector de pantalla). */
    readonly?: boolean;
    /** Densidad de inspector (24 px). */
    compact?: boolean;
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
  <div class="numeric-input" class:compact class:readonly>
    <input
      {id}
      type="number"
      bind:value
      {min}
      {max}
      {step}
      {disabled}
      {readonly}
      aria-label={ariaLabel}
    />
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
    border-radius: var(--radius-sm);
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
    font-variant-numeric: tabular-nums;
    padding: 0 var(--space-2);
    text-align: right;
    appearance: textfield;
  }
  /* Sin flechitas de spinner del navegador: el valor se edita tecleando o
     con flechas del teclado (comportamiento nativo de type=number). */
  .numeric-input input::-webkit-inner-spin-button,
  .numeric-input input::-webkit-outer-spin-button {
    appearance: none;
    margin: 0;
  }
  .numeric-input.compact {
    height: var(--control-height-sm);
  }
  .numeric-input.compact input {
    font-size: var(--font-size-sm);
  }
  .numeric-input:focus-within {
    border-color: var(--accent-default);
  }
  .numeric-input:not(.readonly):hover {
    border-color: var(--border-strong);
  }
  /* Derivado: sin caja, fondo de panel — se distingue de un campo
     editable a simple vista (regla de docs/DESIGN_SYSTEM.md). */
  .numeric-input.readonly {
    border-color: transparent;
    background: transparent;
  }
  .numeric-input input:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
  .unit {
    min-width: 2ch;
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    pointer-events: none;
  }
</style>
