<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    label,
    shortcut,
    size = "small",
    disabled = false,
    disabledReason,
    onclick,
    icon,
    keytip,
  }: {
    label: string;
    shortcut?: string;
    size?: "large" | "small";
    disabled?: boolean;
    disabledReason?: string;
    onclick?: () => void;
    icon: Snippet;
    /** Tecla de acceso (Alt + pestaña + esta tecla); ver keytips.ts. */
    keytip?: string;
  } = $props();

  const title = $derived(
    disabled && disabledReason ? disabledReason : shortcut ? `${label} (${shortcut})` : label,
  );
</script>

<button
  type="button"
  class="ribbon-button ribbon-button-{size}"
  {disabled}
  {title}
  aria-label={label}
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
  .ribbon-button:hover:not(:disabled) {
    background: var(--state-hover-bg);
    border-color: var(--border-subtle);
  }
  .ribbon-button:active:not(:disabled) {
    background: var(--state-pressed-bg);
  }
  .ribbon-button:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }

  /* Icono solo (sin texto): convención de Word/Excel para comandos de un
     solo paso con icono reconocible (deshacer, negrita, viñetas...) — el
     nombre completo sigue siendo accesible vía aria-label/title. Mostrar
     el texto aquí además del icono es lo que hacía que cada grupo "full"
     ocupara 3-4x más ancho del necesario y colapsara en el menú incluso
     con la ventana en un tamaño normal de escritorio (ver skill
     professional-desktop-ui: "alta densidad", nunca texto decorativo). */
  .ribbon-button-small {
    width: var(--control-height-md);
    height: var(--control-height-md);
    padding: 0;
  }
  .ribbon-button-small .ribbon-button-icon {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }

  .ribbon-button-large {
    flex-direction: column;
    justify-content: center;
    width: 64px;
    height: 100%;
    padding: var(--space-1);
    text-align: center;
  }
  .ribbon-button-large .ribbon-button-icon {
    width: var(--icon-size-ribbon);
    height: var(--icon-size-ribbon);
  }
  .ribbon-button-large .ribbon-button-label {
    font-size: var(--font-size-xs);
    line-height: var(--line-height-tight);
    white-space: normal;
  }
</style>
