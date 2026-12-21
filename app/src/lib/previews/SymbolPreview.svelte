<script lang="ts">
  import { symbolIcon } from "$lib/shell/diagramSymbols";

  /**
   * Muestra de un símbolo de biblioteca para su galería (sistema B,
   * docs/SCIENTIFIC_VISUAL_LANGUAGE.md): el mismo dibujo del lienzo
   * (`diagramSymbols.ts`), con tinta del documento sobre papel.
   */
  let { name }: { name: string } = $props();

  function draw(node: HTMLElement, id: string) {
    const render = (value: string) => {
      const icon = symbolIcon(value, 30, 24);
      node.replaceChildren(...(icon ? [icon] : []));
    };
    render(id);
    return { update: render };
  }
</script>

<span class="symbol-preview" use:draw={name}></span>

<style>
  .symbol-preview {
    display: flex;
    color: var(--document-text);
  }
</style>
