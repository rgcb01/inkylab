import { Mark } from "@tiptap/core";

/** Valores portables y acotados: nunca CSS arbitrario procedente de un
    archivo. Las cuatro marcas son independientes para combinar estilos
    y cambiar uno sin borrar los otros. */
export const FONT_FAMILIES = {
  serif: "STIX Two Text",
  sans: "IBM Plex Sans",
  mono: "IBM Plex Mono",
} as const;
export const FONT_SIZES = ["8", "10", "11", "12", "14", "16", "18", "24", "32", "48"] as const;
export const TEXT_COLORS = {
  black: "#1c2427",
  blue: "#174d9b",
  red: "#a32632",
  green: "#23633f",
} as const;
export const HIGHLIGHT_COLORS = {
  yellow: "#fff0a3",
  green: "#c9efca",
  blue: "#cbe6ff",
} as const;

function valueMark(
  name: string,
  attribute: string,
  styles: Readonly<Record<string, string>>,
  property: string,
) {
  const valid = (value: unknown): value is string =>
    typeof value === "string" && Object.hasOwn(styles, value);
  return Mark.create({
    name,
    addAttributes() {
      return { value: { default: null, rendered: false } };
    },
    parseHTML() {
      return [
        {
          tag: `span[${attribute}]`,
          getAttrs: (element) => {
            const value = element.getAttribute(attribute);
            return valid(value) ? { value } : false;
          },
        },
      ];
    },
    renderHTML({ mark }) {
      const value: unknown = mark.attrs.value;
      return valid(value)
        ? ["span", { [attribute]: value, style: `${property}: ${styles[value]}` }, 0]
        : ["span", 0];
    },
  });
}

const familyStyles = {
  serif: '"STIX Two Text", Georgia, serif',
  sans: '"IBM Plex Sans", Arial, sans-serif',
  mono: '"IBM Plex Mono", monospace',
};

export const TextFamily = valueMark("textFamily", "data-ink-font", familyStyles, "font-family");
export const TextSize = valueMark(
  "textSize",
  "data-ink-size",
  Object.fromEntries(FONT_SIZES.map((size) => [size, `${size}pt`])),
  "font-size",
);
export const TextColor = valueMark("textColor", "data-ink-color", TEXT_COLORS, "color");
export const TextHighlight = valueMark(
  "textHighlight",
  "data-ink-highlight",
  HIGHLIGHT_COLORS,
  "background-color",
);

export const Superscript = Mark.create({
  name: "superscript",
  excludes: "subscript",
  parseHTML: () => [{ tag: "sup" }],
  renderHTML: () => ["sup", 0],
});
export const Subscript = Mark.create({
  name: "subscript",
  excludes: "superscript",
  parseHTML: () => [{ tag: "sub" }],
  renderHTML: () => ["sub", 0],
});
