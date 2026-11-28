import { Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import { insertBlockAtom } from "./insertBlockAtom";
import { m } from "../i18n/index.svelte";
import { idAttribute, newId, uniqueIdPlugin } from "./uniqueIds";

/**
 * Bloque de diagrama vectorial (M12 — ADR-0011): formas geométricas simples
 * (rectángulo, línea), seleccionables, que se mueven arrastrando (con vista
 * previa local, sin IPC) y se editan con entrada numérica exacta. Sin
 * conectores, restricciones ni cotas con unidad todavía — ADR-0011 decide
 * que esa lógica, cuando exista, va a `engineering-core` (Rust); mientras
 * un diagrama sea solo geometría suelta no hay álgebra que mover ahí, así
 * que la primera porción fue, a propósito, 100 % TypeScript/SVG, igual
 * criterio que la primera porción de tablas (M10) no tocó Rust hasta que
 * hizo falta de verdad.
 *
 * Un arrastre no genera una transacción por cada `mousemove`: se previsualiza
 * localmente (`current`, fuera del documento) y se confirma una sola vez al
 * soltar el mouse (`commit`) — un solo paso de deshacer por arrastre, mismo
 * principio que el debounce del cálculo vivo llevado a su extremo natural
 * (ver ADR-0011 §Por qué).
 *
 * **Segunda porción** (snapping a grilla, ADR-0011 §Enmienda): arrastrar
 * una forma ajusta su posición al punto de grilla más cercano — pero,
 * a diferencia de lo que anticipaba ADR-0011 originalmente, esto NO pasó a
 * `engineering-core`: redondear a un múltiplo de grilla es aritmética
 * trivial (no álgebra de negocio con unidades ni restricciones), y
 * calcularlo en Rust habría exigido un viaje de ida y vuelta por IPC en
 * CADA `mousemove` del arrastre para que la vista previa realmente
 * "enganche" en vivo — justo lo que ADR-0011 ya había descartado por
 * rendimiento. La entrada numérica exacta de los campos sigue sin
 * snapping (es, a propósito, la vía para un valor que no cae en la
 * grilla).
 *
 * **Tercera porción** (snapping a otras formas, mismo criterio que la
 * segunda): arrastrar también engancha a una esquina/extremo de OTRA
 * forma del mismo diagrama cuando cae a menos de `SNAP_RADIUS` — y gana
 * sobre la grilla dentro de ese radio, porque alinear con algo que ya
 * está dibujado suele ser lo que de verdad se buscaba. Sigue siendo pura
 * aritmética de distancias entre coordenadas sueltas (sin unidad), así
 * que sigue en TypeScript por el mismo motivo de la Enmienda.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    diagram: {
      insertDiagram: () => ReturnType;
    };
  }
}

export type RectShape = {
  id: string;
  kind: "rect";
  x: number;
  y: number;
  width: number;
  height: number;
};

export type LineShape = {
  id: string;
  kind: "line";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type DiagramShape = RectShape | LineShape;

const VIEW_W = 560;
const VIEW_H = 360;
/** Tamaño de la grilla (unidades del diagrama): el rectángulo por defecto
    (40, 40, 160×100) cae justo en ella a propósito, para que el primer
    diagrama ya se vea alineado. */
const GRID_SIZE = 20;
const snap = (v: number) => Math.round(v / GRID_SIZE) * GRID_SIZE;
/** Radio (unidades del diagrama) dentro del cual arrastrar engancha a una
    esquina/extremo de OTRA forma en vez de a la grilla (tercera porción). */
const SNAP_RADIUS = 12;

/** Formas por defecto al insertar: un rectángulo visible de entrada, igual
    criterio que un cálculo o una gráfica no empiezan completamente vacíos. */
function defaultShapes(): DiagramShape[] {
  return [{ id: newId(), kind: "rect", x: 40, y: 40, width: 160, height: 100 }];
}

/** Lee `shapes` del HTML: JSON inválido o ausente es un diagrama vacío,
    nunca un error (igual criterio que `normalizeHeaderFooter`, M05). */
function parseShapes(raw: string | null): DiagramShape[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DiagramShape[]) : [];
  } catch {
    return [];
  }
}

const svgNS = "http://www.w3.org/2000/svg";

/** Qué forma está seleccionada en cada diagrama, por id del BLOQUE (no de
    la instancia de `NodeView`): la selección es estado de interfaz, nunca
    un atributo del nodo (no debe generar su propio paso de deshacer), pero
    debe sobrevivir a que ProseMirror reconstruya el `NodeView` — como pasa,
    por ejemplo, al deshacer un arrastre — para no perder el resaltado de
    algo que seguía ahí. */
const selectionByDiagram = new Map<string, string | null>();

/** Punto del cliente (coordenadas de pantalla) al espacio del `viewBox` del
    SVG, independiente de a qué tamaño esté renderizado — necesario porque
    el arrastre ocurre en píxeles de pantalla pero las formas se guardan en
    unidades del diagrama. */
function clientToSvg(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const point = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: point.x, y: point.y };
}

function createDiagramNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;
    let shapes = parseShapes(node.attrs.shapes);
    const getSelected = () => selectionByDiagram.get(node.attrs.id) ?? null;
    const setSelected = (id: string | null) => selectionByDiagram.set(node.attrs.id, id);

    const dom = document.createElement("div");
    dom.className = "diagram-block";

    const toolbar = document.createElement("div");
    toolbar.className = "diagram-toolbar";

    const addRectButton = document.createElement("button");
    addRectButton.type = "button";
    addRectButton.className = "diagram-tool-button";
    addRectButton.textContent = m.diagram.addRectangle;

    const addLineButton = document.createElement("button");
    addLineButton.type = "button";
    addLineButton.className = "diagram-tool-button";
    addLineButton.textContent = m.diagram.addLine;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "diagram-tool-button";
    deleteButton.textContent = m.diagram.delete;

    toolbar.append(addRectButton, addLineButton, deleteButton);

    const fields = document.createElement("div");
    fields.className = "diagram-fields";

    const svg = document.createElementNS(svgNS, "svg") as SVGSVGElement;
    svg.setAttribute("class", "diagram-canvas");
    svg.setAttribute("viewBox", `0 0 ${VIEW_W} ${VIEW_H}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", m.diagram.name);

    dom.append(toolbar, fields, svg);

    const commit = (next: DiagramShape[]) => {
      shapes = next;
      const pos = getPos();
      if (typeof pos !== "number") return;
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          shapes: JSON.stringify(next),
        }),
      );
    };

    const selectedShape = () => shapes.find((s) => s.id === getSelected()) ?? null;

    function numberField(
      label: string,
      value: number,
      onChange: (value: number) => void,
    ): HTMLElement {
      const wrap = document.createElement("label");
      wrap.className = "diagram-field";
      const span = document.createElement("span");
      span.className = "diagram-field-label";
      span.textContent = label;
      const input = document.createElement("input");
      input.type = "number";
      input.className = "diagram-field-input";
      input.setAttribute("aria-label", label);
      input.value = String(value);
      input.addEventListener("input", () => {
        const v = Number(input.value);
        if (Number.isFinite(v)) onChange(v);
      });
      wrap.append(span, input);
      return wrap;
    }

    function renderFields() {
      fields.replaceChildren();
      const shape = selectedShape();
      if (!shape) {
        const hint = document.createElement("span");
        hint.className = "diagram-no-selection";
        hint.textContent = m.diagram.noSelection;
        fields.append(hint);
        deleteButton.disabled = true;
        return;
      }
      deleteButton.disabled = false;
      const replace = (patch: Partial<DiagramShape>) =>
        commit(shapes.map((s) => (s.id === shape.id ? ({ ...s, ...patch } as DiagramShape) : s)));
      if (shape.kind === "rect") {
        fields.append(
          numberField(m.diagram.x, shape.x, (x) => replace({ x })),
          numberField(m.diagram.y, shape.y, (y) => replace({ y })),
          numberField(m.diagram.width, shape.width, (width) => replace({ width })),
          numberField(m.diagram.height, shape.height, (height) => replace({ height })),
        );
      } else {
        fields.append(
          numberField(m.diagram.x1, shape.x1, (x1) => replace({ x1 })),
          numberField(m.diagram.y1, shape.y1, (y1) => replace({ y1 })),
          numberField(m.diagram.x2, shape.x2, (x2) => replace({ x2 })),
          numberField(m.diagram.y2, shape.y2, (y2) => replace({ y2 })),
        );
      }
    }

    const gridPatternId = `diagram-grid-${node.attrs.id}`;

    function renderShapes(preview: DiagramShape[] = shapes) {
      svg.replaceChildren();

      const defs = document.createElementNS(svgNS, "defs");
      const pattern = document.createElementNS(svgNS, "pattern");
      pattern.setAttribute("id", gridPatternId);
      pattern.setAttribute("width", String(GRID_SIZE));
      pattern.setAttribute("height", String(GRID_SIZE));
      pattern.setAttribute("patternUnits", "userSpaceOnUse");
      const dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("cx", "0.5");
      dot.setAttribute("cy", "0.5");
      dot.setAttribute("r", "0.75");
      dot.setAttribute("class", "diagram-grid-dot");
      pattern.appendChild(dot);
      defs.appendChild(pattern);
      svg.appendChild(defs);

      const gridBg = document.createElementNS(svgNS, "rect");
      gridBg.setAttribute("x", "0.5");
      gridBg.setAttribute("y", "0.5");
      gridBg.setAttribute("width", String(VIEW_W - 1));
      gridBg.setAttribute("height", String(VIEW_H - 1));
      gridBg.setAttribute("fill", `url(#${gridPatternId})`);
      svg.appendChild(gridBg);

      const border = document.createElementNS(svgNS, "rect");
      border.setAttribute("x", "0.5");
      border.setAttribute("y", "0.5");
      border.setAttribute("width", String(VIEW_W - 1));
      border.setAttribute("height", String(VIEW_H - 1));
      border.setAttribute("class", "diagram-border");
      svg.appendChild(border);

      const currentSelection = getSelected();
      for (const shape of preview) {
        const selected = shape.id === currentSelection;
        if (shape.kind === "rect") {
          const el = document.createElementNS(svgNS, "rect");
          el.setAttribute("x", String(shape.x));
          el.setAttribute("y", String(shape.y));
          el.setAttribute("width", String(Math.max(0, shape.width)));
          el.setAttribute("height", String(Math.max(0, shape.height)));
          el.setAttribute("class", selected ? "diagram-shape diagram-shape-selected" : "diagram-shape");
          el.setAttribute("data-shape-id", shape.id);
          svg.appendChild(el);
        } else {
          const el = document.createElementNS(svgNS, "line");
          el.setAttribute("x1", String(shape.x1));
          el.setAttribute("y1", String(shape.y1));
          el.setAttribute("x2", String(shape.x2));
          el.setAttribute("y2", String(shape.y2));
          el.setAttribute("class", selected ? "diagram-shape diagram-shape-selected" : "diagram-shape");
          el.setAttribute("data-shape-id", shape.id);
          // Una línea sin grosor propio es difícil de agarrar con el mouse:
          // un trazo invisible más ancho por debajo amplía el área de click
          // sin cambiar lo que se ve.
          const hit = document.createElementNS(svgNS, "line");
          hit.setAttribute("x1", String(shape.x1));
          hit.setAttribute("y1", String(shape.y1));
          hit.setAttribute("x2", String(shape.x2));
          hit.setAttribute("y2", String(shape.y2));
          hit.setAttribute("class", "diagram-shape-hitarea");
          hit.setAttribute("data-shape-id", shape.id);
          svg.appendChild(hit);
          svg.appendChild(el);
        }
      }
    }

    const render = () => {
      renderShapes();
      renderFields();
    };
    render();

    let dragging:
      | { id: string; start: { x: number; y: number }; original: DiagramShape }
      | undefined;

    /** Esquina/extremo más cercano a `(x, y)` entre TODAS las otras formas
        (excluida la que se arrastra): alinear con algo que ya está en el
        diagrama es casi siempre más útil que la grilla, así que gana
        dentro de su radio aunque la grilla también esté cerca. Sin
        ninguna dentro del radio, cae a la grilla como antes. */
    function snapAnchor(x: number, y: number, excludeId: string): { x: number; y: number } {
      let best: { x: number; y: number } | undefined;
      let bestDist = SNAP_RADIUS;
      for (const other of shapes) {
        if (other.id === excludeId) continue;
        const points =
          other.kind === "rect"
            ? [
                { x: other.x, y: other.y },
                { x: other.x + other.width, y: other.y },
                { x: other.x, y: other.y + other.height },
                { x: other.x + other.width, y: other.y + other.height },
              ]
            : [
                { x: other.x1, y: other.y1 },
                { x: other.x2, y: other.y2 },
              ];
        for (const p of points) {
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bestDist) {
            bestDist = d;
            best = p;
          }
        }
      }
      return best ?? { x: snap(x), y: snap(y) };
    }

    /** Posición arrastrada, con el punto de ANCLA de la forma (su esquina
        para un rectángulo, su primer extremo para una línea) ajustado a una
        esquina/extremo cercano de otra forma o, si no hay ninguna, a la
        grilla — el resto de la forma se traslada la misma distancia
        exacta, así que su tamaño/ángulo no cambia por el ajuste. */
    function draggedShape(original: DiagramShape, dx: number, dy: number): DiagramShape {
      if (original.kind === "rect") {
        const anchor = snapAnchor(original.x + dx, original.y + dy, original.id);
        return { ...original, x: anchor.x, y: anchor.y };
      }
      const anchor = snapAnchor(original.x1 + dx, original.y1 + dy, original.id);
      return {
        ...original,
        x1: anchor.x,
        y1: anchor.y,
        x2: anchor.x + (original.x2 - original.x1),
        y2: anchor.y + (original.y2 - original.y1),
      };
    }

    const onMouseMove = (event: MouseEvent) => {
      if (!dragging) return;
      const point = clientToSvg(svg, event.clientX, event.clientY);
      const dx = point.x - dragging.start.x;
      const dy = point.y - dragging.start.y;
      const moved = draggedShape(dragging.original, dx, dy);
      renderShapes(shapes.map((s) => (s.id === dragging!.id ? moved : s)));
    };
    const onMouseUp = (event: MouseEvent) => {
      if (!dragging) return;
      const point = clientToSvg(svg, event.clientX, event.clientY);
      const dx = point.x - dragging.start.x;
      const dy = point.y - dragging.start.y;
      const moved = draggedShape(dragging.original, dx, dy);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      dragging = undefined;
      commit(shapes.map((s) => (s.id === moved.id ? moved : s)));
      renderFields();
    };

    svg.addEventListener("mousedown", (event) => {
      const target = (event.target as Element).closest("[data-shape-id]");
      const id = target?.getAttribute("data-shape-id") ?? null;
      setSelected(id);
      renderFields();
      renderShapes();
      if (!id) return;
      const shape = shapes.find((s) => s.id === id);
      if (!shape) return;
      event.preventDefault();
      dragging = { id, start: clientToSvg(svg, event.clientX, event.clientY), original: { ...shape } };
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    });

    addRectButton.addEventListener("click", () => {
      const offset = shapes.length * 20;
      const id = newId();
      commit([
        ...shapes,
        { id, kind: "rect", x: 40 + offset, y: 40 + offset, width: 120, height: 80 },
      ]);
      setSelected(id);
      render();
    });
    addLineButton.addEventListener("click", () => {
      const offset = shapes.length * 20;
      const id = newId();
      commit([
        ...shapes,
        { id, kind: "line", x1: 40 + offset, y1: 40 + offset, x2: 180 + offset, y2: 140 + offset },
      ]);
      setSelected(id);
      render();
    });
    deleteButton.addEventListener("click", () => {
      const selected = getSelected();
      if (!selected) return;
      commit(shapes.filter((s) => s.id !== selected));
      setSelected(null);
      render();
    });

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        shapes = parseShapes(node.attrs.shapes);
        const selected = getSelected();
        if (selected && !shapes.some((s) => s.id === selected)) setSelected(null);
        render();
        return true;
      },
      destroy() {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      },
      stopEvent: () => true,
    };
  };
}

export const Diagram = Node.create({
  name: "diagram",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      id: idAttribute("diagram-id"),
      shapes: {
        default: "[]",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-shapes") ?? "[]",
        renderHTML: (attributes: { shapes: string }) => ({ "data-shapes": attributes.shapes }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-diagram]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-diagram": "" }, HTMLAttributes)];
  },

  addCommands() {
    return {
      // Ver insertBlockAtom.ts: no se usa `commands.insertContent` a
      // propósito (bug real de NodeSelection ya encontrado con Calculation,
      // MathBlock y Plot para esta misma familia de nodo).
      insertDiagram: () => (props) =>
        insertBlockAtom(this.name, {
          shapes: JSON.stringify(defaultShapes()),
          id: newId(),
        })(props),
    };
  },

  addProseMirrorPlugins() {
    return [uniqueIdPlugin(this.name)];
  },

  addNodeView() {
    return createDiagramNodeView();
  },
});
