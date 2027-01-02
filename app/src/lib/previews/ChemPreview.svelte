<script lang="ts">
  /**
   * Muestra de una herramienta de Química (ADR-0113, sistema B de
   * docs/SCIENTIFIC_VISUAL_LANGUAGE.md): el enlace o el anillo como se
   * dibuja en la hoja, con tinta del documento sobre papel; el átomo, su
   * símbolo.
   */
  let { name }: { name: string } = $props();

  const W = 30;
  const H = 24;
  const ring = $derived.by(() => {
    const n = name === "benzene" ? 6 : name.startsWith("ring") ? Number(name.slice(4)) : 0;
    if (!n) return null;
    const R = n === 4 ? 8.5 : 9.5;
    const pts = Array.from({ length: n }, (_, k) => {
      const a = (((n === 4 ? -135 : -90) + (360 * k) / n) * Math.PI) / 180;
      return { x: W / 2 + R * Math.cos(a), y: H / 2 + 0.5 + R * Math.sin(a) };
    });
    return pts;
  });
  const inner = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const cx = W / 2;
    const cy = H / 2 + 0.5;
    const k = 0.72;
    return {
      x1: cx + (a.x - cx) * k,
      y1: cy + (a.y - cy) * k,
      x2: cx + (b.x - cx) * k,
      y2: cy + (b.y - cy) * k,
    };
  };
</script>

<svg class="chem-preview" width={W} height={H} viewBox="0 0 {W} {H}" aria-hidden="true">
  {#if name.startsWith("atom")}
    <text x={W / 2} y={H / 2 + 5} text-anchor="middle">{name.slice(4)}</text>
  {:else if ring}
    <polygon points={ring.map((p) => `${p.x},${p.y}`).join(" ")} />
    {#if name === "benzene"}
      {#each [0, 2, 4] as k (k)}
        {@const s = inner(ring[k], ring[k + 1])}
        <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} />
      {/each}
    {/if}
  {:else if name === "wedge"}
    <polygon class="filled" points="5,19 25,3 27.5,6.5" />
  {:else if name === "hash"}
    {#each [0.2, 0.36, 0.52, 0.68, 0.84, 1] as t (t)}
      {@const cx = 5 + 21 * t}
      {@const cy = 19 - 14.5 * t}
      {@const w = 2.6 * t}
      <line x1={cx - 0.6 * w} y1={cy - 0.8 * w} x2={cx + 0.6 * w} y2={cy + 0.8 * w} />
    {/each}
  {:else}
    {@const order = name === "bond2" ? 2 : name === "bond3" ? 3 : 1}
    {#each order === 1 ? [0] : order === 2 ? [-1.6, 1.6] : [-3, 0, 3] as d (d)}
      <line x1={5 + d * 0.6} y1={19 + d * 0.8} x2={25 + d * 0.6} y2={5 + d * 0.8} />
    {/each}
  {/if}
</svg>

<style>
  .chem-preview {
    display: block;
    color: var(--document-text);
  }
  .chem-preview polygon,
  .chem-preview line {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.3;
    stroke-linejoin: round;
  }
  .chem-preview polygon.filled {
    fill: currentColor;
  }
  .chem-preview text {
    fill: currentColor;
    font: 600 14px var(--font-family-document);
  }
</style>
