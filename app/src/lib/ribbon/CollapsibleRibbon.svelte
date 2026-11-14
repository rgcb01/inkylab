<script lang="ts">
  import type { Snippet } from "svelte";
  import ChevronUp from "@lucide/svelte/icons/chevron-up";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import IconButton from "../ui/IconButton.svelte";

  type Tab = { id: string; label: string; contextual?: boolean };

  let {
    tabs,
    active = $bindable(tabs[0]?.id ?? ""),
    collapsed = $bindable(false),
    children,
  }: {
    tabs: Tab[];
    active?: string;
    collapsed?: boolean;
    children: Snippet<[string]>;
  } = $props();

  function onKeydown(e: KeyboardEvent, index: number) {
    let target: number;
    if (e.key === "ArrowRight") target = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") target = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = tabs.length - 1;
    else return;
    e.preventDefault();
    active = tabs[target].id;
  }
</script>

<div class="ribbon" role="region" aria-label="Cinta de opciones">
  <div class="ribbon-tabstrip">
    <!-- role="tablist" vive solo en este div: por ARIA, un tablist solo
         puede tener elementos role="tab" como hijos directos. El botón de
         contraer/expandir va fuera, como hermano, no dentro. -->
    <div class="ribbon-tabstrip-tabs" role="tablist">
      {#each tabs as tab, index (tab.id)}
        <button
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          class="ribbon-tabstrip-tab"
          class:active={active === tab.id}
          class:contextual={tab.contextual}
          tabindex={active === tab.id ? 0 : -1}
          onclick={() => (active = tab.id)}
          onkeydown={(e) => onKeydown(e, index)}
        >
          {tab.label}
        </button>
      {/each}
    </div>
    <div class="ribbon-tabstrip-spacer"></div>
    <IconButton
      label={collapsed ? "Expandir cinta" : "Contraer cinta"}
      size="sm"
      onclick={() => (collapsed = !collapsed)}
    >
      {#if collapsed}
        <ChevronDown size={14} />
      {:else}
        <ChevronUp size={14} />
      {/if}
    </IconButton>
  </div>
  {#if !collapsed}
    <div class="ribbon-content" role="tabpanel">
      {@render children(active)}
    </div>
  {/if}
</div>

<style>
  .ribbon {
    display: flex;
    flex-direction: column;
    background: var(--surface-ribbon);
    border-bottom: 1px solid var(--border-default);
    z-index: var(--z-ribbon);
  }
  .ribbon-tabstrip {
    display: flex;
    align-items: center;
    padding: 0 var(--space-2);
  }
  .ribbon-tabstrip-tabs {
    display: flex;
  }
  .ribbon-tabstrip-spacer {
    flex: 1;
  }
  .ribbon-tabstrip-tab {
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    padding: 0 var(--space-4);
    height: var(--control-height-lg);
    font-size: var(--font-size-md);
    color: var(--text-secondary);
    cursor: pointer;
  }
  .ribbon-tabstrip-tab:hover {
    background: var(--state-hover-bg);
  }
  .ribbon-tabstrip-tab.active {
    color: var(--text-primary);
    border-bottom-color: var(--accent-default);
    font-weight: var(--font-weight-medium);
  }
  .ribbon-tabstrip-tab.contextual {
    color: var(--accent-default);
  }
  .ribbon-content {
    display: flex;
    align-items: stretch;
    height: 92px;
    padding: var(--space-1) var(--space-2);
    overflow-x: auto;
    overflow-y: hidden;
  }
</style>
