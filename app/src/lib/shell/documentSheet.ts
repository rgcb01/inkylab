import type { Node as PMNode } from "@tiptap/pm/model";

/**
 * Recorrido único del documento que reúne, en el mismo paso (los contadores
 * de capítulo/página son secuenciales: dos recorridos separados podrían
 * desincronizarse), los bloques de cálculo (`SheetBlock`, para
 * `evaluate_sheet`) y las gráficas (`PlotNode`, para `evaluate_plots`,
 * ADR-0010 segunda porción) — cada gráfica necesita su propio (capítulo,
 * página) para que una referencia a una variable del documento (`y = R * x`)
 * se resuelva con la misma regla de alcance que vería un cálculo puesto en
 * su lugar (ver `crates/engineering-core/src/sheet.rs::resolve_plot_context`).
 */

/** Visibilidad de una definición (ADR-0007 §3, documento maestro §03):
    `private` (solo su página), `public` (todo su capítulo — el valor por
    defecto, el comportamiento de siempre) o `global` (cualquier capítulo). */
export type Visibility = "private" | "public" | "global";

export type SheetBlock = {
  id: string;
  source: string;
  /** LaTeX visual activado explícitamente; ausente en cálculos de texto. */
  latex?: boolean;
  scope: number;
  page: number;
  visibility: Visibility;
  /** Título del capítulo al que pertenece (ADR-0007 §3, referencia
      calificada `capítulo.nombre`): el que escribió quien tituló el
      capítulo, tal cual — el núcleo decide si es, él solo, un nombre
      válido para poder calificarlo. Ausente sin título o sin capítulos. */
  chapterTitle?: string;
  /** A qué id resolvió este bloque cada nombre que usa la última vez
      (ADR-0007 §2: referencias por id). Solo dura la sesión de edición: no
      se guarda en el archivo — si hace falta, se vuelve a aprender
      resolviendo por nombre como siempre. */
  refs: Record<string, string>;
};

/** "function" (`y = f(x)`, por defecto), "dataset" (puntos propios,
    tercera porción de ADR-0010) o "bars" (gráfico de barras, quinta
    porción de ADR-0010). */
export type PlotKind = "function" | "dataset" | "bars";

export type PlotNode = {
  id: string;
  kind: PlotKind;
  expression: string;
  variable: string;
  from: number;
  to: number;
  /** Puntos de un dataset (`kind === "dataset"`): una línea por punto,
      "x, y". Vacío/ignorado para una función. */
  points: string;
  /** Capítulo y página de la gráfica (ADR-0008): de dónde parte la
      resolución de alcance de las variables que referencia, exactamente
      como la vería un cálculo puesto en su lugar. */
  scope: number;
  page: number;
};

/** Capítulo (ADR-0008) al que pertenece cada bloque: 0 para lo que queda
    antes del primer `chapterStart` (el capítulo implícito — un documento
    sin capítulos es todo él ese 0, igual que antes de esta porción), 1
    para el contenido del primero, 2 para el del segundo… Es el alcance de
    sus definiciones (ADR-0007 §3, sheet.rs). `page` es lo mismo pero con
    `pageStart` (ADR-0008): la página dentro de la que cae, para la
    visibilidad `private`. Recorre todo el documento (no solo el primer
    nivel): un bloque puede estar dentro de una cita o una celda de tabla. */
export const liveMathId = (id: string) => `math:${id}`;

/** Id estable del valor de un componente de circuito (M13, ADR-0014
    §Diseño), por el mismo motivo que `liveMathId`: para que
    `CircuitExtension.ts` pueda leer su resultado de vuelta de
    `calculationResults` con el id exacto que generó esta función. */
export const circuitComponentId = (circuitId: string, componentId: string) =>
  `circuit:${circuitId}:${componentId}`;

export function collectDocumentSheet(
  doc: PMNode,
  refsOf: (id: string) => Record<string, string>,
): { calc: SheetBlock[]; plots: PlotNode[] } {
  const calc: SheetBlock[] = [];
  const plots: PlotNode[] = [];
  let scope = 0;
  let page = 0;
  let chapterTitle: string | undefined;
  doc.descendants((node) => {
    if (node.type.name === "chapterStart") {
      scope += 1;
      chapterTitle = String(node.attrs.title ?? "").trim() || undefined;
      return false;
    }
    if (node.type.name === "pageStart") {
      page += 1;
      return false;
    }
    if (node.type.name === "calculation") {
      if (node.attrs.id) {
        const id = node.attrs.id as string;
        calc.push({
          id,
          source: String(node.attrs.expression ?? ""),
          scope,
          page,
          visibility: node.attrs.visibility as Visibility,
          chapterTitle,
          refs: refsOf(id),
        });
      }
      return false;
    }
    if (node.type.name === "mathBlock") {
      if (node.attrs.live && node.attrs.id) {
        calc.push({
          id: liveMathId(node.attrs.id as string),
          source: String(node.attrs.latex ?? ""),
          latex: true,
          scope,
          page,
          visibility: "public",
          chapterTitle,
          // Sin reescritura de LaTeX por nombre: nunca resolver una
          // referencia vieja en silencio tras renombrar su definidor.
          refs: {},
        });
      }
      return false;
    }
    if (node.type.name === "plot") {
      // Las gráficas vinculadas tienen su propio lote y fuente por UUID.
      if (node.attrs.kind === "linked") return false;
      if (node.attrs.id) {
        plots.push({
          id: node.attrs.id as string,
          kind:
            node.attrs.kind === "dataset" || node.attrs.kind === "bars"
              ? (node.attrs.kind as PlotKind)
              : "function",
          expression: String(node.attrs.expression ?? ""),
          variable: String(node.attrs.variable ?? "x"),
          from: Number(node.attrs.from ?? -10),
          to: Number(node.attrs.to ?? 10),
          points: String(node.attrs.points ?? ""),
          scope,
          page,
        });
      }
      return false;
    }
    if (node.type.name === "circuit") {
      if (node.attrs.id) {
        const circuitId = node.attrs.id as string;
        let components: unknown[] = [];
        try {
          const parsed: unknown = JSON.parse(String(node.attrs.components ?? "[]"));
          if (Array.isArray(parsed)) components = parsed;
        } catch {
          components = [];
        }
        for (const raw of components) {
          const c = raw as { id?: string; kind?: string; name?: string; valueExpr?: string };
          if (c.kind === "wire" || !c.id || !c.name) continue;
          const id = circuitComponentId(circuitId, c.id);
          calc.push({
            id,
            source: `${c.name} := ${c.valueExpr ?? ""}`,
            scope,
            page,
            visibility: "public",
            chapterTitle,
            refs: refsOf(id),
          });
        }
      }
      return false;
    }
    return true;
  });
  return { calc, plots };
}
