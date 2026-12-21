import { Node, mergeAttributes, type Editor, type NodeViewRendererProps } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { insertBlockAtom } from "./insertBlockAtom";
import { m, i18n } from "../i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";
import {
  collectDocumentSheet,
  freeBodyEndPositionId,
  freeBodyEndValueId,
  freeBodyLengthId,
  freeBodyPositionId,
  freeBodyValueId,
  type FreeBodyRequest,
  type SheetBlock,
} from "./documentSheet";
import { calculationResults, formatResult, formatValue } from "./calculationResults.svelte";
import {
  freeBodySolutions,
  type BeamDiagram,
  type FreeBodySolution,
  type ShownQuantity,
} from "./freeBodySolutions.svelte";
import { activeEditorState } from "./activeEditorState.svelte";
import {
  registerFreeBodyHandle,
  unregisterFreeBodyHandle,
  markPendingFreeBodyActivation,
  consumePendingFreeBodyActivation,
  type FreeBodyField,
  type FreeBodyHandle,
  type FreeBodyItemKind,
} from "./freeBodyContext.svelte";

/**
 * Diagrama de cuerpo libre (M14, primera porción — ver
 * docs/adr/0015-free-body-statics.md): una barra rígida de largo `L` con
 * fuerzas (a cualquier ángulo), pares y apoyos (articulación, rodillo,
 * empotramiento). Cada magnitud, posición y el largo son expresiones con
 * unidad evaluadas por la hoja del documento (`collectDocumentSheet`); las
 * reacciones las calcula `solve_free_bodies` en Rust
 * (`engineering_core::statics`) — nunca TypeScript (ADR-0001).
 *
 * Sin arrastre en esta porción: la posición de cada elemento es un valor
 * físico con unidad ("1.5 m"), así que se edita como tal en el Inspector,
 * no como una coordenada de dibujo. El dibujo es una consecuencia de los
 * valores, nunca su fuente.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    freeBody: {
      insertFreeBody: () => ReturnType;
    };
  }
}

export type FreeBodyItem = {
  id: string;
  kind: FreeBodyItemKind;
  name: string;
  valueExpr: string;
  positionExpr: string;
  /** Grados desde +x, antihorario. Fuerza o distribuida: su dirección.
      Rodillo: la dirección de su reacción (90 = vertical hacia arriba). */
  angle: number;
  /** Solo distribuida (segunda porción): intensidad final (vacía =
      uniforme, igual a `valueExpr`) y fin del tramo (`positionExpr` es el
      inicio). Ausentes en documentos de la primera porción. */
  endValueExpr?: string;
  endPositionExpr?: string;
};

const VIEW_W = 480;
/** Alto de cada diagrama (V y M) y separación entre bloques. */
const DIAGRAM_H = 64;
const DIAGRAM_GAP = 30;
const LINE_H = 18;
/** Largo de la flecha más larga de una distribuida (la de mayor |w|). */
const SPREAD_LEN = 36;
const BAR_X0 = 60;
const BAR_X1 = 420;
const BAR_Y = 120;
const BAR_HALF = 6;
const ARROW_LEN = 56;
const REACTION_LEN = 40;
const svgNS = "http://www.w3.org/2000/svg";

const isLoad = (k: FreeBodyItemKind) => k === "force" || k === "couple" || k === "distributed";

function defaultItems(): FreeBodyItem[] {
  return [
    { id: newId(), kind: "pin", name: "A", valueExpr: "", positionExpr: "0 m", angle: 0 },
    { id: newId(), kind: "roller", name: "B", valueExpr: "", positionExpr: "4 m", angle: 90 },
    { id: newId(), kind: "force", name: "F1", valueExpr: "10 kN", positionExpr: "2 m", angle: 270 },
  ];
}

function parseItems(raw: string | null): FreeBodyItem[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(parsed) ? (parsed as FreeBodyItem[]) : [];
  } catch {
    return [];
  }
}

/** Nombre libre siguiente: fuerzas F1, F2…; pares M1, M2…; distribuidas
    q1, q2…; apoyos A, B, C… (convención de estática). Nunca repite uno en
    uso en este bloque. */
function nextName(items: FreeBodyItem[], kind: FreeBodyItemKind): string {
  const used = new Set(items.map((i) => i.name));
  if (isLoad(kind)) {
    const letter = kind === "force" ? "F" : kind === "couple" ? "M" : "q";
    let n = 1;
    while (used.has(`${letter}${n}`)) n++;
    return `${letter}${n}`;
  }
  for (let c = 65; c <= 90; c++) {
    const letter = String.fromCharCode(c);
    if (!used.has(letter)) return letter;
  }
  let n = 1;
  while (used.has(`S${n}`)) n++;
  return `S${n}`;
}

function defaultItem(
  items: FreeBodyItem[],
  kind: FreeBodyItemKind,
  lengthExpr: string,
): FreeBodyItem {
  const base = { id: newId(), kind, name: nextName(items, kind), positionExpr: "0 m" };
  switch (kind) {
    case "distributed":
      // Sobre toda la barra, uniforme: el caso más común.
      return {
        ...base,
        valueExpr: "1 kN/m",
        angle: 270,
        endValueExpr: "",
        endPositionExpr: lengthExpr || "1 m",
      };
    case "force":
      return { ...base, valueExpr: "1 kN", angle: 270 };
    case "couple":
      return { ...base, valueExpr: "1 kN·m", angle: 0 };
    case "roller":
      return { ...base, valueExpr: "", angle: 90 };
    default:
      return { ...base, valueExpr: "", angle: 0 };
  }
}

/** Selección por bloque, fuera del NodeView: sobrevive a que ProseMirror
    lo recree (mismo criterio que `selectionByCircuit`). */
const selectionByBody = new Map<string, string | null>();

const SOLVE_DEBOUNCE_MS = 150;

type ShownDto = { value: number; displayValue: number; unit: string };
type FreeBodyResultDto = {
  id: string;
  loads: { id: string; value: ShownDto | null; endValue: ShownDto | null }[];
  reactions: {
    id: string;
    fx: ShownDto;
    fy: ShownDto;
    moment: ShownDto | null;
    normal: ShownDto | null;
  }[];
  residualForce: ShownDto | null;
  residualMoment: ShownDto | null;
  diagram: BeamDiagram | null;
  error: string | null;
};

async function solveFreeBodies(
  blocks: SheetBlock[],
  bodies: FreeBodyRequest[],
): Promise<FreeBodySolution[]> {
  const failed = (error: string): FreeBodySolution[] =>
    bodies.map((b) => ({
      id: b.id,
      loads: [],
      reactions: [],
      residualForce: null,
      residualMoment: null,
      diagram: null,
      error,
    }));
  if (!(typeof window !== "undefined" && isTauri())) return failed(m.math.evaluationDesktopOnly);
  try {
    return await invoke<FreeBodyResultDto[]>("solve_free_bodies", {
      blocks,
      bodies,
      locale: i18n.locale,
    });
  } catch (e) {
    return failed(String(e));
  }
}

/** Resuelve todos los cuerpos libres del documento cuando cambian sus
    valores, sus elementos o el idioma — mismo patrón que
    `circuitSolvePlugin`. */
function freeBodySolvePlugin(editor: Editor) {
  return new Plugin({
    key: new PluginKey("freeBodySolve"),
    view(view) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let lastSent = "";
      let seq = 0;
      const schedule = (delay = SOLVE_DEBOUNCE_MS, force = false) => {
        if (view.isDestroyed) return;
        const { calc, freeBodies } = collectDocumentSheet(view.state.doc, () => ({}));
        const signature = JSON.stringify({ calc, freeBodies, locale: i18n.locale });
        if (!force && signature === lastSent) return;
        lastSent = signature;
        const mine = ++seq;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          timer = undefined;
          if (view.isDestroyed || mine !== seq) return;
          const pending = freeBodies.length
            ? solveFreeBodies(calc, freeBodies)
            : Promise.resolve([]);
          void pending.then((results) => {
            if (mine !== seq || view.isDestroyed) return;
            freeBodySolutions.set(editor, results);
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

const shown = (q: ShownQuantity) =>
  q.unit ? `${formatValue(q.displayValue)} ${q.unit}` : formatValue(q.displayValue);

/** Vector unitario en coordenadas SVG (y hacia abajo) de un ángulo del
    mundo (y hacia arriba, antihorario). */
function svgDirection(angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  const x = Math.cos(rad);
  const y = -Math.sin(rad);
  const clean = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);
  return { x: clean(x), y: clean(y) };
}

function createFreeBodyNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;
    let items = parseItems(node.attrs.items);
    const getSelected = () => selectionByBody.get(node.attrs.id) ?? null;
    const setSelected = (id: string | null) => selectionByBody.set(node.attrs.id, id);

    const dom = document.createElement("div");
    dom.className = "freebody-block";

    const svg = document.createElementNS(svgNS, "svg") as SVGSVGElement;
    svg.setAttribute("class", "freebody-canvas");
    svg.setAttribute("viewBox", `0 0 ${VIEW_W} ${BAR_Y + 110}`);
    // `group` y no `img`: tiene controles enfocables adentro (mismo motivo
    // que el circuito, ADR-0014 §Cuarta porción).
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", m.freeBody.name);
    svg.tabIndex = -1;

    const liveRegion = document.createElement("div");
    liveRegion.className = "freebody-live-region";
    liveRegion.setAttribute("role", "status");
    liveRegion.setAttribute("aria-live", "polite");
    dom.append(svg, liveRegion);

    const commitAttrs = (attrs: Record<string, unknown>) => {
      const pos = getPos();
      if (typeof pos !== "number") return;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs }),
      );
    };
    const commit = (next: FreeBodyItem[]) => {
      items = next;
      commitAttrs({ items: JSON.stringify(next) });
    };

    const selectedItem = () => items.find((i) => i.id === getSelected()) ?? null;

    const result = (id: string) => calculationResults.get(editor, id);
    /** Valor SI de una expresión ya evaluada, o `null` (pendiente/error). */
    const si = (id: string): number | null => {
      const r = result(id);
      return r && !r.error && typeof r.value === "number" && Number.isFinite(r.value)
        ? r.value
        : null;
    };

    const kindLabel = (k: FreeBodyItemKind) => m.freeBody.kinds[k];
    const itemLabel = (item: FreeBodyItem, index: number) =>
      m.freeBody.itemLabel(kindLabel(item.kind), item.name, index + 1);

    function el(tag: string, attrs: Record<string, string | number>, text?: string): SVGElement {
      const e = document.createElementNS(svgNS, tag) as SVGElement;
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
      if (text !== undefined) e.textContent = text;
      return e;
    }

    /** Flecha de `from` a `to` con punta triangular en `to`. */
    function arrow(
      from: { x: number; y: number },
      to: { x: number; y: number },
      className: string,
    ): SVGElement {
      const g = el("g", { class: className, "aria-hidden": "true" });
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const head = 9;
      const base = { x: to.x - ux * head, y: to.y - uy * head };
      g.append(
        el("line", { x1: from.x, y1: from.y, x2: base.x, y2: base.y }),
        el("polygon", {
          points: [
            `${to.x},${to.y}`,
            `${base.x - uy * 4.5},${base.y + ux * 4.5}`,
            `${base.x + uy * 4.5},${base.y - ux * 4.5}`,
          ].join(" "),
        }),
      );
      return g;
    }

    /** Arco con flecha alrededor de `c`: antihorario si `ccw`. */
    function curlArrow(c: { x: number; y: number }, ccw: boolean, className: string): SVGElement {
      const g = el("g", { class: className, "aria-hidden": "true" });
      const r = 20;
      // Arco de 220° por ENCIMA del punto, entre −20° y 200°: antihorario
      // va de la derecha a la izquierda, horario al revés. `sweep-flag` 0
      // es antihorario en pantalla (SVG tiene y hacia abajo).
      const p = (deg: number) => {
        const d = svgDirection(deg);
        return { x: c.x + r * d.x, y: c.y + r * d.y };
      };
      const start = p(ccw ? -20 : 200);
      const end = p(ccw ? 200 : -20);
      g.append(
        el("path", {
          d: `M ${start.x} ${start.y} A ${r} ${r} 0 1 ${ccw ? 0 : 1} ${end.x} ${end.y}`,
          fill: "none",
        }),
      );
      // Punta tangente al final del arco, en el sentido de giro.
      const tangentDeg = ccw ? 200 + 90 : -20 - 90;
      const t = svgDirection(tangentDeg);
      const tip = { x: end.x + t.x * 2, y: end.y + t.y * 2 };
      const back = { x: tip.x - t.x * 9, y: tip.y - t.y * 9 };
      g.append(
        el("polygon", {
          points: [
            `${tip.x},${tip.y}`,
            `${back.x - t.y * 4.5},${back.y + t.x * 4.5}`,
            `${back.x + t.y * 4.5},${back.y - t.x * 4.5}`,
          ].join(" "),
        }),
      );
      return g;
    }

    /** Símbolo de apoyo en coordenadas locales (contacto en el origen,
        reacción hacia −y), rotado para que la reacción apunte a `angle`. */
    function supportSymbol(item: FreeBodyItem, at: { x: number; y: number }, selected: boolean) {
      const cls = `freebody-support${selected ? " freebody-selected" : ""}`;
      if (item.kind === "fixed") {
        // Empotramiento: pared vertical con rayado del lado exterior.
        const length = si(freeBodyLengthId(node.attrs.id));
        const x = si(freeBodyPositionId(node.attrs.id, item.id)) ?? 0;
        const side = length !== null && x > length / 2 ? 1 : -1;
        const g = el("g", { class: cls, "aria-hidden": "true" });
        g.append(el("line", { x1: at.x, y1: at.y - 26, x2: at.x, y2: at.y + 26 }));
        for (let k = -24; k <= 18; k += 10) {
          g.append(
            el("line", {
              x1: at.x,
              y1: at.y + k,
              x2: at.x + side * 9,
              y2: at.y + k + 9,
            }),
          );
        }
        return g;
      }
      const g = el("g", {
        class: cls,
        "aria-hidden": "true",
        transform: `translate(${at.x} ${at.y + BAR_HALF}) rotate(${item.kind === "roller" ? 90 - item.angle : 0})`,
      });
      g.append(el("polygon", { points: "0,0 -12,20 12,20", fill: "none" }));
      if (item.kind === "roller") {
        g.append(el("circle", { cx: -6, cy: 25, r: 4, fill: "none" }));
        g.append(el("circle", { cx: 6, cy: 25, r: 4, fill: "none" }));
        g.append(el("line", { x1: -16, y1: 30, x2: 16, y2: 30 }));
      } else {
        g.append(el("line", { x1: -16, y1: 20, x2: 16, y2: 20 }));
        for (let k = -14; k <= 10; k += 6) {
          g.append(el("line", { x1: k, y1: 20, x2: k + 5, y2: 26 }));
        }
      }
      return g;
    }

    function renderCanvas() {
      // Redibujar reemplaza los blancos enfocables: si uno tenía el foco,
      // se lo devuelve al nuevo del mismo elemento (si no, Tab seguiría
      // desde el <body> y el teclado perdería su lugar).
      const focused = document.activeElement;
      const focusedItem =
        focused instanceof SVGElement && svg.contains(focused)
          ? focused.getAttribute("data-item-id")
          : null;
      svg.replaceChildren();
      const bodyId = node.attrs.id as string;
      const solution = freeBodySolutions.get(editor, bodyId);
      const lengthResult = result(freeBodyLengthId(bodyId));
      const length = si(freeBodyLengthId(bodyId));
      const selected = getSelected();

      // Barra: siempre visible (es el cuerpo), aunque su largo todavía no
      // tenga valor.
      svg.append(
        el("rect", {
          class: `freebody-bar${selected === null ? "" : ""}`,
          x: BAR_X0,
          y: BAR_Y - BAR_HALF,
          width: BAR_X1 - BAR_X0,
          height: BAR_HALF * 2,
          "aria-hidden": "true",
        }),
      );
      svg.append(
        el(
          "text",
          {
            class: lengthResult?.error
              ? "freebody-value freebody-value-error"
              : "freebody-dimension",
            x: (BAR_X0 + BAR_X1) / 2,
            y: BAR_Y + 58,
            "text-anchor": "middle",
            "aria-hidden": "true",
          },
          lengthResult?.error ?? (lengthResult ? `L = ${formatResult(lengthResult)}` : ""),
        ),
      );

      if (solution?.error) {
        svg.append(
          el(
            "text",
            { class: "freebody-diagnostic", x: 10, y: 18, "aria-hidden": "true" },
            solution.error,
          ),
        );
      }

      const px = (x: number) =>
        length && length > 0 ? BAR_X0 + (x / length) * (BAR_X1 - BAR_X0) : BAR_X0;
      const reactionsById = new Map((solution?.reactions ?? []).map((r) => [r.id, r]));
      const loadValues = new Map((solution?.loads ?? []).map((l) => [l.id, l]));

      items.forEach((item, index) => {
        const x = si(freeBodyPositionId(bodyId, item.id));
        const isSelected = item.id === selected;
        if (x === null || length === null) return;
        const at = { x: px(x), y: BAR_Y };
        let labelAt = { x: at.x, y: at.y + 52 };
        let anchor: "start" | "middle" = "middle";
        let hit = { x: at.x, y: at.y + 18 };

        if (item.kind === "force") {
          // Magnitud negativa = sentido opuesto (misma convención que el
          // núcleo): el dibujo la muestra como realmente actúa.
          const magnitude = si(freeBodyValueId(bodyId, item.id));
          const dir = svgDirection(item.angle + (magnitude !== null && magnitude < 0 ? 180 : 0));
          const tip = { x: at.x - dir.x * BAR_HALF, y: at.y - dir.y * BAR_HALF };
          const tail = { x: tip.x - dir.x * ARROW_LEN, y: tip.y - dir.y * ARROW_LEN };
          svg.append(arrow(tail, tip, `freebody-load${isSelected ? " freebody-selected" : ""}`));
          labelAt = { x: tail.x - dir.x * 6, y: tail.y - dir.y * 6 - (dir.y > 0.3 ? 4 : -12) };
          hit = { x: (tail.x + tip.x) / 2, y: (tail.y + tip.y) / 2 };
        } else if (item.kind === "distributed") {
          const end = si(freeBodyEndPositionId(bodyId, item.id));
          const w1 = si(freeBodyValueId(bodyId, item.id));
          const w2 = item.endValueExpr?.trim() ? si(freeBodyEndValueId(bodyId, item.id)) : w1;
          if (end !== null && w1 !== null && w2 !== null && end > x) {
            const top = drawSpread(px(x), px(end), w1, w2, item.angle, isSelected);
            // Rótulo sobre el comienzo del tramo, alineado a la izquierda, y
            // blanco de clic a un cuarto: el centro suele estar ocupado por
            // una fuerza puntual.
            labelAt = { x: top.x, y: top.y - 8 };
            anchor = "start";
            hit = top.hit;
          } else {
            labelAt = { x: at.x, y: at.y - 30 };
            hit = { x: at.x, y: at.y - 14 };
          }
        } else if (item.kind === "couple") {
          const moment = si(freeBodyValueId(bodyId, item.id));
          svg.append(
            curlArrow(
              at,
              moment === null || moment >= 0,
              `freebody-load${isSelected ? " freebody-selected" : ""}`,
            ),
          );
          labelAt = { x: at.x, y: at.y - 28 };
          hit = at;
        } else {
          svg.append(supportSymbol(item, at, isSelected));
        }

        // Rótulo: nombre y valor (cargas) o solo el nombre (apoyos).
        if (isLoad(item.kind)) {
          const r = result(freeBodyValueId(bodyId, item.id));
          const fromSolver = loadValues.get(item.id);
          const text = r?.error
            ? r.error
            : fromSolver?.value
              ? `${item.name} = ${loadText(fromSolver.value, fromSolver.endValue)}`
              : item.name;
          svg.append(
            el(
              "text",
              {
                class: r?.error ? "freebody-value freebody-value-error" : "freebody-value",
                x: labelAt.x,
                y: labelAt.y,
                "text-anchor": anchor,
                "aria-hidden": "true",
              },
              text,
            ),
          );
        } else {
          svg.append(
            el(
              "text",
              {
                class: "freebody-value",
                x: at.x + (item.kind === "fixed" ? 0 : 18),
                y: at.y + (item.kind === "fixed" ? 42 : 38),
                "text-anchor": "middle",
                "aria-hidden": "true",
              },
              item.name,
            ),
          );
          // Reacciones calculadas: flechas de las componentes no nulas.
          const reaction = reactionsById.get(item.id);
          if (reaction) {
            const rx = reaction.fx.value;
            const ry = reaction.fy.value;
            // Las flechas de reacción van FUERA del símbolo del apoyo (debajo
            // para la vertical, a un lado para la horizontal), sobre su misma
            // línea de acción: dibujadas encima quedaban tapadas por él.
            const gap = 36;
            if (Math.abs(ry) > 0) {
              const up = ry > 0;
              const near = at.y + gap;
              const far = near + REACTION_LEN;
              svg.append(
                arrow(
                  { x: at.x, y: up ? far : near },
                  { x: at.x, y: up ? near : far },
                  "freebody-reaction",
                ),
              );
            }
            if (Math.abs(rx) > 0) {
              const right = rx > 0;
              const near = at.x - 18;
              const far = near - REACTION_LEN;
              svg.append(
                arrow(
                  { x: right ? far : near, y: at.y },
                  { x: right ? near : far, y: at.y },
                  "freebody-reaction",
                ),
              );
            }
            if (reaction.moment && Math.abs(reaction.moment.value) > 0) {
              svg.append(curlArrow(at, reaction.moment.value > 0, "freebody-reaction"));
            }
          }
        }

        // Blanco de clic/foco: un control real por elemento.
        const target = el("circle", {
          class: "freebody-hitarea",
          cx: hit.x,
          cy: hit.y,
          r: 16,
          role: "button",
          tabindex: 0,
          "aria-label": itemLabel(item, index),
          "aria-pressed": String(isSelected),
          "data-item-id": item.id,
        });
        target.addEventListener("mousedown", (event) => {
          event.preventDefault();
          event.stopPropagation();
          select(item.id);
        });
        target.addEventListener("focus", () => {
          if (getSelected() !== item.id) select(item.id, false);
        });
        svg.append(target);
      });

      // Resultados en texto: una línea por apoyo y una por extremo de los
      // diagramas, debajo del dibujo. El alto del lienzo crece con ellos.
      let y = BAR_Y + 104;
      const lines = reactionLines(solution);
      const diagram = solution && !solution.error ? solution.diagram : null;
      const extremes = diagram ? extremeLines(diagram) : [];
      for (const line of [...lines, ...extremes]) {
        svg.append(el("text", { class: "freebody-result", x: 10, y, "aria-hidden": "true" }, line));
        y += LINE_H;
      }
      if (diagram) {
        y += DIAGRAM_GAP - LINE_H;
        y = drawDiagram(diagram, "shear", y, px) + DIAGRAM_GAP;
        y = drawDiagram(diagram, "moment", y, px) + DIAGRAM_GAP - 6;
      }
      if (solution && !solution.error && solution.residualForce && solution.residualMoment) {
        svg.append(
          el(
            "text",
            { class: "freebody-residual", x: 10, y, "aria-hidden": "true" },
            m.freeBody.residual(shown(solution.residualForce), shown(solution.residualMoment)),
          ),
        );
        y += LINE_H;
      }
      svg.setAttribute("viewBox", `0 0 ${VIEW_W} ${Math.max(y, BAR_Y + 110)}`);
      liveRegion.textContent = solution?.error ?? [...lines, ...extremes].join("; ");
      if (focusedItem) {
        (svg.querySelector(`[data-item-id="${focusedItem}"]`) as SVGElement | null)?.focus({
          preventScroll: true,
        });
      }
    }

    function reactionLines(solution: FreeBodySolution | undefined): string[] {
      if (!solution || solution.error) return [];
      return solution.reactions.map((r) => {
        const item = items.find((i) => i.id === r.id);
        const name = item?.name || "?";
        const parts = [`${name}x = ${shown(r.fx)}`, `${name}y = ${shown(r.fy)}`];
        if (r.normal) parts.push(`${name}n = ${shown(r.normal)}`);
        if (r.moment) parts.push(`M${name} = ${shown(r.moment)}`);
        return `${name}: ${parts.join(" · ")}`;
      });
    }

    function extremeLines(d: BeamDiagram): string[] {
      const at = (e: BeamDiagram["maxShear"]) => `${shown(e.value)} (x = ${shown(e.x)})`;
      // Solo los extremos que existen: "Mmín = 0" en una viga sin momento
      // negativo es ruido. Sin ningún momento, se dice "Mmáx = 0".
      const moments: string[] = [];
      if (d.maxMoment.value.value > 0) moments.push(m.freeBody.momentMax(at(d.maxMoment)));
      if (d.minMoment.value.value < 0) moments.push(m.freeBody.momentMin(at(d.minMoment)));
      if (!moments.length) moments.push(m.freeBody.momentMax(at(d.maxMoment)));
      return [m.freeBody.shearExtreme(at(d.maxShear)), moments.join(" · ")];
    }

    /** Rótulo de una carga: "2 kN/m" (uniforme) o "1 → 3 kN/m". */
    function loadText(value: ShownQuantity, end: ShownQuantity | null): string {
      if (!end || end.value === value.value) return shown(value);
      return end.unit === value.unit
        ? `${formatValue(value.displayValue)} → ${shown(end)}`
        : `${shown(value)} → ${shown(end)}`;
    }

    /** Carga distribuida entre `xa` y `xb` (px): flechas a lo largo de su
        dirección, de largo proporcional a la intensidad, y la línea que une
        sus colas. Devuelve dónde rotularla (su comienzo, a la altura de la
        flecha más alta) y dónde poner su blanco de clic. */
    function drawSpread(
      xa: number,
      xb: number,
      w1: number,
      w2: number,
      angle: number,
      selected: boolean,
    ): { x: number; y: number; hit: { x: number; y: number } } {
      const g = el("g", {
        class: `freebody-load freebody-spread${selected ? " freebody-selected" : ""}`,
        "aria-hidden": "true",
      });
      const dir = svgDirection(angle);
      const wmax = Math.max(Math.abs(w1), Math.abs(w2)) || 1;
      const count = Math.max(2, Math.round((xb - xa) / 24) + 1);
      const tails: { x: number; y: number }[] = [];
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const w = w1 + (w2 - w1) * t;
        // Intensidad negativa = sentido opuesto, igual que una fuerza.
        const sign = w < 0 ? -1 : 1;
        const len = (Math.abs(w) / wmax) * SPREAD_LEN;
        const base = { x: xa + (xb - xa) * t, y: BAR_Y };
        const tip = { x: base.x - sign * dir.x * BAR_HALF, y: base.y - sign * dir.y * BAR_HALF };
        const tail = { x: tip.x - sign * dir.x * len, y: tip.y - sign * dir.y * len };
        tails.push(tail);
        if (len > 10) g.append(arrow(tail, tip, ""));
      }
      g.append(
        el("polyline", {
          points: tails.map((p) => `${p.x},${p.y}`).join(" "),
          fill: "none",
        }),
      );
      svg.append(g);
      const topY = Math.min(...tails.map((p) => p.y), BAR_Y - BAR_HALF);
      const quarter = tails[Math.floor((tails.length - 1) / 4)];
      return { x: xa, y: topY, hit: { x: quarter.x, y: (quarter.y + BAR_Y) / 2 } };
    }

    /** Un diagrama (V o M) desde `top` (px), con el eje x alineado a la
        barra: línea base en 0, área sombreada y rótulo. Positivo hacia
        arriba. Devuelve el borde inferior. */
    function drawDiagram(
      d: BeamDiagram,
      which: "shear" | "moment",
      top: number,
      px: (x: number) => number,
    ): number {
      const values = d.points.map((p) => p[which]);
      const peak = Math.max(...values.map(Math.abs));
      const base = top + DIAGRAM_H / 2;
      const yOf = (v: number) => (peak > 0 ? base - (v / peak) * (DIAGRAM_H / 2) : base);
      const g = el("g", {
        class: `freebody-diagram freebody-diagram-${which}`,
        "aria-hidden": "true",
      });
      const path = d.points.map((p, i) => `${i ? "L" : "M"} ${px(p.x)} ${yOf(p[which])}`).join(" ");
      const first = d.points[0];
      const last = d.points[d.points.length - 1];
      g.append(
        el("path", {
          class: "freebody-diagram-area",
          d: `M ${px(first.x)} ${base} ${path.replace(/^M/, "L")} L ${px(last.x)} ${base} Z`,
        }),
        el("line", { class: "freebody-diagram-axis", x1: BAR_X0, y1: base, x2: BAR_X1, y2: base }),
        el("path", { class: "freebody-diagram-curve", d: path, fill: "none" }),
        el(
          "text",
          { class: "freebody-diagram-label", x: 10, y: base + 4 },
          which === "shear" ? m.freeBody.shearShort : m.freeBody.momentShort,
        ),
      );
      // Valor de los extremos junto a la curva (el texto completo, con su
      // posición, ya está arriba: esto solo orienta la lectura).
      const marks =
        which === "shear"
          ? [d.maxShear]
          : [d.maxMoment, d.minMoment].filter((e) => e.value.value !== 0);
      const seen = new Set<string>();
      for (const e of marks) {
        const key = `${e.x.value}:${e.value.value}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const above = e.value.value >= 0;
        g.append(
          el(
            "text",
            {
              class: "freebody-diagram-value",
              x: Math.min(Math.max(px(e.x.value), BAR_X0 + 24), BAR_X1 - 24),
              y: yOf(e.value.value) + (above ? -4 : 12),
              "text-anchor": "middle",
            },
            shown(e.value),
          ),
        );
      }
      svg.append(g);
      return top + DIAGRAM_H;
    }

    const render = () => {
      renderCanvas();
      activeEditorState.bumpVersion();
    };

    function select(id: string | null, refocus = true) {
      setSelected(id);
      render();
      if (!refocus) return;
      const target = id ? (svg.querySelector(`[data-item-id="${id}"]`) as SVGElement | null) : null;
      (target ?? svg).focus({ preventScroll: true });
    }

    svg.addEventListener("mousedown", (event) => {
      if ((event.target as Element).closest(".freebody-hitarea")) return;
      event.preventDefault();
      select(null);
    });

    render();
    const offResults = calculationResults.subscribe(editor, renderCanvas);
    const offSolutions = freeBodySolutions.subscribe(editor, renderCanvas);

    const handle: FreeBodyHandle = {
      addItem(kind) {
        const item = defaultItem(items, kind, String(node.attrs.length ?? ""));
        setSelected(item.id);
        commit([...items, item]);
        render();
        (svg.querySelector(`[data-item-id="${item.id}"]`) as SVGElement | null)?.focus({
          preventScroll: true,
        });
      },
      get canDelete() {
        return !!selectedItem();
      },
      deleteSelected() {
        const id = getSelected();
        if (!id) return;
        setSelected(null);
        commit(items.filter((i) => i.id !== id));
        render();
        svg.focus({ preventScroll: true });
      },
      get selected() {
        const item = selectedItem();
        if (!item) return { kind: "body" as const, lengthExpr: String(node.attrs.length ?? "") };
        return {
          kind: item.kind,
          name: item.name,
          valueExpr: item.valueExpr,
          positionExpr: item.positionExpr,
          angle: item.angle,
          endValueExpr: item.endValueExpr ?? "",
          endPositionExpr: item.endPositionExpr ?? "",
        };
      },
      setSelectedField(patch: FreeBodyField) {
        if (patch.lengthExpr !== undefined) {
          commitAttrs({ length: patch.lengthExpr });
          return;
        }
        const item = selectedItem();
        if (!item) return;
        const { lengthExpr: _ignored, ...rest } = patch;
        void _ignored;
        if (rest.angle !== undefined && !Number.isFinite(rest.angle)) return;
        commit(items.map((i) => (i.id === item.id ? { ...i, ...rest } : i)));
      },
    };
    registerFreeBodyHandle(dom, handle);
    consumePendingFreeBodyActivation(node.attrs.id, handle);

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        items = parseItems(node.attrs.items);
        const sel = getSelected();
        if (sel && !items.some((i) => i.id === sel)) setSelected(null);
        render();
        return true;
      },
      destroy() {
        offResults();
        offSolutions();
        unregisterFreeBodyHandle(dom, handle);
      },
      stopEvent: () => true,
      ignoreMutation: () => true,
    };
  };
}

export const FreeBody = Node.create({
  name: "freeBody",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: idAttribute("freebody-id"),
      length: {
        default: "4 m",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-length") ?? "4 m",
        renderHTML: (attributes: { length: string }) => ({ "data-length": attributes.length }),
      },
      items: {
        default: "[]",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-items") ?? "[]",
        renderHTML: (attributes: { items: string }) => ({ "data-items": attributes.items }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-freebody]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-freebody": "" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      insertFreeBody: () => (props) => {
        const id = newId();
        markPendingFreeBodyActivation(id);
        return insertBlockAtom(this.name, {
          id,
          length: "4 m",
          items: JSON.stringify(defaultItems()),
        })(props);
      },
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name), freeBodySolvePlugin(this.editor)];
  },

  addNodeView() {
    return createFreeBodyNodeView();
  },
});
