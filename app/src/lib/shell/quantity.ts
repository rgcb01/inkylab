import { Node, mergeAttributes } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { m } from "$lib/i18n/index.svelte";

/**
 * Cantidad con unidad (ADR-0046): «9.81 m/s²» bien escrita. Es solo
 * tipografía: el valor y la unidad se guardan tal como se escribieron y
 * nunca se convierten ni se redondean (las unidades de cálculo viven en
 * el núcleo de Rust). Al dibujarla:
 * - número y unidad van unidos por un espacio fino que no se parte
 *   (U+202F), y la cantidad entera nunca se corta al final del renglón;
 * - el menos es el signo matemático (−) y «1.2e-3» se escribe 1.2 × 10⁻³;
 * - en la unidad, `^2` o `**2` es un exponente volado y `*` o `.` entre
 *   letras es un punto centrado (kg·K). Lo demás queda tal cual.
 *
 * Archivo: `<span data-quantity-value="9.81" data-quantity-unit="m/s^2">9.81 m/s²</span>`
 * (el texto de dentro solo sirve para leerlo sin la app).
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    quantity: {
      /** Inserta una cantidad (o convierte lo seleccionado, si es una) y
          la deja seleccionada. */
      insertQuantity: (attrs?: { value?: string; unit?: string }) => ReturnType;
    };
  }
}

export const MAX_QUANTITY_LENGTH = 60;
/** Espacio fino que no se parte, entre número y unidad. */
export const NARROW_NBSP = "\u202f";
const MINUS = "\u2212";

/** Un tramo de la cantidad: texto normal o volado (exponente). */
export type QuantityPiece = { text: string; sup?: boolean };

/** Tramos del número: el menos tipográfico y la notación científica. */
export function valuePieces(value: string): QuantityPiece[] {
  const v = value.trim();
  const sci = /^([-+−]?)(\d[\d.,]*)[eE]([-+−]?\d+)$/.exec(v);
  if (sci) {
    const sign = sci[1] === "-" || sci[1] === MINUS ? MINUS : "";
    const exp = sci[3].replace(/^[-−]/, MINUS).replace(/^\+/, "");
    return [{ text: `${sign}${sci[2]}${NARROW_NBSP}×${NARROW_NBSP}10` }, { text: exp, sup: true }];
  }
  return [{ text: v.replace(/^-/, MINUS) }];
}

/** Tramos de la unidad: exponentes volados y producto como punto centrado. */
export function unitPieces(unit: string): QuantityPiece[] {
  const out: QuantityPiece[] = [];
  const push = (text: string, sup = false) => {
    const last = out[out.length - 1];
    if (last && !!last.sup === sup) last.text += text;
    else out.push(sup ? { text, sup } : { text });
  };
  const u = unit.trim();
  for (let i = 0; i < u.length;) {
    const power = /^(\^|\*\*)\{?([-+−]?[\d.]+)\}?/.exec(u.slice(i));
    if (power) {
      push(power[2].replace(/^[-−]/, MINUS).replace(/^\+/, ""), true);
      i += power[0].length;
      continue;
    }
    const c = u[i];
    const prev = u[i - 1] ?? "";
    const next = u[i + 1] ?? "";
    const between = /[\p{L}\d)°]/u.test(prev) && /[\p{L}(°]/u.test(next);
    if (c === "*" || (c === "." && between)) push("·");
    else push(c);
    i += 1;
  }
  return out;
}

/** Todos los tramos: número, espacio fino y unidad. */
export function quantityPieces(value: string, unit: string): QuantityPiece[] {
  const pieces = valuePieces(value);
  if (unit.trim()) {
    // Sin espacio antes de grados y minutos de ángulo: 30°.
    const glued = /^(°|′|″|')$/.test(unit.trim());
    pieces.push({ text: glued ? "" : NARROW_NBSP }, ...unitPieces(unit));
  }
  // Junta los tramos seguidos del mismo estilo (un tramo por estilo en Word).
  const out: QuantityPiece[] = [];
  for (const p of pieces) {
    if (!p.text) continue;
    const last = out[out.length - 1];
    if (last && !!last.sup === !!p.sup) last.text += p.text;
    else out.push({ ...p });
  }
  return out;
}

const SUPERSCRIPTS: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  [MINUS]: "⁻",
  "-": "⁻",
  "+": "⁺",
};

/** Texto plano (copiar, contar palabras): con volados de Unicode. */
export function quantityText(value: string, unit: string): string {
  return quantityPieces(value, unit)
    .map((p) => (p.sup ? [...p.text].map((c) => SUPERSCRIPTS[c] ?? `^${c}`).join("") : p.text))
    .join("");
}

/** «9.81 m/s^2» seleccionado → valor y unidad; null si no es una cantidad. */
export function parseQuantity(text: string): { value: string; unit: string } | null {
  const match = /^\s*([-+−]?\d[\d.,]*(?:[eE][-+−]?\d+)?)\s*([^\d\s].*?)?\s*$/u.exec(text);
  if (!match || text.length > MAX_QUANTITY_LENGTH * 2) return null;
  return { value: match[1], unit: match[2] ?? "" };
}

const clamp = (s: unknown) => String(s ?? "").slice(0, MAX_QUANTITY_LENGTH);

function render(dom: HTMLElement, value: string, unit: string) {
  dom.replaceChildren();
  if (!value.trim() && !unit.trim()) {
    dom.classList.add("quantity-empty");
    dom.textContent = m.quantity.empty;
    return;
  }
  dom.classList.remove("quantity-empty");
  for (const p of quantityPieces(value, unit)) {
    if (p.sup) {
      const sup = document.createElement("sup");
      sup.textContent = p.text;
      dom.append(sup);
    } else dom.append(p.text);
  }
}

export const Quantity = Node.create({
  name: "quantity",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      value: {
        default: "",
        parseHTML: (el) => clamp(el.getAttribute("data-quantity-value")),
        renderHTML: (a) => ({ "data-quantity-value": a.value }),
      },
      unit: {
        default: "",
        parseHTML: (el) => clamp(el.getAttribute("data-quantity-unit")),
        renderHTML: (a) => ({ "data-quantity-unit": a.unit }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-quantity-value]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes({ class: "quantity" }, HTMLAttributes),
      quantityText(String(node.attrs.value), String(node.attrs.unit)),
    ];
  },

  renderText({ node }) {
    return quantityText(String(node.attrs.value), String(node.attrs.unit));
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("span");
      dom.className = "quantity";
      render(dom, String(node.attrs.value), String(node.attrs.unit));
      return {
        dom,
        ignoreMutation: () => true,
        update: (next) => {
          if (next.type.name !== "quantity") return false;
          render(dom, String(next.attrs.value), String(next.attrs.unit));
          return true;
        },
      };
    };
  },

  addCommands() {
    return {
      insertQuantity:
        (attrs = {}) =>
        ({ state, dispatch }) => {
          const { from, to, $from } = state.selection;
          if (!$from.parent.inlineContent || $from.parent.type.spec.code) return false;
          const selected = from < to ? state.doc.textBetween(from, to, " ") : "";
          const parsed = selected ? parseQuantity(selected) : null;
          if (selected && !parsed) return false;
          if (!dispatch) return true;
          const node = state.schema.nodes.quantity.create({
            value: clamp(attrs.value ?? parsed?.value ?? ""),
            unit: clamp(attrs.unit ?? parsed?.unit ?? ""),
          });
          const tr = state.tr.replaceWith(from, to, node);
          tr.setSelection(NodeSelection.create(tr.doc, from));
          dispatch(tr.scrollIntoView());
          return true;
        },
    };
  },
});

/** Cantidad seleccionada (como nodo), si hay una. */
export function selectedQuantity(state: EditorState): { pos: number; node: PMNode } | null {
  const node = (state.selection as { node?: PMNode }).node;
  return node?.type.name === "quantity" ? { pos: state.selection.from, node } : null;
}

/** Cambia el valor o la unidad de la cantidad seleccionada y la deja
    seleccionada. */
export function setQuantityAttr(
  view: { state: EditorState; dispatch: (tr: Transaction) => void },
  key: "value" | "unit",
  value: string,
) {
  const found = selectedQuantity(view.state);
  if (!found) return;
  const next = clamp(value);
  if (found.node.attrs[key] === next) return;
  const tr = view.state.tr.setNodeAttribute(found.pos, key, next);
  tr.setSelection(NodeSelection.create(tr.doc, found.pos));
  view.dispatch(tr);
}
