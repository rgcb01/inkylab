import stixTextRegular from "@fontsource/stix-two-text/files/stix-two-text-latin-400-normal.woff2?url";
import stixTextItalic from "@fontsource/stix-two-text/files/stix-two-text-latin-400-italic.woff2?url";
import stixTextBold from "@fontsource/stix-two-text/files/stix-two-text-latin-600-normal.woff2?url";
import plexRegular from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2?url";
import plexItalic from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-italic.woff2?url";
import plexBold from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2?url";
import stixMath from "@fontsource/stix-two-math/files/stix-two-math-latin-400-normal.woff2?url";

/**
 * Tipografías del documento incrustadas en el SVG que se pasa a PNG
 * (ADR-0033). Un SVG que se dibuja como imagen no ve las fuentes de la
 * página: sin esto, las etiquetas y fórmulas de los diagramas que van a
 * Word y a LaTeX salían con la letra del sistema. Son archivos de la
 * propia app (se leen del paquete, sin red), y solo se incrustan las que
 * el dibujo nombra.
 */

const FACES: { family: string; url: string; style: string; weight: number }[] = [
  { family: "STIX Two Text", url: stixTextRegular, style: "normal", weight: 400 },
  { family: "STIX Two Text", url: stixTextItalic, style: "italic", weight: 400 },
  { family: "STIX Two Text", url: stixTextBold, style: "normal", weight: 600 },
  { family: "STIX Two Math", url: stixMath, style: "normal", weight: 400 },
  { family: "IBM Plex Sans", url: plexRegular, style: "normal", weight: 400 },
  { family: "IBM Plex Sans", url: plexItalic, style: "italic", weight: 400 },
  { family: "IBM Plex Sans", url: plexBold, style: "normal", weight: 600 },
];

const cache = new Map<string, Promise<string>>();

function dataUrl(url: string): Promise<string> {
  let found = cache.get(url);
  if (!found) {
    found = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        const bytes = new Uint8Array(buf);
        let bin = "";
        for (let i = 0; i < bytes.length; i += 0x8000)
          bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return `data:font/woff2;base64,${btoa(bin)}`;
      });
    cache.set(url, found);
  }
  return found;
}

/** El SVG con las `@font-face` de las tipografías que usa. Si una no se
    puede leer, sigue sin ella (sale con la del sistema, como antes). */
export async function withEmbeddedFonts(svg: string): Promise<string> {
  const used = FACES.filter((f) => svg.includes(f.family));
  if (!used.length) return svg;
  const rules: string[] = [];
  for (const f of used) {
    try {
      const src = await dataUrl(f.url);
      rules.push(
        `@font-face{font-family:"${f.family}";font-style:${f.style};font-weight:${f.weight};src:url(${src}) format("woff2")}`,
      );
    } catch {
      // Sin esa tipografía.
    }
  }
  if (!rules.length) return svg;
  return svg.replace(/<svg\b[^>]*>/, (open) => `${open}<style>${rules.join("")}</style>`);
}
