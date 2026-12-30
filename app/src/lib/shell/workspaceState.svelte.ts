/**
 * Estado real (no simulado) del workspace: qué documentos están abiertos,
 * cuál está activo, y desde M04 también su contenido real (editado con
 * Tiptap — ver ADR-0003). `content` es el HTML serializado por
 * `editor.getHTML()`; no es todavía el modelo de bloques científicos de
 * docs/DOCUMENT_MODEL.md (eso llega con extensiones de Tiptap en M07+),
 * pero sí es edición real: texto enriquecido con historial de deshacer de
 * verdad, no un placeholder.
 */

import { emptyHeaderFooter, type HeaderFooter } from "./headerFooter";
import {
  DEFAULT_STYLE_PROFILE,
  normalizeStyleOverrides,
  type DocumentStyleOverrides,
  type StyleProfile,
} from "./documentStyles";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_MARGINS,
  DEFAULT_ORIENTATION,
  type PageSize,
  type MarginsPreset,
  type Orientation,
} from "./pageFormat";
import type { SheetBox } from "./pagination";
import { m } from "../i18n/index.svelte";

/** Números de renglón (ADR-0051): ninguno, desde 1 en cada hoja o
    seguidos en todo el documento. */
export type LineNumbering = "none" | "page" | "continuous";
export const MAX_WATERMARK_LENGTH = 40;
export function validWatermark(value: unknown): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, MAX_WATERMARK_LENGTH)
    : "";
}
export function validLineNumbering(value: unknown): LineNumbering {
  return value === "page" || value === "continuous" ? value : "none";
}

/**
 * Contenido al día de cada documento con editor (ADR-0087). Serializar el
 * libro entero a HTML con cada tecla costaba casi un segundo en un libro
 * de 300 páginas; ahora se serializa al leerlo (guardar, borrador de
 * recuperación, plantilla). Sin editor (todavía no montado), `content`.
 */
// No reactivo a propósito: se lee al guardar, nadie lo observa.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const contentReaders = new Map<string, () => string>();

export function registerContentReader(id: string, read: () => string): () => void {
  contentReaders.set(id, read);
  return () => {
    if (contentReaders.get(id) === read) contentReaders.delete(id);
  };
}

/** El HTML del documento tal como está ahora. */
export function currentContent(doc: OpenDocument): string {
  const read = contentReaders.get(doc.id);
  if (!read) return doc.content;
  const html = read();
  doc.content = html;
  return html;
}

export type OpenDocument = {
  id: string;
  title: string;
  dirty: boolean;
  content: string;
  /** Ruta real en disco si el documento ya se guardó/abrió alguna vez
      (ver persistence.ts, M06). `undefined` para un documento nuevo que
      nunca se guardó — "Guardar" debe comportarse como "Guardar como". */
  filePath?: string;
  /** Formato de página real (M05): tamaño físico y margen, ver
      pageFormat.ts. Documentos nuevos usan los valores por defecto; los
      abiertos desde disco usan los del archivo (o el default si el
      archivo es de un esquema anterior sin estos campos). */
  pageSize: PageSize;
  margins: MarginsPreset;
  /** Orientación del papel del documento (esquema 3, ADR-0008). */
  orientation: Orientation;
  /** Encabezado, pie y numeración (M05, headerFooter.ts). Se guarda en el
      archivo (esquema 2). */
  headerFooter: HeaderFooter;
  styleProfile: StyleProfile;
  styleOverrides: DocumentStyleOverrides;
  /** Separación de palabras con guion al final del renglón (ADR-0048,
      esquema 35). */
  hyphenation: boolean;
  /** Títulos numerados: 3.1, 3.1.2 (ADR-0054, esquema 38). */
  sectionNumbers: boolean;
  /** Marca de agua en cada hoja (ADR-0050, esquema 37). "" → ninguna. */
  watermark: string;
  /** Números de renglón en el margen (ADR-0051, esquema 37). */
  lineNumbers: LineNumbering;
  /** Contador monótono de cambios reales (ver `markChanged`). Un guardado
      captura la revisión al empezar y solo marca el documento como limpio
      si sigue siendo la misma al terminar — si el usuario editó mientras
      se escribía el archivo, el documento sigue sucio y el próximo
      guardado/autoguardado incluye esos cambios (antes se perdía la marca
      de "sin guardar" en esa carrera). */
  revision: number;
  /** Reabierto desde un borrador de recuperación en este arranque (ver
      crashRecovery.ts) y todavía sin guardar a mano. La vista
      "Recuperación" (D04) lista estos documentos; se apaga al guardarlo. */
  recovered?: boolean;
  /** M05 — zoom de vista en % (por pestaña, solo en memoria: NO se
      serializa, ver documentPayload.ts). `undefined` = 100 %. */
  zoom?: number;
  /** M05 — "Ajustar al ancho" activo: el zoom se recalcula con el ancho
      del área de trabajo; cualquier zoom manual lo apaga. */
  fitWidth?: boolean;
  /** M05 — paginación de vista (pagination.ts): páginas y página del
      cursor. Solo en memoria, no se serializa. */
  pageCount?: number;
  currentPage?: number;
  /** Hojas colocadas por la paginación (tamaño y posición de cada una) y
      ancho del lienzo (la hoja más ancha). Solo en memoria. */
  sheets?: SheetBox[];
  layoutWidthPx?: number;
};

const EMPTY_DOCUMENT_CONTENT = "<p></p>";

let nextUntitledNumber = 1;

/** D05 — documentos creados o abiertos por una acción del usuario: su
    editor toma el foco al montarse (como Word: el cursor queda en la
    página). Los recuperados al arrancar no lo piden, para no robar el
    foco con cada borrador. No reactivo a propósito. */
let pendingFocus: string[] = [];
export function consumeFocusRequest(id: string): boolean {
  const had = pendingFocus.includes(id);
  pendingFocus = pendingFocus.filter((p) => p !== id);
  return had;
}

function createWorkspaceState() {
  const documents = $state<OpenDocument[]>([]);
  let activeId = $state<string | undefined>(undefined);

  const active = $derived(documents.find((d) => d.id === activeId));

  /** `content` opcional: contenido inicial de una plantilla real (ver
      templates.ts). Sin él, documento en blanco. */
  function newDocument(
    options: {
      content?: string;
      headerFooter?: HeaderFooter;
      styleProfile?: StyleProfile;
      styleOverrides?: DocumentStyleOverrides;
      hyphenation?: boolean;
      sectionNumbers?: boolean;
      watermark?: string;
      lineNumbers?: LineNumbering;
      pageSize?: PageSize;
      margins?: MarginsPreset;
      orientation?: Orientation;
    } = {},
  ): OpenDocument {
    const doc: OpenDocument = {
      id: crypto.randomUUID(),
      title: m.common.untitled(nextUntitledNumber++),
      dirty: false,
      content: options.content ?? EMPTY_DOCUMENT_CONTENT,
      pageSize: options.pageSize ?? DEFAULT_PAGE_SIZE,
      margins: options.margins ?? DEFAULT_MARGINS,
      orientation: options.orientation ?? DEFAULT_ORIENTATION,
      headerFooter: options.headerFooter ?? emptyHeaderFooter(),
      styleProfile: options.styleProfile ?? DEFAULT_STYLE_PROFILE,
      styleOverrides: normalizeStyleOverrides(options.styleOverrides),
      hyphenation: options.hyphenation === true,
      sectionNumbers: options.sectionNumbers === true,
      watermark: validWatermark(options.watermark),
      lineNumbers: validLineNumbering(options.lineNumbers),
      revision: 0,
    };
    documents.push(doc);
    activeId = doc.id;
    pendingFocus.push(doc.id);
    return doc;
  }

  function openFromFile(data: {
    title: string;
    content: string;
    filePath: string;
    pageSize: PageSize;
    margins: MarginsPreset;
    orientation: Orientation;
    headerFooter: HeaderFooter;
    styleProfile?: StyleProfile;
    styleOverrides?: DocumentStyleOverrides;
    hyphenation?: boolean;
    sectionNumbers?: boolean;
    watermark?: string;
    lineNumbers?: LineNumbering;
  }): OpenDocument {
    const existing = documents.find((d) => d.filePath === data.filePath);
    if (existing) {
      activeId = existing.id;
      return existing;
    }
    const doc: OpenDocument = {
      id: crypto.randomUUID(),
      title: data.title,
      dirty: false,
      content: data.content,
      filePath: data.filePath,
      pageSize: data.pageSize,
      margins: data.margins,
      orientation: data.orientation,
      headerFooter: data.headerFooter,
      styleProfile: data.styleProfile ?? DEFAULT_STYLE_PROFILE,
      styleOverrides: normalizeStyleOverrides(data.styleOverrides),
      hyphenation: data.hyphenation === true,
      sectionNumbers: data.sectionNumbers === true,
      watermark: validWatermark(data.watermark),
      lineNumbers: validLineNumbering(data.lineNumbers),
      revision: 0,
    };
    documents.push(doc);
    activeId = doc.id;
    pendingFocus.push(doc.id);
    return doc;
  }

  /**
   * Restaura un documento desde un borrador de recuperación (ver
   * crashRecovery.ts) tras un cierre inesperado — o un cierre normal que
   * dejó un documento sin guardar a mano, el caso es el mismo. A propósito
   * nunca tiene `filePath` (nunca se guardó a mano) y queda `dirty: true`
   * (el borrador, por definición, es el único lugar donde vive este
   * contenido todavía). Reutiliza el `id` original del borrador para que,
   * si se recupera de nuevo sin guardar antes, el autoguardado sobrescriba
   * el mismo archivo de recuperación en vez de crear uno nuevo.
   */
  function restoreRecoveredDocument(data: {
    id: string;
    title: string;
    content: string;
    pageSize: PageSize;
    margins: MarginsPreset;
    orientation: Orientation;
    headerFooter: HeaderFooter;
    styleProfile?: StyleProfile;
    styleOverrides?: DocumentStyleOverrides;
    hyphenation?: boolean;
    sectionNumbers?: boolean;
    watermark?: string;
    lineNumbers?: LineNumbering;
  }): OpenDocument {
    const doc: OpenDocument = {
      id: data.id,
      title: data.title,
      dirty: true,
      content: data.content,
      pageSize: data.pageSize,
      margins: data.margins,
      orientation: data.orientation,
      headerFooter: data.headerFooter,
      styleProfile: data.styleProfile ?? DEFAULT_STYLE_PROFILE,
      styleOverrides: normalizeStyleOverrides(data.styleOverrides),
      hyphenation: data.hyphenation === true,
      sectionNumbers: data.sectionNumbers === true,
      watermark: validWatermark(data.watermark),
      lineNumbers: validLineNumbering(data.lineNumbers),
      revision: 0,
      recovered: true,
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

  /** Registra un cambio real del documento (contenido o formato de
      página): lo marca sucio y avanza su revisión. */
  function markChanged(doc: OpenDocument) {
    doc.dirty = true;
    doc.revision++;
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
    openFromFile,
    restoreRecoveredDocument,
    closeDocument,
    setActive,
    markDirty,
    markChanged,
  };
}

export const workspace = createWorkspaceState();
