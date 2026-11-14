<script lang="ts">
  let {
    value = $bindable(""),
    placeholder = "",
    disabled = false,
    label,
    ariaLabel,
    error,
    id = `text-input-${Math.random().toString(36).slice(2, 9)}`,
  }: {
    value?: string;
    placeholder?: string;
    disabled?: boolean;
    label?: string;
    /** Nombre accesible sin texto visible — para usar dentro de
        PropertyField, que ya muestra su propia etiqueta visual al lado. */
    ariaLabel?: string;
    error?: string;
    id?: string;
  } = $props();
</script>

<div class="field">
  {#if label}
    <label class="label" for={id}>{label}</label>
  {/if}
  <input
    {id}
    class="text-input"
    class:has-error={!!error}
    type="text"
    bind:value
    {placeholder}
    {disabled}
    aria-label={ariaLabel}
    aria-invalid={!!error}
    aria-describedby={error ? `${id}-error` : undefined}
  />
  {#if error}
    <span id="{id}-error" class="error-text" role="alert">{error}</span>
  {/if}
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
  .text-input {
    height: var(--control-height-md);
    padding: 0 var(--space-3);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--surface-panel-raised);
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
  }
  .text-input:disabled {
    color: var(--text-disabled);
    background: var(--surface-panel);
    cursor: not-allowed;
  }
  .text-input.has-error {
    border-color: var(--error-border);
  }
  .error-text {
    font-size: var(--font-size-xs);
    color: var(--error-text);
  }
</style>
