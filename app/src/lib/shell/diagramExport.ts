import { isTauri } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile, writeTextFile } from "@tauri-apps/plugin-fs";

/**
 * Exportar un diagrama como imagen (ADR-0016 §Exportar como imagen): SVG
 * (vectorial, para un informe o una presentación) o PNG (para cualquier
 * programa). La imagen sale de lo que se ve en la hoja, sin la cuadrícula,
 * el borde del lienzo, las manijas ni la selección, y recortada al
 * dibujo. Sin red: en escritorio se guarda con el diálogo del sistema; en
 * el navegador, como una descarga.
 */

const svgNS = "http://www.w3.org/2000/svg";

/** Clases de lo que es de la interfaz, no del dibujo. */
const UI_CLASSES = [
  "diagram-border",
  "diagram-shape-hitarea",
  "diagram-symbol-hit",
  "diagram-line-handle",
  "diagram-rect-handle",
  "diagram-connect-handle",
  "diagram-mid-handle",
  "diagram-group-outline",
  "diagram-glue-mark",
  "diagram-guide",
  "diagram-bend-handle",
  "diagram-vertex-handle",
  "diagram-vertex-add",
  "diagram-rotate-handle",
  "diagram-rotate-stem",
  "diagram-group-bounds",
  "diagram-marquee",
  "diagram-connect-preview",
  "diagram-canvas-handle",
  "diagram-bond-hover",
  "diagram-bond-count",
];

/** Propiedades de presentación que se copian del estilo calculado: el
    archivo no lleva la hoja de estilos de la app. */
const STYLE_PROPS = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
];

/** Margen alrededor del dibujo, en unidades del diagrama. */
const MARGIN = 12;

function isUi(el: Element): boolean {
  // El rayado de un material (ADR-0072) es del dibujo; la cuadrícula no.
  if (el.tagName === "pattern") return !el.classList.contains("diagram-hatch-pattern");
  if ((el.getAttribute("fill") ?? "").startsWith("url(#diagram-grid")) return true;
  return UI_CLASSES.some((c) => el.classList.contains(c));
}

type Box = { x0: number; y0: number; x1: number; y1: number };

function grow(box: Box | undefined, x0: number, y0: number, x1: number, y1: number): Box {
  if (!box) return { x0, y0, x1, y1 };
  return {
    x0: Math.min(box.x0, x0),
    y0: Math.min(box.y0, y0),
    x1: Math.max(box.x1, x1),
    y1: Math.max(box.y1, y1),
  };
}

/** Descenso de una tipografía (de la línea base al fondo de su caja), en
    píxeles: con él se ubica la línea base de cada palabra a partir del
    rectángulo que ocupa en la pantalla. */
function fontDescent(font: string): number {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return 0;
  ctx.font = font;
  const metrics = ctx.measureText("Hg");
  return metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent ?? 0;
}

/**
 * El SVG autónomo de un lienzo de diagrama ya dibujado sin selección: el
 * texto (que en el lienzo es HTML dentro de `foreignObject`) pasa a
 * `<text>` de SVG, palabra por palabra, en el lugar exacto en que se ve,
 * con ajuste de línea, subíndices y cursiva incluidos. Así el archivo se
 * abre igual en cualquier programa y se puede pasar a PNG sin HTML.
 */
export function diagramSvg(live: SVGSVGElement): { svg: string; width: number; height: number } {
  const ctm = live.getScreenCTM();
  if (!ctm) throw new Error("El diagrama no está a la vista");
  const inverse = ctm.inverse();
  const toUser = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(inverse);
  const unitsPerPx = Math.hypot(inverse.a, inverse.b);

  const out = document.createElementNS(svgNS, "svg");
  out.setAttribute("xmlns", svgNS);
  let bounds: Box | undefined;

  const copyStyled = (src: Element): Element | null => {
    if (isUi(src)) return null;
    if (src.tagName === "foreignObject") return null;
    const copy = document.createElementNS(svgNS, src.tagName);
    for (const attr of Array.from(src.attributes)) {
      if (attr.name === "class" || attr.name.startsWith("data-") || attr.name === "style") continue;
      copy.setAttribute(attr.name, attr.value);
    }
    const cs = getComputedStyle(src);
    if (src.tagName !== "g" && src.tagName !== "defs" && src.tagName !== "marker") {
      for (const prop of STYLE_PROPS) {
        const value = cs.getPropertyValue(prop);
        if (value) copy.setAttribute(prop, value);
      }
    }
    if (src.tagName === "text") {
      copy.textContent = src.textContent;
      copy.setAttribute("font-family", cs.fontFamily);
      copy.setAttribute("font-size", String(parseFloat(cs.fontSize)));
      copy.setAttribute("font-style", cs.fontStyle);
    }
    for (const child of Array.from(src.children)) {
      if (child.tagName === "foreignObject") {
        for (const t of textOf(child)) copy.appendChild(t);
        continue;
      }
      const c = copyStyled(child);
      if (c) copy.appendChild(c);
    }
    // Lo que ocupa en el dibujo (las puntas de flecha quedan dentro del margen).
    if (
      ["line", "polyline", "polygon", "rect", "circle", "ellipse", "path", "text"].includes(
        src.tagName,
      ) &&
      !src.closest("defs")
    ) {
      const r = src.getBoundingClientRect();
      if (r.width || r.height) {
        const a = toUser(r.left, r.top);
        const b = toUser(r.right, r.bottom);
        bounds = grow(bounds, a.x, a.y, b.x, b.y);
      }
    }
    return copy;
  };

  /** Las palabras del texto de un `foreignObject`, como `<text>` en el
      lugar en que se ven. */
  const textOf = (fo: Element): SVGElement[] => {
    const texts: SVGElement[] = [];
    const walker = document.createTreeWalker(fo, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent) continue;
      const cs = getComputedStyle(parent);
      const sizePx = parseFloat(cs.fontSize);
      const descent = fontDescent(
        `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`,
      );
      const value = node.textContent ?? "";
      for (const match of value.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, match.index!);
        range.setEnd(node, match.index! + match[0].length);
        // Una palabra cortada en dos líneas da dos rectángulos: se toma el
        // primero (el ajuste corta entre palabras salvo que una sola no
        // quepa).
        const r = range.getClientRects()[0];
        if (!r) continue;
        const at = toUser(r.left, r.bottom - descent);
        const end = toUser(r.right, r.top);
        const text = document.createElementNS(svgNS, "text");
        text.setAttribute("x", round(at.x));
        text.setAttribute("y", round(at.y));
        text.setAttribute("font-family", cs.fontFamily);
        text.setAttribute("font-size", round(sizePx * unitsPerPx));
        if (cs.fontStyle !== "normal") text.setAttribute("font-style", cs.fontStyle);
        if (Number(cs.fontWeight) >= 600) text.setAttribute("font-weight", "bold");
        text.setAttribute("fill", cs.color);
        text.textContent = match[0];
        texts.push(text);
        const top = toUser(r.left, r.top);
        bounds = grow(bounds, at.x, top.y, end.x, toUser(r.right, r.bottom).y);
      }
    }
    texts.push(...mathRulesOf(fo));
    return texts;
  };

  /** Lo que una fórmula (ADR-0033) dibuja sin ser texto: la raya de las
      fracciones y el signo de las raíces, como trazos. */
  const mathRulesOf = (fo: Element): SVGElement[] => {
    const out: SVGElement[] = [];
    for (const el of Array.from(fo.querySelectorAll("mfrac, msqrt, mroot"))) {
      const color = getComputedStyle(el).color;
      const em = parseFloat(getComputedStyle(el).fontSize) * unitsPerPx;
      const stroke = (d: string) => {
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", d);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", color);
        path.setAttribute("stroke-width", round(Math.max(0.6, em * 0.066)));
        out.push(path);
      };
      const box = el.getBoundingClientRect();
      if (el.localName === "mfrac") {
        const [num, den] = Array.from(el.children).map((c) => c.getBoundingClientRect());
        if (!num || !den) continue;
        const a = toUser(box.left, (num.bottom + den.top) / 2);
        const b = toUser(box.right, (num.bottom + den.top) / 2);
        stroke(`M${round(a.x)} ${round(a.y)}H${round(b.x)}`);
        continue;
      }
      // Raíz: el signo a la izquierda del radicando (sus hijos; en
      // `mroot`, el primero) y la raya encima.
      const parts = (el.localName === "mroot" ? [el.children[0]] : Array.from(el.children))
        .filter(Boolean)
        .map((c) => c.getBoundingClientRect());
      if (!parts.length) continue;
      const contentLeft = Math.min(...parts.map((r) => r.left));
      const signPx = Math.min(contentLeft - box.left, (em / unitsPerPx) * 0.7);
      const a = toUser(contentLeft - signPx, box.bottom);
      const top = toUser(contentLeft, box.top);
      const right = toUser(box.right, box.top);
      const w = top.x - a.x;
      const y1 = top.y + em * 0.06;
      const h = a.y - y1;
      stroke(
        `M${round(a.x)} ${round(a.y - h * 0.4)}` +
          `L${round(a.x + w * 0.25)} ${round(a.y - h * 0.48)}` +
          `L${round(a.x + w * 0.55)} ${round(a.y)}` +
          `L${round(top.x)} ${round(y1)}H${round(right.x)}`,
      );
    }
    return out;
  };

  for (const child of Array.from(live.children)) {
    if (child.tagName === "foreignObject") {
      for (const t of textOf(child)) out.appendChild(t);
      continue;
    }
    const c = copyStyled(child);
    if (c) out.appendChild(c);
  }

  const box = bounds ?? { x0: 0, y0: 0, x1: 1, y1: 1 };
  const x = Math.floor(box.x0 - MARGIN);
  const y = Math.floor(box.y0 - MARGIN);
  const width = Math.ceil(box.x1 + MARGIN) - x;
  const height = Math.ceil(box.y1 + MARGIN) - y;
  out.setAttribute("viewBox", `${x} ${y} ${width} ${height}`);
  out.setAttribute("width", String(width));
  out.setAttribute("height", String(height));
  const xml = new XMLSerializer().serializeToString(out);
  return { svg: `<?xml version="1.0" encoding="UTF-8"?>\n${xml}\n`, width, height };
}

function round(v: number): string {
  return String(Math.round(v * 100) / 100);
}

/** PNG del SVG, `scale` veces su tamaño (3: nítido al imprimir), sobre
    blanco como la hoja. */
export async function svgToPng(
  svg: string,
  width: number,
  height: number,
  scale = 3,
): Promise<Uint8Array> {
  const img = new Image();
  // Con sus tipografías (ADR-0033): una imagen no ve las de la página.
  const { withEmbeddedFonts } = await import("./exportFonts");
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await withEmbeddedFonts(svg))}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Sin lienzo para dibujar el PNG");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("No se pudo crear el PNG");
  return new Uint8Array(await blob.arrayBuffer());
}

export type ImageFormat = "svg" | "png";

/** Nombre de archivo sin caracteres que los sistemas no aceptan. */
export function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "diagrama";
}

/**
 * Guarda la imagen. En escritorio, con el diálogo del sistema (`false` si
 * se cancela); en el navegador, como descarga.
 */
export async function saveImage(
  data: string | Uint8Array,
  format: ImageFormat,
  baseName: string,
): Promise<boolean> {
  return saveBytes(data, {
    fileName: `${safeFileName(baseName)}.${format}`,
    filterName: format.toUpperCase(),
    extension: format,
    mime: format === "svg" ? "image/svg+xml" : "image/png",
  });
}

/** Guarda un archivo: diálogo del sistema en escritorio (`false` si se
    cancela), descarga en el navegador. También para `.docx` (ADR-0028). */
export async function saveBytes(
  data: string | Uint8Array,
  file: { fileName: string; filterName: string; extension: string; mime: string },
): Promise<boolean> {
  if (isTauri()) {
    let path = await save({
      defaultPath: file.fileName,
      filters: [{ name: file.filterName, extensions: [file.extension] }],
    });
    if (!path) return false;
    if (!path.toLowerCase().endsWith(`.${file.extension}`)) path += `.${file.extension}`;
    if (typeof data === "string") await writeTextFile(path, data);
    else await writeFile(path, data);
    return true;
  }
  const blob = new Blob([data as BlobPart], { type: file.mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  // Chromium descarta un nombre con acentos y pone "download": en el
  // navegador se quitan los acentos ("Sin título" → "Sin titulo").
  a.download = file.fileName.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revocar enseguida puede cortar la descarga antes de que tome el nombre.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
