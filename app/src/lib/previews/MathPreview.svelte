<script lang="ts">
  /**
   * Muestra estática de una estructura matemática para la cinta (sistema
   * B de docs/SCIENTIFIC_VISUAL_LANGUAGE.md): notación real compuesta con
   * HTML/CSS en la tipografía del documento (STIX Two Text), con los
   * huecos editables dibujados como cuadros punteados — no un icono y no
   * una instancia de MathLive (decenas de editores solo para la cinta
   * costarían memoria y arranque).
   */
  let { name }: { name: string } = $props();
</script>

{#snippet ph()}<span class="ph"></span>{/snippet}
{#snippet frac(op: string, top: string, bottom: string)}
  <span class="frac"
    ><span class="num">{op}<i>{top}</i></span><span class="den">{op}<i>{bottom}</i></span></span
  >
{/snippet}

<span class="math" aria-hidden="true">
  {#if name === "frac"}
    <span class="frac"
      ><span class="num">{@render ph()}</span><span class="den">{@render ph()}</span></span
    >
  {:else if name === "sup"}
    {@render ph()}<sup>{@render ph()}</sup>
  {:else if name === "sub"}
    {@render ph()}<sub>{@render ph()}</sub>
  {:else if name === "sqrt"}
    <span class="radical">√</span><span class="radicand">{@render ph()}</span>
  {:else if name === "root"}
    <sup class="index">{@render ph()}</sup><span class="radical">√</span><span class="radicand"
      >{@render ph()}</span
    >
  {:else if name === "paren"}
    <span class="fence">(</span>{@render ph()}<span class="fence">)</span>
  {:else if name === "abs"}
    <span class="fence">|</span>{@render ph()}<span class="fence">|</span>
  {:else if name === "cases"}
    <span class="fence tall">{"{"}</span><span class="grid two">
      {@render ph()}{@render ph()}{@render ph()}{@render ph()}
    </span>
  {:else if name === "deriv"}
    {@render frac("d", "y", "x")}
  {:else if name === "partial"}
    {@render frac("∂", "f", "x")}
  {:else if name === "int"}
    <span class="big">∫</span><i>f</i>&#8202;d<i>x</i>
  {:else if name === "defint"}
    <span class="big">∫</span><span class="limits"><sup><i>b</i></sup><sub><i>a</i></sub></span
    >{@render ph()}
  {:else if name === "iint"}
    <span class="big">∬</span><sub class="low"><i>D</i></sub>{@render ph()}
  {:else if name === "oint"}
    <span class="big">∮</span><sub class="low"><i>C</i></sub>{@render ph()}
  {:else if name === "lim"}
    <span class="op-limits"><span>lim</span><span class="under"><i>x</i>→0</span></span>
  {:else if name === "sum"}
    <span class="op-limits"
      ><span class="over"><i>n</i></span><span class="big">∑</span><span class="under"
        ><i>i</i>=1</span
      ></span
    >
  {:else if name === "prod"}
    <span class="op-limits"
      ><span class="over"><i>n</i></span><span class="big">∏</span><span class="under"
        ><i>i</i>=1</span
      ></span
    >
  {:else if name === "greek"}
    <i>α</i><i>β</i><i>θ</i>
  {:else if name === "ops"}
    ±≤∞
  {:else if name === "vec"}
    <span class="accent"><span class="arrow">→</span><i>v</i></span>
  {:else if name === "matrix"}
    <span class="fence tall">(</span><span class="grid two">
      {@render ph()}{@render ph()}{@render ph()}{@render ph()}
    </span><span class="fence tall">)</span>
  {:else if name === "det"}
    <span class="fence tall bar">|</span><span class="grid two">
      {@render ph()}{@render ph()}{@render ph()}{@render ph()}
    </span><span class="fence tall bar">|</span>
  {:else if name === "colvec"}
    <span class="fence tall">(</span><span class="grid one">
      {@render ph()}{@render ph()}{@render ph()}
    </span><span class="fence tall">)</span>
  {/if}
</span>

<style>
  /* Tipografía del documento, no de la interfaz: es una muestra de lo que
     se va a escribir. Color de tinta del documento (la muestra va sobre
     papel blanco en ambos temas). */
  .math {
    display: inline-flex;
    align-items: center;
    font-family: var(--font-family-document);
    font-size: 15px;
    line-height: 1;
    /* Sobre papel (galerías): tinta del documento. Fuera del papel (icono
       de un desplegable) el contenedor fija --preview-ink al color de la
       interfaz, para que se lea en ambos temas. */
    color: var(--preview-ink, var(--document-text));
    white-space: nowrap;
  }
  i {
    font-style: italic;
  }
  /* Hueco editable: el mismo cuadro punteado que usan los editores de
     ecuaciones para un argumento por rellenar. */
  .ph {
    display: inline-block;
    width: 8px;
    height: 10px;
    border: 1px dashed var(--document-text-secondary);
    vertical-align: middle;
  }
  .frac {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    font-size: 13px;
  }
  .frac .num {
    padding: 0 2px 1px;
    border-bottom: 1px solid currentColor;
  }
  .frac .den {
    padding: 1px 2px 0;
  }
  sup,
  sub {
    font-size: 0.65em;
    line-height: 0;
  }
  sup {
    vertical-align: 0.7em;
  }
  sub {
    vertical-align: -0.35em;
  }
  sup .ph,
  sub .ph,
  .index .ph {
    width: 5px;
    height: 7px;
  }
  .index {
    margin-right: -4px;
    vertical-align: 0.8em;
  }
  .radical {
    font-size: 17px;
  }
  .radicand {
    border-top: 1px solid currentColor;
    padding: 1px 1px 0;
    margin-top: 1px;
  }
  .fence {
    font-size: 16px;
    padding: 0 1px;
  }
  .fence.tall {
    font-size: 26px;
    font-weight: 300;
    transform: scaleX(0.7);
  }
  .fence.bar {
    font-size: 24px;
  }
  .grid {
    display: inline-grid;
    gap: 3px 5px;
    padding: 0 1px;
  }
  .grid.two {
    grid-template-columns: auto auto;
  }
  .grid.one {
    grid-template-columns: auto;
    gap: 2px;
  }
  .grid.one .ph {
    width: 6px;
    height: 6px;
  }
  .big {
    font-size: 20px;
    margin-right: 1px;
  }
  .limits {
    display: inline-flex;
    flex-direction: column;
    font-size: 9px;
    line-height: 1.1;
    margin-right: 2px;
  }
  .limits sup,
  .limits sub {
    font-size: 9px;
    vertical-align: baseline;
    line-height: 1.1;
  }
  .low {
    margin-right: 2px;
  }
  .op-limits {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    line-height: 1;
  }
  .op-limits .big {
    margin: 0;
    font-size: 17px;
  }
  .op-limits .over,
  .op-limits .under {
    font-size: 8px;
  }
  .accent {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    line-height: 0.6;
  }
  .accent .arrow {
    font-size: 11px;
  }
</style>
