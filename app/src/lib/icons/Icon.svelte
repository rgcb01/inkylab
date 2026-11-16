<!--
  Icono de interfaz. Único componente que renderiza iconos — ver
  registry.ts y docs/DESIGN_SYSTEM.md §Iconografía.

  Tamaños estándar: 16 (controles compactos), 20 (comandos normales),
  24 (herramientas de panel), 32 (comandos grandes del ribbon).
  Peso por defecto: "light" a partir de 24 px, "regular" por debajo
  (Thin/Light pierden legibilidad a tamaños chicos). "fill" solo cuando el
  estado lo exige — lo decide quien llama.

  Accesibilidad: Phosphor pone `role="img"` sin nombre accesible en el
  <svg>; un icono decorativo así es una infracción de axe (svg-img-alt) y
  un lector de pantalla anunciaría "imagen" sin más. Por defecto aquí el
  icono es decorativo (`aria-hidden`, sin rol): el nombre lo da el control
  que lo contiene. Solo con `label` se expone como imagen con nombre.
-->
<script lang="ts">
  import type { IconWeight } from "phosphor-svelte";
  import { iconRegistry, mirroredIcons, type IconName } from "./registry";

  let {
    name,
    size = 16,
    weight,
    label,
  }: {
    name: IconName;
    size?: 12 | 14 | 16 | 20 | 24 | 32;
    weight?: IconWeight;
    label?: string;
  } = $props();

  const Component = $derived(iconRegistry[name]);
  const effectiveWeight = $derived(weight ?? (size >= 24 ? "light" : "regular"));
</script>

{#if label}
  <Component
    {size}
    weight={effectiveWeight}
    mirrored={mirroredIcons.has(name)}
    aria-label={label}
    class="app-icon"
  />
{:else}
  <Component
    {size}
    weight={effectiveWeight}
    mirrored={mirroredIcons.has(name)}
    role="presentation"
    aria-hidden="true"
    focusable="false"
    class="app-icon"
  />
{/if}

<style>
  :global(.app-icon) {
    flex-shrink: 0;
    display: block;
  }
</style>
