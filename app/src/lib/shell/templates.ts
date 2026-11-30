import { m } from "../i18n/index.svelte";
import { DEFAULT_STYLE_PROFILE, type StyleProfile } from "./documentStyles";
/**
 * Registro de plantillas de documento (D04) — contrato en
 * docs/DOCUMENT_DESIGN.md §Plantillas.
 *
 * Una plantilla "available" es REAL: crea un documento con contenido
 * inicial (estructura de secciones) usando el mismo modelo de documento que
 * cualquier otro (HTML de Tiptap, ver workspaceState.svelte.ts). Las
 * "planned" existen solo en este registro para fijar el contrato y NO se
 * muestran en la interfaz como disponibles: requieren capacidades que aún
 * no existen (dos columnas, numeración de ecuaciones, bibliografía,
 * portada institucional) y validación contra la guía oficial antes de
 * afirmar compatibilidad con IEEE o con una universidad.
 *
 * Ninguna plantilla declara cumplir un formato de publicación.
 */

export type TemplateStatus = "available" | "planned";

export type DocumentTemplate = {
  id: string;
  name: string;
  /** Una línea: qué estructura trae, sin promesas de formato. */
  description: string;
  status: TemplateStatus;
  styleProfile: StyleProfile;
  /** Contenido inicial (solo para "available"). */
  content?: string;
  /** Para "planned": qué falta para habilitarla. */
  requires?: string;
};

/** Clave de cada plantilla en el diccionario (`m.templates`). */
const KEYS = {
  blank: "blank",
  "engineering-notebook": "notebook",
  "lab-report": "lab",
  "technical-report": "report",
  "ieee-article": "ieee",
  "university-thesis": "thesis",
} as const;

/**
 * Nombre, descripción, contenido inicial y requisitos salen del idioma de la
 * interfaz al leerlos (ADR-0009): una plantilla nueva se crea en el idioma
 * actual. El contenido de un documento ya creado no cambia de idioma.
 */
function template(id: keyof typeof KEYS, status: TemplateStatus): DocumentTemplate {
  const t = () =>
    m.templates[KEYS[id]] as {
      name: string;
      description: string;
      content?: string;
      requires?: string;
    };
  return {
    id,
    status,
    styleProfile:
      id === "lab-report"
        ? "technical"
        : id === "technical-report"
          ? "editorial"
          : DEFAULT_STYLE_PROFILE,
    get name() {
      return t().name;
    },
    get description() {
      return t().description;
    },
    get content() {
      return id === "blank" ? "<p></p>" : t().content;
    },
    get requires() {
      return t().requires;
    },
  };
}

export const documentTemplates: DocumentTemplate[] = [
  template("blank", "available"),
  template("engineering-notebook", "available"),
  template("lab-report", "available"),
  template("technical-report", "available"),
  template("ieee-article", "planned"),
  template("university-thesis", "planned"),
];

export const availableTemplates = documentTemplates.filter((t) => t.status === "available");
