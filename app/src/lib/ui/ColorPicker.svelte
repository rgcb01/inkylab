<script lang="ts">
  let {
    value = $bindable("#2563eb"),
    label,
    ariaLabel,
    disabled = false,
    id = `color-${Math.random().toString(36).slice(2, 9)}`,
  }: {
    value?: string;
    label?: string;
    ariaLabel?: string;
    disabled?: boolean;
    id?: string;
  } = $props();
</script>

<div class="field">
  {#if label}
    <label class="label" for={id}>{label}</label>
  {/if}
  <div class="color-picker">
    <input {id} type="color" bind:value {disabled} aria-label={ariaLabel} />
    <span class="hex">{value}</span>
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
  .color-picker {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  input[type="color"] {
    width: var(--control-height-md);
    height: var(--control-height-md);
    padding: 2px;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-sm);
    background: var(--surface-panel-raised);
  }
  .hex {
    font-family: var(--font-family-mono);
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
</style>
