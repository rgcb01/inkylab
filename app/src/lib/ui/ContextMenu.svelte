<script lang="ts">
  import type { Snippet } from "svelte";
  import MenuList from "./menu/MenuList.svelte";
  import { computeMenuPosition } from "./menu/menuPosition";
  import type { MenuItem } from "./menu/menuTypes";

  let {
    items,
    children,
  }: {
    items: MenuItem[];
    children: Snippet;
  } = $props();

  let open = $state(false);
  let pos = $state({ top: 0, left: 0 });
  let triggerEl: HTMLDivElement | undefined = $state();
  let anchorEl: HTMLDivElement | undefined = $state();
  let point = { x: 0, y: 0 };

  // Ya dibujado, se vuelve a ubicar con su tamaño real (ver DropdownMenu).
  $effect(() => {
    const menu = open ? anchorEl?.firstElementChild : null;
    if (!menu) return;
    const size = menu.getBoundingClientRect();
    const p = computeMenuPosition(
      { top: point.y, left: point.x, width: 0, height: 0 },
      { width: size.width, height: size.height },
      { width: window.innerWidth, height: window.innerHeight },
      0,
    );
    pos = { top: p.top, left: p.left };
  });

  function onContextMenu(e: MouseEvent) {
    e.preventDefault();
    point = { x: e.clientX, y: e.clientY };
    const p = computeMenuPosition(
      { top: e.clientY, left: e.clientX, width: 0, height: 0 },
      { width: 220, height: 320 },
      { width: window.innerWidth, height: window.innerHeight },
      0,
    );
    pos = { top: p.top, left: p.left };
    open = true;
  }

  function close() {
    open = false;
    triggerEl?.focus();
  }

  function onWindowClick() {
    if (open) close();
  }
</script>

<svelte:window onclick={onWindowClick} />

<!-- svelte-ignore a11y_no_static_element_interactions -- esta es la zona
     que dispara el menú contextual; el equivalente de teclado es la tecla
     Menú / Shift+F10, que el navegador traduce a un evento `contextmenu`
     nativo sobre el elemento enfocado. -->
<div bind:this={triggerEl} tabindex="-1" oncontextmenu={onContextMenu}>
  {@render children()}
</div>

{#if open}
  <div
    class="context-menu-anchor"
    bind:this={anchorEl}
    style:top="{pos.top}px"
    style:left="{pos.left}px"
  >
    <MenuList {items} onSelect={close} onEscape={close} />
  </div>
{/if}

<style>
  .context-menu-anchor {
    position: fixed;
    z-index: var(--z-dropdown);
  }
</style>
