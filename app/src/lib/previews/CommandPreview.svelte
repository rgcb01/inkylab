<script lang="ts">
  import MathPreview from "./MathPreview.svelte";
  import ShapePreview from "./ShapePreview.svelte";
  import SymbolPreview from "./SymbolPreview.svelte";
  import LibraryPreview from "./LibraryPreview.svelte";
  import StylePreview from "./StylePreview.svelte";
  import FigureStylePreview from "./FigureStylePreview.svelte";
  import GlyphPreview from "./GlyphPreview.svelte";
  import ChemPreview from "./ChemPreview.svelte";

  /**
   * Muestras visuales de comandos (sistema B, ver
   * docs/SCIENTIFIC_VISUAL_LANGUAGE.md). La clave es `familia:nombre`:
   * `math:frac`, `style:heading1`. Estáticas: sin editores, sin red.
   */
  let { preview, label }: { preview: string; label: string } = $props();
  const [family, name] = $derived(preview.split(":"));
</script>

{#if family === "math"}
  <MathPreview {name} />
{:else if family === "style"}
  <StylePreview {name} {label} />
{:else if family === "shape"}
  <ShapePreview {name} />
{:else if family === "symbol"}
  <SymbolPreview {name} />
{:else if family === "lib"}
  <LibraryPreview {name} />
{:else if family === "figstyle"}
  <FigureStylePreview {name} />
{:else if family === "glyph"}
  <GlyphPreview {name} />
{:else if family === "chem"}
  <ChemPreview {name} />
{/if}
