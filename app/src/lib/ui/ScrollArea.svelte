<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    maxHeight = "100%",
    label,
    children,
  }: {
    maxHeight?: string;
    label?: string;
    children: Snippet;
  } = $props();
</script>

<!-- tabindex="0" para que el contenido con scroll sea alcanzable y
     desplazable por teclado (flechas/Page Up/Down) aun cuando no contenga
     ningún elemento enfocable propio — ver regla axe
     scrollable-region-focusable. Misma excepción reconocida por WAI-ARIA
     que ResizeHandle: un contenedor con scroll es foco-alcanzable a
     propósito, aunque el linter lo trate como "no interactivo". -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  class="scroll-area"
  style:max-height={maxHeight}
  tabindex="0"
  role={label ? "region" : undefined}
  aria-label={label}
>
  {@render children()}
</div>

<style>
  .scroll-area {
    overflow: auto;
  }
  .scroll-area::-webkit-scrollbar {
    width: 10px;
    height: 10px;
  }
  .scroll-area::-webkit-scrollbar-track {
    background: transparent;
  }
  .scroll-area::-webkit-scrollbar-thumb {
    background-color: var(--border-strong);
    border-radius: var(--radius-sm);
    border: 2px solid transparent;
    background-clip: content-box;
  }
</style>
