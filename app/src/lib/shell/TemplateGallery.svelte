<!--
  Plantillas disponibles (D04). Solo las de estado "available" del
  registro (templates.ts); las planeadas no se muestran como opciones.
  La miniatura es un esquema real de la estructura de la plantilla
  (un trazo por título de sección), no una ilustración.
-->
<script lang="ts">
  import { availableTemplates, type DocumentTemplate } from "./templates";
  import UserTemplateGallery from "./UserTemplateGallery.svelte";
  import { commandRegistry } from "../commands/commandRegistry.svelte";
  import { workspace } from "./workspaceState.svelte";
  import { backstage } from "./backstageState.svelte";

  function outline(t: DocumentTemplate): ("h1" | "h2" | "t")[] {
    const tags = [...(t.content ?? "").matchAll(/<(h1|h2|table|ol|ul)\b/g)].map((m) =>
      m[1] === "h1" || m[1] === "h2" ? (m[1] as "h1" | "h2") : ("t" as const),
    );
    return tags.slice(0, 9);
  }

  function create(t: DocumentTemplate) {
    if (t.id === "blank") {
      workspace.newDocument();
      backstage.close();
    } else {
      commandRegistry.get(`doc.newFromTemplate.${t.id}`)?.execute();
    }
  }
</script>

<ul class="templates">
  {#each availableTemplates as t (t.id)}
    <li>
      <button type="button" class="template" onclick={() => create(t)} title={t.description}>
        <span class="thumb" aria-hidden="true">
          {#each outline(t) as line, i (i)}
            <span class="thumb-line {line}"></span>
          {/each}
        </span>
        <span class="template-name">{t.name}</span>
        <span class="template-desc">{t.description}</span>
      </button>
    </li>
  {/each}
</ul>
<UserTemplateGallery />

<style>
  .templates {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: var(--space-4);
  }
  .template {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-2);
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-primary);
    font-family: var(--font-family-ui);
    text-align: left;
    cursor: pointer;
  }
  .template:hover {
    background: var(--state-hover-bg);
    border-color: var(--border-subtle);
  }
  /* Miniatura de página: proporción A4, blanca en ambos temas (es una
     página de documento), borde fino, sin sombra decorativa. */
  .thumb {
    display: flex;
    flex-direction: column;
    gap: 5px;
    width: 100%;
    aspect-ratio: 210 / 297;
    max-height: 168px;
    padding: 14px 14px;
    box-sizing: border-box;
    background: var(--document-page-bg);
    border: 1px solid var(--border-default);
  }
  .thumb-line {
    display: block;
    height: 3px;
    background: var(--document-rule);
  }
  .thumb-line.h1 {
    height: 6px;
    width: 70%;
    background: var(--document-text);
    margin-bottom: 4px;
  }
  .thumb-line.h2 {
    width: 45%;
    background: var(--document-accent);
    margin-top: 3px;
  }
  .thumb-line.t {
    width: 85%;
  }
  .template:hover .thumb {
    border-color: var(--accent-default);
  }
  .template-name {
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-medium);
  }
  .template-desc {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    line-height: 1.3;
  }
</style>
