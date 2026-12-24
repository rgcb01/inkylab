<script lang="ts">
  import type { Snippet } from "svelte";
  import MenuList from "./menu/MenuList.svelte";
  import { computeMenuPosition } from "./menu/menuPosition";
  import type { MenuItem } from "./menu/menuTypes";

  let {
    items,
    trigger,
  }: {
    items: MenuItem[];
    trigger: Snippet<[() => void, boolean]>;
  } = $props();

  let open = $state(false);
  let rootEl: HTMLDivElement | undefined = $state();
  let pos = $state({ top: 0, left: 0 });
  let anchorEl: HTMLDivElement | undefined = $state();

  // Ya dibujado, el menú se vuelve a ubicar con su tamaño real: con uno
  // supuesto (220 px), un menú de rótulos largos junto al borde derecho
  // se salía de la ventana.
  $effect(() => {
    const menu = open ? anchorEl?.firstElementChild : null;
    if (!menu || !rootEl) return;
    const rect = rootEl.getBoundingClientRect();
    const size = menu.getBoundingClientRect();
    const p = computeMenuPosition(
      { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
      { width: size.width, height: size.height },
      { width: window.innerWidth, height: window.innerHeight },
    );
    pos = { top: p.top, left: p.left };
  });

  function openMenu() {
    if (!rootEl) return;
    const rect = rootEl.getBoundingClientRect();
    const p = computeMenuPosition(
      { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
      { width: 220, height: 320 },
      { width: window.innerWidth, height: window.innerHeight },
    );
    pos = { top: p.top, left: p.left };
    open = true;
  }

  function close() {
    open = false;
    // Restauración de foco: vuelve al disparador al cerrar (ver M02B,
    // sección 2 — infraestructura de menú compartida).
    rootEl?.querySelector("button")?.focus();
  }

  function toggle() {
    if (open) close();
    else openMenu();
  }

  function onWindowClick(e: MouseEvent) {
    if (open && rootEl && !rootEl.contains(e.target as Node)) close();
  }
</script>

<svelte:window onclick={onWindowClick} />

<div class="dropdown-root" bind:this={rootEl}>
  {@render trigger(toggle, open)}
  {#if open}
    <div
      class="dropdown-menu-anchor"
      bind:this={anchorEl}
      style:top="{pos.top}px"
      style:left="{pos.left}px"
    >
      <MenuList {items} onSelect={close} onEscape={close} />
    </div>
  {/if}
</div>

<style>
  .dropdown-root {
    position: relative;
    display: inline-block;
  }
  .dropdown-menu-anchor {
    position: fixed;
    z-index: var(--z-dropdown);
  }
</style>
