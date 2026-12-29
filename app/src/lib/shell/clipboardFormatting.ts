import { FONT_FAMILIES, FONT_SIZES, TEXT_COLORS, HIGHLIGHT_COLORS } from "./TextFormatExtension";
import { PARAGRAPH_OPTIONS } from "./ParagraphFormatExtension";
import { cropString, isPortableImage, parseCrop, validImageWidth } from "./portableImage";
import { safeLinkAddress } from "./linkAddress";

function nearest(value: number, choices: readonly string[]): string | undefined {
  const numbers = choices.map(Number);
  if (!Number.isFinite(value) || value < Math.min(...numbers) || value > Math.max(...numbers))
    return undefined;
  return choices.reduce((a, b) =>
    Math.abs(Number(a) - value) <= Math.abs(Number(b) - value) ? a : b,
  );
}

function lengthPt(value: string): number {
  const match = value.trim().match(/^(\d+(?:\.\d+)?)(pt|px|mm|cm)$/i);
  if (!match) return NaN;
  const n = Number(match[1]);
  switch (match[2].toLowerCase()) {
    case "px":
      return (n * 72) / 96;
    case "mm":
      return (n * 72) / 25.4;
    case "cm":
      return (n * 720) / 25.4;
    default:
      return n;
  }
}

function family(value: string): string | undefined {
  for (const name of value.toLowerCase().split(",")) {
    const cleaned = name.trim().replace(/^["']|["']$/g, "");
    for (const [key, label] of Object.entries(FONT_FAMILIES)) {
      if (label.toLowerCase() === cleaned) return key;
    }
    if (["times new roman", "cambria", "georgia", "serif"].includes(cleaned)) return "serif";
    if (["arial", "calibri", "aptos", "helvetica", "sans-serif"].includes(cleaned)) return "sans";
    if (["consolas", "courier new", "monospace"].includes(cleaned)) return "mono";
  }
  return undefined;
}

function color(value: string, palette: Readonly<Record<string, string>>): string | undefined {
  const names: Record<string, string> = {
    black: "#000000",
    red: "#ff0000",
    blue: "#0000ff",
    green: "#008000",
    yellow: "#ffff00",
  };
  let hex = value.trim().toLowerCase();
  if (Object.hasOwn(names, hex)) hex = names[hex];
  const rgb = hex.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
  if (rgb) {
    const bytes = rgb.slice(1).map(Number);
    if (bytes.some((n) => n > 255)) return undefined;
    hex = "#" + bytes.map((n) => n.toString(16).padStart(2, "0")).join("");
  }
  if (/^#[0-9a-f]{3}$/.test(hex)) hex = "#" + [...hex.slice(1)].map((c) => c + c).join("");
  for (const [key, candidate] of Object.entries(palette)) {
    if (hex === candidate || hex === names[key]) return key;
  }
  return undefined;
}

function wrap(element: HTMLElement, attribute: string, value: string | undefined) {
  if (!value || element.hasAttribute(attribute) || !element.hasChildNodes()) return;
  const span = document.createElement("span");
  span.setAttribute(attribute, value);
  span.append(...Array.from(element.childNodes));
  element.append(span);
}

/** HTML del portapapeles se procesa en un template inerte, nunca se monta
    en la página. El esquema de ProseMirror sigue siendo el filtro final.
    Solo se traducen estilos conocidos; no se importa CSS externo. */
export function normalizeClipboardHtml(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content
    .querySelectorAll("script, style, link, meta, iframe, object, embed, svg, math, template, base")
    .forEach((element) => element.remove());
  // De abajo hacia arriba para no volver a procesar los spans que añadimos.
  const elements = Array.from(template.content.querySelectorAll<HTMLElement>("*")).reverse();
  for (const element of elements) {
    if (element.namespaceURI !== "http://www.w3.org/1999/xhtml") {
      element.remove();
      continue;
    }
    if (element.tagName === "IMG") {
      const src = element.getAttribute("src");
      const alt = element.getAttribute("alt") ?? "";
      if (element.hasAttribute("data-ink-image") && isPortableImage(src)) {
        const image = document.createElement("img");
        image.setAttribute("data-ink-image", "");
        image.setAttribute(
          "data-ink-width",
          validImageWidth(element.getAttribute("data-ink-width")),
        );
        // Recorte (ADR-0041): copiar y pegar lo conserva, ya validado.
        const crop = cropString(parseCrop(element.getAttribute("data-ink-crop")));
        if (crop) image.setAttribute("data-ink-crop", crop);
        image.alt = alt.slice(0, 300);
        image.src = src;
        element.replaceWith(image);
      } else {
        // No cargar recursos externos ni HTML de imágenes no reconocidas.
        element.replaceWith(document.createTextNode(alt));
      }
      continue;
    }
    const style = element.style;
    const weight = style.fontWeight;
    const italic = style.fontStyle;
    const decoration = style.textDecorationLine || style.textDecoration;
    const vertical = style.verticalAlign;
    const tag = element.tagName.toLowerCase();
    const inline =
      ["span", "font", "b", "strong", "i", "em", "u", "s", "strike", "a", "p"].includes(tag) ||
      /^h[1-6]$/.test(tag);
    if (inline && !element.matches("[data-math-inline], [data-math-block]")) {
      wrap(
        element,
        "data-ink-font",
        family(style.fontFamily || element.getAttribute("face") || ""),
      );
      wrap(element, "data-ink-size", nearest(lengthPt(style.fontSize), FONT_SIZES));
      wrap(
        element,
        "data-ink-color",
        color(style.color || element.getAttribute("color") || "", TEXT_COLORS),
      );
      wrap(element, "data-ink-highlight", color(style.backgroundColor, HIGHLIGHT_COLORS));
      if (vertical === "super" || vertical === "sub") {
        const script = document.createElement(vertical === "super" ? "sup" : "sub");
        script.append(...Array.from(element.childNodes));
        element.append(script);
      }
    }
    if (tag === "p" || /^h[1-6]$/.test(tag)) {
      const align = style.textAlign || element.getAttribute("align") || "";
      const line = style.lineHeight;
      const ratio = /^\d+(\.\d+)?%$/.test(line)
        ? parseFloat(line) / 100
        : /^\d+(\.\d+)?$/.test(line)
          ? Number(line)
          : NaN;
      const options: [string, string | undefined][] = [
        [
          "data-ink-align",
          (PARAGRAPH_OPTIONS.inkAlign as readonly string[]).includes(align) ? align : undefined,
        ],
        ["data-ink-line-height", nearest(ratio, PARAGRAPH_OPTIONS.inkLineHeight)],
        [
          "data-ink-indent",
          nearest(
            (lengthPt(style.paddingInlineStart || style.marginLeft) * 25.4) / 72,
            PARAGRAPH_OPTIONS.inkIndent,
          ),
        ],
        [
          "data-ink-first-line",
          nearest((lengthPt(style.textIndent) * 25.4) / 72, PARAGRAPH_OPTIONS.inkFirstLine),
        ],
      ];
      for (const [attr, value] of options)
        if (value !== undefined && !element.hasAttribute(attr)) element.setAttribute(attr, value);
    }
    // Conserva atributos de estructura (p. ej. colspan, data-pm-slice,
    // datos de Inky); elimina manejadores y URLs de recursos externos.
    for (const attr of Array.from(element.attributes)) {
      const name = attr.name.toLowerCase();
      if (name === "href") {
        if (tag !== "a" || !safeLinkAddress(attr.value)) element.removeAttribute(attr.name);
      } else if (
        name.startsWith("on") ||
        [
          "src",
          "srcset",
          "background",
          "poster",
          "action",
          "formaction",
          "ping",
          "srcdoc",
          "style",
        ].includes(name)
      ) {
        element.removeAttribute(attr.name);
      }
    }
    // StarterKit reconoce estas marcas de estilo además de <b>/<i>/etc.
    if (["bold", "bolder", "600", "700", "800", "900"].includes(weight))
      element.style.fontWeight = "bold";
    if (italic === "italic") element.style.fontStyle = "italic";
    if (decoration.split(/\s+/).includes("underline")) element.style.textDecoration = "underline";
    if (decoration.split(/\s+/).includes("line-through")) {
      const strike = document.createElement("s");
      strike.append(...Array.from(element.childNodes));
      element.append(strike);
    }
  }
  return template.innerHTML;
}

/** La API web puede estar bloqueada por WebView2. El llamador conserva el
    fallback nativo de texto plano; no se pide un permiso Tauri nuevo. */
export async function readRichClipboard(): Promise<string | undefined> {
  try {
    if (!navigator.clipboard?.read) return undefined;
    for (const item of await navigator.clipboard.read()) {
      if (item.types.includes("text/html")) {
        const html = await (await item.getType("text/html")).text();
        if (html.trim()) return html;
      }
    }
  } catch {
    // Permiso denegado o formato no disponible.
  }
  return undefined;
}
