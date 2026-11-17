<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import { Icon } from "../icons";
  import { SvelteSet } from "svelte/reactivity";

  export type TreeNodeData = { id: string; label: string; children?: TreeNodeData[] };

  let {
    nodes,
    selected = $bindable(""),
  }: {
    nodes: TreeNodeData[];
    selected?: string;
  } = $props();

  const expanded = new SvelteSet<string>();
  // Se siembra en el $effect de más abajo una vez que `visibleRows` existe,
  // en vez de leer `nodes` una sola vez aquí (ver svelte/state_referenced_locally).
  let focused = $state<string>("");

  type FlatRow = { node: TreeNodeData; depth: number; parentId: string | null };

  function flatten(list: TreeNodeData[], depth: number, parentId: string | null): FlatRow[] {
    const out: FlatRow[] = [];
    for (const node of list) {
      out.push({ node, depth, parentId });
      if (node.children && expanded.has(node.id)) {
        out.push(...flatten(node.children, depth + 1, node.id));
      }
    }
    return out;
  }

  const visibleRows = $derived(flatten(nodes, 0, null));

  function toggle(id: string) {
    if (expanded.has(id)) expanded.delete(id);
    else expanded.add(id);
  }

  function onKeydown(e: KeyboardEvent, row: FlatRow, index: number) {
    const hasChildren = !!row.node.children?.length;
    if (e.key === "ArrowDown") {
      const next = visibleRows[index + 1];
      if (next) focused = next.node.id;
      e.preventDefault();
    } else if (e.key === "ArrowUp") {
      const prev = visibleRows[index - 1];
      if (prev) focused = prev.node.id;
      e.preventDefault();
    } else if (e.key === "ArrowRight") {
      if (hasChildren && !expanded.has(row.node.id)) toggle(row.node.id);
      else if (hasChildren) focused = row.node.children![0].id;
      e.preventDefault();
    } else if (e.key === "ArrowLeft") {
      if (hasChildren && expanded.has(row.node.id)) toggle(row.node.id);
      else if (row.parentId) focused = row.parentId;
      e.preventDefault();
    } else if (e.key === "Enter" || e.key === " ") {
      selected = row.node.id;
      e.preventDefault();
    }
  }

  $effect(() => {
    if (!focused && visibleRows[0]) focused = visibleRows[0].node.id;
  });
</script>

<ul class="tree" role="tree">
  {#each visibleRows as row, index (row.node.id)}
    <li
      role="treeitem"
      aria-selected={selected === row.node.id}
      aria-expanded={row.node.children?.length ? expanded.has(row.node.id) : undefined}
      aria-level={row.depth + 1}
      tabindex={focused === row.node.id ? 0 : -1}
      class="tree-item"
      class:selected={selected === row.node.id}
      style:padding-left="calc(var(--space-4) * {row.depth})"
      onclick={() => (selected = row.node.id)}
      onkeydown={(e) => onKeydown(e, row, index)}
    >
      {#if row.node.children?.length}
        <button
          type="button"
          class="tree-toggle"
          class:expanded={expanded.has(row.node.id)}
          aria-label={expanded.has(row.node.id) ? m.common.collapse : m.common.expand}
          onclick={(e) => {
            e.stopPropagation();
            toggle(row.node.id);
          }}
        >
          <Icon name="chevronRight" size={14} />
        </button>
      {:else}
        <span class="tree-toggle-spacer"></span>
      {/if}
      <span class="tree-label">{row.node.label}</span>
    </li>
  {/each}
</ul>

<style>
  .tree {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .tree-item {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: var(--control-height-sm);
    font-size: var(--font-size-md);
    color: var(--text-primary);
    cursor: pointer;
    border-radius: var(--radius-sm);
  }
  .tree-item:hover {
    background: var(--state-hover-bg);
  }
  .tree-item.selected {
    background: var(--state-selected-bg);
    color: var(--state-selected-text);
  }
  .tree-toggle,
  .tree-toggle-spacer {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: none;
    border: none;
    color: var(--text-secondary);
    padding: 0;
  }
  .tree-toggle {
    cursor: pointer;
    transition: transform 0.1s;
  }
  .tree-toggle.expanded {
    transform: rotate(90deg);
  }
</style>
