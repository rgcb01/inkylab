<script lang="ts">
  import MenuList from "$lib/ui/menu/MenuList.svelte";
  import { computeMenuPosition } from "$lib/ui/menu/menuPosition";
  import type { MenuItem } from "$lib/ui/menu/menuTypes";
  import { m } from "$lib/i18n/index.svelte";
  import { spellMenu, type SpellMenuState } from "./spellMenu.svelte";
  import { spellService } from "./spellService.svelte";

  /**
   * Menú de sugerencias ortográficas (ADR-0025). Las sugerencias llegan
   * del trabajador del diccionario un momento después de abrir: mientras,
   * el menú dice «Buscando…» y al llegar se vuelve a dibujar con ellas.
   */

  let suggestions = $state<string[] | null>(null);
  let pos = $state({ top: 0, left: 0 });
  let anchorEl: HTMLDivElement | undefined = $state();

  const current = $derived(spellMenu.current);

  $effect(() => {
    const s = current;
    suggestions = null;
    if (!s) return;
    let alive = true;
    void spellService.suggest(s.word).then((list) => {
      if (alive) suggestions = list;
    });
    return () => {
      alive = false;
    };
  });

  // Ya dibujado, se ubica con su tamaño real (como ContextMenu).
  $effect(() => {
    void suggestions;
    const s = current;
    const menu = s ? anchorEl?.firstElementChild : null;
    if (!s || !menu) return;
    const size = menu.getBoundingClientRect();
    const p = computeMenuPosition(
      { top: s.y, left: s.x, width: 0, height: 0 },
      { width: size.width, height: size.height },
      { width: window.innerWidth, height: window.innerHeight },
      0,
    );
    pos = { top: p.top, left: p.left };
  });

  function replace(s: SpellMenuState, word: string) {
    const { view } = s;
    // Solo si la palabra sigue donde estaba (el documento pudo cambiar).
    if (view.state.doc.textBetween(s.from, s.to).replace("’", "'") !== s.word) return;
    view.dispatch(view.state.tr.insertText(word, s.from, s.to));
  }

  const items = $derived.by((): MenuItem[] => {
    const s = current;
    if (!s) return [];
    const list: MenuItem[] =
      suggestions === null
        ? [{ id: "loading", label: m.spelling.searching, disabled: true }]
        : suggestions.length
          ? suggestions.map((word, i) => ({
              id: `suggestion-${i}`,
              label: word,
              onSelect: () => replace(s, word),
            }))
          : [{ id: "none", label: m.spelling.noSuggestions, disabled: true }];
    return [
      ...list,
      { id: "ignore", label: m.spelling.ignoreAll, onSelect: () => spellService.ignore(s.word) },
      {
        id: "add",
        label: m.spelling.addToDictionary,
        onSelect: () => spellService.addToDictionary(s.word),
      },
    ];
  });

  function close() {
    const view = current?.view;
    spellMenu.close();
    view?.focus();
  }

  function onWindowPointer(event: PointerEvent) {
    if (current && !anchorEl?.contains(event.target as Node)) spellMenu.close();
  }
</script>

<svelte:window onpointerdown={onWindowPointer} />

{#if current}
  <div
    class="spell-menu-anchor"
    data-testid="spell-menu"
    bind:this={anchorEl}
    style:top="{pos.top}px"
    style:left="{pos.left}px"
  >
    {#key suggestions}
      <MenuList {items} onSelect={close} onEscape={close} />
    {/key}
  </div>
{/if}

<style>
  .spell-menu-anchor {
    position: fixed;
    z-index: var(--z-dropdown);
  }
</style>
