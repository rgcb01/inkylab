<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    text,
    children,
  }: {
    text: string;
    children: Snippet;
  } = $props();

  let visible = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const id = `tooltip-${Math.random().toString(36).slice(2, 9)}`;

  function show() {
    timer = setTimeout(() => (visible = true), 400);
  }
  function hide() {
    clearTimeout(timer);
    visible = false;
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -- este span es un
     wrapper transparente; escucha eventos de hover/foco que burbujean desde
     su hijo interactivo (el propio hijo es el control accesible). -->
<span
  class="tooltip-wrapper"
  onmouseenter={show}
  onmouseleave={hide}
  onfocusin={show}
  onfocusout={hide}
  aria-describedby={visible ? id : undefined}
>
  {@render children()}
  {#if visible}
    <span role="tooltip" {id} class="tooltip-bubble">{text}</span>
  {/if}
</span>

<style>
  .tooltip-wrapper {
    position: relative;
    display: inline-flex;
  }
  .tooltip-bubble {
    position: absolute;
    top: calc(100% + var(--space-2));
    left: 50%;
    transform: translateX(-50%);
    background: var(--text-primary);
    color: var(--surface-app);
    font-size: var(--font-size-xs);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-sm);
    white-space: nowrap;
    z-index: var(--z-tooltip);
    pointer-events: none;
  }
</style>
