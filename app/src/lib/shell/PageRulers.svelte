<script lang="ts">
  import { PX_PER_MM } from "./pageFormat";

  /**
   * Reglas horizontal/vertical (M05, continuación — docs/DOCUMENT_DESIGN.md
   * §Workspace de documento). Puramente visuales (decorativas para el
   * lector de pantalla, igual que `.page-sheets`): el tamaño y los
   * márgenes reales ya se cambian y se leen en Disposición > Tamaño y
   * Márgenes y en el inspector — la regla es una referencia visual más,
   * nunca la única forma de saber esos valores.
   *
   * **Alcance de esta porción (deliberado)**: reflejan la hoja del CURSOR
   * (`currentPage`, la misma fuente que ya usa la barra de estado para
   * "Página X de N"), no la hoja que el scroll tiene a la vista — más
   * simple y reutiliza un dato ya reactivo, a costa de no actualizarse si
   * el usuario solo hace scroll sin mover el cursor (limitación conocida,
   * documentada en vez de fingir el comportamiento de Word completo).
   * Fijas en la esquina superior izquierda del área de trabajo (`position:
   * sticky` en los dos ejes a la vez). Solo marcas de centímetro
   * numeradas (sin las de milímetro: más simple y legible, como una regla
   * de dibujo técnico); sin arrastre para mover márgenes (pendiente, fuera
   * de esta porción) ni activar/desactivar desde la cinta (no existe
   * pestaña Vista todavía, ver RIBBON_SPEC.md §10 — siempre visibles
   * mientras hay un documento abierto).
   *
   * La escala es la misma `widthPx`/`heightPx`/`marginPx` sin zoom que ya
   * usa `.page-sheet` — el `zoom` de CSS del `.editor-slot` que las
   * contiene ya las escala igual que al resto de la página.
   *
   * **Nunca agrandan el lienzo**: se superponen a la propia hoja (encima
   * de su margen superior/izquierdo, nunca más chicos que `RULER_PX` en
   * ningún preset de margen real) en vez de sumar ancho/alto fuera de
   * ella. Defecto real encontrado y corregido: un primer intento las
   * dibujaba A UN LADO de la hoja (ancho total = RULER_PX + widthPx), lo
   * que agrandaba el scroll horizontal/vertical real del área de trabajo
   * más allá de la hoja — rompía "Ajustar al ancho" (ya no cabía sin
   * desplazamiento) y el escalado de impresión (medía un ancho de
   * documento distinto al real). Al superponerse, el conjunto mide
   * exactamente `widthPx`×`heightPx`, igual que la propia `.page-sheet`.
   */
  type Props = {
    widthPx: number;
    heightPx: number;
    marginPx: number;
    /** Medianil (ADR-0039): margen extra a la izquierda (página impar)
        o a la derecha (par) de la regla horizontal, y cuánto se corre
        la hoja par. */
    gutterStartPx?: number;
    gutterEndPx?: number;
    shiftPx?: number;
  };
  const {
    widthPx,
    heightPx,
    marginPx,
    gutterStartPx = 0,
    gutterEndPx = 0,
    shiftPx = 0,
  }: Props = $props();

  const RULER_PX = 18;

  /** Posiciones (px) de cada centímetro completo dentro de `lengthPx`. */
  const cmTicks = (lengthPx: number) => {
    const cmPx = PX_PER_MM * 10;
    const count = Math.floor(lengthPx / cmPx);
    return Array.from({ length: count + 1 }, (_, i) => i * cmPx);
  };
</script>

<div class="page-rulers" aria-hidden="true" style="--ruler-size: {RULER_PX}px;">
  <div class="page-ruler-corner"></div>
  <div
    class="page-ruler page-ruler-h"
    style="width: {widthPx}px; --margin-px: {marginPx +
      gutterStartPx}px; --margin-end-px: {marginPx +
      gutterEndPx}px; --sheet-size: {widthPx}px; left: {shiftPx}px;"
  >
    {#each cmTicks(widthPx) as px, i (i)}
      <span class="ruler-tick ruler-tick-h" style="left: {px}px;">{i}</span>
    {/each}
  </div>
  <div
    class="page-ruler page-ruler-v"
    style="height: {heightPx}px; --margin-px: {marginPx}px; --sheet-size: {heightPx}px;"
  >
    {#each cmTicks(heightPx) as px, i (i)}
      <span class="ruler-tick ruler-tick-v" style="top: {px}px;">{i}</span>
    {/each}
  </div>
</div>

<style>
  .page-rulers {
    position: sticky;
    top: 0;
    left: 0;
    z-index: 3;
    width: 0;
    height: 0;
    pointer-events: none;
  }
  .page-ruler-corner {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    width: var(--ruler-size);
    height: var(--ruler-size);
    background: var(--surface-ribbon);
    border-right: 1px solid var(--border-default);
    border-bottom: 1px solid var(--border-default);
  }
  .page-ruler {
    position: absolute;
    font-family: var(--font-family-ui);
    font-size: 8px;
    line-height: 1;
    color: var(--text-secondary);
    overflow: hidden;
  }
  /* Zona de margen (fuera del área de texto): un tono distinto, como en
     Word — antes de --margin-px y después de ancho/alto menos
     --margin-px. */
  .page-ruler-h {
    top: 0;
    height: var(--ruler-size);
    border-bottom: 1px solid var(--border-default);
    background-image: linear-gradient(
      to right,
      var(--state-hover-bg) 0 var(--margin-px),
      var(--surface-ribbon) var(--margin-px) calc(var(--sheet-size) - var(--margin-end-px)),
      var(--state-hover-bg) calc(var(--sheet-size) - var(--margin-end-px)) 100%
    );
  }
  .page-ruler-v {
    top: 0;
    left: 0;
    width: var(--ruler-size);
    border-right: 1px solid var(--border-default);
    background-image: linear-gradient(
      to bottom,
      var(--state-hover-bg) 0 var(--margin-px),
      var(--surface-ribbon) var(--margin-px) calc(var(--sheet-size) - var(--margin-px)),
      var(--state-hover-bg) calc(var(--sheet-size) - var(--margin-px)) 100%
    );
  }
  .ruler-tick {
    position: absolute;
  }
  .ruler-tick-h {
    top: 0;
    bottom: 0;
    border-left: 1px solid var(--border-default);
    padding-left: 2px;
  }
  .ruler-tick-v {
    left: 0;
    right: 0;
    border-top: 1px solid var(--border-default);
    padding-left: 2px;
    writing-mode: vertical-lr;
  }
</style>
