import type { Node as PMNode } from "@tiptap/pm/model";

/**
 * Portada del ePub (ADR-0086 §Portada). Los lectores muestran en su
 * biblioteca la imagen marcada `cover-image`; sin ella, un cuadro gris con
 * el nombre del archivo. Se dibuja con los papeles de la portada del
 * documento (titlePage.ts: título, subtítulo, autor y las notas del pie,
 * más su imagen, si tiene), en la tipografía del documento. Sin portada,
 * solo el título del documento.
 */

export interface CoverText {
  title: string;
  subtitle: string;
  author: string;
  /** Edición, editorial, año: al pie. */
  footer: string[];
  /** La primera imagen de la portada (`data:`), centrada. */
  image?: string;
}

/** Proporción 2:3 que piden las tiendas (1600 × 2400). */
export const COVER_WIDTH = 1600;
export const COVER_HEIGHT = 2400;

const INK = "#263238";
const PETROL = "#315D70";
const PAPER = "#F8F7F3";
const MARGIN = 160;

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Los papeles de la portada, por renglón (como `lineDecorations`). */
export function coverText(doc: PMNode, fallbackTitle: string): CoverText {
  const lines: string[] = [];
  let image: string | undefined;
  const first = doc.firstChild;
  if (first?.type.name === "titlePage") {
    first.forEach((child) => {
      if (child.type.name === "paragraph") lines.push(clean(child.textContent));
      else if (child.type.name === "portableImage" && !image) {
        const src = String(child.attrs.src ?? "");
        if (src.startsWith("data:image/")) image = src;
      }
    });
  }
  return {
    title: lines[0] || clean(fallbackTitle),
    subtitle: lines[1] ?? "",
    author: lines[2] ?? "",
    footer: lines.slice(3).filter(Boolean),
    ...(image ? { image } : {}),
  };
}

/** Parte `text` en renglones que caben en `width` con la letra actual. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** Fija la letra más grande (de `size` hacia abajo) con la que `text`
    cabe en `maxLines` renglones; devuelve los renglones y el tamaño. */
function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  size: number,
  maxLines: number,
): { lines: string[]; size: number } {
  const width = COVER_WIDTH - 2 * MARGIN;
  for (let s = size; ; s = Math.round(s * 0.9)) {
    ctx.font = font(s);
    const lines = wrap(ctx, text, width);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if ((lines.length <= maxLines && widest <= width) || s < 24) return { lines, size: s };
  }
}

/** Familia de la letra del documento (la de la hoja, si está abierta). */
function documentFamily(): string {
  const sample = document.querySelector(".editor-slot.active .tiptap");
  const family = sample ? getComputedStyle(sample).fontFamily : "";
  return family || '"STIX Two Text", serif';
}

/** La portada en PNG. */
export async function renderCover(c: CoverText): Promise<Uint8Array> {
  const family = documentFamily();
  const canvas = document.createElement("canvas");
  canvas.width = COVER_WIDTH;
  canvas.height = COVER_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d");
  // La letra tiene que estar cargada antes de medir y dibujar.
  await Promise.all(
    ["600 100px", "italic 400 100px", "400 100px"].map((w) =>
      document.fonts.load(`${w} ${family}`).catch(() => []),
    ),
  );

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, COVER_WIDTH, COVER_HEIGHT);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const cx = COVER_WIDTH / 2;

  // Filete arriba, como en la portada de la hoja.
  ctx.fillStyle = PETROL;
  ctx.fillRect(MARGIN, 300, COVER_WIDTH - 2 * MARGIN, 10);

  let y = 520;
  const title = fit(ctx, c.title, (s) => `600 ${s}px ${family}`, 140, 4);
  ctx.font = `600 ${title.size}px ${family}`;
  ctx.fillStyle = INK;
  for (const line of title.lines) {
    ctx.fillText(line, cx, y);
    y += title.size * 1.15;
  }
  if (c.subtitle) {
    y += 30;
    const sub = fit(ctx, c.subtitle, (s) => `italic 400 ${s}px ${family}`, 72, 3);
    ctx.font = `italic 400 ${sub.size}px ${family}`;
    ctx.fillStyle = PETROL;
    for (const line of sub.lines) {
      ctx.fillText(line, cx, y);
      y += sub.size * 1.25;
    }
  }

  // Pie: notas desde abajo; el autor encima.
  const footerSize = 46;
  let bottom = COVER_HEIGHT - 220;
  ctx.font = `400 ${footerSize}px ${family}`;
  ctx.fillStyle = INK;
  for (const line of [...c.footer].reverse()) {
    ctx.fillText(line, cx, bottom);
    bottom -= footerSize * 1.35;
  }
  if (c.author) {
    bottom -= 60;
    const author = fit(ctx, c.author, (s) => `600 ${s}px ${family}`, 76, 2);
    ctx.font = `600 ${author.size}px ${family}`;
    for (const line of [...author.lines].reverse()) {
      ctx.fillText(line, cx, bottom);
      bottom -= author.size * 1.2;
    }
  }

  // La imagen, centrada en lo que queda entre el subtítulo y el autor.
  if (c.image) {
    const img = new Image();
    img.src = c.image;
    try {
      await img.decode();
      const top = y + 60;
      const room = { w: COVER_WIDTH - 2 * MARGIN, h: bottom - 140 - top };
      // Cabe entera; un logotipo chico crece hasta 4 veces, no más.
      const scale = Math.min(room.w / img.naturalWidth, room.h / img.naturalHeight, 4);
      if (room.h > 80 && scale > 0) {
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        ctx.drawImage(img, cx - w / 2, top + (room.h - h) / 2, w, h);
      }
    } catch {
      // Una imagen que el navegador no decodifica no va en la portada.
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("toBlob");
  return new Uint8Array(await blob.arrayBuffer());
}
