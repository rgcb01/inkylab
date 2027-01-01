import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import {
  NodeSelection,
  Plugin,
  PluginKey,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { TableMap } from "@tiptap/pm/tables";
import type { EditorView } from "@tiptap/pm/view";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { i18n, m } from "$lib/i18n/index.svelte";
import { SKIP_TRACKING } from "./trackChanges";

/**
 * Fórmula en una tabla (ADR-0096), como el campo `=` de Word:
 * `=SUMA(ARRIBA)`, `=A2*B2`, `=PROMEDIO(B2:B5)`.
 *
 * Aquí solo se lee la tabla y se muestra el resultado. Entender la fórmula,
 * leer los números de las celdas, evaluar y dar el código de campo de Word
 * es del núcleo de Rust (`table_formula.rs`, comando
 * `evaluate_table_formulas`; ADR-0001).
 *
 * Como un campo de Word, guarda el último resultado, y también su
 * diagnóstico y su código de Word. Así se imprime y se exporta igual sin
 * volver a calcular, y fuera de la app de escritorio, que no tiene el
 * núcleo, se ve el último valor. En la app de escritorio se actualiza
 * solo, un momento después de cada cambio en el documento.
 *
 * Archivo (esquema 48):
 * `<span data-table-formula="=SUMA(ARRIBA)" data-formula-decimals="2"
 * data-formula-result="0.30" data-formula-error="" data-formula-word="=SUM(ABOVE) \# &quot;0.00&quot;">0.30</span>`.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tableFormula: {
      /** Inserta una fórmula en la celda del cursor y la deja seleccionada. */
      insertTableFormula: (formula?: string) => ReturnType;
    };
  }
}

export const MAX_FORMULA_LENGTH = 500;
export const MAX_DECIMALS = 10;
const MAX_SHOWN = 200;

const clamp = (s: unknown, max: number) => String(s ?? "").slice(0, max);

function parseDecimals(raw: string | null): number | null {
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= MAX_DECIMALS ? n : null;
}

/** Lo que muestra la fórmula: su resultado, «¡Error!» o, sin resultado
    todavía, la fórmula misma. */
function shownText(attrs: Record<string, unknown>): string {
  if (attrs.error) return m.tableFormula.errorShort;
  return String(attrs.result || "") || String(attrs.formula || "=");
}

function render(dom: HTMLElement, attrs: Record<string, unknown>) {
  const error = String(attrs.error || "");
  const result = String(attrs.result || "");
  const formula = String(attrs.formula || "");
  dom.textContent = shownText(attrs);
  dom.classList.toggle("table-formula-error", !!error);
  dom.classList.toggle("table-formula-pending", !error && !result);
  dom.title = error ? `${formula}\n${error}` : formula;
  dom.setAttribute(
    "aria-label",
    error
      ? m.tableFormula.ariaError(formula, error)
      : m.tableFormula.aria(formula, result || m.tableFormula.noResult),
  );
}

export const TableFormula = Node.create({
  name: "tableFormula",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      formula: {
        default: "=SUMA(ARRIBA)",
        parseHTML: (el) => clamp(el.getAttribute("data-table-formula"), MAX_FORMULA_LENGTH),
        renderHTML: (a) => ({ "data-table-formula": a.formula }),
      },
      decimals: {
        default: null,
        parseHTML: (el) => parseDecimals(el.getAttribute("data-formula-decimals")),
        renderHTML: (a) =>
          a.decimals === null || a.decimals === undefined
            ? {}
            : { "data-formula-decimals": String(a.decimals) },
      },
      result: {
        default: "",
        parseHTML: (el) => clamp(el.getAttribute("data-formula-result"), MAX_SHOWN),
        renderHTML: (a) => (a.result ? { "data-formula-result": a.result } : {}),
      },
      error: {
        default: "",
        parseHTML: (el) => clamp(el.getAttribute("data-formula-error"), MAX_SHOWN),
        renderHTML: (a) => (a.error ? { "data-formula-error": a.error } : {}),
      },
      wordCode: {
        default: "",
        parseHTML: (el) => clamp(el.getAttribute("data-formula-word"), MAX_FORMULA_LENGTH + 40),
        renderHTML: (a) => (a.wordCode ? { "data-formula-word": a.wordCode } : {}),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-table-formula]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes({ class: "table-formula" }, HTMLAttributes),
      String(node.attrs.error ? "" : node.attrs.result || ""),
    ];
  },

  renderText({ node }) {
    return String(node.attrs.error ? "" : node.attrs.result || "");
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("span");
      dom.className = "table-formula";
      render(dom, node.attrs);
      return {
        dom,
        ignoreMutation: () => true,
        update: (next) => {
          if (next.type.name !== "tableFormula") return false;
          render(dom, next.attrs);
          return true;
        },
      };
    };
  },

  addCommands() {
    return {
      insertTableFormula:
        (formula) =>
        ({ state, dispatch }) => {
          const at = cellAt(state);
          if (!at) return false;
          if (!dispatch) return true;
          const { from, to } = state.selection;
          // Como Word: arriba si hay filas arriba; si no, a la izquierda.
          const node = state.schema.nodes.tableFormula.create({
            formula: clamp(
              formula ?? (at.row > 0 ? m.tableFormula.defaultAbove : m.tableFormula.defaultLeft),
              MAX_FORMULA_LENGTH,
            ),
          });
          const tr = state.tr.replaceWith(from, to, node);
          tr.setSelection(NodeSelection.create(tr.doc, from));
          dispatch(tr.scrollIntoView());
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [formulaPlugin()];
  },
});

// ─── Celda y fórmula seleccionadas ──────────────────────────────────────

/** La celda del cursor: fila y columna en su tabla. */
export function cellAt(state: EditorState): { row: number; col: number } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 2; d--) {
    const cell = $from.node(d);
    if (cell.type.name !== "tableCell" && cell.type.name !== "tableHeader") continue;
    if ($from.node(d - 2).type.name !== "table") return null;
    const table = $from.node(d - 2);
    const rect = TableMap.get(table).findCell($from.before(d) - $from.start(d - 2));
    return { row: rect.top, col: rect.left };
  }
  return null;
}

export function selectedFormula(state: EditorState): { pos: number; node: PMNode } | null {
  const node = (state.selection as { node?: PMNode }).node;
  return node?.type.name === "tableFormula" ? { pos: state.selection.from, node } : null;
}

/** Cambia la fórmula o los decimales de la seleccionada y la deja
    seleccionada (el resultado se recalcula enseguida). */
export function setFormulaAttr(
  view: { state: EditorState; dispatch: (tr: Transaction) => void },
  key: "formula" | "decimals",
  value: string | number | null,
) {
  const found = selectedFormula(view.state);
  if (!found) return;
  const next =
    key === "formula"
      ? clamp(value, MAX_FORMULA_LENGTH).trim() || "="
      : value === null
        ? null
        : Math.max(0, Math.min(MAX_DECIMALS, Math.trunc(Number(value))));
  if (found.node.attrs[key] === next) return;
  const tr = view.state.tr.setNodeAttribute(found.pos, key, next);
  tr.setSelection(NodeSelection.create(tr.doc, found.pos));
  view.dispatch(tr);
}

// ─── Evaluación ─────────────────────────────────────────────────────────

type CellDto = { key: number; text?: string; formula?: number };
type FormulaDto = { id: string; row: number; col: number; source: string; decimals: number | null };
type TableDto = { cells: CellDto[][]; formulas: FormulaDto[] };
type ResultDto = {
  id: string;
  shown: string | null;
  error: string | null;
  wordCode: string | null;
};

/** Las tablas con fórmulas, como cuadrículas, y dónde está cada fórmula. */
export function collectTables(doc: PMNode): { tables: TableDto[]; positions: number[] } {
  const tables: TableDto[] = [];
  const positions: number[] = [];
  doc.descendants((table, tablePos) => {
    // Un párrafo no tiene tablas dentro: no se baja a su texto.
    if (table.type.name !== "table") return !table.isTextblock;
    const map = TableMap.get(table);
    const formulas: FormulaDto[] = [];
    // Por celda (su posición en la tabla): su fórmula, si es lo único.
    const only = new Map<number, number>();
    table.forEach((row, rowOffset) => {
      row.forEach((cell, cellOffset) => {
        const at = rowOffset + 1 + cellOffset;
        const rect = map.findCell(at);
        const found: number[] = [];
        cell.descendants((node, pos) => {
          // Una tabla dentro de la celda tiene sus propias fórmulas.
          if (node.type.name === "table") return false;
          if (node.type.name !== "tableFormula") return true;
          found.push(formulas.length);
          formulas.push({
            id: String(positions.length),
            row: rect.top,
            col: rect.left,
            source: String(node.attrs.formula),
            decimals: (node.attrs.decimals as number | null) ?? null,
          });
          positions.push(tablePos + 1 + at + 1 + pos);
          return false;
        });
        if (found.length === 1 && !cell.textContent.trim()) only.set(at, found[0]);
      });
    });
    if (formulas.length) {
      const cells: CellDto[][] = [];
      for (let r = 0; r < map.height; r++) {
        const row: CellDto[] = [];
        for (let c = 0; c < map.width; c++) {
          const at = map.map[r * map.width + c];
          const f = only.get(at);
          row.push(
            f === undefined
              ? { key: at, text: table.nodeAt(at)?.textContent ?? "" }
              : { key: at, formula: f },
          );
        }
        cells.push(row);
      }
      tables.push({ cells, formulas });
    }
    // Las tablas dentro de celdas se visitan también.
    return true;
  });
  return { tables, positions };
}

const formulaKey = new PluginKey("tableFormulas");
const DELAY_MS = 250;

/** Pide los resultados al núcleo y los escribe en las fórmulas. */
async function evaluate(view: EditorView) {
  const doc = view.state.doc;
  const { tables, positions } = collectTables(doc);
  if (!positions.length) return;
  let results: ResultDto[];
  try {
    results = await invoke<ResultDto[]>("evaluate_table_formulas", {
      tables,
      locale: i18n.locale,
    });
  } catch {
    return; // Sin núcleo: se queda el último resultado guardado.
  }
  // El documento cambió mientras tanto: la próxima vuelta lo hará.
  if (view.isDestroyed || view.state.doc !== doc) return;
  const tr = view.state.tr;
  for (const r of results) {
    const pos = positions[Number(r.id)];
    const node = pos === undefined ? null : tr.doc.nodeAt(pos);
    if (!node || node.type.name !== "tableFormula") continue;
    const next = {
      result: clamp(r.shown ?? "", MAX_SHOWN),
      error: clamp(r.error ?? "", MAX_SHOWN),
      wordCode: clamp(r.wordCode ?? "", MAX_FORMULA_LENGTH + 40),
    };
    if (
      node.attrs.result === next.result &&
      node.attrs.error === next.error &&
      node.attrs.wordCode === next.wordCode
    )
      continue;
    // Atributo por atributo (AttrStep): la fórmula seleccionada lo sigue
    // estando, y el Inspector no se cierra mientras se escribe en él.
    for (const [key, value] of Object.entries(next))
      if (node.attrs[key] !== value) tr.setNodeAttribute(pos, key, value);
  }
  if (!tr.docChanged) return;
  // Un resultado nuevo no es una edición: ni deshacer ni control de cambios.
  view.dispatch(tr.setMeta("addToHistory", false).setMeta(SKIP_TRACKING, true));
}

function formulaPlugin() {
  return new Plugin({
    key: formulaKey,
    view: (view) => {
      if (!isTauri()) return {};
      let timer: ReturnType<typeof setTimeout> | null = null;
      const schedule = () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          timer = null;
          void evaluate(view);
        }, DELAY_MS);
      };
      schedule();
      return {
        update: (v, prev) => {
          if (v.state.doc !== prev.doc) schedule();
        },
        destroy: () => {
          if (timer) clearTimeout(timer);
        },
      };
    },
  });
}
