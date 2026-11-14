<script lang="ts">
  let {
    value = $bindable(0),
    min = 0,
    max = 100,
    step = 1,
    disabled = false,
    label,
    id = `slider-${Math.random().toString(36).slice(2, 9)}`,
  }: {
    value?: number;
    min?: number;
    max?: number;
    step?: number;
    disabled?: boolean;
    label?: string;
    id?: string;
  } = $props();
</script>

<div class="field">
  {#if label}
    <label class="label" for={id}>{label}: {value}</label>
  {/if}
  <input {id} class="slider" type="range" bind:value {min} {max} {step} {disabled} />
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
  .slider {
    width: 100%;
    accent-color: var(--accent-default);
  }
  .slider:disabled {
    opacity: 0.5;
  }
</style>
