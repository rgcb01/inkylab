/**
 * Estado real (no simulado) del workspace: qué documentos están abiertos,
 * cuál está activo, y desde M04 también su contenido real (editado con
 * Tiptap — ver ADR-0003). `content` es el HTML serializado por
 * `editor.getHTML()`; no es todavía el modelo de bloques científicos de
 * docs/DOCUMENT_MODEL.md (eso llega con extensiones de Tiptap en M07+),
 * pero sí es edición real: texto enriquecido con historial de deshacer de
 * verdad, no un placeholder.
 */

export type OpenDocument = {
  id: string;
  title: string;
  dirty: boolean;
  content: string;
};

const EMPTY_DOCUMENT_CONTENT = "<p></p>";

let nextUntitledNumber = 1;

function createWorkspaceState() {
  const documents = $state<OpenDocument[]>([]);
  let activeId = $state<string | undefined>(undefined);

  const active = $derived(documents.find((d) => d.id === activeId));

  function newDocument(): OpenDocument {
    const doc: OpenDocument = {
      id: crypto.randomUUID(),
      title: `Sin título ${nextUntitledNumber++}`,
      dirty: false,
      content: EMPTY_DOCUMENT_CONTENT,
    };
    documents.push(doc);
    activeId = doc.id;
    return doc;
  }

  function closeDocument(id: string) {
    const index = documents.findIndex((d) => d.id === id);
    if (index === -1) return;
    documents.splice(index, 1);
    if (activeId === id) {
      activeId = documents[Math.max(0, index - 1)]?.id;
    }
  }

  function setActive(id: string) {
    if (documents.some((d) => d.id === id)) activeId = id;
  }

  function markDirty(id: string, dirty: boolean) {
    const doc = documents.find((d) => d.id === id);
    if (doc) doc.dirty = dirty;
  }

  return {
    get documents() {
      return documents;
    },
    get activeId() {
      return activeId;
    },
    get active() {
      return active;
    },
    newDocument,
    closeDocument,
    setActive,
    markDirty,
  };
}

export const workspace = createWorkspaceState();
