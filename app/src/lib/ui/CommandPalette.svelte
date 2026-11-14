<script lang="ts">
  import Search from "@lucide/svelte/icons/search";

  export type Command = { id: string; label: string; run: () => void };

  let {
    open = $bindable(false),
    commands,
  }: {
    open?: boolean;
    commands: Command[];
  } = $props();

  let query = $state("");
  let activeIndex = $state(0);
  let inputEl: HTMLInputElement | undefined = $state();

  const filtered = $derived(
    commands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase())),
  );

  function close() {
    open = false;
    query = "";
    activeIndex = 0;
  }

  function runActive() {
    const cmd = filtered[activeIndex];
    if (cmd) {
      cmd.run();
      close();
    }
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      activeIndex = Math.min(activeIndex + 1, filtered.length - 1);
      e.preventDefault();
    } else if (e.key === "ArrowUp") {
      activeIndex = Math.max(activeIndex - 1, 0);
      e.preventDefault();
    } else if (e.key === "Enter") {
      runActive();
      e.preventDefault();
    } else if (e.key === "Escape") {
      close();
      e.preventDefault();
    }
  }

  $effect(() => {
    if (open) inputEl?.focus();
  });
</script>

{#if open}
  <div class="palette-scrim">
    <button
      type="button"
      class="palette-scrim-close"
      aria-label="Cerrar paleta de comandos"
      onclick={close}
    ></button>
    <div
      class="palette"
      role="dialog"
      aria-modal="true"
      aria-label="Paleta de comandos"
      tabindex="-1"
    >
      <div class="palette-input-row">
        <Search size={16} />
        <input
          bind:this={inputEl}
          type="text"
          placeholder="Escribe un comando…"
          bind:value={query}
          onkeydown={onKeydown}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-listbox"
          aria-activedescendant={filtered[activeIndex] ? `palette-opt-${activeIndex}` : undefined}
        />
      </div>
      <ul id="palette-listbox" class="palette-list" role="listbox">
        {#each filtered as command, index (command.id)}
          <!-- svelte-ignore a11y_click_events_have_key_events -- navegación
               por teclado manejada por el input (ver onKeydown). -->
          <li
            id="palette-opt-{index}"
            role="option"
            aria-selected={index === activeIndex}
            class="palette-item"
            class:active={index === activeIndex}
            onmouseenter={() => (activeIndex = index)}
            onclick={runActive}
          >
            {command.label}
          </li>
        {/each}
        {#if filtered.length === 0}
          <li class="palette-empty">Sin resultados</li>
        {/if}
      </ul>
    </div>
  </div>
{/if}

<style>
  .palette-scrim {
    position: fixed;
    inset: 0;
    background: var(--surface-scrim);
    display: flex;
    justify-content: center;
    padding-top: 12vh;
    z-index: var(--z-dialog);
  }
  .palette-scrim-close {
    position: absolute;
    inset: 0;
    border: none;
    background: transparent;
    padding: 0;
    cursor: default;
  }
  .palette {
    position: relative;
    width: min(560px, 90vw);
    max-height: 60vh;
    background: var(--surface-overlay);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.3);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .palette-input-row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-3);
    border-bottom: 1px solid var(--border-subtle);
    color: var(--text-secondary);
  }
  .palette-input-row input {
    flex: 1;
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: var(--font-size-lg);
    /* Sin `outline: none`: se deja el foco accesible global de
       tokens.css (:focus-visible) — ver revisión de consistencia M02B. */
  }
  .palette-list {
    list-style: none;
    margin: 0;
    padding: var(--space-1);
    overflow: auto;
  }
  .palette-item {
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-sm);
    cursor: pointer;
    font-size: var(--font-size-md);
    color: var(--text-primary);
  }
  .palette-item.active {
    background: var(--state-selected-bg);
    color: var(--state-selected-text);
  }
  .palette-empty {
    padding: var(--space-3);
    color: var(--text-disabled);
    font-size: var(--font-size-sm);
  }
</style>
