/**
 * Estado real (no simulado) del workspace de M03: qué documentos están
 * abiertos y cuál está activo. Deliberadamente NO modela contenido de
 * documento — el modelo de documento real es M04 (docs/DOCUMENT_MODEL.md).
 * Aquí un "documento abierto" es solo identidad + título + si tiene
 * cambios sin guardar, que es exactamente lo que pestañas/navegación/
 * barra de estado necesitan mostrar en esta etapa.
 */

export type OpenDocument = {
  id: string;
  title: string;
  dirty: boolean;
};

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
