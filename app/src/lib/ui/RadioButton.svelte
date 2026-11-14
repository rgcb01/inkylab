<script lang="ts">
  let {
    group = $bindable(""),
    value,
    label,
    disabled = false,
    name,
  }: {
    group?: string;
    value: string;
    label: string;
    disabled?: boolean;
    name: string;
  } = $props();
</script>

<label class="radio" class:disabled>
  <input type="radio" {name} {value} bind:group {disabled} />
  <span class="label-text">{label}</span>
</label>

<style>
  .radio {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--font-size-md);
    color: var(--text-primary);
    cursor: pointer;
  }
  .radio.disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
  input[type="radio"] {
    width: 14px;
    height: 14px;
    accent-color: var(--accent-default);
    margin: 0;
  }
</style>
