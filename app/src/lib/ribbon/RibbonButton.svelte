<script lang="ts">
  import type { Snippet } from "svelte";
  import { ribbonTooltip } from "./ribbonTooltip";

  /**
   * Botón de la cinta, grande (icono de 32 px sobre su nombre) o chico
   * (icono de 20 px, nombre en el tooltip y el nombre accesible). Con
   * `pressed` es un alternador (`aria-pressed`): RibbonToggle lo usa.
   */
  let {
    label,
    shortcut,
    description,
    size = "small",
    disabled = false,
    disabledReason,
    pressed,
    onclick,
    icon,
    keytip,
  }: {
    label: string;
    shortcut?: string;
    description?: string;
    size?: "large" | "small";
    disabled?: boolean;
    disabledReason?: string;
    pressed?: boolean;
    onclick?: () => void;
    icon: Snippet;
    /** Tecla de acceso (Alt + pestaña + esta tecla); ver keytips.ts. */
    keytip?: string;
  } = $props();

  const title = $derived(ribbonTooltip({ label, shortcut, description, disabled, disabledReason }));
</script>

<button
  type="button"
  class="ribbon-button ribbon-button-{size}"
  {disabled}
  {title}
  aria-label={label}
  aria-pressed={pressed}
  data-keytip={keytip}
  {onclick}
>
  <span class="ribbon-button-icon">{@render icon()}</span>
  {#if size === "large"}
    <span class="ribbon-button-label">{label}</span>
  {/if}
</button>

<style>
  .ribbon-button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    cursor: pointer;
    font-size: var(--font-size-sm);
    font-family: var(--font-family-ui);
  }
  /* Estados (docs/INTERACTION_SPEC.md §Estados): papel teñido de petróleo
     y borde de tinta suave al pasar; más tinta al pulsar; seleccionado
     con fondo de selección y borde de acento (forma, no solo color). */
  .ribbon-button:hover:not(:disabled) {
    background: var(--accent-subtle-bg);
    border-color: var(--border-default);
  }
  .ribbon-button:active:not(:disabled) {
    background: var(--state-pressed-bg);
    border-color: var(--border-strong);
  }
  .ribbon-button[aria-pressed="true"] {
    background: var(--state-selected-bg);
    border-color: var(--accent-default);
    color: var(--state-selected-text);
  }
  .ribbon-button:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }

  /* Icono solo (sin texto): convención de Word/Excel para comandos de un
     solo paso con icono reconocible (deshacer, negrita, viñetas...) — el
     nombre completo sigue siendo accesible vía aria-label/title. */
  .ribbon-button-small {
    width: var(--control-height-md);
    height: var(--control-height-md);
    padding: 0;
  }
  .ribbon-button-small .ribbon-button-icon {
    display: flex;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }

  /* Grande: icono de 32 px arriba, nombre de 12 px en hasta dos líneas. */
  .ribbon-button-large {
    flex-direction: column;
    justify-content: flex-start;
    min-width: 56px;
    max-width: 76px;
    height: 100%;
    padding: var(--space-2) var(--space-2) var(--space-1);
    text-align: center;
  }
  .ribbon-button-large .ribbon-button-icon {
    display: flex;
    width: var(--icon-size-ribbon);
    height: var(--icon-size-ribbon);
  }
  .ribbon-button-large .ribbon-button-label {
    font-size: var(--font-size-sm);
    line-height: var(--line-height-tight);
    white-space: normal;
  }
</style>
