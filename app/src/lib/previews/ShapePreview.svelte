<script lang="ts">
  /**
   * Muestra de una forma de diagrama para la galería "Formas" (sistema B,
   * docs/SCIENTIFIC_VISUAL_LANGUAGE.md): la figura tal como queda en el
   * lienzo, con el trazo de tinta del documento.
   */
  let { name }: { name: string } = $props();
</script>

<svg viewBox="0 0 32 24" width="28" height="21" aria-hidden="true">
  {#if name === "rect"}
    <rect x="3" y="4" width="26" height="16" />
  {:else if name === "rounded"}
    <rect x="3" y="4" width="26" height="16" rx="5" ry="5" />
  {:else if name === "ellipse"}
    <ellipse cx="16" cy="12" rx="13" ry="8" />
  {:else if name === "diamond"}
    <polygon points="16,3 29,12 16,21 3,12" />
  {:else if name === "parallelogram"}
    <polygon points="8,4 29,4 24,20 3,20" />
  {:else if name === "text"}
    <text x="16" y="17" text-anchor="middle">T</text>
  {:else if name === "line"}
    <line x1="4" y1="20" x2="28" y2="4" />
  {/if}
</svg>

<style>
  svg {
    fill: var(--document-accent);
    fill-opacity: 0.08;
    stroke: var(--document-accent);
    stroke-width: 1.5;
  }
  text {
    fill: var(--document-text);
    fill-opacity: 1;
    stroke: none;
    font-family: var(--font-family-document, serif);
    font-size: 14px;
  }
</style>
