<script lang="ts">
  /**
   * Muestra de un estilo de párrafo para la galería de Estilos: su propio
   * nombre escrito CON ese estilo, en la tipografía del documento (STIX Two
   * Text), a escala reducida. Las proporciones siguen las del documento
   * (DocumentEditor.svelte): los títulos en seminegrita y más grandes, la
   * cita con filete a la izquierda.
   */
  let { name, label }: { name: string; label: string } = $props();
</script>

<span class="sample {name}" aria-hidden="true">{label}</span>

<style>
  .sample {
    display: block;
    font-family: var(--font-family-document);
    color: var(--document-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.15;
  }
  /* Cuerpo 11.5 px y títulos a 1.6 / 1.25 / 1.1 em, como en la página. */
  .paragraph {
    font-size: 11.5px;
  }
  .heading1 {
    font-size: 18.4px;
    font-weight: 600;
  }
  .heading2 {
    font-size: 14.4px;
    font-weight: 600;
  }
  .heading3 {
    font-size: 12.7px;
    font-weight: 600;
  }
  .blockquote {
    font-size: 11.5px;
    color: var(--document-text-secondary);
    border-left: 2px solid var(--document-rule);
    padding-left: 5px;
  }
</style>
