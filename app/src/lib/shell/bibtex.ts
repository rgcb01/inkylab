import type { Node as PMNode, Schema } from "@tiptap/pm/model";
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { bibliographyEntries } from "./references";
import { newId } from "./uniqueIds";

/**
 * Importar una bibliografía BibTeX (ADR-0076). Cada entrada de un `.bib`
 * se vuelve una referencia escrita de la bibliografía del documento
 * (ADR-0020), con el formato de un libro de texto: «Çengel, Y. A. y
 * Boles, M. A. (2015). *Termodinámica*. McGraw-Hill.». Así la cita
 * numérica y la de autor-año (que lee autores y año del texto) funcionan
 * igual que con una referencia escrita a mano. Nada va a la red.
 */

export type BibEntry = { type: string; key: string; fields: Map<string, string> };

/** Lee las entradas de un `.bib`. Ignora @comment y @preamble; aplica
    las abreviaturas de @string. Una entrada mal cerrada se salta. */
export function parseBibtex(source: string): BibEntry[] {
  const out: BibEntry[] = [];
  const strings = new Map<string, string>([
    ["jan", "enero"],
    ["feb", "febrero"],
    ["mar", "marzo"],
    ["apr", "abril"],
    ["may", "mayo"],
    ["jun", "junio"],
    ["jul", "julio"],
    ["aug", "agosto"],
    ["sep", "septiembre"],
    ["oct", "octubre"],
    ["nov", "noviembre"],
    ["dec", "diciembre"],
  ]);
  let i = 0;
  const n = source.length;
  const skipSpace = () => {
    while (i < n) {
      if (/\s/.test(source[i])) i++;
      else if (source[i] === "%") while (i < n && source[i] !== "\n") i++;
      else break;
    }
  };
  /** Un valor entre llaves (con llaves anidadas) o comillas. */
  const delimited = (): string | null => {
    const open = source[i];
    if (open === "{") {
      let depth = 0;
      const start = i + 1;
      for (; i < n; i++) {
        if (source[i] === "\\") i++;
        else if (source[i] === "{") depth++;
        else if (source[i] === "}" && --depth === 0) return source.slice(start, i++);
      }
      return null;
    }
    if (open === '"') {
      let depth = 0;
      const start = ++i;
      for (; i < n; i++) {
        if (source[i] === "\\") i++;
        else if (source[i] === "{") depth++;
        else if (source[i] === "}") depth--;
        else if (source[i] === '"' && depth === 0) return source.slice(start, i++);
      }
      return null;
    }
    return null;
  };
  /** Valor de un campo: partes unidas con #. */
  const value = (): string | null => {
    let result = "";
    for (;;) {
      skipSpace();
      const c = source[i];
      if (c === "{" || c === '"') {
        const part = delimited();
        if (part === null) return null;
        result += part;
      } else {
        const m = /^[A-Za-z0-9_:.+/-]+/.exec(source.slice(i, i + 200));
        if (!m) return null;
        i += m[0].length;
        result += strings.get(m[0].toLowerCase()) ?? m[0];
      }
      skipSpace();
      if (source[i] !== "#") return result;
      i++;
    }
  };
  while (i < n) {
    const at = source.indexOf("@", i);
    if (at < 0) break;
    i = at + 1;
    const typeMatch = /^[A-Za-z]+/.exec(source.slice(i, i + 40));
    if (!typeMatch) continue;
    const type = typeMatch[0].toLowerCase();
    i += typeMatch[0].length;
    skipSpace();
    const open = source[i];
    if (open !== "{" && open !== "(") continue;
    const close = open === "{" ? "}" : ")";
    if (type === "comment" || type === "preamble") {
      delimited();
      continue;
    }
    i++;
    skipSpace();
    if (type === "string") {
      const name = /^[A-Za-z0-9_-]+/.exec(source.slice(i, i + 100));
      if (!name) continue;
      i += name[0].length;
      skipSpace();
      if (source[i] !== "=") continue;
      i++;
      const v = value();
      if (v !== null) strings.set(name[0].toLowerCase(), v);
      skipSpace();
      if (source[i] === close) i++;
      continue;
    }
    const keyMatch = /^[^,\s}]+/.exec(source.slice(i, i + 300));
    if (!keyMatch) continue;
    const key = keyMatch[0];
    i += key.length;
    const fields = new Map<string, string>();
    let ok = true;
    for (;;) {
      skipSpace();
      if (source[i] === ",") i++;
      skipSpace();
      if (source[i] === close) {
        i++;
        break;
      }
      const name = /^[A-Za-z][A-Za-z0-9_-]*/.exec(source.slice(i, i + 100));
      if (!name) {
        ok = false;
        break;
      }
      i += name[0].length;
      skipSpace();
      if (source[i] !== "=") {
        ok = false;
        break;
      }
      i++;
      const v = value();
      if (v === null) {
        ok = false;
        break;
      }
      fields.set(name[0].toLowerCase(), v);
    }
    if (ok) out.push({ type, key, fields });
  }
  return out;
}

const ACCENTS: Record<string, Record<string, string>> = {
  "'": {
    a: "á",
    e: "é",
    i: "í",
    o: "ó",
    u: "ú",
    y: "ý",
    A: "Á",
    E: "É",
    I: "Í",
    O: "Ó",
    U: "Ú",
    c: "ć",
    n: "ń",
    s: "ś",
    z: "ź",
    C: "Ć",
    N: "Ń",
    S: "Ś",
    Z: "Ź",
  },
  "`": { a: "à", e: "è", i: "ì", o: "ò", u: "ù", A: "À", E: "È", I: "Ì", O: "Ò", U: "Ù" },
  "^": { a: "â", e: "ê", i: "î", o: "ô", u: "û", A: "Â", E: "Ê", I: "Î", O: "Ô", U: "Û" },
  '"': { a: "ä", e: "ë", i: "ï", o: "ö", u: "ü", y: "ÿ", A: "Ä", E: "Ë", I: "Ï", O: "Ö", U: "Ü" },
  "~": { a: "ã", n: "ñ", o: "õ", A: "Ã", N: "Ñ", O: "Õ" },
  c: { c: "ç", C: "Ç", s: "ş", S: "Ş" },
  v: { c: "č", s: "š", z: "ž", r: "ř", e: "ě", C: "Č", S: "Š", Z: "Ž", R: "Ř" },
  H: { o: "ő", u: "ű", O: "Ő", U: "Ű" },
};
const NAMED: Record<string, string> = {
  ss: "ß",
  o: "ø",
  O: "Ø",
  ae: "æ",
  AE: "Æ",
  oe: "œ",
  OE: "Œ",
  aa: "å",
  AA: "Å",
  l: "ł",
  L: "Ł",
  i: "ı",
  j: "ȷ",
};

/** Texto legible de un valor BibTeX: acentos de LaTeX a caracteres, sin
    llaves, rayas y espacios normalizados. Las fórmulas ($…$) quedan tal
    cual, sin los signos de dólar. */
export function bibText(value: string): string {
  let s = value;
  // {\'e}, \'{e}, \'e
  s = s.replace(
    /\{?\\(['`^"~])\s*\{?\\?([A-Za-z])\}?\}?/g,
    (all, acc: string, ch: string) => ACCENTS[acc]?.[ch] ?? ch,
  );
  s = s.replace(
    /\{?\\([cvH])\s*\{?([A-Za-z])\}?\}?/g,
    (all, acc: string, ch: string) => ACCENTS[acc]?.[ch] ?? ch,
  );
  s = s.replace(
    /\{?\\(ss|ae|AE|oe|OE|aa|AA|o|O|l|L|i|j)\b\s*\}?/g,
    (all, name: string) => NAMED[name] ?? all,
  );
  s = s
    .replace(/\\&/g, "&")
    .replace(/\\%/g, "%")
    .replace(/\\_/g, "_")
    .replace(/\\\$/g, "\uE000")
    .replace(/\$/g, "")
    .replace(/\uE000/g, "$")
    .replace(/---/g, "—")
    .replace(/--/g, "–")
    .replace(/~/g, " ")
    .replace(/\\(textit|textbf|emph|textrm|textsc|mathrm)\s*/g, "")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return s;
}

/** Autores de BibTeX («Apellido, Nombre and Nombre Apellido and others»)
    como «Apellido, N. N.», unidos con comas y `and` antes del último. */
export function formatAuthors(field: string, and: string): string {
  const names = field
    .split(/\s+and\s+/i)
    .map((n) => n.trim())
    .filter(Boolean);
  const others = names.length > 1 && /^others$/i.test(names[names.length - 1]);
  const list = (others ? names.slice(0, -1) : names).map((raw) => {
    // Un nombre entre llaves es una institución: va tal cual.
    if (/^\{.*\}$/.test(raw)) return bibText(raw);
    const name = bibText(raw);
    let last: string;
    let first: string;
    if (name.includes(",")) {
      const parts = name.split(",").map((p) => p.trim());
      last = parts[0];
      first = parts.slice(1).join(" ");
    } else {
      const words = name.split(" ");
      // «von», «de la»…: las partículas en minúscula van con el apellido.
      let k = words.length - 1;
      while (k > 1 && /^\p{Ll}/u.test(words[k - 1])) k--;
      last = words.slice(k).join(" ");
      first = words.slice(0, k).join(" ");
    }
    const initials = first
      .split(/[\s.]+/)
      .filter(Boolean)
      .map((w) =>
        w
          .split("-")
          .map((p) => `${p[0]}.`)
          .join("-"),
      )
      .join(" ");
    return initials ? `${last}, ${initials}` : last;
  });
  if (others) return `${list.join(", ")} et al.`;
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} ${and} ${list[list.length - 1]}`;
}

/** Trozo de texto de una referencia; `italic` para el título del libro o
    de la revista. */
export type BibPiece = { text: string; italic?: boolean };

export type BibWords = {
  and: string;
  edition: (n: string) => string;
  pages: (p: string) => string;
  volume: string;
  in: string;
  thesis: Record<"phd" | "master", string>;
  report: string;
  noDate: string;
};

/** Referencia escrita de una entrada, en trozos. */
export function formatEntry(entry: BibEntry, words: BibWords): BibPiece[] {
  const f = (name: string) => {
    const v = entry.fields.get(name);
    return v ? bibText(v) : "";
  };
  const pieces: BibPiece[] = [];
  const add = (text: string, italic = false) => {
    if (text) pieces.push(italic ? { text, italic } : { text });
  };
  const sentence = (text: string) => (/[.?!]$/.test(text) ? text : `${text}.`);
  const authorField = entry.fields.get("author") ?? entry.fields.get("editor") ?? "";
  const authors = authorField ? formatAuthors(authorField, words.and) : "";
  const year = f("year") || (f("date").match(/\d{4}/)?.[0] ?? "") || words.noDate;
  add(`${authors ? `${authors} ` : ""}(${year}). `);
  const title = f("title");
  const pages = f("pages");
  const publisher = [
    f("publisher") || f("school") || f("institution") || f("organization"),
    f("address"),
  ]
    .filter(Boolean)
    .join(", ");
  switch (entry.type) {
    case "article": {
      if (title) add(`${sentence(title)} `);
      const journal = f("journal") || f("journaltitle");
      if (journal) add(journal, true);
      const vol = f("volume");
      const num = f("number");
      const tail = [vol ? `${vol}${num ? `(${num})` : ""}` : num ? `(${num})` : "", pages]
        .filter(Boolean)
        .join(", ");
      add(tail ? `, ${tail}. ` : ". ");
      break;
    }
    case "book":
    case "booklet":
    case "manual": {
      if (title) add(title, true);
      const ed = f("edition");
      add(ed ? ` (${words.edition(ed)}). ` : ". ");
      if (publisher) add(`${sentence(publisher)} `);
      break;
    }
    case "inproceedings":
    case "conference":
    case "incollection":
    case "inbook": {
      if (title) add(`${sentence(title)} `);
      const book = f("booktitle") || (entry.type === "inbook" ? "" : "");
      if (book) {
        add(`${words.in} `);
        add(book, true);
        add(pages ? ` (${words.pages(pages)}). ` : ". ");
      } else if (pages) add(`${words.pages(pages)}. `);
      if (publisher) add(`${sentence(publisher)} `);
      break;
    }
    case "phdthesis":
    case "mastersthesis": {
      if (title) add(title, true);
      add(` [${entry.type === "phdthesis" ? words.thesis.phd : words.thesis.master}]. `);
      if (publisher) add(`${sentence(publisher)} `);
      break;
    }
    case "techreport": {
      if (title) add(title, true);
      const num = f("number");
      add(` (${words.report}${num ? ` ${num}` : ""}). `);
      if (publisher) add(`${sentence(publisher)} `);
      break;
    }
    default: {
      if (title) add(`${sentence(title)} `);
      const how = f("howpublished") || publisher;
      if (how) add(`${sentence(how)} `);
    }
  }
  const doi = f("doi");
  const url = doi
    ? `https://doi.org/${doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, "")}`
    : f("url");
  if (url) add(url);
  // Sin espacio al final.
  const last = pieces[pieces.length - 1];
  if (last) last.text = last.text.replace(/\s+$/, "");
  return pieces.filter((p) => p.text);
}

export const plainText = (pieces: BibPiece[]) => pieces.map((p) => p.text).join("");

/** La entrada como texto BibTeX (ADR-0080): su tipo, su clave y sus
    campos tal como venían (con su LaTeX), un campo por renglón. */
export function serializeBibtex(entry: BibEntry): string {
  const fields = [...entry.fields].map(([name, value]) => `  ${name} = {${value}},`);
  return `@${entry.type}{${entry.key},\n${fields.join("\n")}\n}`;
}

/** La clave de una entrada BibTeX guardada (`@book{clave, …`). */
export function bibtexKey(source: string | null | undefined): string | null {
  const match = /^@\w+\s*[{(]\s*([^,\s]+)\s*,/.exec(source ?? "");
  return match ? match[1] : null;
}

/** Agrega las referencias a la bibliografía del documento (la crea al
    final si no hay). Salta las que ya están escritas igual. */
export function importBibTr(
  state: EditorState,
  entries: BibPiece[][],
  sources: (string | null)[] = [],
): { tr: Transaction | null; added: number; skipped: number } {
  const schema: Schema = state.schema;
  const written = bibliographyEntries(state.doc);
  const existing = new Set(written.map((e) => e.text));
  const nodes: PMNode[] = [];
  let skipped = 0;
  // Una ya escrita igual pero sin su entrada BibTeX (importada antes del
  // esquema 44) la recibe ahora (ADR-0080).
  const upgrades: { pos: number; bibtex: string }[] = [];
  for (const [i, pieces] of entries.entries()) {
    const text = plainText(pieces);
    if (!text || existing.has(text)) {
      skipped++;
      const old = written.find((w) => w.text === text);
      const node = old ? state.doc.nodeAt(old.pos) : null;
      if (old && node && !node.attrs.bibtex && sources[i])
        upgrades.push({ pos: old.pos, bibtex: sources[i]! });
      continue;
    }
    existing.add(text);
    const italic = schema.marks.italic;
    nodes.push(
      schema.nodes.bibEntry.create(
        { id: newId(), bibtex: sources[i] ?? null },
        pieces.map((p) => schema.text(p.text, p.italic && italic ? [italic.create()] : undefined)),
      ),
    );
  }
  if (!nodes.length) {
    if (!upgrades.length) return { tr: null, added: 0, skipped };
    const tr = state.tr;
    for (const u of upgrades) tr.setNodeAttribute(u.pos, "bibtex", u.bibtex);
    return { tr, added: 0, skipped };
  }
  let bib: { node: PMNode; pos: number } | null = null;
  state.doc.descendants((node, pos) => {
    if (bib) return false;
    if (node.type.name === "bibliography") {
      bib = { node, pos };
      return false;
    }
    return true;
  });
  const tr = state.tr;
  for (const u of upgrades) tr.setNodeAttribute(u.pos, "bibtex", u.bibtex);
  let first: number;
  if (bib) {
    const { node, pos } = bib as { node: PMNode; pos: number };
    // Una referencia vacía (la que deja «Bibliografía» al insertarla) se
    // reemplaza.
    const empties: number[] = [];
    node.forEach((child, offset) => {
      if (child.content.size === 0) empties.push(pos + 1 + offset);
    });
    const end = pos + node.nodeSize - 1;
    tr.insert(end, nodes);
    first = end;
    for (const at of empties.reverse()) {
      const child = tr.doc.nodeAt(at);
      if (child) tr.delete(at, at + child.nodeSize);
      if (at < first) first -= child?.nodeSize ?? 0;
    }
  } else {
    const end = state.doc.content.size;
    tr.insert(end, schema.nodes.bibliography.create(null, nodes));
    first = end + 1;
    tr.insert(tr.doc.content.size, schema.nodes.paragraph.create());
  }
  tr.setSelection(TextSelection.near(tr.doc.resolve(first + 1)));
  return { tr: tr.scrollIntoView(), added: nodes.length, skipped };
}
