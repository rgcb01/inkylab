<script lang="ts">
  import { diagramLibrary } from "$lib/shell/diagramLibrary.svelte";
  import { libraryThumbnailUrl } from "$lib/shell/DiagramExtension";

  /**
   * Muestra de una figura de Mis figuras (ADR-0034): su miniatura SVG,
   * la misma exportación del diagrama, como imagen sobre el papel.
   */
  let { name }: { name: string } = $props();
  const figure = $derived(diagramLibrary.get(name));
</script>

{#if figure}
  <img class="library-preview" src={libraryThumbnailUrl(figure.thumbnail)} alt="" />
{/if}

<style>
  .library-preview {
    display: block;
    max-width: 30px;
    max-height: 24px;
  }
  /* En el panel de Mis figuras y en Buscar figura, más grande. */
  :global(.gallery-panel.panel) .library-preview {
    max-width: 68px;
    max-height: 46px;
  }
</style>
