<script lang="ts">
  import { onDestroy } from "svelte";
  import { Editor } from "@tiptap/core";
  import { StarterKit } from "@tiptap/starter-kit";
  import { workspace, type OpenDocument } from "./workspaceState.svelte";
  import { activeEditorState } from "./activeEditorState.svelte";

  /**
   * Editor de texto enriquecido real (Tiptap/ProseMirror — ver ADR-0003)
   * para el documento activo.
   *
   * Limitación conocida (M04): se crea/destruye una instancia de `Editor`
   * por cada cambio de documento activo, en vez de mantener una instancia
   * viva por documento. El contenido persiste correctamente (se guarda en
   * `OpenDocument.content` al desmontar y se restaura al montar), pero el
   * historial de deshacer/rehacer de ProseMirror se reinicia al cambiar de
   * pestaña y volver. Documentado aquí y en docs/PROJECT_STATUS.md en vez
   * de ocultarlo; resolverlo requiere un pool de editores vivos por
   * documento, que se evalúa cuando el costo de memoria de tenerlos todos
   * vivos importe de verdad (ver skill performance-engineering).
   */
  let element: HTMLDivElement | undefined = $state();
  let currentDocId: string | undefined;

  function saveContentOf(docId: string | undefined, editor: Editor) {
    if (!docId) return;
    const doc = workspace.documents.find((d) => d.id === docId);
    if (doc) doc.content = editor.getHTML();
  }

  function mountEditorFor(doc: OpenDocument) {
    if (activeEditorState.editor) {
      saveContentOf(currentDocId, activeEditorState.editor);
      activeEditorState.editor.destroy();
    }
    if (!element) return;
    currentDocId = doc.id;
    const editor = new Editor({
      element,
      extensions: [StarterKit],
      content: doc.content,
      editorProps: {
        attributes: {
          "aria-label": `Documento: ${doc.title}`,
        },
      },
      onTransaction: ({ editor, transaction }) => {
        // `transaction.docChanged` distingue una edición real de una
        // transacción que solo mueve la selección (onTransaction dispara
        // en ambos casos). Comparar `getHTML()` contra `doc.content`
        // DESPUÉS de haberlo guardado con saveContentOf siempre daba
        // igual — por eso se usa la bandera de la transacción, no una
        // comparación de strings.
        if (transaction.docChanged) doc.dirty = true;
        saveContentOf(currentDocId, editor);
        activeEditorState.bumpVersion();
      },
    });
    activeEditorState.setEditor(editor);
  }

  $effect(() => {
    const doc = workspace.active;
    if (!element) return;
    if (!doc) {
      if (activeEditorState.editor) {
        saveContentOf(currentDocId, activeEditorState.editor);
        activeEditorState.editor.destroy();
        activeEditorState.setEditor(null);
        currentDocId = undefined;
      }
      return;
    }
    if (doc.id !== currentDocId) mountEditorFor(doc);
  });

  onDestroy(() => {
    if (activeEditorState.editor) {
      saveContentOf(currentDocId, activeEditorState.editor);
      activeEditorState.editor.destroy();
      activeEditorState.setEditor(null);
    }
  });
</script>

<div class="document-editor" bind:this={element}></div>

<style>
  .document-editor {
    width: 100%;
    height: 100%;
  }

  /* El contenido editable es la "página" de papel: tipografía de
     documento, independiente de la UI de la app (ver tokens.css). */
  .document-editor :global(.tiptap) {
    min-height: 100%;
    padding: var(--space-6);
    outline: none;
    font-size: 15px;
    line-height: 1.6;
    color: #1a1a1a;
  }
  .document-editor :global(.tiptap p) {
    margin: 0 0 1em 0;
  }
  .document-editor :global(.tiptap h1),
  .document-editor :global(.tiptap h2),
  .document-editor :global(.tiptap h3) {
    margin: 1.2em 0 0.5em 0;
    line-height: 1.3;
  }
</style>
