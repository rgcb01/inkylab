import { es } from "$lib/i18n/es";
import { en } from "$lib/i18n/en";
import { m } from "$lib/i18n/index.svelte";
import { DIAGRAM_FIGURES } from "./diagramContext.svelte";
import { diagramLibrary } from "./diagramLibrary.svelte";
import { LIBRARY_ITEM } from "./DiagramExtension";
import { LIBRARIES, SHAPE_EXTRA_ITEMS } from "./diagramSymbols";

/**
 * Buscar figura (ADR-0034): todo lo que se puede agregar a un diagrama
 * (formas, símbolos de cada biblioteca y Mis figuras) con los nombres
 * por los que se lo puede buscar: el del idioma de la interfaz, el del
 * otro idioma y el de su biblioteca ("termo" trae los de Termodinámica).
 * Sin acentos ni mayúsculas.
 */

export type FigureCandidate = {
  /** Lo que recibe `addFigure` del diagrama. */
  item: string;
  /** Muestra de la ficha (`CommandPreview`). */
  preview: string;
  label: string;
  /** Todo el texto por el que se lo encuentra, ya normalizado. */
  terms: string;
};

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

type Dict = typeof es;
const dicts: Dict[] = [es, en as unknown as Dict];

function candidate(item: string, preview: string, label: string, names: string[]) {
  return { item, preview, label, terms: normalize([label, ...names].join(" ")) };
}

export function figureCandidates(): FigureCandidate[] {
  const out: FigureCandidate[] = [];
  for (const figure of DIAGRAM_FIGURES) {
    out.push(
      candidate(
        figure,
        `shape:${figure}`,
        m.diagram.figures[figure],
        dicts.flatMap((d) => [d.diagram.figures[figure], d.diagram.palette]),
      ),
    );
  }
  for (const item of SHAPE_EXTRA_ITEMS) {
    out.push(
      candidate(
        item,
        `symbol:${item}`,
        m.diagram.symbols[item as keyof typeof m.diagram.symbols],
        dicts.flatMap((d) => [
          d.diagram.symbols[item as keyof Dict["diagram"]["symbols"]],
          d.diagram.palette,
        ]),
      ),
    );
  }
  for (const library of LIBRARIES) {
    for (const item of library.items) {
      out.push(
        candidate(
          item,
          `symbol:${item}`,
          m.diagram.symbols[item as keyof typeof m.diagram.symbols],
          dicts.flatMap((d) => [
            d.diagram.symbols[item as keyof Dict["diagram"]["symbols"]],
            d.diagram.libraries[library.id],
            // La disciplina (por el prefijo del id), si comparte galería.
            d.diagram.disciplines[item.split(".")[0] as keyof Dict["diagram"]["disciplines"]] ?? "",
          ]),
        ),
      );
    }
  }
  for (const figure of diagramLibrary.figures) {
    out.push(
      candidate(
        `${LIBRARY_ITEM}${figure.id}`,
        `lib:${figure.id}`,
        figure.name,
        dicts.map((d) => d.diagram.library.group),
      ),
    );
  }
  return out;
}

/** Los candidatos que tienen todas las palabras buscadas (en cualquier
    orden); los que empiezan con la primera, antes. Sin texto, ninguno. */
export function searchFigures(query: string, all = figureCandidates()): FigureCandidate[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const found = all.filter((c) => words.every((w) => c.terms.includes(w)));
  const starts = (c: FigureCandidate) => normalize(c.label).startsWith(words[0]);
  return [...found.filter(starts), ...found.filter((c) => !starts(c))];
}
