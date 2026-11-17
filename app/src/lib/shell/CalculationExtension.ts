import { Node, mergeAttributes, type NodeViewRendererProps } from "@tiptap/core";
import { evaluateExpression } from "./evaluateExpression";
import { insertBlockAtom } from "./insertBlockAtom";
import { m } from "../i18n/index.svelte";

/**
 * Nodo de cálculo (M08, primera porción real — ver
 * crates/engineering-core/src/expression.rs y docs/PROJECT_STATUS.md).
 * Un bloque con una expresión aritmética real, evaluada por el core de
 * Rust (nunca en TypeScript). Sin variables ni unidades todavía: cada
 * bloque es independiente, no referencia a otros (eso llega con M09,
 * documentos reactivos).
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    calculation: {
      insertCalculation: () => ReturnType;
    };
  }
}

const DEBOUNCE_MS = 300;

function createCalculationNodeView() {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;
    let debounceHandle: ReturnType<typeof setTimeout> | undefined;

    const dom = document.createElement("div");
    dom.className = "calculation-block";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "calculation-expression";
    input.setAttribute("aria-label", m.math.expression);
    input.placeholder = m.math.expressionPlaceholder;
    input.value = node.attrs.expression;

    const equals = document.createElement("span");
    equals.className = "calculation-equals";
    equals.textContent = "=";
    equals.setAttribute("aria-hidden", "true");

    const result = document.createElement("span");
    result.className = "calculation-result";
    result.setAttribute("role", "status");

    dom.append(input, equals, result);

    const showOutcome = (outcome: Awaited<ReturnType<typeof evaluateExpression>>) => {
      if (outcome.ok) {
        result.textContent = String(outcome.value);
        result.classList.remove("calculation-result-error");
        result.classList.add("calculation-result-ok");
      } else {
        result.textContent = outcome.error;
        result.classList.remove("calculation-result-ok");
        result.classList.add("calculation-result-error");
      }
    };

    const runEvaluation = () => {
      void evaluateExpression(input.value).then(showOutcome);
    };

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
    };

    input.addEventListener("input", () => {
      syncExpression();
      if (debounceHandle) clearTimeout(debounceHandle);
      debounceHandle = setTimeout(runEvaluation, DEBOUNCE_MS);
    });

    runEvaluation();

    return {
      dom,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        if (input.value !== node.attrs.expression) {
          input.value = node.attrs.expression;
          runEvaluation();
        }
        return true;
      },
      destroy() {
        if (debounceHandle) clearTimeout(debounceHandle);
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
      expression: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-expression") ?? "",
        renderHTML: (attributes: { expression: string }) => ({
          "data-expression": attributes.expression,
        }),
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
      insertCalculation: () => (props) => insertBlockAtom(this.name, { expression: "" })(props),
    };
  },

  addNodeView() {
    return createCalculationNodeView();
  },
});
