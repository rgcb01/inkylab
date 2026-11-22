import { Node, mergeAttributes, type Editor, type NodeViewRendererProps } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { insertBlockAtom } from "./insertBlockAtom";
import { m, i18n } from "../i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";
import { collectDocumentSheet, type SheetBlock, type PlotNode } from "./documentSheet";
import { plotResults, type PlotResult, type PlotSample } from "./plotResults.svelte";

/**
 * Bloque de gráfica de función (M11): traza `y = f(x)` en un rango,
 * muestreando con el mismo núcleo del cálculo vivo (`engineering-core::plot`,
 * que reusa `expression.rs`) — nada de álgebra duplicada en TypeScript
 * (ADR-0001).
 *
 * **Segunda porción** (referenciar variables de otros cálculos, ADR-0010):
 * a diferencia de la primera porción, ahora SÍ hay un plugin compartido
 * (`plotPlugin`, igual que `sheetPlugin` de `CalculationExtension`): tras
 * cada cambio del documento manda TODOS los cálculos y TODAS las gráficas
 * juntos a `evaluate_plots`, que resuelve el documento una sola vez y
 * comparte el resultado entre todas las gráficas del lote — así `y = R * x`
 * ve la `R` de un cálculo del documento, con la misma regla de alcance
 * (capítulo/página) que vería un cálculo puesto en su lugar. Esto también
 * hace que una gráfica se vuelva a muestrear sola cuando cambia el cálculo
 * que referencia, no solo cuando se edita ella misma.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    plot: {
      insertPlot: () => ReturnType;
    };
  }
}

/** Espera tras el último cambio del documento antes de volver a muestrear
    todas las gráficas (igual que `CalculationExtension`'s `sheetPlugin`). */
const DEBOUNCE_MS = 200;
/** Resolución fija de esta porción (sin control en la interfaz todavía). */
const SAMPLE_STEPS = 200;

const VIEW_W = 560;
const VIEW_H = 260;
const PAD = 28;

type PlotRequestDto = {
  id: string;
  expression: string;
  variable: string;
  from: number;
  to: number;
  scope: number;
  page: number;
};

async function evaluatePlots(blocks: SheetBlock[], plots: PlotNode[]): Promise<PlotResult[]> {
  if (!(typeof window !== "undefined" && isTauri())) {
    return plots.map((p) => ({ id: p.id, samples: [], error: m.math.evaluationDesktopOnly }));
  }
  const requests: PlotRequestDto[] = plots.map((p) => ({
    id: p.id,
    expression: p.expression,
    variable: p.variable,
    from: p.from,
    to: p.to,
    scope: p.scope,
    page: p.page,
  }));
  try {
    return await invoke<PlotResult[]>("evaluate_plots", {
      blocks,
      plots: requests,
      steps: SAMPLE_STEPS,
      locale: i18n.locale,
    });
  } catch (e) {
    const error = String(e);
    return plots.map((p) => ({ id: p.id, samples: [], error }));
  }
}

/** Evalúa todas las gráficas del documento cuando cambian los cálculos, las
    gráficas (expresión o rango) o el idioma — igual que `sheetPlugin`, pero
    guardando en `plotResults` en vez de `calculationResults`. */
function plotPlugin(editor: Editor) {
  return new Plugin({
    key: new PluginKey("plotSheet"),
    view(view) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let lastSent = "";
      let seq = 0;
      const run = (force = false) => {
        timer = undefined;
        if (view.isDestroyed) return;
        // Las referencias por id (ADR-0007 §2) son cosa de un cálculo que
        // referencia a otro cálculo, no de una gráfica: aquí basta resolver
        // siempre por nombre (sin `refs`), ver el comentario del módulo.
        const { calc, plots } = collectDocumentSheet(view.state.doc, () => ({}));
        const signature = JSON.stringify({ calc, plots });
        if (!force && signature === lastSent) return;
        lastSent = signature;
        if (plots.length === 0) return;
        const mine = ++seq;
        void evaluatePlots(calc, plots).then((results) => {
          if (mine !== seq || view.isDestroyed) return;
          plotResults.set(editor, results);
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

/** Mapea un punto (x, y) del dominio al viewBox del SVG (origen abajo a la
    izquierda en el dominio, arriba a la izquierda en SVG). */
function toViewBox(
  x: number,
  y: number,
  from: number,
  to: number,
  yMin: number,
  yMax: number,
): [number, number] {
  const dx = to - from || 1;
  const dy = yMax - yMin || 1;
  const px = PAD + ((x - from) / dx) * (VIEW_W - 2 * PAD);
  const py = VIEW_H - PAD - ((y - yMin) / dy) * (VIEW_H - 2 * PAD);
  return [px, py];
}

const svgNS = "http://www.w3.org/2000/svg";

function createPlotNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;

    const dom = document.createElement("div");
    dom.className = "plot-block";

    const header = document.createElement("div");
    header.className = "plot-header";

    const fLabel = document.createElement("span");
    fLabel.className = "plot-label";
    fLabel.textContent = "f(x) =";

    const exprInput = document.createElement("input");
    exprInput.type = "text";
    exprInput.className = "plot-expression";
    exprInput.setAttribute("aria-label", m.plot.expression);
    exprInput.placeholder = m.plot.expressionPlaceholder;
    exprInput.spellcheck = false;
    exprInput.value = node.attrs.expression;

    const fromLabel = document.createElement("span");
    fromLabel.className = "plot-label";
    fromLabel.textContent = m.plot.from;
    const fromInput = document.createElement("input");
    fromInput.type = "number";
    fromInput.className = "plot-range-input";
    fromInput.setAttribute("aria-label", m.plot.from);
    fromInput.value = String(node.attrs.from);

    const toLabel = document.createElement("span");
    toLabel.className = "plot-label";
    toLabel.textContent = m.plot.to;
    const toInput = document.createElement("input");
    toInput.type = "number";
    toInput.className = "plot-range-input";
    toInput.setAttribute("aria-label", m.plot.to);
    toInput.value = String(node.attrs.to);

    header.append(fLabel, exprInput, fromLabel, fromInput, toLabel, toInput);

    const svg = document.createElementNS(svgNS, "svg") as SVGSVGElement;
    svg.setAttribute("class", "plot-canvas");
    svg.setAttribute("viewBox", `0 0 ${VIEW_W} ${VIEW_H}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", m.plot.name);

    const errorBanner = document.createElement("div");
    errorBanner.className = "plot-error";
    errorBanner.hidden = true;

    dom.append(header, svg, errorBanner);

    function renderCurve(samples: PlotSample[], error: string | null) {
      svg.replaceChildren();
      if (error) {
        errorBanner.hidden = false;
        errorBanner.textContent = `${m.plot.errorPrefix} ${error}`;
        return;
      }
      errorBanner.hidden = true;
      const from = Number(node.attrs.from);
      const to = Number(node.attrs.to);
      const values = samples
        .map((s) => s.y)
        .filter((y): y is number => y !== null && Number.isFinite(y));
      let yMin = values.length ? Math.min(...values) : -1;
      let yMax = values.length ? Math.max(...values) : 1;
      if (yMin === yMax) {
        yMin -= 1;
        yMax += 1;
      } else {
        // 8 % de margen arriba y abajo: la curva no toca el borde.
        const margin = (yMax - yMin) * 0.08;
        yMin -= margin;
        yMax += margin;
      }

      const border = document.createElementNS(svgNS, "rect");
      border.setAttribute("x", String(PAD));
      border.setAttribute("y", String(PAD));
      border.setAttribute("width", String(VIEW_W - 2 * PAD));
      border.setAttribute("height", String(VIEW_H - 2 * PAD));
      border.setAttribute("class", "plot-border");
      svg.appendChild(border);

      if (from < 0 && to > 0) {
        const [x0] = toViewBox(0, yMin, from, to, yMin, yMax);
        const line = document.createElementNS(svgNS, "line");
        line.setAttribute("x1", String(x0));
        line.setAttribute("x2", String(x0));
        line.setAttribute("y1", String(PAD));
        line.setAttribute("y2", String(VIEW_H - PAD));
        line.setAttribute("class", "plot-axis");
        svg.appendChild(line);
      }
      if (yMin < 0 && yMax > 0) {
        const [, y0] = toViewBox(from, 0, from, to, yMin, yMax);
        const line = document.createElementNS(svgNS, "line");
        line.setAttribute("x1", String(PAD));
        line.setAttribute("x2", String(VIEW_W - PAD));
        line.setAttribute("y1", String(y0));
        line.setAttribute("y2", String(y0));
        line.setAttribute("class", "plot-axis");
        svg.appendChild(line);
      }

      let current: string[] = [];
      const flush = () => {
        if (current.length < 2) {
          current = [];
          return;
        }
        const poly = document.createElementNS(svgNS, "polyline");
        poly.setAttribute("points", current.join(" "));
        poly.setAttribute("class", "plot-curve");
        svg.appendChild(poly);
        current = [];
      };
      for (const s of samples) {
        if (s.y === null || !Number.isFinite(s.y)) {
          flush();
          continue;
        }
        const [px, py] = toViewBox(s.x, s.y, from, to, yMin, yMax);
        current.push(`${px},${py}`);
      }
      flush();

      const corner = (text: string, x: number, y: number, anchor: string) => {
        const label = document.createElementNS(svgNS, "text");
        label.setAttribute("x", String(x));
        label.setAttribute("y", String(y));
        label.setAttribute("text-anchor", anchor);
        label.setAttribute("class", "plot-tick");
        label.textContent = text;
        svg.appendChild(label);
      };
      corner(formatTick(from), PAD, VIEW_H - PAD + 16, "start");
      corner(formatTick(to), VIEW_W - PAD, VIEW_H - PAD + 16, "end");
      corner(formatTick(yMax), PAD - 4, PAD + 4, "end");
      corner(formatTick(yMin), PAD - 4, VIEW_H - PAD, "end");
    }

    const render = () => {
      const id = node.attrs.id as string;
      const r = plotResults.get(editor, id);
      if (!r) {
        svg.replaceChildren();
        errorBanner.hidden = true;
        return;
      }
      renderCurve(r.samples, r.error);
    };
    const unsubscribe = plotResults.subscribe(editor, render);
    render();

    const commit = (attrs: Record<string, unknown>) => {
      const pos = getPos();
      if (typeof pos !== "number") return;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs }),
      );
    };

    // El plugin compartido (`plotPlugin`) ve cualquier cambio del documento
    // y vuelve a muestrear todas las gráficas: no hace falta pedirlo aquí.
    exprInput.addEventListener("input", () => commit({ expression: exprInput.value }));
    const commitNumber = (input: HTMLInputElement, key: "from" | "to") => {
      const value = Number(input.value);
      if (!Number.isFinite(value)) return;
      commit({ [key]: value });
    };
    fromInput.addEventListener("input", () => commitNumber(fromInput, "from"));
    toInput.addEventListener("input", () => commitNumber(toInput, "to"));

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        if (exprInput.value !== node.attrs.expression) exprInput.value = node.attrs.expression;
        if (Number(fromInput.value) !== node.attrs.from) fromInput.value = String(node.attrs.from);
        if (Number(toInput.value) !== node.attrs.to) toInput.value = String(node.attrs.to);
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

/** Número corto para una etiqueta de eje: sin ceros de más, como un
    cálculo (`formatResult`), pero sin unidad — aquí siempre es un número
    puro de la gráfica. */
function formatTick(value: number): string {
  if (!Number.isFinite(value)) return "";
  const rounded = Math.round(value * 1000) / 1000;
  return String(rounded);
}

export const Plot = Node.create({
  name: "plot",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: idAttribute("plot-id"),
      expression: {
        default: "sin(x)",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-expression") ?? "sin(x)",
        renderHTML: (attributes: { expression: string }) => ({
          "data-expression": attributes.expression,
        }),
      },
      variable: {
        default: "x",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-variable") ?? "x",
        renderHTML: (attributes: { variable: string }) => ({
          "data-variable": attributes.variable,
        }),
      },
      from: {
        default: -10,
        parseHTML: (element: HTMLElement) => Number(element.getAttribute("data-from") ?? -10),
        renderHTML: (attributes: { from: number }) => ({ "data-from": attributes.from }),
      },
      to: {
        default: 10,
        parseHTML: (element: HTMLElement) => Number(element.getAttribute("data-to") ?? 10),
        renderHTML: (attributes: { to: number }) => ({ "data-to": attributes.to }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-plot]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-plot": "" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      // Ver insertBlockAtom.ts: no se usa `commands.insertContent` a
      // propósito (bug real de NodeSelection ya encontrado con Calculation
      // y MathBlock para esta misma familia de nodo).
      insertPlot: () => (props) =>
        insertBlockAtom(this.name, {
          expression: "sin(x)",
          variable: "x",
          from: -10,
          to: 10,
          id: newId(),
        })(props),
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name), plotPlugin(this.editor)];
  },

  addNodeView() {
    return createPlotNodeView();
  },
});
