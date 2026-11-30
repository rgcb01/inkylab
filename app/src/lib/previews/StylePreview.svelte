<script lang="ts">
  import { workspace } from "../shell/workspaceState.svelte";
  import { stylePreviewVariables } from "../shell/documentStyles";

  /** Muestra reducida del estilo semántico del documento activo.
   * No aplica cambios ni crea un editor; sin documento usa el clásico.
   */
  let { name, label }: { name: string; label: string } = $props();
  const appearance = $derived(
    stylePreviewVariables(name, workspace.active?.styleProfile, workspace.active?.styleOverrides),
  );
</script>

<span class="sample {name}" style={appearance} aria-hidden="true">{label}</span>

<style>
  .sample {
    display: block;
    width: 100%;
    min-width: 0;
    font-family: var(--sample-font, var(--font-family-document));
    font-size: var(--sample-size, 11.5px);
    font-weight: var(--sample-weight, 400);
    color: var(--sample-color, var(--document-text));
    text-align: var(--sample-align, left);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.15;
  }
  .blockquote {
    border-left: 2px solid var(--document-rule);
    padding-left: 5px;
  }
</style>
