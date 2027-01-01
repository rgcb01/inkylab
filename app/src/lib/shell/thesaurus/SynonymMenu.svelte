<script lang="ts">
  import MenuList from "$lib/ui/menu/MenuList.svelte";
  import { computeMenuPosition } from "$lib/ui/menu/menuPosition";
  import type { MenuItem } from "$lib/ui/menu/menuTypes";
  import { m } from "$lib/i18n/index.svelte";
  import { synonymMenu, type SynonymMenuState } from "./synonymMenu.svelte";
  import { matchCase, synonymsOf, type Synonyms } from "./thesaurus";

  /**
   * Menú de sinónimos (ADR-0095), como el de ortografía: «Buscando…»
   * mientras carga el diccionario; luego una acepción por submenú (la
   * primera, abierta arriba) y al elegir uno reemplaza la palabra.
   */

  /** Cuántos de la primera acepción van en el menú principal. */
  const FIRST = 8;
  const MORE = 6;

  let found = $state<Synonyms | null | undefined>(undefined);
  let failed = $state(false);
  let pos = $state({ top: 0, left: 0 });
  let anchorEl: HTMLDivElement | undefined = $state();

  const current = $derived(synonymMenu.current);

  $effect(() => {
    const s = current;
    found = undefined;
    failed = false;
    if (!s) return;
    let alive = true;
    synonymsOf(s.word).then(
      (r) => {
        if (alive) found = r;
      },
      () => {
        if (alive) failed = true;
      },
    );
    return () => {
      alive = false;
    };
  });

  $effect(() => {
    void found;
    void failed;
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

  function replace(s: SynonymMenuState, word: string) {
    const { view } = s;
    // Solo si la palabra sigue donde estaba.
    if (view.state.doc.textBetween(s.from, s.to) !== s.word) return;
    const text = matchCase(s.word, word);
    view.dispatch(view.state.tr.insertText(text, s.from, s.to).scrollIntoView());
  }

  const items = $derived.by((): MenuItem[] => {
    const s = current;
    if (!s) return [];
    const pick = (w: string, id: string): MenuItem => ({
      id,
      label: w,
      onSelect: () => replace(s, w),
    });
    if (failed) return [{ id: "failed", label: m.synonyms.failed, disabled: true }];
    if (found === undefined)
      return [{ id: "loading", label: m.synonyms.searching, disabled: true }];
    if (!found) return [{ id: "none", label: m.synonyms.none(s.word), disabled: true }];
    const [first, ...rest] = found.meanings;
    const head: MenuItem = {
      id: "head",
      label: m.synonyms.of(found.headword),
      disabled: true,
    };
    return [
      head,
      ...first.slice(0, FIRST).map((w, i) => pick(w, `s-0-${i}`)),
      ...rest.slice(0, MORE).map((group, g): MenuItem => ({
        id: `meaning-${g + 1}`,
        label: m.synonyms.meaning(group[0]),
        items: group.slice(0, FIRST).map((w, i) => pick(w, `s-${g + 1}-${i}`)),
      })),
    ];
  });

  function close() {
    const view = current?.view;
    synonymMenu.close();
    view?.focus();
  }

  function onWindowPointer(event: PointerEvent) {
    if (current && !anchorEl?.contains(event.target as Node)) synonymMenu.close();
  }
</script>

<svelte:window onpointerdown={onWindowPointer} />

{#if current}
  <div
    class="synonym-menu-anchor"
    data-testid="synonym-menu"
    bind:this={anchorEl}
    style:top="{pos.top}px"
    style:left="{pos.left}px"
  >
    {#key items}
      <MenuList {items} onSelect={close} onEscape={close} />
    {/key}
  </div>
{/if}

<style>
  .synonym-menu-anchor {
    position: fixed;
    z-index: var(--z-dropdown);
  }
</style>
