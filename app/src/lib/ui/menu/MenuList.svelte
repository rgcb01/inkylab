<script lang="ts">
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import Check from "@lucide/svelte/icons/check";
  import type { MenuItem } from "./menuTypes";
  import { computeMenuPosition } from "./menuPosition";
  // Auto-import para recursión: <svelte:self> está deprecado en Svelte 5.
  import Self from "./MenuList.svelte";

  /**
   * Cuerpo de menú compartido (rol WAI-ARIA "menu"), recursivo para
   * submenús anidados. Usado por DropdownMenu y ContextMenu como su
   * `<ul role="menu">` interno, y por los grupos de ribbon colapsados.
   *
   * `onSelect` se propaga hasta la raíz y cierra TODA la cadena de menús.
   * `onEscape` cierra solo ESTE nivel (lo implementa el padre: si este
   * MenuList es la raíz, onEscape cierra todo; si es un submenú, onEscape
   * cierra solo el submenú y devuelve el foco al item que lo abrió).
   */
  let {
    items,
    onSelect,
    onEscape,
    listEl = $bindable<HTMLUListElement | undefined>(undefined),
  }: {
    items: MenuItem[];
    onSelect: () => void;
    onEscape: () => void;
    listEl?: HTMLUListElement;
  } = $props();

  // -1 hasta que el $effect de abajo lo siembra una sola vez al montar, en
  // vez de leer `items` aquí (ver svelte/state_referenced_locally).
  let activeIndex = $state(-1);
  let openSubmenuIndex = $state<number | null>(null);
  let submenuPos = $state({ top: 0, left: 0 });
  let itemRefs: Record<number, HTMLLIElement> = {};

  function moveActive(delta: number) {
    const count = items.length;
    let next = activeIndex;
    for (let i = 0; i < count; i++) {
      next = (next + delta + count) % count;
      if (!items[next]?.disabled) break;
    }
    activeIndex = next;
  }

  function closeSubmenu() {
    const openedIndex = openSubmenuIndex;
    openSubmenuIndex = null;
    if (openedIndex !== null) activeIndex = openedIndex;
    // El `$effect` de abajo no vuelve a correr solo por esto (no lee
    // `openSubmenuIndex`), y cuando el submenú se desmonta el foco que
    // tenía se pierde (el navegador lo manda a <body>) — hay que devolverlo
    // a esta lista explícitamente, o un Escape/ArrowLeft siguiente no lo
    // recibiría nadie.
    listEl?.focus();
  }

  function openSubmenuAt(index: number) {
    const el = itemRefs[index];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pos = computeMenuPosition(
      { top: rect.top, left: rect.right, width: 0, height: rect.height },
      { width: 200, height: 240 },
      { width: window.innerWidth, height: window.innerHeight },
    );
    submenuPos = { top: pos.top, left: pos.left };
    openSubmenuIndex = index;
  }

  function activateItem(index: number) {
    const item = items[index];
    if (!item || item.disabled) return;
    if (item.items?.length) {
      openSubmenuAt(index);
      return;
    }
    item.onSelect?.();
    onSelect();
  }

  function onKeydown(e: KeyboardEvent) {
    // Cada nivel de menú maneja su propio teclado por completo: se detiene
    // la propagación siempre, para que un ArrowLeft que ya cerró ESTE
    // submenú no siga subiendo y cierre también al padre en el mismo
    // evento (bug real encontrado por tests/e2e/ribbon-overflow.spec.ts).
    e.stopPropagation();
    if (openSubmenuIndex !== null) return; // el submenú abierto maneja su propio teclado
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
    } else if (e.key === "ArrowRight") {
      if (items[activeIndex]?.items?.length) openSubmenuAt(activeIndex);
      e.preventDefault();
    } else if (e.key === "Enter" || e.key === " ") {
      activateItem(activeIndex);
      e.preventDefault();
    } else if (e.key === "Escape" || e.key === "ArrowLeft") {
      onEscape();
      e.preventDefault();
    }
  }

  $effect(() => {
    if (activeIndex === -1) activeIndex = items.findIndex((i) => !i.disabled);
    listEl?.focus();
  });
</script>

<ul bind:this={listEl} class="menu-list" role="menu" tabindex="-1" onkeydown={onKeydown}>
  {#each items as item, index (item.id)}
    <!-- svelte-ignore a11y_click_events_have_key_events -- navegación por
         teclado manejada arriba (roving activedescendant visual vía
         `.active`, no foco real por item). -->
    <li
      bind:this={itemRefs[index]}
      role={item.checked !== undefined
        ? "menuitemcheckbox"
        : item.items?.length
          ? "menuitem"
          : "menuitem"}
      aria-checked={item.checked}
      aria-disabled={item.disabled}
      aria-haspopup={item.items?.length ? "menu" : undefined}
      aria-expanded={item.items?.length ? openSubmenuIndex === index : undefined}
      class="menu-item"
      class:active={index === activeIndex}
      class:disabled={item.disabled}
      onmouseenter={() => (activeIndex = index)}
      onclick={() => activateItem(index)}
    >
      <span class="menu-item-check"
        >{#if item.checked}<Check size={14} />{/if}</span
      >
      <span class="menu-item-label">{item.label}</span>
      {#if item.items?.length}
        <ChevronRight size={14} />
      {/if}
    </li>
    {#if item.items?.length && openSubmenuIndex === index}
      <div
        class="menu-submenu-anchor"
        style:top="{submenuPos.top}px"
        style:left="{submenuPos.left}px"
      >
        <Self items={item.items} {onSelect} onEscape={closeSubmenu} />
      </div>
    {/if}
  {/each}
</ul>

<style>
  .menu-list {
    margin: 0;
    padding: var(--space-1);
    list-style: none;
    background: var(--surface-overlay);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
    min-width: 180px;
  }
  .menu-item {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--control-height-sm);
    padding: 0 var(--space-2) 0 var(--space-1);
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
  .menu-item-check {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    display: inline-flex;
    color: var(--accent-default);
  }
  .menu-item-label {
    flex: 1;
    white-space: nowrap;
  }
  .menu-submenu-anchor {
    position: fixed;
    z-index: var(--z-dropdown);
  }
</style>
