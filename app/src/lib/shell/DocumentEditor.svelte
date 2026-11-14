<script lang="ts">
  import { workspace } from "./workspaceState.svelte";
  import EditorInstance from "./EditorInstance.svelte";
</script>

<!--
  Un EditorInstance por documento abierto, todos montados a la vez; solo el
  del documento activo se muestra (los demás quedan en display:none, no
  desmontados) — así cada documento conserva su propio historial de
  deshacer/rehacer real de ProseMirror mientras esté abierto, en vez de
  reiniciarse cada vez que se cambia de pestaña (ver docs/DOCUMENT_MODEL.md).
-->
{#each workspace.documents as doc (doc.id)}
  <div class="editor-slot" class:active={doc.id === workspace.activeId}>
    <EditorInstance {doc} />
  </div>
{/each}

<style>
  .editor-slot {
    display: none;
  }
  .editor-slot.active {
    display: block;
    width: min(100%, 720px);
    min-height: 480px;
    background: var(--surface-document-page);
    border: 1px solid var(--border-default);
    box-shadow: 0 1px 4px rgb(0 0 0 / 0.15);
  }

  /* El contenido editable es la "página" de papel: tipografía de
     documento, independiente de la UI de la app (ver tokens.css). */
  .editor-slot :global(.tiptap) {
    min-height: 100%;
    padding: var(--space-6);
    outline: none;
    font-size: 15px;
    line-height: 1.6;
    color: #1a1a1a;
  }
  .editor-slot :global(.tiptap p) {
    margin: 0 0 1em 0;
  }
  .editor-slot :global(.tiptap h1),
  .editor-slot :global(.tiptap h2),
  .editor-slot :global(.tiptap h3) {
    margin: 1.2em 0 0.5em 0;
    line-height: 1.3;
  }
  .editor-slot :global(.tiptap blockquote) {
    margin: 0 0 1em 0;
    padding-left: var(--space-4);
    border-left: 3px solid var(--border-default);
    color: #5c5c60;
  }
  .editor-slot :global(.tiptap ul),
  .editor-slot :global(.tiptap ol) {
    margin: 0 0 1em 0;
    padding-left: 1.4em;
  }
</style>
