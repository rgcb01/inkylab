<script lang="ts">
  import type { Snippet } from "svelte";

  type Tab = { id: string; label: string; disabled?: boolean };

  let {
    tabs,
    value = $bindable(tabs[0]?.id ?? ""),
    children,
  }: {
    tabs: Tab[];
    value?: string;
    children: Snippet<[string]>;
  } = $props();

  let tabRefs: Record<string, HTMLButtonElement> = {};

  function select(id: string) {
    value = id;
    tabRefs[id]?.focus();
  }

  function onKeydown(e: KeyboardEvent, index: number) {
    const enabled = tabs.filter((t) => !t.disabled);
    if (enabled.length === 0) return;
    let targetIndex: number;
    if (e.key === "ArrowRight") targetIndex = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") targetIndex = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") targetIndex = 0;
    else if (e.key === "End") targetIndex = tabs.length - 1;
    else return;
    e.preventDefault();
    const target = tabs[targetIndex];
    if (target && !target.disabled) select(target.id);
  }
</script>

<div class="tabs">
  <div class="tablist" role="tablist">
    {#each tabs as tab, index (tab.id)}
      <button
        bind:this={tabRefs[tab.id]}
        role="tab"
        id="tab-{tab.id}"
        aria-selected={value === tab.id}
        aria-controls="tabpanel-{tab.id}"
        tabindex={value === tab.id ? 0 : -1}
        disabled={tab.disabled}
        class="tab"
        class:active={value === tab.id}
        onclick={() => select(tab.id)}
        onkeydown={(e) => onKeydown(e, index)}
      >
        {tab.label}
      </button>
    {/each}
  </div>
  <div class="tabpanel" role="tabpanel" id="tabpanel-{value}" aria-labelledby="tab-{value}">
    {@render children(value)}
  </div>
</div>

<style>
  .tablist {
    display: flex;
    border-bottom: 1px solid var(--border-default);
  }
  .tab {
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    padding: var(--space-2) var(--space-4);
    font-size: var(--font-size-md);
    color: var(--text-secondary);
    cursor: pointer;
  }
  .tab:hover:not(:disabled) {
    background: var(--state-hover-bg);
  }
  .tab.active {
    color: var(--text-primary);
    border-bottom-color: var(--accent-default);
    font-weight: var(--font-weight-medium);
  }
  .tab:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }
  .tabpanel {
    padding: var(--space-4) 0;
  }
</style>
