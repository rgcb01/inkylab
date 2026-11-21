import { listProjectNotebooks, readProjectManifest, type ProjectNotebook } from "./projectFiles";

/**
 * Proyecto abierto en esta sesión (ADR-0008 §4), primera porción: solo vive
 * en memoria — no hay todavía "último proyecto" que se recuerde entre
 * arranques (como sí pasa con los documentos recientes, ver recentFiles.ts).
 */
export type OpenProject = { folder: string; name: string; notebooks: ProjectNotebook[] };

function createProjectState() {
  let current = $state<OpenProject | undefined>(undefined);

  /** Abre una carpeta de proyecto ya existente (con manifiesto). `false`
      (con un aviso ya mostrado por `readProjectManifest`) si no lo es. */
  async function openFolder(folder: string): Promise<boolean> {
    const manifest = await readProjectManifest(folder);
    if (!manifest) return false;
    const notebooks = await listProjectNotebooks(folder);
    current = { folder, name: manifest.name, notebooks };
    return true;
  }

  /** Vuelve a leer los cuadernos del proyecto abierto (tras crear uno
      nuevo). Sin efecto si no hay proyecto abierto. */
  async function refreshNotebooks() {
    if (!current) return;
    current.notebooks = await listProjectNotebooks(current.folder);
  }

  function close() {
    current = undefined;
  }

  return {
    get current() {
      return current;
    },
    openFolder,
    refreshNotebooks,
    close,
  };
}

export const projectState = createProjectState();
