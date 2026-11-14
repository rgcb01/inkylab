<script lang="ts">
  let {
    checked = $bindable(false),
    label,
    disabled = false,
    indeterminate = false,
  }: {
    checked?: boolean;
    label: string;
    disabled?: boolean;
    indeterminate?: boolean;
  } = $props();
</script>

<label class="checkbox" class:disabled>
  <input type="checkbox" bind:checked {disabled} {indeterminate} />
  <span class="box" aria-hidden="true"></span>
  <span class="label-text">{label}</span>
</label>

<style>
  .checkbox {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--font-size-md);
    color: var(--text-primary);
    cursor: pointer;
  }
  .checkbox.disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
  input[type="checkbox"] {
    width: 14px;
    height: 14px;
    accent-color: var(--accent-default);
    margin: 0;
  }
  .box {
    display: none;
  }
</style>
