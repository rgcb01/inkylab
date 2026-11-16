<!--
  Sección plegable de inspector (D03). Encabezado = botón con
  aria-expanded (patrón "disclosure" de WAI-ARIA), así es operable con
  teclado y el lector de pantalla anuncia el estado.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { Icon } from "../icons";

  let {
    title,
    open = $bindable(true),
    actions,
    children,
  }: {
    title: string;
    open?: boolean;
    /** Acciones de la sección (p. ej. "Limpiar"), a la derecha del título. */
    actions?: Snippet;
    children: Snippet;
  } = $props();

  const contentId = `inspector-section-${Math.random().toString(36).slice(2, 9)}`;
</script>

<section class="inspector-section">
  <div class="inspector-section-header">
    <h3 class="inspector-section-heading">
      <button
        type="button"
        class="inspector-section-toggle"
        aria-expanded={open}
        aria-controls={contentId}
        onclick={() => (open = !open)}
      >
        <span class="inspector-section-caret" class:open
          ><Icon name="chevronRight" size={12} /></span
        >
        {title}
      </button>
    </h3>
    {#if actions}<div class="inspector-section-actions">{@render actions()}</div>{/if}
  </div>
  <div id={contentId} class="inspector-section-body" hidden={!open}>
    {@render children()}
  </div>
</section>

<style>
  .inspector-section {
    border-bottom: 1px solid var(--border-subtle);
  }
  .inspector-section-header {
    display: flex;
    align-items: center;
  }
  .inspector-section-heading {
    flex: 1;
    min-width: 0;
    margin: 0;
  }
  .inspector-section-actions {
    display: flex;
    padding-right: var(--space-2);
  }
  .inspector-section-toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    height: 28px;
    padding: 0 var(--space-3);
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-semibold);
    text-align: left;
    cursor: pointer;
  }
  .inspector-section-toggle:hover {
    background: var(--state-hover-bg);
  }
  .inspector-section-caret {
    display: flex;
    color: var(--text-secondary);
    transition: transform 120ms ease;
  }
  .inspector-section-caret.open {
    transform: rotate(90deg);
  }
  .inspector-section-body {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-3) var(--space-4) var(--space-6);
  }
  .inspector-section-body[hidden] {
    display: none;
  }
</style>
