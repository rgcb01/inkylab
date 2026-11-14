<script lang="ts">
  import type { Snippet } from "svelte";

  export type MenuItem = { id: string; label: string; disabled?: boolean; onSelect?: () => void };

  let {
    items,
    children,
  }: {
    items: MenuItem[];
    children: Snippet;
  } = $props();

  let open = $state(false);
  let pos = $state({ x: 0, y: 0 });
  let activeIndex = $state(0);
  let menuEl: HTMLUListElement | undefined = $state();

  function onContextMenu(e: MouseEvent) {
    e.preventDefault();
    pos = { x: e.clientX, y: e.clientY };
    open = true;
    activeIndex = items.findIndex((i) => !i.disabled);
  }

  function close() {
    open = false;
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
    } else if (e.key === "Enter" || e.key === " ") {
      const item = items[activeIndex];
      if (item && !item.disabled) {
        item.onSelect?.();
        close();
      }
      e.preventDefault();
    } else if (e.key === "Escape") {
      close();
      e.preventDefault();
    }
  }

  function onWindowClick() {
    if (open) close();
  }

  $effect(() => {
    if (open) menuEl?.focus();
  });
</script>

<svelte:window onclick={onWindowClick} />

<!-- svelte-ignore a11y_no_static_element_interactions -- esta es la zona que
     dispara el menú contextual; el equivalente de teclado es la tecla Menú /
     Shift+F10, que el navegador ya traduce a un evento `contextmenu` nativo
     sobre el elemento enfocado, sin necesitar un handler de teclado propio. -->
<div oncontextmenu={onContextMenu}>
  {@render children()}
</div>

{#if open}
  <ul
    bind:this={menuEl}
    class="context-menu"
    role="menu"
    tabindex="-1"
    style:left="{pos.x}px"
    style:top="{pos.y}px"
    onkeydown={onMenuKeydown}
  >
    {#each items as item, index (item.id)}
      <!-- svelte-ignore a11y_click_events_have_key_events -- navegación por
           teclado manejada por el <ul> (ver onMenuKeydown más abajo). -->
      <li
        role="menuitem"
        aria-disabled={item.disabled}
        class="context-menu-item"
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

<style>
  .context-menu {
    position: fixed;
    min-width: 180px;
    margin: 0;
    padding: var(--space-1);
    list-style: none;
    background: var(--surface-overlay);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    box-shadow: 0 4px 12px rgb(0 0 0 / 0.22);
    z-index: var(--z-dropdown);
  }
  .context-menu-item {
    padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-md);
    border-radius: var(--radius-sm);
    cursor: pointer;
    color: var(--text-primary);
  }
  .context-menu-item.active {
    background: var(--state-hover-bg);
  }
  .context-menu-item.disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
</style>
