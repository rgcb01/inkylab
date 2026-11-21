import { Node, mergeAttributes, type Editor, type NodeViewRendererProps } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { insertBlockAtom } from "./insertBlockAtom";
import { m, i18n } from "../i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";
import {
  calculationResults,
  formatResult,
  fullResult,
  type CalcResult,
} from "./calculationResults.svelte";

/**
 * Bloque de cálculo (M08) con cálculo vivo del documento (ADR-0007,
 * primera porción: un ámbito, el documento).
 *
 * Cada bloque es una expresión (`V / R`) o una definición (`R := 4.7`) y
 * tiene un id estable (`data-calc-id`). Tras cada cambio, el plugin manda
 * TODOS los bloques del documento, en orden, al núcleo de Rust
 * (`evaluate_sheet`, crates/engineering-core/src/sheet.rs), que resuelve
 * nombres, dependencias, orden y diagnósticos; aquí solo se muestra. Nada
 * de la lógica de cálculo vive en TypeScript (ADR-0001).
 *
 * Fuera de la app de escritorio no hay núcleo nativo: cada bloque dice que
 * la evaluación solo está disponible allí (sin inventar un evaluador en JS).
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    calculation: {
      insertCalculation: () => ReturnType;
      setCalculationVisibility: (pos: number, value: Visibility) => ReturnType;
    };
  }
}

/** Espera tras la última tecla antes de evaluar el documento. */
const DEBOUNCE_MS = 150;

/** Visibilidad de una definición (ADR-0007 §3, documento maestro §03):
    `private` (solo su página), `public` (todo su capítulo — el valor por
    defecto, el comportamiento de siempre) o `global` (cualquier capítulo). */
export type Visibility = "private" | "public" | "global";

type SheetBlock = {
  id: string;
  source: string;
  scope: number;
  page: number;
  visibility: Visibility;
  /** Título del capítulo al que pertenece (ADR-0007 §3, referencia
      calificada `capítulo.nombre`): el que escribió quien tituló el
      capítulo, tal cual — el núcleo decide si es, él solo, un nombre
      válido para poder calificarlo. Ausente sin título o sin capítulos. */
  chapterTitle?: string;
  /** A qué id resolvió este bloque cada nombre que usa la última vez
      (ADR-0007 §2: referencias por id). Solo dura la sesión de edición
      (`refsCache` en `sheetPlugin`): no se guarda en el archivo — si hace
      falta, se vuelve a aprender resolviendo por nombre como siempre. */
  refs: Record<string, string>;
};

/** Capítulo (ADR-0008) al que pertenece cada cálculo: 0 para lo que queda
    antes del primer `chapterStart` (el capítulo implícito — un documento
    sin capítulos es todo él ese 0, igual que antes de esta porción), 1
    para el contenido del primero, 2 para el del segundo… Es el alcance de
    sus definiciones (ADR-0007 §3, sheet.rs). `page` es lo mismo pero con
    `pageStart` (ADR-0008): la página dentro de la que cae, para la
    visibilidad `private`. Recorre todo el documento (no solo el primer
    nivel): un cálculo puede estar dentro de una cita o una celda de tabla. */
function collectBlocks(doc: PMNode, refsOf: (id: string) => Record<string, string>): SheetBlock[] {
  const out: SheetBlock[] = [];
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
        out.push({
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
    return true;
  });
  return out;
}

/** Posición y nodo de cada bloque de cálculo del documento, por id (para
    reescribir su expresión cuando una referencia sobrevive a un
    renombrado — ver `applyRenames`). */
function calculationPositions(doc: PMNode): Map<string, { pos: number; node: PMNode }> {
  const out = new Map<string, { pos: number; node: PMNode }>();
  doc.descendants((node, pos) => {
    if (node.type.name === "calculation" && node.attrs.id) {
      out.set(node.attrs.id as string, { pos, node });
      return false;
    }
    return true;
  });
  return out;
}

/** Nombre `old` como identificador completo (no una subcadena de otro
    nombre) en `text`, reemplazado por `next` — con cuidado de los nombres
    griegos/con guion bajo que admite el núcleo (sheet.rs, `is_valid_name`),
    no solo `\w` de ASCII. */
function replaceIdentifier(text: string, oldName: string, next: string): string {
  const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, "gu");
  return text.replace(re, next);
}

/** Reescribe, en los bloques cuyo resultado trae `renamed`, el nombre viejo
    por el nuevo en su expresión — así una referencia que sobrevivió a un
    renombrado (ADR-0007 §2) se ve también en el texto, no solo en el
    cálculo. Transacción propia, sin pisar lo que el usuario esté editando
    en otro bloque. */
function applyRenames(editor: Editor, results: CalcResult[]) {
  const withRenames = results.filter((r) => r.renamed && r.renamed.length > 0);
  if (withRenames.length === 0) return;
  const positions = calculationPositions(editor.state.doc);
  let tr = editor.state.tr;
  let changed = false;
  for (const r of withRenames) {
    const found = positions.get(r.id);
    if (!found) continue;
    let expression = String(found.node.attrs.expression ?? "");
    for (const [oldName, newName] of r.renamed!) {
      expression = replaceIdentifier(expression, oldName, newName);
    }
    if (expression !== found.node.attrs.expression) {
      tr = tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, expression });
      changed = true;
    }
  }
  if (changed) editor.view.dispatch(tr);
}

async function evaluateSheet(blocks: SheetBlock[]): Promise<CalcResult[]> {
  if (!(typeof window !== "undefined" && isTauri())) {
    return blocks.map((b) => ({
      id: b.id,
      defines: null,
      uses: [],
      value: null,
      error: m.math.evaluationDesktopOnly,
    }));
  }
  try {
    return await invoke<CalcResult[]>("evaluate_sheet", { blocks, locale: i18n.locale });
  } catch (e) {
    const error = String(e);
    return blocks.map((b) => ({ id: b.id, defines: null, uses: [], value: null, error }));
  }
}

/** Evalúa el documento cuando cambian sus cálculos (o el idioma). */
function sheetPlugin(editor: Editor) {
  return new Plugin({
    key: new PluginKey("calculationSheet"),
    view(view) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let lastSent = "";
      let seq = 0;
      // Referencias por id (ADR-0007 §2): a qué id resolvió cada bloque
      // cada nombre que usa, aprendido de la evaluación anterior — solo
      // dura la sesión de edición (nunca se guarda en el archivo; ver el
      // comentario de `SheetBlock::refs` en sheet.rs).
      const refsCache = new Map<string, Record<string, string>>();
      const run = (force = false) => {
        timer = undefined;
        if (view.isDestroyed) return;
        const blocks = collectBlocks(view.state.doc, (id) => refsCache.get(id) ?? {});
        const signature = JSON.stringify(blocks);
        if (!force && signature === lastSent) return;
        lastSent = signature;
        const mine = ++seq;
        void evaluateSheet(blocks).then((results) => {
          // Una respuesta vieja que llega tarde no pisa a una más nueva.
          if (mine !== seq || view.isDestroyed) return;
          for (const r of results) refsCache.set(r.id, r.resolvedRefs ?? {});
          calculationResults.set(editor, results);
          // Si alguna referencia sobrevivió a un renombrado, reescribe el
          // texto para que diga el nombre nuevo (dispara su propio cambio
          // de documento, que reevalúa una vez más y ya queda estable).
          applyRenames(editor, results);
        });
      };
      const schedule = (delay = DEBOUNCE_MS) => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(run, delay);
      };
      schedule(0);
      const offLocale = i18n.onChange(() => run(true));
      return {
        update(v, prev) {
          if (v.state.doc !== prev.doc) schedule();
        },
        destroy() {
          if (timer) clearTimeout(timer);
          offLocale();
        },
      };
    },
  });
}

function createCalculationNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;

    const dom = document.createElement("div");
    dom.className = "calculation-block";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "calculation-expression";
    input.setAttribute("aria-label", m.math.expression);
    input.placeholder = m.math.expressionPlaceholder;
    input.spellcheck = false;
    input.value = node.attrs.expression;

    const equals = document.createElement("span");
    equals.className = "calculation-equals";
    equals.textContent = "=";
    equals.setAttribute("aria-hidden", "true");

    const result = document.createElement("span");
    result.className = "calculation-result";
    result.setAttribute("role", "status");

    // Visibilidad (ADR-0007 §3): insignia visible cuando el bloque NO es
    // público (el valor por defecto) — no viaja en `renderHTML` (este
    // NodeView sustituye por completo lo que generaría al mostrarse;
    // `data-visibility` sigue guardándose para el archivo, ver
    // `renderHTML` del nodo).
    const visibilityBadge = document.createElement("span");
    visibilityBadge.className = "calculation-global-badge";

    dom.append(visibilityBadge, input, equals, result);

    const render = () => {
      const id = node.attrs.id as string;
      const r = calculationResults.get(editor, id);
      // Pendiente/obsoleto (ADR-0007 §5): el texto mostrado no cambia por
      // esto (nada que un lector de pantalla anuncie de más por cada
      // tecla) — solo el color/subrayado de calculationResults.svelte.ts.
      const transientState = calculationResults.transientState(editor, id);
      dom.classList.toggle("calculation-pending", transientState === "pending");
      dom.classList.toggle("calculation-stale", transientState === "stale");
      dom.classList.toggle("calculation-defines", !!r?.defines);
      const visibility = node.attrs.visibility as Visibility;
      visibilityBadge.hidden = visibility === "public";
      if (visibility === "global") {
        visibilityBadge.textContent = m.inspector.global;
        visibilityBadge.title = m.inspector.globalHint;
      } else if (visibility === "private") {
        visibilityBadge.textContent = m.inspector.private;
        visibilityBadge.title = m.inspector.privateHint;
      }
      if (!r) {
        result.textContent = "";
        result.removeAttribute("title");
        return;
      }
      if (r.value !== null) {
        result.textContent = formatResult(r);
        result.title = fullResult(r);
        result.classList.remove("calculation-result-error");
        result.classList.add("calculation-result-ok");
      } else {
        result.textContent = r.error ?? "";
        result.removeAttribute("title");
        result.classList.remove("calculation-result-ok");
        result.classList.add("calculation-result-error");
      }
    };
    const unsubscribe = calculationResults.subscribe(editor, render);
    render();

    const syncExpression = () => {
      const pos = getPos();
      if (typeof pos !== "number") return;
      if (input.value === node.attrs.expression) return;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          expression: input.value,
        }),
      );
      // Antes de que llegue el resultado nuevo, este bloque y sus
      // dependientes conocidos muestran que el valor en pantalla podría
      // ya no ser el correcto (ver calculationResults.svelte.ts).
      calculationResults.markEdited(editor, node.attrs.id as string);
    };
    input.addEventListener("input", syncExpression);

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        if (input.value !== node.attrs.expression) input.value = node.attrs.expression;
        render();
        return true;
      },
      destroy() {
        unsubscribe();
      },
      stopEvent: () => true,
    };
  };
}

export const Calculation = Node.create({
  name: "calculation",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: idAttribute("calc-id"),
      expression: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-expression") ?? "",
        renderHTML: (attributes: { expression: string }) => ({
          "data-expression": attributes.expression,
        }),
      },
      // Visibilidad (ADR-0007 §3): pública a su capítulo (por defecto),
      // privada a su página, o global (cualquier capítulo). Sin efecto en
      // un bloque que no define nada (una expresión sin `:=`).
      // **Esquema 6** (migración 5 → 6): `data-global="true"` (esquema 5)
      // es `global`; ausente, cualquier otra cosa o sin marca es `public`,
      // igual que antes de esta porción — no hay que reescribir nada.
      visibility: {
        default: "public" as Visibility,
        parseHTML: (element: HTMLElement): Visibility => {
          const v = element.getAttribute("data-visibility");
          if (v === "private" || v === "global") return v;
          return element.getAttribute("data-global") === "true" ? "global" : "public";
        },
        renderHTML: (attributes: { visibility: Visibility }) =>
          attributes.visibility === "public" ? {} : { "data-visibility": attributes.visibility },
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-calculation]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-calculation": "" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      // Ver insertBlockAtom.ts: no se usa `commands.insertContent` a
      // propósito (bug real de NodeSelection encontrado con esta misma
      // porción, y que resultó estar también en MathBlockExtension).
      insertCalculation: () => (props) =>
        insertBlockAtom(this.name, { expression: "", id: newId() })(props),
      setCalculationVisibility:
        (pos, value) =>
        ({ state, tr, dispatch }) => {
          const node = state.doc.nodeAt(pos);
          if (!node || node.type.name !== "calculation") return false;
          if (dispatch)
            dispatch(tr.setNodeMarkup(pos, undefined, { ...node.attrs, visibility: value }));
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name), sheetPlugin(this.editor)];
  },

  addNodeView() {
    return createCalculationNodeView();
  },
});
