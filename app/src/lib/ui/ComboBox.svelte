<script lang="ts">
  type OptionItem = { value: string; label: string };

  let {
    value = $bindable(""),
    options,
    label,
    id = `combobox-${Math.random().toString(36).slice(2, 9)}`,
  }: {
    value?: string;
    options: OptionItem[];
    label?: string;
    id?: string;
  } = $props();

  let query = $state(value);
  let open = $state(false);
  let activeIndex = $state(0);
  let rootEl: HTMLDivElement | undefined = $state();

  const filtered = $derived(
    options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase())),
  );

  function selectOption(option: OptionItem) {
    value = option.value;
    query = option.label;
    open = false;
  }

  function onInput() {
    open = true;
    activeIndex = 0;
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      open = true;
      activeIndex = Math.min(activeIndex + 1, filtered.length - 1);
      e.preventDefault();
    } else if (e.key === "ArrowUp") {
      activeIndex = Math.max(activeIndex - 1, 0);
      e.preventDefault();
    } else if (e.key === "Enter") {
      if (open && filtered[activeIndex]) selectOption(filtered[activeIndex]);
      e.preventDefault();
    } else if (e.key === "Escape") {
      open = false;
    }
  }

  function onWindowClick(e: MouseEvent) {
    if (open && rootEl && !rootEl.contains(e.target as Node)) open = false;
  }
</script>

<svelte:window onclick={onWindowClick} />

<div class="field" bind:this={rootEl}>
  {#if label}
    <label class="label" for={id}>{label}</label>
  {/if}
  <div class="combobox">
    <input
      {id}
      type="text"
      role="combobox"
      aria-expanded={open}
      aria-controls="{id}-listbox"
      aria-activedescendant={open && filtered[activeIndex] ? `${id}-opt-${activeIndex}` : undefined}
      bind:value={query}
      oninput={onInput}
      onfocus={() => (open = true)}
      onkeydown={onKeydown}
      autocomplete="off"
    />
    {#if open && filtered.length > 0}
      <ul id="{id}-listbox" class="listbox" role="listbox">
        {#each filtered as option, index (option.value)}
          <!-- svelte-ignore a11y_click_events_have_key_events -- navegación
               por teclado manejada por el input (ArrowUp/Down/Enter), ver
               patrón WAI-ARIA combobox con aria-activedescendant. -->
          <li
            id="{id}-opt-{index}"
            role="option"
            aria-selected={index === activeIndex}
            class="option"
            class:active={index === activeIndex}
            onmouseenter={() => (activeIndex = index)}
            onclick={() => selectOption(option)}
          >
            {option.label}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    position: relative;
  }
  .label {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
  .combobox {
    position: relative;
  }
  input {
    width: 100%;
    height: var(--control-height-md);
    padding: 0 var(--space-3);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--surface-panel-raised);
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    box-sizing: border-box;
  }
  .listbox {
    position: absolute;
    top: calc(100% + var(--space-1));
    left: 0;
    right: 0;
    margin: 0;
    padding: var(--space-1);
    list-style: none;
    background: var(--surface-overlay);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
    z-index: var(--z-dropdown);
    max-height: 220px;
    overflow: auto;
  }
  .option {
    padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-md);
    border-radius: var(--radius-sm);
    cursor: pointer;
    color: var(--text-primary);
  }
  .option.active {
    background: var(--state-hover-bg);
  }
</style>
