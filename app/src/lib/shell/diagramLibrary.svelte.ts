import { validPoints } from "./diagramCurves";
import type { DiagramShape } from "./DiagramExtension";

/**
 * Mis figuras (ADR-0034): dibujos que el usuario guarda de un diagrama
 * para volver a usarlos en cualquier documento, como las bibliotecas
 * propias de draw.io.
 *
 * Son del equipo, no del documento: viven en `localStorage`, como las
 * demás preferencias (el autor de los comentarios, el idioma). Nada sale
 * a la red. Cada figura guarda sus formas con la esquina de su dibujo en
 * (0, 0) y una miniatura SVG (la misma exportación del diagrama) que la
 * cinta muestra como imagen: una imagen SVG no ejecuta nada ni pide nada
 * a la red.
 */

export type LibraryFigure = {
  id: string;
  name: string;
  shapes: DiagramShape[];
  width: number;
  height: number;
  /** SVG de la figura, para la ficha de la galería. */
  thumbnail: string;
};

export const LIBRARY_KEY = "scientific-ink.diagramLibrary";
export const MAX_FIGURES = 200;
export const MAX_SHAPES = 500;
export const MAX_NAME = 80;

/** Una miniatura más grande que esto no es de una figura de libro. */
const MAX_THUMBNAIL = 2_000_000;

const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const optionalString = (v: unknown) => v === undefined || typeof v === "string";

/** Una forma con lo mínimo para dibujarse sin romper nada: coordenadas
    numéricas, textos de texto. Más estricta que `parseShapes` porque
    una figura puede venir de un archivo de otra persona (ADR-0036). */
function validShape(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const s = raw as Record<string, unknown>;
  if (typeof s.id !== "string" || !optionalString(s.text)) return false;
  if (s.kind === "rect") {
    return (
      [s.x, s.y, s.width, s.height].every(finite) &&
      (s.width as number) > 0 &&
      (s.height as number) > 0 &&
      optionalString(s.figure)
    );
  }
  if (s.kind === "line") {
    return (
      [s.x1, s.y1, s.x2, s.y2].every(finite) && (s.points === undefined || validPoints(s.points))
    );
  }
  if (s.kind === "connector") return typeof s.fromId === "string" && typeof s.toId === "string";
  return false;
}

/** Una figura leída de afuera, o `null` si no tiene la forma esperada
    (se descarta esa sola, no toda la biblioteca). */
export function validFigure(raw: unknown): LibraryFigure | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  if (typeof f.id !== "string" || typeof f.name !== "string") return null;
  if (typeof f.thumbnail !== "string" || !f.thumbnail.startsWith("<")) return null;
  if (f.thumbnail.length > MAX_THUMBNAIL) return null;
  if (!finite(f.width) || !finite(f.height)) return null;
  if (!Array.isArray(f.shapes) || !f.shapes.length || f.shapes.length > MAX_SHAPES) return null;
  if (!f.shapes.every(validShape)) return null;
  return {
    id: f.id,
    name: f.name.trim().slice(0, MAX_NAME) || "—",
    shapes: f.shapes as DiagramShape[],
    width: f.width as number,
    height: f.height as number,
    thumbnail: f.thumbnail,
  };
}

function load(): LibraryFigure[] {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: unknown; figures?: unknown };
    if (parsed.version !== 1 || !Array.isArray(parsed.figures)) return [];
    return parsed.figures
      .map(validFigure)
      .filter((f): f is LibraryFigure => !!f)
      .slice(0, MAX_FIGURES);
  } catch {
    return [];
  }
}

let figures = $state.raw<LibraryFigure[]>(load());
// Oyentes, no estado de la interfaz: no hace falta que sea reactivo.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const listeners = new Set<() => void>();

/** Guarda la lista; `false` si no hubo lugar (el navegador limita lo que
    cabe) y entonces nada cambia. */
function persist(next: LibraryFigure[]): boolean {
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify({ version: 1, figures: next }));
  } catch {
    return false;
  }
  figures = next;
  for (const listener of listeners) listener();
  return true;
}

/** Identifica un archivo de Mis figuras (ADR-0036). */
export const FIGURES_FORMAT = "scientific-ink/figures";
/** Un archivo más grande no es una biblioteca de figuras. */
export const MAX_FIGURES_FILE = 50_000_000;

/** Resultado de importar un archivo de figuras. */
export type ImportResult =
  | {
      /** Agregadas. */
      added: number;
      /** Ya estaban (mismo nombre y mismo dibujo). */
      duplicates: number;
      /** No cupieron (se llegó a `MAX_FIGURES`). */
      overflow: number;
      /** Dañadas o de otra forma: se descartaron. */
      invalid: number;
    }
  /** No es un archivo de Mis figuras. */
  | "invalid"
  /** No cupo en el almacenamiento: no cambió nada. */
  | "space";

/** Lo que ocupa el dibujo de una figura, para reconocer una repetida. */
const drawingKey = (f: Pick<LibraryFigure, "shapes">) => JSON.stringify(f.shapes);

function newFigureId(): string {
  return `fig-${crypto.randomUUID()}`;
}

export const diagramLibrary = {
  get figures(): readonly LibraryFigure[] {
    return figures;
  },
  get(id: string): LibraryFigure | undefined {
    return figures.find((f) => f.id === id);
  },
  /** Nombre que se propone para una figura nueva. */
  suggestName(base: string): string {
    // Solo para buscar un nombre libre, en esta llamada.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    const names = new Set(figures.map((f) => f.name));
    if (!names.has(base)) return base;
    for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
  },
  /** Agrega una figura al final. `"full"`: ya hay `MAX_FIGURES`;
      `"space"`: no cupo en el almacenamiento. */
  add(figure: Omit<LibraryFigure, "id">): LibraryFigure | "full" | "space" {
    if (figures.length >= MAX_FIGURES) return "full";
    const added = {
      ...figure,
      id: newFigureId(),
      name: figure.name.trim().slice(0, MAX_NAME) || "—",
    };
    return persist([...figures, added]) ? added : "space";
  },
  rename(id: string, name: string): boolean {
    const clean = name.trim().slice(0, MAX_NAME);
    if (!clean) return false;
    return persist(figures.map((f) => (f.id === id ? { ...f, name: clean } : f)));
  },
  remove(id: string): boolean {
    return persist(figures.filter((f) => f.id !== id));
  },
  /** Todas las figuras como archivo (JSON), sin sus ids: al importarlas
      reciben otros. */
  exportFile(): string {
    return JSON.stringify(
      {
        format: FIGURES_FORMAT,
        version: 1,
        figures: figures.map(({ name, shapes, width, height, thumbnail }) => ({
          name,
          shapes,
          width,
          height,
          thumbnail,
        })),
      },
      null,
      1,
    );
  },
  /** Agrega las figuras de un archivo exportado (de este equipo o de
      otro). Una igual a otra ya guardada (nombre y dibujo) no se repite;
      un nombre ocupado por otro dibujo recibe número («Viga 2»). Todo o
      nada: si no cabe en el almacenamiento, no cambia nada. */
  importFile(text: string): ImportResult {
    if (text.length > MAX_FIGURES_FILE) return "invalid";
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return "invalid";
    }
    const file = parsed as { format?: unknown; version?: unknown; figures?: unknown };
    if (
      !file ||
      file.format !== FIGURES_FORMAT ||
      file.version !== 1 ||
      !Array.isArray(file.figures)
    ) {
      return "invalid";
    }
    const next = [...figures];
    // Solo para esta importación.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    const names = new Set(next.map((f) => f.name));
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    const known = new Set(next.map((f) => `${f.name}\n${drawingKey(f)}`));
    const result = { added: 0, duplicates: 0, overflow: 0, invalid: 0 };
    for (const raw of file.figures as unknown[]) {
      const figure = validFigure(
        raw && typeof raw === "object" ? { ...(raw as object), id: "import" } : raw,
      );
      if (!figure) {
        result.invalid++;
        continue;
      }
      if (known.has(`${figure.name}\n${drawingKey(figure)}`)) {
        result.duplicates++;
        continue;
      }
      if (next.length >= MAX_FIGURES) {
        result.overflow++;
        continue;
      }
      let name = figure.name;
      for (let i = 2; names.has(name); i++) name = `${figure.name} ${i}`.slice(0, MAX_NAME);
      names.add(name);
      known.add(`${figure.name}\n${drawingKey(figure)}`);
      next.push({ ...figure, id: newFigureId(), name });
      result.added++;
    }
    if (result.added && !persist(next)) return "space";
    return result;
  },
  /** Avisa cuando cambia la lista (para registrar sus comandos). */
  onChange(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
