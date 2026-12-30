<script lang="ts">
  import { textSymbol } from "../shell/textSymbols";

  /** Muestra de un símbolo de texto (ADR-0070): el carácter grande. */
  let { name }: { name: string } = $props();
  const glyph = $derived(textSymbol(name)?.glyph ?? "");
</script>

<span class="glyph" aria-hidden="true">{glyph}</span>

<style>
  .glyph {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    font-family: var(--font-document, serif);
    font-size: 20px;
    line-height: 1;
    color: var(--document-text, currentColor);
  }
</style>
