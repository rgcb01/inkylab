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

const KINDS = new Set(["rect", "line", "connector"]);

/** Una figura leída de afuera, o `null` si no tiene la forma esperada
    (se descarta esa sola, no toda la biblioteca). */
export function validFigure(raw: unknown): LibraryFigure | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  if (typeof f.id !== "string" || typeof f.name !== "string") return null;
  if (typeof f.thumbnail !== "string" || !f.thumbnail.startsWith("<")) return null;
  if (typeof f.width !== "number" || typeof f.height !== "number") return null;
  if (!Array.isArray(f.shapes) || !f.shapes.length || f.shapes.length > MAX_SHAPES) return null;
  const ok = f.shapes.every(
    (s) =>
      !!s &&
      typeof s === "object" &&
      typeof (s as { id?: unknown }).id === "string" &&
      KINDS.has((s as { kind?: unknown }).kind as string),
  );
  if (!ok) return null;
  return {
    id: f.id,
    name: f.name.trim().slice(0, MAX_NAME) || "—",
    shapes: f.shapes as DiagramShape[],
    width: f.width,
    height: f.height,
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
  /** Avisa cuando cambia la lista (para registrar sus comandos). */
  onChange(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
