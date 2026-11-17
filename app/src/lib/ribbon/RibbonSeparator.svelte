<script lang="ts"></script>

<!-- Filete vertical de 1 px entre grupos (sin cajas alrededor de cada
     grupo). Llega hasta la línea de rótulos, como una regla de imprenta. -->
<div class="ribbon-separator" role="separator" aria-orientation="vertical"></div>

<style>
  .ribbon-separator {
    width: 1px;
    flex-shrink: 0;
    align-self: stretch;
    margin: var(--space-2) var(--space-2);
    background: var(--border-default);
  }
</style>
