/**
 * Capas del lienzo de un diagrama (ADR-0035), como las de draw.io: cada
 * forma pertenece a una capa; una capa se oculta (no se dibuja, no se
 * imprime ni se exporta) o se bloquea (se ve, pero no se selecciona ni se
 * mueve). Las capas de más arriba en la lista tapan a las de abajo.
 *
 * Funciones puras: el nodo guarda la lista en su atributo `layers` (JSON)
 * y cada forma su capa en `layer`. Un diagrama anterior no tiene ninguna
 * de las dos cosas: es una sola capa, la base, con todas sus formas.
 */

export type DiagramLayer = {
  id: string;
  /** Vacío: el nombre de siempre de la primera capa ("Capa 1"). */
  name: string;
  hidden?: boolean;
  locked?: boolean;
};

/** Id de la capa de un diagrama que todavía no tiene capas. */
export const BASE_LAYER = "base";

/** Más capas que esto no hacen falta en una figura de libro. */
export const MAX_LAYERS = 20;
export const MAX_LAYER_NAME = 60;

/** Lee el atributo `layers`: dañado, vacío o ausente es una sola capa
    (nunca un error, mismo criterio que `parseShapes`). */
export function parseLayers(raw: unknown): DiagramLayer[] {
  let parsed: unknown = [];
  if (typeof raw === "string" && raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = [];
    }
  }
  const out: DiagramLayer[] = [];
  const seen = new Set<string>();
  if (Array.isArray(parsed)) {
    for (const item of parsed as unknown[]) {
      if (!item || typeof item !== "object") continue;
      const { id, name, hidden, locked } = item as Record<string, unknown>;
      if (typeof id !== "string" || !id || seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        name: typeof name === "string" ? name.slice(0, MAX_LAYER_NAME) : "",
        ...(hidden === true ? { hidden: true } : {}),
        ...(locked === true ? { locked: true } : {}),
      });
      if (out.length === MAX_LAYERS) break;
    }
  }
  return out.length ? out : [{ id: BASE_LAYER, name: "" }];
}

/** Lo que se guarda en el atributo: nada mientras sea la capa única de
    siempre, para que un diagrama sin capas quede igual que antes. */
export function serializeLayers(layers: DiagramLayer[]): string {
  const only = layers.length === 1 ? layers[0] : null;
  if (only && only.id === BASE_LAYER && !only.name && !only.hidden && !only.locked) return "";
  return JSON.stringify(layers);
}

type Layered = { id: string; kind: string; layer?: string; fromId?: string; toId?: string };

/** La capa de una forma: la suya si existe; si no (diagrama anterior o
    capa borrada a mano en el archivo), la de más abajo. */
export function layerOf(shape: { layer?: string }, layers: DiagramLayer[]): DiagramLayer {
  return layers.find((l) => l.id === shape.layer) ?? layers[0];
}

/** Lo que se dibuja y en qué orden: sin las capas ocultas, de la capa de
    abajo a la de arriba y, dentro de cada capa, en el orden de siempre.
    Un conector con un extremo en una capa oculta tampoco se dibuja. */
export function drawOrder<S extends Layered>(shapes: S[], layers: DiagramLayer[]): S[] {
  if (layers.length === 1 && !layers[0].hidden) return shapes;
  const index = new Map(layers.map((l, i) => [l.id, i]));
  const rank = (s: { layer?: string }) => index.get(layerOf(s, layers).id) ?? 0;
  const hidden = new Set(shapes.filter((s) => layerOf(s, layers).hidden).map((s) => s.id));
  return shapes
    .map((s, i) => ({ s, i }))
    .filter(
      ({ s }) =>
        !hidden.has(s.id) &&
        !(s.kind === "connector" && (hidden.has(s.fromId ?? "") || hidden.has(s.toId ?? ""))),
    )
    .sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
    .map(({ s }) => s);
}

/** Se puede seleccionar y cambiar (su capa no está oculta ni bloqueada). */
export function isEditable(shape: { layer?: string }, layers: DiagramLayer[]): boolean {
  const layer = layerOf(shape, layers);
  return !layer.hidden && !layer.locked;
}

/** La capa a la que van las formas nuevas cuando la actual ya no sirve:
    la de más arriba que se puede editar, o `null` si ninguna. */
export function topEditableLayer(layers: DiagramLayer[]): string | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    if (!layers[i].hidden && !layers[i].locked) return layers[i].id;
  }
  return null;
}

/** Sube (+1) o baja (−1) una capa un lugar. */
export function movedLayer(layers: DiagramLayer[], id: string, step: 1 | -1): DiagramLayer[] {
  const i = layers.findIndex((l) => l.id === id);
  const j = i + step;
  if (i < 0 || j < 0 || j >= layers.length) return layers;
  const next = [...layers];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** Escribe en cada forma su capa (la que tiene según `layers`), antes de
    reordenar o borrar capas: así una forma sin el campo no cambia de capa
    cuando cambia cuál es la de más abajo. */
export function stampLayers<S extends { layer?: string }>(
  shapes: S[],
  layers: DiagramLayer[],
): S[] {
  return shapes.map((s) => {
    const id = layerOf(s, layers).id;
    return s.layer === id ? s : { ...s, layer: id };
  });
}
