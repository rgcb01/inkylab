import { Node, mergeAttributes, type Editor, type NodeViewRendererProps } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { insertBlockAtom } from "./insertBlockAtom";
import { m, i18n } from "../i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";
import { collectDocumentSheet, type SheetBlock, type PlotNode } from "./documentSheet";
import { plotResults, type PlotResult, type PlotSample } from "./plotResults.svelte";
import { collectLinkedPlots, evaluateLinkedPlot } from "./linkedPlotEvaluation";
import { linkedDatasetChoices } from "./linkedPlotSource";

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
 *
 * **Tercera porción** (datasets, ADR-0010): `kind` alterna entre "function"
 * (lo de arriba) y "dataset" — puntos propios (`points`, una línea por
 * punto "x, y") en vez de muestrear una función; el núcleo solo los parsea
 * (`engineering_core::plot::parse_points`), sin pasar por `expression.rs`
 * ni por `sheet.rs` (no hay álgebra ni referencias que resolver, solo
 * números literales). Se dibujan como puntos sueltos, con un polígono que
 * los une si `connect` está activo.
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

// Cuarta porción (personalización, ADR-0010): el viewBox crece SOLO del
// lado donde hay algo que dibujar — una gráfica sin nada personalizado
// sigue ocupando exactamente VIEW_W×VIEW_H, cero regresión visual.
const TITLE_SPACE = 24;
const X_LABEL_SPACE = 20;
const Y_LABEL_SPACE = 16;

type PlotArea = {
  width: number;
  height: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
};

function plotArea(attrs: { title: string; xLabel: string; yLabel: string }): PlotArea {
  const topExtra = attrs.title ? TITLE_SPACE : 0;
  const leftExtra = attrs.yLabel ? Y_LABEL_SPACE : 0;
  const bottomExtra = attrs.xLabel ? X_LABEL_SPACE : 0;
  const width = VIEW_W + leftExtra;
  const height = VIEW_H + topExtra + bottomExtra;
  return {
    width,
    height,
    left: PAD + leftExtra,
    top: PAD + topExtra,
    right: width - PAD,
    bottom: height - PAD - bottomExtra,
  };
}

type PlotRequestDto = {
  id: string;
  kind: string;
  expression: string;
  variable: string;
  from: number;
  to: number;
  points: string;
  scope: number;
  page: number;
};

async function evaluatePlots(blocks: SheetBlock[], plots: PlotNode[]): Promise<PlotResult[]> {
  if (!(typeof window !== "undefined" && isTauri())) {
    return plots.map((p) => ({ id: p.id, samples: [], error: m.math.evaluationDesktopOnly }));
  }
  const requests: PlotRequestDto[] = plots.map((p) => ({
    id: p.id,
    kind: p.kind,
    expression: p.expression,
    variable: p.variable,
    from: p.from,
    to: p.to,
    points: p.points,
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
      const schedule = (delay = DEBOUNCE_MS, force = false) => {
        if (view.isDestroyed) return;
        const doc = view.state.doc;
        const { calc, plots } = collectDocumentSheet(doc, () => ({}));
        const linked = collectLinkedPlots(doc);
        const signature = JSON.stringify({ calc, plots, linked, locale: i18n.locale });
        if (!force && signature === lastSent) return;
        lastSent = signature;
        const mine = ++seq;
        if (timer) clearTimeout(timer);
        // Invalidate linked plots immediately, including the debounce window.
        // Keep unaffected legacy charts until their existing batch completes.
        const previous = plots.flatMap((plot) => {
          const result = plotResults.get(editor, plot.id);
          return result ? [result] : [];
        });
        plotResults.set(editor, previous);
        timer = setTimeout(() => {
          timer = undefined;
          if (view.isDestroyed || mine !== seq) return;
          const ordinary = plots.length ? evaluatePlots(calc, plots) : Promise.resolve([]);
          const live = Promise.all(linked.map(evaluateLinkedPlot));
          void Promise.all([ordinary, live]).then(([legacy, sources]) => {
            if (mine !== seq || view.isDestroyed) return;
            plotResults.set(editor, [...legacy, ...sources]);
          });
        }, delay);
      };
      schedule(0);
      const offLocale = i18n.onChange(() => schedule(0, true));
      return {
        update(v, prev) {
          if (v.state.doc !== prev.doc) schedule();
        },
        destroy() {
          seq++;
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
  area: PlotArea,
): [number, number] {
  const dx = to - from || 1;
  const dy = yMax - yMin || 1;
  const px = area.left + ((x - from) / dx) * (area.right - area.left);
  const py = area.bottom - ((y - yMin) / dy) * (area.bottom - area.top);
  return [px, py];
}

const svgNS = "http://www.w3.org/2000/svg";

/** Rango `[min, max]` con 8 % de margen arriba y abajo (la curva/los puntos
    no tocan el borde); si todos los valores son iguales (o no hay ninguno),
    un margen fijo de 1 a cada lado. */
function withMargin(values: number[]): [number, number] {
  let min = values.length ? Math.min(...values) : -1;
  let max = values.length ? Math.max(...values) : 1;
  if (min === max) {
    min -= 1;
    max += 1;
  } else {
    const margin = (max - min) * 0.08;
    min -= margin;
    max += margin;
  }
  return [min, max];
}

/** Rango del eje Y de un gráfico de barras (quinta porción, ADR-0010):
    SIEMPRE incluye 0 — una barra que no arranca en su línea base es la
    distorsión visual más común y más confusa que existe, así que nunca
    se deja que el margen de `withMargin` lo saque del rango. Margen de
    8 % solo del lado donde los datos realmente lo necesitan (por
    encima si hay valores positivos, por debajo si hay negativos). */
function barYRange(values: number[]): [number, number] {
  const dataMin = Math.min(0, ...values);
  const dataMax = Math.max(0, ...values);
  const span = dataMax - dataMin || 1;
  const margin = span * 0.08;
  return [dataMin === 0 ? 0 : dataMin - margin, dataMax === 0 ? 0 : dataMax + margin];
}

/** Marco común de una gráfica (borde, ejes en 0 si caen dentro del rango,
    etiqueta de las 4 esquinas) — compartido entre una curva de función y un
    dataset de puntos propios (tercera porción, ADR-0010). */
function drawFrame(
  svg: SVGSVGElement,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  area: PlotArea,
  labels: { title: string; xLabel: string; yLabel: string },
  hideXTicks = false,
) {
  const border = document.createElementNS(svgNS, "rect");
  border.setAttribute("x", String(area.left));
  border.setAttribute("y", String(area.top));
  border.setAttribute("width", String(area.right - area.left));
  border.setAttribute("height", String(area.bottom - area.top));
  border.setAttribute("class", "plot-border");
  svg.appendChild(border);

  if (xMin < 0 && xMax > 0) {
    const [x0] = toViewBox(0, yMin, xMin, xMax, yMin, yMax, area);
    const line = document.createElementNS(svgNS, "line");
    line.setAttribute("x1", String(x0));
    line.setAttribute("x2", String(x0));
    line.setAttribute("y1", String(area.top));
    line.setAttribute("y2", String(area.bottom));
    line.setAttribute("class", "plot-axis");
    svg.appendChild(line);
  }
  if (yMin < 0 && yMax > 0) {
    const [, y0] = toViewBox(xMin, 0, xMin, xMax, yMin, yMax, area);
    const line = document.createElementNS(svgNS, "line");
    line.setAttribute("x1", String(area.left));
    line.setAttribute("x2", String(area.right));
    line.setAttribute("y1", String(y0));
    line.setAttribute("y2", String(y0));
    line.setAttribute("class", "plot-axis");
    svg.appendChild(line);
  }

  const corner = (text: string, x: number, y: number, anchor: string) => {
    const label = document.createElementNS(svgNS, "text");
    label.setAttribute("x", String(x));
    label.setAttribute("y", String(y));
    label.setAttribute("text-anchor", anchor);
    label.setAttribute("class", "plot-tick");
    label.textContent = text;
    svg.appendChild(label);
  };
  if (!hideXTicks) {
    corner(formatTick(xMin), area.left, area.bottom + 16, "start");
    corner(formatTick(xMax), area.right, area.bottom + 16, "end");
  }
  corner(formatTick(yMax), area.left - 4, area.top + 4, "end");
  corner(formatTick(yMin), area.left - 4, area.bottom, "end");

  if (labels.title) {
    const title = document.createElementNS(svgNS, "text");
    title.setAttribute("x", String(area.width / 2));
    title.setAttribute("y", String(area.top - 8));
    title.setAttribute("text-anchor", "middle");
    title.setAttribute("class", "plot-title-text");
    title.textContent = labels.title;
    svg.appendChild(title);
  }
  if (labels.xLabel) {
    const xLabel = document.createElementNS(svgNS, "text");
    xLabel.setAttribute("x", String((area.left + area.right) / 2));
    xLabel.setAttribute("y", String(area.height - 4));
    xLabel.setAttribute("text-anchor", "middle");
    xLabel.setAttribute("class", "plot-axis-label");
    xLabel.textContent = labels.xLabel;
    svg.appendChild(xLabel);
  }
  if (labels.yLabel) {
    const midY = (area.top + area.bottom) / 2;
    const yLabel = document.createElementNS(svgNS, "text");
    yLabel.setAttribute("x", "12");
    yLabel.setAttribute("y", String(midY));
    yLabel.setAttribute("text-anchor", "middle");
    yLabel.setAttribute("class", "plot-axis-label");
    yLabel.setAttribute("transform", `rotate(-90 12 ${midY})`);
    yLabel.textContent = labels.yLabel;
    svg.appendChild(yLabel);
  }
}

function createPlotNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;

    const dom = document.createElement("div");
    dom.className = "plot-block";

    const header = document.createElement("div");
    header.className = "plot-header";

    const kindSelect = document.createElement("select");
    kindSelect.className = "plot-kind";
    kindSelect.setAttribute("aria-label", m.plot.kind);
    const kindOption = (value: string, label: string) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      kindSelect.appendChild(option);
    };
    kindOption("function", m.plot.kindFunction);
    kindOption("dataset", m.plot.kindDataset);
    kindOption("bars", m.plot.kindBars);
    kindOption("linked", m.plot.kindLinked);
    kindSelect.value = normalizeKind(node.attrs.kind);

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

    const functionFields = document.createElement("span");
    functionFields.className = "plot-function-fields";
    functionFields.append(fLabel, exprInput, fromLabel, fromInput, toLabel, toInput);

    const pointsInput = document.createElement("textarea");
    pointsInput.className = "plot-points";
    pointsInput.rows = 3;
    pointsInput.spellcheck = false;
    pointsInput.setAttribute("aria-label", m.plot.points);
    pointsInput.placeholder = m.plot.pointsPlaceholder;
    pointsInput.value = node.attrs.points;

    const connectLabel = document.createElement("label");
    connectLabel.className = "plot-connect-label";
    const connectInput = document.createElement("input");
    connectInput.type = "checkbox";
    connectInput.className = "plot-connect";
    connectInput.checked = Boolean(node.attrs.connect);
    connectLabel.append(connectInput, document.createTextNode(m.plot.connectPoints));

    const datasetFields = document.createElement("span");
    datasetFields.className = "plot-dataset-fields";
    const sourceFields = document.createElement("span");
    sourceFields.className = "plot-linked-fields";
    const sourceSelect = document.createElement("select");
    sourceSelect.className = "plot-source-select";
    const xSelect = document.createElement("select");
    xSelect.className = "plot-x-column";
    const ySelect = document.createElement("select");
    ySelect.className = "plot-y-column";
    sourceFields.append(sourceSelect, xSelect, ySelect);
    datasetFields.append(pointsInput, sourceFields, connectLabel);

    type Option = { value: string; label: string; disabled?: boolean };
    function syncOptions(select: HTMLSelectElement, choices: Option[], value: string) {
      const signature = JSON.stringify(choices);
      if (select.dataset.options !== signature) {
        select.replaceChildren();
        for (const choice of choices) {
          const option = document.createElement("option");
          option.value = choice.value;
          option.textContent = choice.label;
          option.disabled = Boolean(choice.disabled);
          select.appendChild(option);
        }
        select.dataset.options = signature;
      }
      if (select.value !== value) select.value = value;
    }
    const refreshSources = () => {
      if (normalizeKind(node.attrs.kind) !== "linked") return;
      sourceSelect.setAttribute("aria-label", m.plot.sourceDataset);
      xSelect.setAttribute("aria-label", m.plot.sourceX);
      ySelect.setAttribute("aria-label", m.plot.sourceY);
      const choices = linkedDatasetChoices(editor.state.doc);
      const datasetId = String(node.attrs.datasetId ?? "");
      const xId = String(node.attrs.xColumnId ?? "");
      const yId = String(node.attrs.yColumnId ?? "");
      const sources: Option[] = [
        { value: "", label: m.plot.chooseDataset },
        ...choices.map((choice, index) => ({
          value: choice.id,
          label: `${m.plot.sourceDataset} ${index + 1} · ${choice.id.slice(0, 8)}`,
        })),
      ];
      const selected = choices.find((choice) => choice.id === datasetId);
      if (datasetId && !selected) {
        sources.push({ value: datasetId, label: m.plot.sourceUnavailable, disabled: true });
      }
      syncOptions(sourceSelect, sources, datasetId);

      function axes(current: string, other: string, placeholder: string): Option[] {
        const options: Option[] = [{ value: "", label: placeholder }];
        for (const column of selected?.columns ?? []) {
          const unit = column.kind.type === "number" ? column.kind.unit : "";
          options.push({
            value: column.id,
            label: `${column.label || column.id.slice(0, 8)} [${unit || "1"}] · ${column.id.slice(0, 8)}`,
            disabled: column.id === other && column.id !== current,
          });
        }
        if (current && !options.some((option) => option.value === current)) {
          options.push({ value: current, label: m.plot.sourceUnavailable, disabled: true });
        }
        return options;
      }
      syncOptions(xSelect, axes(xId, yId, m.plot.chooseX), xId);
      syncOptions(ySelect, axes(yId, xId, m.plot.chooseY), yId);
      xSelect.disabled = !selected;
      ySelect.disabled = !selected;
    };

    const titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.className = "plot-title";
    titleInput.setAttribute("aria-label", m.plot.title);
    titleInput.placeholder = m.plot.titlePlaceholder;
    titleInput.value = node.attrs.title;

    const xLabelInput = document.createElement("input");
    xLabelInput.type = "text";
    xLabelInput.className = "plot-x-label";
    xLabelInput.setAttribute("aria-label", m.plot.xLabel);
    xLabelInput.placeholder = m.plot.xLabelPlaceholder;
    xLabelInput.value = node.attrs.xLabel;

    const yLabelInput = document.createElement("input");
    yLabelInput.type = "text";
    yLabelInput.className = "plot-y-label";
    yLabelInput.setAttribute("aria-label", m.plot.yLabel);
    yLabelInput.placeholder = m.plot.yLabelPlaceholder;
    yLabelInput.value = node.attrs.yLabel;

    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.className = "plot-color";
    colorInput.setAttribute("aria-label", m.plot.color);
    colorInput.value = node.attrs.color || "#315d70";

    const personalizationFields = document.createElement("span");
    personalizationFields.className = "plot-personalization-fields";
    personalizationFields.append(titleInput, xLabelInput, yLabelInput, colorInput);

    header.append(kindSelect, functionFields, datasetFields, personalizationFields);

    const svg = document.createElementNS(svgNS, "svg") as SVGSVGElement;
    svg.setAttribute("class", "plot-canvas");
    svg.setAttribute("viewBox", `0 0 ${VIEW_W} ${VIEW_H}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", m.plot.name);

    const errorBanner = document.createElement("div");
    errorBanner.className = "plot-error";
    errorBanner.hidden = true;

    dom.append(header, svg, errorBanner);

    const syncKindVisibility = () => {
      const kind = normalizeKind(node.attrs.kind);
      functionFields.hidden = kind !== "function";
      datasetFields.hidden = kind === "function";
      // Barras reusa el mismo campo de texto que un dataset (quinta
      // porción, ADR-0010) — nunca un atributo nuevo, solo distinta
      // placeholder/aria-label, y sin la casilla "Unir puntos" (no tiene
      // sentido entre barras).
      connectLabel.hidden = kind === "bars";
      pointsInput.hidden = kind === "linked";
      sourceFields.hidden = kind !== "linked";
      refreshSources();
      pointsInput.placeholder = kind === "bars" ? m.plot.barsPlaceholder : m.plot.pointsPlaceholder;
      pointsInput.setAttribute("aria-label", kind === "bars" ? m.plot.bars : m.plot.points);
    };
    syncKindVisibility();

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
      const [yMin, yMax] = withMargin(
        samples.map((s) => s.y).filter((y): y is number => y !== null && Number.isFinite(y)),
      );
      const area = plotArea(node.attrs as { title: string; xLabel: string; yLabel: string });
      svg.setAttribute("viewBox", `0 0 ${area.width} ${area.height}`);
      drawFrame(svg, from, to, yMin, yMax, area, {
        title: node.attrs.title,
        xLabel: node.attrs.xLabel,
        yLabel: node.attrs.yLabel,
      });

      let current: string[] = [];
      const flush = () => {
        if (current.length < 2) {
          current = [];
          return;
        }
        const poly = document.createElementNS(svgNS, "polyline");
        poly.setAttribute("points", current.join(" "));
        poly.setAttribute("class", "plot-curve");
        if (node.attrs.color) poly.setAttribute("style", `stroke: ${node.attrs.color}`);
        svg.appendChild(poly);
        current = [];
      };
      for (const s of samples) {
        if (s.y === null || !Number.isFinite(s.y)) {
          flush();
          continue;
        }
        const [px, py] = toViewBox(s.x, s.y, from, to, yMin, yMax, area);
        current.push(`${px},${py}`);
      }
      flush();
    }

    /** Dataset (tercera porción): sin dominio continuo, los límites de cada
        eje vienen de los propios puntos; se dibujan como marcadores sueltos,
        unidos por un polígono solo si `connect` está activo. */
    function renderPoints(
      samples: PlotSample[],
      error: string | null,
      connect: boolean,
      dimensions?: PlotResult["dimensions"],
    ) {
      svg.replaceChildren();
      if (error) {
        errorBanner.hidden = false;
        errorBanner.textContent = `${m.plot.errorPrefix} ${error}`;
        return;
      }
      errorBanner.hidden = true;
      const points = samples.filter(
        (s): s is PlotSample & { y: number } =>
          s.y !== null && Number.isFinite(s.y) && Number.isFinite(s.x),
      );
      const [xMin, xMax] = withMargin(points.map((p) => p.x));
      const [yMin, yMax] = withMargin(points.map((p) => p.y));
      const labels = {
        title: String(node.attrs.title),
        xLabel: dimensions ? `${node.attrs.xLabel || "X"} [${dimensions.x}]` : node.attrs.xLabel,
        yLabel: dimensions ? `${node.attrs.yLabel || "Y"} [${dimensions.y}]` : node.attrs.yLabel,
      };
      const area = plotArea(labels);
      svg.setAttribute("viewBox", `0 0 ${area.width} ${area.height}`);
      drawFrame(svg, xMin, xMax, yMin, yMax, area, labels);

      if (connect && points.length >= 2) {
        const coords = points.map((p) =>
          toViewBox(p.x, p.y, xMin, xMax, yMin, yMax, area).join(","),
        );
        const poly = document.createElementNS(svgNS, "polyline");
        poly.setAttribute("points", coords.join(" "));
        poly.setAttribute("class", "plot-curve");
        if (node.attrs.color) poly.setAttribute("style", `stroke: ${node.attrs.color}`);
        svg.appendChild(poly);
      }
      for (const p of points) {
        const [px, py] = toViewBox(p.x, p.y, xMin, xMax, yMin, yMax, area);
        const circle = document.createElementNS(svgNS, "circle");
        circle.setAttribute("cx", String(px));
        circle.setAttribute("cy", String(py));
        circle.setAttribute("r", "3.5");
        circle.setAttribute("class", "plot-point");
        if (node.attrs.color) circle.setAttribute("style", `fill: ${node.attrs.color}`);
        svg.appendChild(circle);
      }
    }

    /** Gráfico de barras (quinta porción, ADR-0010): eje X categórico
        (un carril por barra, sin significado numérico — `drawFrame`
        recibe `hideXTicks = true`), eje Y SIEMPRE con 0 en rango
        (`barYRange`). Cada barra usa `toViewBox` solo para su
        coordenada Y (con un `x` de relleno, descartado) — su posición
        horizontal real es la del carril, no un valor de dominio. */
    function renderBars(samples: PlotSample[], error: string | null) {
      svg.replaceChildren();
      if (error) {
        errorBanner.hidden = false;
        errorBanner.textContent = `${m.plot.errorPrefix} ${error}`;
        return;
      }
      errorBanner.hidden = true;
      const bars = samples.filter(
        (s): s is PlotSample & { y: number; label: string } =>
          s.y !== null && Number.isFinite(s.y) && typeof s.label === "string",
      );
      const n = bars.length || 1;
      const [yMin, yMax] = barYRange(bars.map((b) => b.y));
      const area = plotArea(node.attrs as { title: string; xLabel: string; yLabel: string });
      svg.setAttribute("viewBox", `0 0 ${area.width} ${area.height}`);
      drawFrame(
        svg,
        0,
        n,
        yMin,
        yMax,
        area,
        { title: node.attrs.title, xLabel: node.attrs.xLabel, yLabel: node.attrs.yLabel },
        true,
      );

      const slotWidth = (area.right - area.left) / n;
      const barWidth = slotWidth * 0.6;
      const [, yZero] = toViewBox(0, 0, 0, n, yMin, yMax, area);
      bars.forEach((bar, i) => {
        const px = area.left + slotWidth * (i + 0.5);
        const [, yValue] = toViewBox(0, bar.y, 0, n, yMin, yMax, area);
        const rect = document.createElementNS(svgNS, "rect");
        rect.setAttribute("x", String(px - barWidth / 2));
        rect.setAttribute("y", String(Math.min(yZero, yValue)));
        rect.setAttribute("width", String(barWidth));
        rect.setAttribute("height", String(Math.abs(yValue - yZero)));
        rect.setAttribute("class", "plot-bar");
        if (node.attrs.color) rect.setAttribute("style", `fill: ${node.attrs.color}`);
        svg.appendChild(rect);

        const label = document.createElementNS(svgNS, "text");
        label.setAttribute("x", String(px));
        label.setAttribute("y", String(area.bottom + 16));
        label.setAttribute("text-anchor", "middle");
        label.setAttribute("class", "plot-tick");
        label.textContent = bar.label;
        svg.appendChild(label);
      });
    }

    const render = () => {
      const id = node.attrs.id as string;
      const r = plotResults.get(editor, id);
      if (!r) {
        svg.replaceChildren();
        errorBanner.hidden = true;
        return;
      }
      const kind = normalizeKind(node.attrs.kind);
      if (kind === "bars") {
        renderBars(r.samples, r.error);
      } else if (kind === "dataset" || kind === "linked") {
        renderPoints(r.samples, r.error, Boolean(node.attrs.connect), r.dimensions);
      } else {
        renderCurve(r.samples, r.error);
      }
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
    kindSelect.addEventListener("change", () => commit({ kind: kindSelect.value }));
    sourceSelect.addEventListener("change", () =>
      commit({ datasetId: sourceSelect.value || null, xColumnId: null, yColumnId: null }),
    );
    xSelect.addEventListener("change", () => commit({ xColumnId: xSelect.value || null }));
    ySelect.addEventListener("change", () => commit({ yColumnId: ySelect.value || null }));
    editor.on("update", refreshSources);
    const offSourcesLocale = i18n.onChange(refreshSources);
    pointsInput.addEventListener("input", () => commit({ points: pointsInput.value }));
    connectInput.addEventListener("change", () => commit({ connect: connectInput.checked }));
    titleInput.addEventListener("input", () => commit({ title: titleInput.value }));
    xLabelInput.addEventListener("input", () => commit({ xLabel: xLabelInput.value }));
    yLabelInput.addEventListener("input", () => commit({ yLabel: yLabelInput.value }));
    colorInput.addEventListener("input", () => commit({ color: colorInput.value }));

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        if (exprInput.value !== node.attrs.expression) exprInput.value = node.attrs.expression;
        if (Number(fromInput.value) !== node.attrs.from) fromInput.value = String(node.attrs.from);
        if (Number(toInput.value) !== node.attrs.to) toInput.value = String(node.attrs.to);
        const kind = normalizeKind(node.attrs.kind);
        if (kindSelect.value !== kind) kindSelect.value = kind;
        if (pointsInput.value !== node.attrs.points) pointsInput.value = node.attrs.points;
        if (connectInput.checked !== Boolean(node.attrs.connect)) {
          connectInput.checked = Boolean(node.attrs.connect);
        }
        if (titleInput.value !== node.attrs.title) titleInput.value = node.attrs.title;
        if (xLabelInput.value !== node.attrs.xLabel) xLabelInput.value = node.attrs.xLabel;
        if (yLabelInput.value !== node.attrs.yLabel) yLabelInput.value = node.attrs.yLabel;
        const colorValue = node.attrs.color || "#315d70";
        if (colorInput.value !== colorValue) colorInput.value = colorValue;
        syncKindVisibility();
        render();
        return true;
      },
      destroy() {
        unsubscribe();
        editor.off("update", refreshSources);
        offSourcesLocale();
      },
      stopEvent: () => true,
    };
  };
}

/** `kind` normalizado a los tres valores reales — cualquier otra cosa
    (incluido un archivo de antes de la quinta porción, sin este valor
    todavía) cae a `"function"`, el default de siempre. */
function normalizeKind(kind: string): "function" | "dataset" | "bars" | "linked" {
  if (kind === "dataset" || kind === "bars" || kind === "linked") return kind;
  return "function";
}

/** Número corto para una etiqueta de eje: sin ceros de más, como un
    cálculo (`formatResult`), pero sin unidad — aquí siempre es un número
    puro de la gráfica. */
function formatTick(value: number): string {
  if (!Number.isFinite(value)) return "";
  if (value !== 0 && (Math.abs(value) < 0.001 || Math.abs(value) >= 1e9)) {
    return value.toExponential(2);
  }
  const rounded = Math.round(value * 1000) / 1000;
  return String(rounded);
}

function linkedIdAttribute(html: string, key: string) {
  const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  return {
    default: null,
    parseHTML: (element: HTMLElement) => {
      const value = element.getAttribute(`data-${html}`);
      return value && pattern.test(value) ? value : null;
    },
    renderHTML: (attrs: Record<string, unknown>) =>
      typeof attrs[key] === "string" && pattern.test(attrs[key])
        ? { [`data-${html}`]: attrs[key] }
        : {},
  };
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
      // Tercera porción (datasets, ADR-0010): aditivo, sin cambio de
      // esquema — un archivo sin estos atributos es una gráfica de función
      // de siempre (igual criterio que el salto de página manual, M05).
      // Quinta porción: "bars" se guarda igual que "dataset" ya se
      // guardaba — cualquier valor no vacío se persiste tal cual.
      kind: {
        default: "function",
        parseHTML: (element: HTMLElement) => {
          const value = element.getAttribute("data-kind");
          return normalizeKind(value ?? "");
        },
        renderHTML: (attributes: { kind: string }) =>
          normalizeKind(attributes.kind) !== "function" ? { "data-kind": attributes.kind } : {},
      },
      datasetId: linkedIdAttribute("dataset-id", "datasetId"),
      xColumnId: linkedIdAttribute("x-column-id", "xColumnId"),
      yColumnId: linkedIdAttribute("y-column-id", "yColumnId"),
      points: {
        default: "0, 0\n1, 1\n2, 4",
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-points") ?? "0, 0\n1, 1\n2, 4",
        renderHTML: (attributes: { points: string }) => ({ "data-points": attributes.points }),
      },
      connect: {
        default: false,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-connect") === "true",
        renderHTML: (attributes: { connect: boolean }) =>
          attributes.connect ? { "data-connect": "true" } : {},
      },
      // Cuarta porción (personalización, ADR-0010): los cuatro, aditivos y
      // vacíos por defecto — un archivo guardado antes de esta porción
      // sigue abriendo con el mismo aspecto (nada personalizado).
      title: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-title") ?? "",
        renderHTML: (attributes: { title: string }) =>
          attributes.title ? { "data-title": attributes.title } : {},
      },
      xLabel: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-x-label") ?? "",
        renderHTML: (attributes: { xLabel: string }) =>
          attributes.xLabel ? { "data-x-label": attributes.xLabel } : {},
      },
      yLabel: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-y-label") ?? "",
        renderHTML: (attributes: { yLabel: string }) =>
          attributes.yLabel ? { "data-y-label": attributes.yLabel } : {},
      },
      color: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-color") ?? "",
        renderHTML: (attributes: { color: string }) =>
          attributes.color ? { "data-color": attributes.color } : {},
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
