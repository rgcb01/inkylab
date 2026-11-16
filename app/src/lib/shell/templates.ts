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
  /** Contenido inicial (solo para "available"). */
  content?: string;
  /** Para "planned": qué falta para habilitarla. */
  requires?: string;
};

const hint = (text: string) => `<p><em>${text}</em></p>`;

export const documentTemplates: DocumentTemplate[] = [
  {
    id: "blank",
    name: "Documento en blanco",
    description: "Página vacía con el formato por defecto (A4, márgenes normales).",
    status: "available",
    content: "<p></p>",
  },
  {
    id: "engineering-notebook",
    name: "Cuaderno de ingeniería",
    description: "Objetivo, datos y supuestos, cálculos, resultados y conclusiones.",
    status: "available",
    content:
      "<h1>Título del cálculo</h1>" +
      hint("Proyecto · Autor · Fecha") +
      "<h2>1. Objetivo</h2>" +
      hint("Qué se quiere determinar y con qué criterio de aceptación.") +
      "<h2>2. Datos y supuestos</h2>" +
      "<ul><li><p>Dato o supuesto, con su fuente.</p></li></ul>" +
      "<h2>3. Cálculos</h2>" +
      hint("Ecuaciones y bloques de cálculo (Insertar → Ecuación / Cálculo).") +
      "<h2>4. Resultados</h2>" +
      "<h2>5. Conclusiones</h2>",
  },
  {
    id: "lab-report",
    name: "Reporte de laboratorio",
    description: "Objetivo, marco teórico, materiales, procedimiento, resultados y análisis.",
    status: "available",
    content:
      "<h1>Título de la práctica</h1>" +
      hint("Asignatura · Equipo · Fecha") +
      "<h2>1. Objetivo</h2>" +
      "<h2>2. Marco teórico</h2>" +
      "<h2>3. Materiales y equipo</h2>" +
      "<table><tbody>" +
      "<tr><th><p>Elemento</p></th><th><p>Especificación</p></th><th><p>Cantidad</p></th></tr>" +
      "<tr><td><p></p></td><td><p></p></td><td><p></p></td></tr>" +
      "</tbody></table>" +
      "<h2>4. Procedimiento</h2>" +
      "<ol><li><p>Primer paso.</p></li></ol>" +
      "<h2>5. Resultados</h2>" +
      "<h2>6. Análisis</h2>" +
      "<h2>7. Conclusiones</h2>",
  },
  {
    id: "technical-report",
    name: "Reporte técnico",
    description: "Resumen ejecutivo, alcance, desarrollo, resultados y recomendaciones.",
    status: "available",
    content:
      "<h1>Título del reporte</h1>" +
      hint("Organización · Autor · Versión · Fecha") +
      "<h2>Resumen ejecutivo</h2>" +
      "<h2>1. Introducción</h2>" +
      "<h2>2. Alcance</h2>" +
      "<h2>3. Desarrollo</h2>" +
      "<h2>4. Resultados</h2>" +
      "<h2>5. Recomendaciones</h2>" +
      "<h2>Referencias</h2>",
  },
  {
    id: "ieee-article",
    name: "Artículo IEEE",
    description: "Artículo de conferencia o revista.",
    status: "planned",
    requires:
      "Dos columnas, numeración de ecuaciones y figuras, bibliografía IEEE y validación contra la plantilla oficial (perfiles de publicación).",
  },
  {
    id: "university-thesis",
    name: "Tesis universitaria",
    description: "Tesis con portada, índices y capítulos.",
    status: "planned",
    requires: "Paginación real (M05), índices automáticos, portada y reglas institucionales.",
  },
];

export const availableTemplates = documentTemplates.filter((t) => t.status === "available");
