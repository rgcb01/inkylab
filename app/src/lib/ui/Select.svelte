<script lang="ts">
  import { Icon } from "../icons";
  type OptionItem = { value: string; label: string };

  let {
    value = $bindable(""),
    options,
    disabled = false,
    compact = false,
    label,
    id = `select-${Math.random().toString(36).slice(2, 9)}`,
    onchange,
  }: {
    value?: string;
    options: OptionItem[];
    disabled?: boolean;
    /** Densidad de inspector (24 px) en vez de la de formulario (28 px). */
    compact?: boolean;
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
  <div class="select-wrap">
    <select {id} class="select" class:compact bind:value {disabled} {onchange}>
      {#each options as option (option.value)}
        <option value={option.value}>{option.label}</option>
      {/each}
    </select>
    <span class="select-chevron" aria-hidden="true"><Icon name="chevronDown" size={12} /></span>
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
  /* Flecha propia (no la nativa del sistema, que en WebView2 se ve como un
     control web genérico): el chevron del registro central de iconos,
     superpuesto y sin capturar clics. */
  .select-wrap {
    position: relative;
    display: flex;
    min-width: 0;
  }
  .select-chevron {
    position: absolute;
    right: var(--space-2);
    top: 50%;
    transform: translateY(-50%);
    color: var(--text-secondary);
    pointer-events: none;
  }
  .select {
    appearance: none;
    flex: 1;
    min-width: 0;
    height: var(--control-height-md);
    padding: 0 calc(var(--space-2) + 16px) 0 var(--space-3);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-sm);
    background: var(--surface-panel-raised);
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
  }
  .select.compact {
    height: var(--control-height-sm);
    padding-left: var(--space-2);
    font-size: var(--font-size-sm);
  }
  .select:hover:not(:disabled) {
    border-color: var(--border-strong);
  }
  .select:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
</style>
