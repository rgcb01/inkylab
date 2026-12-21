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

/** Id estable de la FRECUENCIA de una fuente AC (M13, décima-segunda
    porción, ADR-0014 §Pendiente "resolución real de capacitor/inductor/
    fuente AC") — un segundo valor propio, nunca inferido de `valueId`
    (que ya es la amplitud): misma unicidad por `circuitId`/`componentId`
    que `circuitComponentId`, solo que en otro espacio de ids para no
    colisionar con él. Solo se genera para `kind === "acSource"`. */
export const circuitFrequencyId = (circuitId: string, componentId: string) =>
  `circuit-freq:${circuitId}:${componentId}`;

/** Topología de un bloque `circuit` (M13, segunda porción, ADR-0014
    §Pendiente: "ley de Ohm para el caso serie trivial") — los componentes
    y cables tal cual están en el esquemático, para que
    `solve_circuits` (Rust) decida si forman una malla serie válida.
    `valueId` es el mismo id que ya recibe `calc` para ese componente
    (`circuitComponentId`): el comando busca por esa cadena, nunca la
    rearma (una sola fuente de verdad para ese formato). Se recoge
    siempre, con o sin cables — quien decide si hay algo que resolver
    (al menos un cable) es `circuitSolvePlugin`, no esta función. */
export type CircuitRequest = {
  id: string;
  components: {
    id: string;
    kind: "resistor" | "source" | "capacitor" | "inductor" | "acSource";
    valueId: string;
    /** Solo presente para `kind === "acSource"` (décima-segunda porción)
        — ver `circuitFrequencyId`. */
    freqValueId?: string;
    name: string;
  }[];
  wires: {
    from: { componentId: string; terminal: "a" | "b" };
    to: { componentId: string; terminal: "a" | "b" };
  }[];
};

/** Ids estables de los valores de un cuerpo libre (M14, ADR-0015): la
    magnitud de una carga (con nombre: `F1 := 10 kN`, utilizable desde
    cualquier cálculo del documento), su posición y el largo del cuerpo
    (expresiones sin nombre: "2 m" no define ninguna variable, así que no
    ocupa nombres como `A_x` que el usuario podría querer para otra cosa).
    Mismo motivo que `circuitComponentId`: `FreeBodyExtension.ts` lee los
    resultados de vuelta de `calculationResults` con estos mismos ids. */
export const freeBodyValueId = (bodyId: string, itemId: string) => `freebody:${bodyId}:${itemId}`;
export const freeBodyPositionId = (bodyId: string, itemId: string) =>
  `freebody-pos:${bodyId}:${itemId}`;
export const freeBodyLengthId = (bodyId: string) => `freebody-len:${bodyId}`;
/** Carga distribuida (segunda porción): intensidad final y fin del tramo,
    también sin nombre (la intensidad inicial es la que lleva el nombre). */
export const freeBodyEndValueId = (bodyId: string, itemId: string) =>
  `freebody-end:${bodyId}:${itemId}`;
export const freeBodyEndPositionId = (bodyId: string, itemId: string) =>
  `freebody-endpos:${bodyId}:${itemId}`;

/** Un bloque `freeBody` listo para `solve_free_bodies` (Rust). Los valores
    viajan como ids de la hoja (`valueId`/`positionId`/`lengthId`), nunca
    como números: el núcleo los evalúa con su unidad. */
export type FreeBodyRequest = {
  id: string;
  lengthId: string;
  loads: {
    id: string;
    kind: "force" | "couple" | "distributed";
    name: string;
    valueId: string;
    positionId: string;
    angle: number;
    /** Solo distribuida; sin `endValueId` es uniforme. */
    endValueId?: string;
    endPositionId?: string;
  }[];
  supports: {
    id: string;
    kind: "pin" | "roller" | "fixed";
    name: string;
    positionId: string;
    angle: number;
  }[];
};

export function collectDocumentSheet(
  doc: PMNode,
  refsOf: (id: string) => Record<string, string>,
): {
  calc: SheetBlock[];
  plots: PlotNode[];
  circuits: CircuitRequest[];
  freeBodies: FreeBodyRequest[];
} {
  const calc: SheetBlock[] = [];
  const plots: PlotNode[] = [];
  const circuits: CircuitRequest[] = [];
  const freeBodies: FreeBodyRequest[] = [];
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
        let raw: unknown[] = [];
        try {
          const parsed: unknown = JSON.parse(String(node.attrs.components ?? "[]"));
          if (Array.isArray(parsed)) raw = parsed;
        } catch {
          raw = [];
        }
        const request: CircuitRequest = { id: circuitId, components: [], wires: [] };
        for (const item of raw) {
          const c = item as {
            id?: string;
            kind?: string;
            name?: string;
            valueExpr?: string;
            freqExpr?: string;
            from?: { componentId: string; terminal: "a" | "b" };
            to?: { componentId: string; terminal: "a" | "b" };
          };
          if (c.kind === "wire") {
            if (c.from && c.to) request.wires.push({ from: c.from, to: c.to });
            continue;
          }
          if (!c.id) continue;
          const valueId = circuitComponentId(circuitId, c.id);
          const freqValueId = c.kind === "acSource" ? circuitFrequencyId(circuitId, c.id) : undefined;
          // "ground" (M13, décima porción, ADR-0014 §Diseño) deliberadamente
          // NO está en esta lista: no es una cantidad física y no debe
          // entrar a `solve_circuits` como un `SeriesComponent` más — su
          // cable, si lo tiene, sigue viajando en `request.wires` más abajo
          // (el `kind === "wire"` de arriba no distingue a qué está
          // conectado), y eso solo marca el nodo sin romper el chequeo de
          // "cada terminal real tiene grado 2" del lazo (ver
          // circuit.rs::a_wire_to_a_component_outside_the_list_never_changes_the_solution).
          if (
            c.kind === "resistor" ||
            c.kind === "source" ||
            c.kind === "capacitor" ||
            c.kind === "inductor" ||
            c.kind === "acSource"
          ) {
            request.components.push({ id: c.id, kind: c.kind, valueId, freqValueId, name: c.name ?? "" });
          }
          if (!c.name) continue;
          calc.push({
            id: valueId,
            source: `${c.name} := ${c.valueExpr ?? ""}`,
            scope,
            page,
            visibility: "public",
            chapterTitle,
            refs: refsOf(valueId),
          });
          if (freqValueId) {
            // Nombre de la definición con sufijo `_f` para que nunca
            // colisione con el de la propia amplitud (`V1` ya existe) ni
            // con otro nombre del documento — nunca se muestra, solo
            // identifica esta definición ante `evaluate_sheet`.
            calc.push({
              id: freqValueId,
              source: `${c.name}_f := ${c.freqExpr ?? ""}`,
              scope,
              page,
              visibility: "public",
              chapterTitle,
              refs: refsOf(freqValueId),
            });
          }
        }
        circuits.push(request);
      }
      return false;
    }
    if (node.type.name === "freeBody") {
      if (node.attrs.id) {
        const bodyId = node.attrs.id as string;
        const push = (id: string, source: string) =>
          calc.push({ id, source, scope, page, visibility: "public", chapterTitle, refs: refsOf(id) });
        const lengthId = freeBodyLengthId(bodyId);
        push(lengthId, String(node.attrs.length ?? ""));
        const request: FreeBodyRequest = { id: bodyId, lengthId, loads: [], supports: [] };
        let raw: unknown[] = [];
        try {
          const parsed: unknown = JSON.parse(String(node.attrs.items ?? "[]"));
          if (Array.isArray(parsed)) raw = parsed;
        } catch {
          raw = [];
        }
        for (const entry of raw) {
          const item = entry as {
            id?: string;
            kind?: string;
            name?: string;
            valueExpr?: string;
            positionExpr?: string;
            angle?: number;
            endValueExpr?: string;
            endPositionExpr?: string;
          };
          if (!item.id) continue;
          const name = item.name ?? "";
          const angle = Number(item.angle ?? 0);
          const positionId = freeBodyPositionId(bodyId, item.id);
          push(positionId, item.positionExpr ?? "");
          if (item.kind === "force" || item.kind === "couple") {
            const valueId = freeBodyValueId(bodyId, item.id);
            const expr = item.valueExpr ?? "";
            push(valueId, name ? `${name} := ${expr}` : expr);
            request.loads.push({ id: item.id, kind: item.kind, name, valueId, positionId, angle });
          } else if (item.kind === "distributed") {
            const valueId = freeBodyValueId(bodyId, item.id);
            const expr = item.valueExpr ?? "";
            push(valueId, name ? `${name} := ${expr}` : expr);
            const endPositionId = freeBodyEndPositionId(bodyId, item.id);
            push(endPositionId, item.endPositionExpr ?? "");
            const load: FreeBodyRequest["loads"][number] = {
              id: item.id,
              kind: "distributed",
              name,
              valueId,
              positionId,
              angle,
              endPositionId,
            };
            // Intensidad final vacía: carga uniforme (no se manda, y el
            // núcleo usa la inicial).
            const endExpr = (item.endValueExpr ?? "").trim();
            if (endExpr) {
              load.endValueId = freeBodyEndValueId(bodyId, item.id);
              push(load.endValueId, endExpr);
            }
            request.loads.push(load);
          } else if (item.kind === "pin" || item.kind === "roller" || item.kind === "fixed") {
            request.supports.push({ id: item.id, kind: item.kind, name, positionId, angle });
          }
        }
        freeBodies.push(request);
      }
      return false;
    }
    return true;
  });
  return { calc, plots, circuits, freeBodies };
}
