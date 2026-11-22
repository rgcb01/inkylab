import { Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { insertBlockAtom } from "./insertBlockAtom";
import { m, i18n } from "../i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Bloque de gráfica de función (M11, primera porción): traza `y = f(x)` en
 * un rango, muestreando con el mismo núcleo del cálculo vivo
 * (`engineering-core::plot`, que reusa `expression.rs`) — nada de álgebra
 * duplicada en TypeScript (ADR-0001).
 *
 * A diferencia de `CalculationExtension`, cada gráfica se evalúa SOLA (su
 * expresión, su rango): no participa todavía de un grafo compartido con el
 * resto del documento, así que no hace falta un plugin que recoja todos
 * los bloques a la vez. **Pendiente, fuera de esta porción**: referenciar
 * una variable definida en otro cálculo del documento (`y = R * x`) — eso
 * sí necesitaría integrarse con `sheet.rs`, igual que `CalculationExtension`.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    plot: {
      insertPlot: () => ReturnType;
    };
  }
}

/** Espera tras la última tecla antes de volver a muestrear. */
const DEBOUNCE_MS = 200;
/** Resolución fija de esta porción (sin control en la interfaz todavía). */
const SAMPLE_STEPS = 200;

const VIEW_W = 560;
const VIEW_H = 260;
const PAD = 28;

type PlotSampleDto = { x: number; y: number | null; error: string | null };

async function evaluatePlot(
  expression: string,
  variable: string,
  from: number,
  to: number,
): Promise<{ samples: PlotSampleDto[]; error: string | null }> {
  if (!(typeof window !== "undefined" && isTauri())) {
    return { samples: [], error: m.math.evaluationDesktopOnly };
  }
  try {
    const samples = await invoke<PlotSampleDto[]>("evaluate_plot", {
      expression,
      variable,
      from,
      to,
      steps: SAMPLE_STEPS,
      locale: i18n.locale,
    });
    return { samples, error: null };
  } catch (e) {
    return { samples: [], error: String(e) };
  }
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
    let timer: ReturnType<typeof setTimeout> | undefined;
    let seq = 0;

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

    function renderCurve(result: { samples: PlotSampleDto[]; error: string | null }) {
      svg.replaceChildren();
      if (result.error) {
        errorBanner.hidden = false;
        errorBanner.textContent = `${m.plot.errorPrefix} ${result.error}`;
        return;
      }
      errorBanner.hidden = true;
      const from = Number(node.attrs.from);
      const to = Number(node.attrs.to);
      const values = result.samples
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
      for (const s of result.samples) {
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

    const scheduleEvaluate = (immediate = false) => {
      if (timer) clearTimeout(timer);
      const run = () => {
        timer = undefined;
        const mine = ++seq;
        void evaluatePlot(
          String(node.attrs.expression),
          String(node.attrs.variable),
          Number(node.attrs.from),
          Number(node.attrs.to),
        ).then((result) => {
          if (mine !== seq) return;
          renderCurve(result);
        });
      };
      if (immediate) run();
      else timer = setTimeout(run, DEBOUNCE_MS);
    };

    const commit = (attrs: Record<string, unknown>) => {
      const pos = getPos();
      if (typeof pos !== "number") return;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs }),
      );
    };

    exprInput.addEventListener("input", () => {
      commit({ expression: exprInput.value });
      scheduleEvaluate();
    });
    const commitNumber = (input: HTMLInputElement, key: "from" | "to") => {
      const value = Number(input.value);
      if (!Number.isFinite(value)) return;
      commit({ [key]: value });
      scheduleEvaluate();
    };
    fromInput.addEventListener("input", () => commitNumber(fromInput, "from"));
    toInput.addEventListener("input", () => commitNumber(toInput, "to"));

    scheduleEvaluate(true);
    // Un error de dominio se muestra en el idioma de la interfaz (igual
    // que un cálculo): si cambia, se vuelve a pedir para traducirlo.
    const offLocale = i18n.onChange(() => scheduleEvaluate(true));

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        const changed =
          updatedNode.attrs.expression !== node.attrs.expression ||
          updatedNode.attrs.from !== node.attrs.from ||
          updatedNode.attrs.to !== node.attrs.to;
        node = updatedNode;
        if (exprInput.value !== node.attrs.expression) exprInput.value = node.attrs.expression;
        if (Number(fromInput.value) !== node.attrs.from) fromInput.value = String(node.attrs.from);
        if (Number(toInput.value) !== node.attrs.to) toInput.value = String(node.attrs.to);
        if (changed) scheduleEvaluate();
        return true;
      },
      destroy() {
        if (timer) clearTimeout(timer);
        offLocale();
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
    return [uniqueIdPlugin(this.name)];
  },

  addNodeView() {
    return createPlotNodeView();
  },
});
