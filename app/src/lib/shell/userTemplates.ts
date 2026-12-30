import {
  KNOWN_SCHEMA_VERSION,
  migratePayloadFields,
  type DocumentFilePayload,
} from "./documentPayload";
import { normalizeHeaderFooter } from "./headerFooter";
import { normalizeStyleOverrides } from "./documentStyles";
import { currentContent, workspace, type OpenDocument } from "./workspaceState.svelte";

export type UserTemplate = {
  id: string;
  name: string;
  createdAt: number;
  document: DocumentFilePayload;
};

const DATABASE = "scientific-ink-templates";
const STORE = "templates";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Esperar el commit de la transacción, no solo el éxito del request.
 * No se guarda una ruta ni se reutiliza la identidad del documento.
 */
async function access<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? request.error ?? new Error("template-storage"));
    });
  } finally {
    db.close();
  }
}

export async function saveUserTemplate(
  doc: OpenDocument,
  name: string,
  includeContent = false,
): Promise<void> {
  const title = name.trim();
  if (!title || title.length > 100) throw new Error("template-name");
  const id = crypto.randomUUID();
  const template: UserTemplate = {
    id,
    name: title,
    createdAt: Date.now(),
    document: {
      schemaVersion: KNOWN_SCHEMA_VERSION,
      id,
      title,
      content: includeContent ? currentContent(doc) : "<p></p>",
      pageSize: doc.pageSize,
      margins: doc.margins,
      orientation: doc.orientation,
      headerFooter: normalizeHeaderFooter(doc.headerFooter),
      styleProfile: doc.styleProfile,
      styleOverrides: normalizeStyleOverrides(doc.styleOverrides),
      hyphenation: doc.hyphenation,
      sectionNumbers: doc.sectionNumbers,
      watermark: doc.watermark,
      lineNumbers: doc.lineNumbers,
    },
  };
  await access("readwrite", (store) => store.add(template));
}

export async function listUserTemplates(): Promise<UserTemplate[]> {
  const records = await access("readonly", (store) => store.getAll());
  return (records as UserTemplate[]).sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteUserTemplate(id: string): Promise<void> {
  await access("readwrite", (store) => store.delete(id));
}

export function createFromUserTemplate(template: UserTemplate): OpenDocument {
  const fields = migratePayloadFields(template.document);
  if (fields.newerSchema) throw new Error("template-newer-schema");
  return workspace.newDocument({
    content: fields.content,
    pageSize: fields.pageSize,
    margins: fields.margins,
    orientation: fields.orientation,
    headerFooter: fields.headerFooter,
    styleProfile: fields.styleProfile,
    styleOverrides: fields.styleOverrides,
    hyphenation: fields.hyphenation,
    sectionNumbers: fields.sectionNumbers,
    watermark: fields.watermark,
    lineNumbers: fields.lineNumbers,
  });
}
