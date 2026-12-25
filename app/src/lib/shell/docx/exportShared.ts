/**
 * Lo que comparten los exportadores (Word, ADR-0028; LaTeX, ADR-0030):
 * el texto de lo que la hoja arma al dibujar (con los rótulos que pone
 * CSS) y los bytes de las imágenes.
 */

// ─── Del DOM de la hoja ───────────────────────────────────────────────────

/** Texto de una cadena de CSS (`"Figura 1"` → Figura 1). */
function cssStrings(value: string): string {
  const parts = [...value.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g)].map((mt) =>
    (mt[1] ?? mt[2] ?? "").replace(/\\A ?/g, "\n").replace(/\\(.)/g, "$1"),
  );
  return parts.join("");
}

export function cssVar(el: HTMLElement, name: string): string {
  return cssStrings(getComputedStyle(el).getPropertyValue(name));
}

function pseudo(el: Element, which: "::before" | "::after"): string {
  const content = getComputedStyle(el, which).content;
  if (!content || content === "none" || content === "normal") return "";
  return cssStrings(content);
}

/** Texto visible de un elemento con lo que CSS le agrega (`::before`,
    `::after`): así salen números y rótulos que la hoja dibuja con CSS. */
function visibleText(el: Element): string {
  const cs = getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden") return "";
  let text = pseudo(el, "::before");
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) text += child.textContent ?? "";
    else if (child instanceof Element) {
      const d = getComputedStyle(child).display;
      const sep = d === "block" || d === "list-item" || d.startsWith("table") ? "\n" : "";
      text += sep + visibleText(child) + sep;
    }
  }
  return text + pseudo(el, "::after");
}

export function domText(dom: Node | null): string {
  return dom instanceof Element ? visibleText(dom).replace(/\s+/g, " ").trim() : "";
}

export function domLines(dom: Node | null): string[] {
  if (!(dom instanceof Element)) return [];
  return visibleText(dom)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

// ─── Imágenes ─────────────────────────────────────────────────────────────

export function base64Bytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function rasterize(img: HTMLImageElement): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("sin lienzo");
  c.drawImage(img, 0, 0);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("sin PNG");
  return new Uint8Array(await blob.arrayBuffer());
}
