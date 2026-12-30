<script lang="ts">
  import { figureStyles, type FigureStyle } from "$lib/shell/figureStyles.svelte";

  /**
   * Muestra de un estilo de figura (ADR-0037): un rectángulo con su trazo
   * y relleno y "Aa" con su letra, con los colores de la hoja, como queda
   * en el lienzo. `name`: id del estilo (de fábrica o del usuario).
   */
  let { name, style: given }: { name?: string; style?: FigureStyle } = $props();
  const style = $derived(given ?? (name ? figureStyles.get(name) : undefined) ?? {});
  const strokeWidth = $derived(
    style.stroke === "thin" ? 0.9 : style.stroke === "thick" ? 2.75 : 1.5,
  );
  // Id único del rayado de esta muestra (ADR-0072).
  const uid = $props.id();
  const hatchId = `figstyle-hatch-${uid}`;
</script>

<svg viewBox="0 0 40 26" width="40" height="26" aria-hidden="true">
  {#if style.arrows && style.arrows !== "none"}
    <!-- Fuerza o cota (ADR-0072): una flecha con su etiqueta. -->
    <line
      class="arrow"
      x1={style.arrows === "both" ? 5 : 4}
      y1="20"
      x2="35"
      y2="20"
      stroke-width={strokeWidth}
    />
    <path class="tip" d="M 36 20 L 30 17 L 30 23 z" />
    {#if style.arrows === "both"}
      <path class="tip" d="M 4 20 L 10 17 L 10 23 z" />
    {/if}
    <text
      x="20"
      y="13"
      text-anchor="middle"
      font-size={style.textSize === "small" ? 8.5 : 10.5}
      font-weight={style.bold ? "bold" : "normal"}
      font-style={style.italic ? "italic" : "normal"}>{style.arrows === "both" ? "L" : "F"}</text
    >
  {:else}
    {#if style.fill === "hatch"}
      <defs>
        <pattern
          id={hatchId}
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line class="hatch" x1="0" y1="0" x2="0" y2="5" />
        </pattern>
      </defs>
    {/if}
    <rect
      x="2"
      y="2"
      width="36"
      height="22"
      class="fill-{style.fill ?? 'paper'}"
      style:fill={style.fill === "hatch" ? `url(#${hatchId})` : undefined}
      stroke-width={strokeWidth}
      stroke-dasharray={style.dashed ? "4 3" : undefined}
    />
    <text
      x="20"
      y="17.5"
      text-anchor="middle"
      font-size={style.textSize === "large"
        ? 13
        : style.textSize === "huge"
          ? 15
          : style.textSize === "small"
            ? 8.5
            : 10.5}
      font-weight={style.bold ? "bold" : "normal"}
      font-style={style.italic ? "italic" : "normal"}>Aa</text
    >
  {/if}
</svg>

<style>
  rect {
    stroke: var(--document-text);
    fill: var(--document-page-bg);
  }
  .fill-none {
    fill: transparent;
  }
  .fill-gray {
    fill: color-mix(in srgb, var(--document-text) 14%, var(--document-page-bg));
  }
  .fill-blue {
    fill: color-mix(in srgb, #2f6fd6 20%, var(--document-page-bg));
  }
  .fill-green {
    fill: color-mix(in srgb, #2e9e5b 20%, var(--document-page-bg));
  }
  .fill-yellow {
    fill: color-mix(in srgb, #e3b41b 26%, var(--document-page-bg));
  }
  .fill-red {
    fill: color-mix(in srgb, #d0453a 20%, var(--document-page-bg));
  }
  .arrow,
  .hatch {
    stroke: var(--document-text);
  }
  .hatch {
    stroke-width: 0.7;
  }
  .tip {
    fill: var(--document-text);
  }
  text {
    fill: var(--document-text);
    font-family: var(--font-family-document, serif);
  }
</style>
