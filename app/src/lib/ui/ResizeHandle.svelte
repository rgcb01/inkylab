<script lang="ts">
  // Requiere un contenedor padre con `display: flex; align-items: stretch`
  // (vertical) o `align-items: stretch` en una columna (horizontal): el
  // propio handle no define alto/ancho propio más allá del grosor de 5px,
  // y colapsa a 0 si el padre no le da tamaño en el eje cruzado. Ver el
  // bug real encontrado y corregido en la galería (M02B, `.ribbon-demo-row`).
  let {
    size = $bindable(240),
    min = 120,
    max = 480,
    orientation = "vertical",
    label,
    reverse = false,
  }: {
    size?: number;
    min?: number;
    max?: number;
    orientation?: "vertical" | "horizontal";
    /** Nombre accesible (p. ej. "Ancho del inspector"): sin él, el lector
        de pantalla anunciaba un separador sin nombre. */
    label: string;
    /** El panel está DESPUÉS del asa (a la derecha o abajo): arrastrar o
        pulsar hacia el panel lo achica. Sin esto, el asa del inspector
        iba al revés (arrastrar a la izquierda lo estrechaba). */
    reverse?: boolean;
  } = $props();

  const sign = $derived(reverse ? -1 : 1);

  let dragging = false;
  let startPos = 0;
  let startSize = 0;

  function onPointerDown(e: PointerEvent) {
    dragging = true;
    startPos = orientation === "vertical" ? e.clientX : e.clientY;
    startSize = size;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent) {
    if (!dragging) return;
    const pos = orientation === "vertical" ? e.clientX : e.clientY;
    const delta = (pos - startPos) * sign;
    size = Math.min(max, Math.max(min, startSize + delta));
  }

  function onPointerUp() {
    dragging = false;
  }

  function onKeydown(e: KeyboardEvent) {
    const step = e.shiftKey ? 20 : 4;
    const increaseKey = orientation === "vertical" ? "ArrowRight" : "ArrowDown";
    const decreaseKey = orientation === "vertical" ? "ArrowLeft" : "ArrowUp";
    // Las flechas mueven el asa (y con ella el borde del panel).
    const towardKey = (e.key === increaseKey ? 1 : e.key === decreaseKey ? -1 : 0) * sign;
    if (towardKey > 0) {
      size = Math.min(max, size + step);
      e.preventDefault();
    } else if (towardKey < 0) {
      size = Math.max(min, size - step);
      e.preventDefault();
    }
  }
</script>

<!--
  svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions
  -- role="separator" aquí es el patrón WAI-ARIA de "separator as a splitter":
  cuando un separador es redimensionable se vuelve focusable y expone
  aria-valuenow/min/max, exactamente como se implementa abajo.
-->
<div
  class="resize-handle resize-handle-{orientation}"
  role="separator"
  aria-orientation={orientation === "vertical" ? "vertical" : "horizontal"}
  aria-valuenow={size}
  aria-valuemin={min}
  aria-valuemax={max}
  aria-valuetext={`${Math.round(size)} px`}
  aria-label={label}
  tabindex="0"
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={onPointerUp}
  onkeydown={onKeydown}
></div>

<style>
  .resize-handle {
    background: transparent;
    cursor: col-resize;
    flex-shrink: 0;
    position: relative;
  }
  .resize-handle-vertical {
    width: 5px;
  }
  .resize-handle-horizontal {
    height: 5px;
    cursor: row-resize;
  }
  .resize-handle:hover,
  .resize-handle:focus-visible {
    background: var(--accent-default);
  }
</style>
