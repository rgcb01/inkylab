import { invoke } from "@tauri-apps/api/core";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_MARGINS,
  DEFAULT_ORIENTATION,
  isPageSize,
  isMarginsPreset,
  isOrientation,
  type PageSize,
  type MarginsPreset,
  type Orientation,
} from "./pageFormat";
import {
  currentContent,
  validLineNumbering,
  validWatermark,
  type LineNumbering,
  type OpenDocument,
} from "./workspaceState.svelte";
import { normalizeHeaderFooter, type HeaderFooter } from "./headerFooter";
import {
  normalizeStyleOverrides,
  normalizeStyleProfile,
  type DocumentStyleOverrides,
  type StyleProfile,
} from "./documentStyles";
import { m } from "../i18n/index.svelte";

/**
 * Forma compartida del contenido de un archivo `.engnb` (ver
 * docs/FILE_FORMAT.md) — usada tanto para guardar/abrir archivos reales
 * (persistence.ts) como para los borradores de recuperación ante cierre
 * inesperado (crashRecovery.ts), para no duplicar el esquema ni la
 * migración entre los dos.
 */
export type DocumentFilePayload = {
  schemaVersion: number;
  id: string;
  title: string;
  content: string;
  /** Añadidos en el esquema versión 1 (M05). Ausentes en archivos de la
      versión 0 — ver la migración en `migratePayloadFields`. */
  pageSize?: string;
  margins?: string;
  /** Añadido en el esquema 2 (M05: encabezados, pies y numeración).
      Ausente en archivos de los esquemas 0 y 1 → sin encabezado ni pie. */
  headerFooter?: unknown;
  /** Añadido en el esquema 3 (ADR-0008). Ausente → vertical. Las páginas
      conceptuales viajan en `content` como marcas `div[data-page-start]`. */
  orientation?: string;
  /** Esquema 13: perfil de estilos del documento. */
  styleProfile?: string;
  /** Esquema 14: ajustes de los cuatro estilos semánticos. */
  styleOverrides?: unknown;
  /** Esquema 35 (ADR-0048): separación con guion. Ausente → no. */
  hyphenation?: boolean;
  /** Esquema 38 (ADR-0054): títulos numerados. Ausente → no. */
  sectionNumbers?: boolean;
  /** Esquema 37 (ADR-0050): marca de agua. Ausente → ninguna. */
  watermark?: string;
  /** Esquema 37 (ADR-0051): números de renglón. Ausente → ninguno. */
  lineNumbers?: LineNumbering;
};

export async function buildDocumentPayload(doc: OpenDocument): Promise<DocumentFilePayload> {
  return {
    schemaVersion: await invoke<number>("file_schema_version"),
    id: doc.id,
    title: doc.title,
    content: currentContent(doc),
    pageSize: doc.pageSize,
    margins: doc.margins,
    headerFooter: doc.headerFooter,
    orientation: doc.orientation,
    styleProfile: doc.styleProfile,
    styleOverrides: normalizeStyleOverrides(doc.styleOverrides),
    hyphenation: doc.hyphenation,
    ...(doc.sectionNumbers ? { sectionNumbers: true } : {}),
    ...(validWatermark(doc.watermark) ? { watermark: validWatermark(doc.watermark) } : {}),
    ...(doc.lineNumbers !== "none" ? { lineNumbers: doc.lineNumbers } : {}),
  };
}

/**
 * Migración real de esquema (M05, versión 0 -> 1): los archivos de la
 * versión 0 no tienen `pageSize`/`margins` — se rellenan con los valores
 * por defecto en vez de fallar o dejarlos `undefined`.
 */
/**
 * Versión de esquema que este frontend sabe leer y escribir por completo.
 * Debe coincidir con `FILE_SCHEMA_VERSION` del core de Rust (lo comprueba
 * `persistence.spec.ts` en la app nativa vía `file_schema_version`).
 */
export const KNOWN_SCHEMA_VERSION = 50;

export function migratePayloadFields(parsed: DocumentFilePayload): {
  title: string;
  content: string;
  pageSize: PageSize;
  margins: MarginsPreset;
  headerFooter: HeaderFooter;
  orientation: Orientation;
  styleProfile: StyleProfile;
  styleOverrides: DocumentStyleOverrides;
  hyphenation: boolean;
  sectionNumbers: boolean;
  watermark: string;
  lineNumbers: LineNumbering;
  /** El archivo es de un esquema más nuevo que el de esta app: puede
      traer datos que esta versión no conoce y perdería al guardar. */
  newerSchema: boolean;
} {
  // Un JSON válido que no es un documento (p. ej. otro archivo renombrado
  // a .engnb) debe rechazarse con un motivo visible, no abrirse con
  // `title`/`content` indefinidos.
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    typeof parsed.title !== "string" ||
    typeof parsed.content !== "string"
  ) {
    throw new Error("el archivo no tiene el formato de un documento .engnb");
  }
  const pageSize =
    parsed.pageSize && isPageSize(parsed.pageSize) ? parsed.pageSize : DEFAULT_PAGE_SIZE;
  const margins =
    parsed.margins && isMarginsPreset(parsed.margins) ? parsed.margins : DEFAULT_MARGINS;
  return {
    title: parsed.title,
    content: parsed.content,
    pageSize,
    margins,
    headerFooter: normalizeHeaderFooter(parsed.headerFooter),
    styleProfile: normalizeStyleProfile(parsed.styleProfile),
    styleOverrides: normalizeStyleOverrides(parsed.styleOverrides),
    hyphenation: parsed.hyphenation === true,
    sectionNumbers: parsed.sectionNumbers === true,
    watermark: validWatermark(parsed.watermark),
    lineNumbers: validLineNumbering(parsed.lineNumbers),
    orientation:
      parsed.orientation && isOrientation(parsed.orientation)
        ? parsed.orientation
        : DEFAULT_ORIENTATION,
    newerSchema:
      typeof parsed.schemaVersion === "number" && parsed.schemaVersion > KNOWN_SCHEMA_VERSION,
  };
}

/** Aviso para un archivo de un esquema más nuevo: se abre igual, pero
    guardarlo con esta versión podría descartar lo que no conoce. */
export function newerSchemaMessage(name: string): string {
  return m.notice.newerSchema(name);
}
