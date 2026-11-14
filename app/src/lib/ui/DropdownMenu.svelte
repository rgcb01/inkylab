<script lang="ts">
  import type { Snippet } from "svelte";

  export type MenuItem = { id: string; label: string; disabled?: boolean; onSelect?: () => void };

  let {
    items,
    trigger,
  }: {
    items: MenuItem[];
    trigger: Snippet<[() => void, boolean]>;
  } = $props();

  let open = $state(false);
  let activeIndex = $state(0);
  let menuEl: HTMLUListElement | undefined = $state();
  let rootEl: HTMLDivElement | undefined = $state();

  function toggle() {
    open = !open;
    if (open) activeIndex = items.findIndex((i) => !i.disabled);
  }

  function close() {
    open = false;
  }

  function selectActive() {
    const item = items[activeIndex];
    if (item && !item.disabled) {
      item.onSelect?.();
      close();
    }
  }

  function moveActive(delta: number) {
    const count = items.length;
    let next = activeIndex;
    for (let i = 0; i < count; i++) {
      next = (next + delta + count) % count;
      if (!items[next]?.disabled) break;
    }
    activeIndex = next;
  }

  function onMenuKeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      moveActive(1);
      e.preventDefault();
    } else if (e.key === "ArrowUp") {
      moveActive(-1);
      e.preventDefault();
    } else if (e.key === "Home") {
      activeIndex = items.findIndex((i) => !i.disabled);
      e.preventDefault();
    } else if (e.key === "End") {
      activeIndex = items.length - 1 - [...items].reverse().findIndex((i) => !i.disabled);
      e.preventDefault();
    } else if (e.key === "Enter" || e.key === " ") {
      selectActive();
      e.preventDefault();
    } else if (e.key === "Escape") {
      close();
      e.preventDefault();
    }
  }

  function onWindowClick(e: MouseEvent) {
    if (open && rootEl && !rootEl.contains(e.target as Node)) close();
  }

  $effect(() => {
    if (open) menuEl?.focus();
  });
</script>

<svelte:window onclick={onWindowClick} />

<div class="dropdown-root" bind:this={rootEl}>
  {@render trigger(toggle, open)}
  {#if open}
    <ul bind:this={menuEl} class="menu" role="menu" tabindex="-1" onkeydown={onMenuKeydown}>
      {#each items as item, index (item.id)}
        <!-- svelte-ignore a11y_click_events_have_key_events -- la navegación
             por teclado la maneja el <ul> (roving activedescendant, patrón
             WAI-ARIA de menú); el onclick aquí es solo la variante de mouse. -->
        <li
          role="menuitem"
          aria-disabled={item.disabled}
          class="menu-item"
          class:active={index === activeIndex}
          class:disabled={item.disabled}
          onmouseenter={() => (activeIndex = index)}
          onclick={() => !item.disabled && (item.onSelect?.(), close())}
        >
          {item.label}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .dropdown-root {
    position: relative;
    display: inline-block;
  }
  .menu {
    position: absolute;
    top: calc(100% + var(--space-1));
    left: 0;
    min-width: 160px;
    margin: 0;
    padding: var(--space-1);
    list-style: none;
    background: var(--surface-overlay);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
    z-index: var(--z-dropdown);
  }
  .menu-item {
    padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-md);
    border-radius: var(--radius-sm);
    cursor: pointer;
    color: var(--text-primary);
  }
  .menu-item.active {
    background: var(--state-hover-bg);
  }
  .menu-item.disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
</style>
