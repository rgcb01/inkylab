import { strToU8, zipSync, type Zippable } from "fflate";
import type { EditorView } from "@tiptap/pm/view";
import { buildBook, escapeHtml, STYLE } from "./htmlExport";
import { coverText, renderCover } from "./epubCover";
import type { OpenDocument } from "../workspaceState.svelte";
import { i18n } from "../../i18n/index.svelte";

/**
 * Exportar a ePub (ADR-0086): el mismo libro que la exportación a HTML
 * (ADR-0084), en EPUB 3 para lectores electrónicos. Un archivo XHTML por
 * capítulo (lo de antes del primero, en uno propio), las notas al pie en
 * el suyo, el índice (`nav.xhtml`) y las imágenes como archivos. Los
 * vínculos entre archivos se reescriben al archivo de su destino.
 */

const XHTML = "http://www.w3.org/1999/xhtml";

interface Part {
  file: string;
  title: string;
  nodes: Node[];
}

/** El estilo del libro web, sin la columna del índice. */
const EPUB_STYLE = `${STYLE}
body { display: block; max-width: none; padding: 0 .5rem; margin: 0; }
h1.chapter { margin-top: 0; }
body.cover { padding: 0; text-align: center; }
body.cover img { max-width: 100%; max-height: 100vh; }
`;

function xhtmlDocument(title: string, lang: string, nodes: Node[]): string {
  const doc = document.implementation.createDocument(XHTML, "html", null);
  const html = doc.documentElement;
  html.setAttribute("lang", lang);
  html.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:lang", lang);
  html.setAttributeNS(
    "http://www.w3.org/2000/xmlns/",
    "xmlns:epub",
    "http://www.idpf.org/2007/ops",
  );
  const head = doc.createElementNS(XHTML, "head");
  const meta = doc.createElementNS(XHTML, "meta");
  meta.setAttribute("charset", "utf-8");
  const t = doc.createElementNS(XHTML, "title");
  t.textContent = title;
  const link = doc.createElementNS(XHTML, "link");
  link.setAttribute("rel", "stylesheet");
  link.setAttribute("href", "style.css");
  head.append(meta, t, link);
  const body = doc.createElementNS(XHTML, "body");
  for (const n of nodes) body.append(doc.importNode(n, true));
  html.append(head, body);
  return `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n${new XMLSerializer().serializeToString(doc)}`;
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/webp": "webp",
};

export async function documentToEpub(view: EditorView, doc: OpenDocument): Promise<Uint8Array> {
  const lang = i18n.locale === "es" ? "es" : "en";
  const { main, notes } = buildBook(view);
  const files: Zippable = {};
  const manifest: string[] = [];

  // Portada: la imagen que los lectores muestran en su biblioteca, y una
  // página con ella al principio.
  const cover = coverText(view.state.doc, doc.title);
  files["OEBPS/img/portada.png"] = await renderCover(cover);
  manifest.push(
    `<item id="cover-image" href="img/portada.png" media-type="image/png" properties="cover-image"/>`,
    `<item id="cover" href="portada.xhtml" media-type="application/xhtml+xml"/>`,
  );
  const coverLabel = lang === "es" ? "Portada" : "Cover";
  files["OEBPS/portada.xhtml"] = strToU8(`<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head><meta charset="utf-8"/><title>${coverLabel}</title><link rel="stylesheet" href="style.css"/></head>
<body class="cover" epub:type="cover"><img src="img/portada.png" alt="${escapeHtml(`${coverLabel}: ${cover.title}`)}"/></body>
</html>
`);

  // Imágenes: de `data:` a archivos del paquete.
  let images = 0;
  for (const img of Array.from(main.querySelectorAll("img"))) {
    const m = /^data:([^;,]+);base64,(.*)$/s.exec(img.getAttribute("src") ?? "");
    const ext = m ? MIME_EXT[m[1]] : undefined;
    if (!m || !ext) {
      img.remove();
      continue;
    }
    const name = `img/imagen-${++images}.${ext}`;
    files[`OEBPS/${name}`] = base64ToBytes(m[2]);
    manifest.push(`<item id="img${images}" href="${name}" media-type="${m[1]}"/>`);
    img.setAttribute("src", name);
  }

  // Un archivo por capítulo.
  const parts: Part[] = [];
  let current: Part | null = null;
  let chapters = 0;
  for (const node of Array.from(main.childNodes)) {
    const chapter = node instanceof HTMLElement && node.matches("h1.chapter");
    if (!current || chapter) {
      current = {
        file: chapter ? `capitulo-${++chapters}.xhtml` : "inicio.xhtml",
        title: chapter ? (node.textContent ?? "").replace(/\s+/g, " ").trim() : doc.title,
        nodes: [],
      };
      parts.push(current);
    }
    current.nodes.push(node);
  }
  if (notes) {
    notes.querySelector("hr")?.remove();
    const h = document.createElement("h1");
    h.textContent = lang === "es" ? "Notas" : "Notes";
    parts.push({ file: "notas.xhtml", title: h.textContent, nodes: [h, notes] });
  }

  // Vínculos: `#id` → `archivo.xhtml#id`.
  const fileOf = new Map<string, string>();
  for (const part of parts)
    for (const n of part.nodes)
      if (n instanceof Element) {
        if (n.id) fileOf.set(n.id, part.file);
        for (const el of Array.from(n.querySelectorAll("[id]"))) fileOf.set(el.id, part.file);
      }
  for (const part of parts)
    for (const n of part.nodes)
      if (n instanceof Element)
        for (const a of Array.from(n.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'))) {
          const id = a.getAttribute("href")!.slice(1);
          const file = fileOf.get(id);
          if (file && file !== part.file) a.setAttribute("href", `${file}#${id}`);
        }

  // Títulos para el índice: capítulos y títulos de primer y segundo nivel.
  const toc: string[] = [];
  let sections = 0;
  for (const part of parts) {
    const entries: string[] = [];
    for (const n of part.nodes) {
      if (!(n instanceof Element)) continue;
      const heads = n.matches("h1, h2") ? [n] : Array.from(n.querySelectorAll("h1, h2"));
      for (const h of heads) {
        if (h.matches("h1.chapter")) continue;
        if (!h.id) h.id = `seccion-${++sections}`;
        const text = (h.textContent ?? "").replace(/\s+/g, " ").trim();
        if (text) entries.push(`<li><a href="${part.file}#${h.id}">${escapeHtml(text)}</a></li>`);
      }
    }
    toc.push(
      `<li><a href="${part.file}">${escapeHtml(part.title)}</a>${entries.length ? `<ol>${entries.join("")}</ol>` : ""}</li>`,
    );
  }

  const spine: string[] = ['<itemref idref="cover"/>'];
  parts.forEach((part, i) => {
    const xhtml = xhtmlDocument(part.title, lang, part.nodes);
    files[`OEBPS/${part.file}`] = strToU8(xhtml);
    const props = [
      /<math[\s>]/.test(xhtml) ? "mathml" : "",
      /<svg[\s>]/.test(xhtml) ? "svg" : "",
    ].filter(Boolean);
    manifest.push(
      `<item id="p${i}" href="${part.file}" media-type="application/xhtml+xml"${props.length ? ` properties="${props.join(" ")}"` : ""}/>`,
    );
    spine.push(`<itemref idref="p${i}"/>`);
  });

  const contents = lang === "es" ? "Contenido" : "Contents";
  // Puntos de referencia: portada e inicio del texto (el índice no va:
  // nav.xhtml no está en el orden de lectura y EPUBCheck lo rechaza).
  const start = lang === "es" ? "Inicio" : "Start";
  files["OEBPS/nav.xhtml"] = strToU8(`<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head><meta charset="utf-8"/><title>${contents}</title><link rel="stylesheet" href="style.css"/></head>
<body><nav epub:type="toc" id="toc"><h1>${contents}</h1><ol>${toc.join("")}</ol></nav>
<nav epub:type="landmarks" hidden=""><ol><li><a epub:type="cover" href="portada.xhtml">${coverLabel}</a></li>${parts.length ? `<li><a epub:type="bodymatter" href="${parts[0].file}">${start}</a></li>` : ""}</ol></nav></body>
</html>
`);
  files["OEBPS/style.css"] = strToU8(EPUB_STYLE);
  const id = `urn:uuid:${crypto.randomUUID()}`;
  const modified = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  files["OEBPS/content.opf"] = strToU8(`<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${lang}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">${id}</dc:identifier>
<dc:title>${escapeHtml(doc.title)}</dc:title>
<dc:language>${lang}</dc:language>
<meta property="dcterms:modified">${modified}</meta>
<meta name="cover" content="cover-image"/>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="css" href="style.css" media-type="text/css"/>
${manifest.join("\n")}
</manifest>
<spine>
${spine.join("\n")}
</spine>
</package>
`);
  files["META-INF/container.xml"] = strToU8(`<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>
`);
  // `mimetype` primero y sin comprimir, como pide EPUB.
  return zipSync({ mimetype: [strToU8("application/epub+zip"), { level: 0 }], ...files });
}
