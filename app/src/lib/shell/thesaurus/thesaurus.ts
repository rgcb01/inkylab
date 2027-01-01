/**
 * Sinónimos (ADR-0095): el diccionario de sinónimos en español de
 * LibreOffice (OpenThesaurus-es, LGPL-2.1, formato MyThes v2), en el
 * equipo. Se descarga del propio paquete de la app la primera vez que se
 * piden sinónimos y queda en memoria; nada sale a la red.
 *
 * Formato: la primera línea es la codificación; luego cada entrada es
 * `palabra|n` seguida de n renglones `categoría|sinónimo|sinónimo…`.
 */

const URL = "/dictionaries/thesaurus-es/th_es.dat";

export type Synonyms = {
  /** La entrada del diccionario que se encontró (puede ser el singular). */
  headword: string;
  /** Un grupo de sinónimos por acepción, sin repetir la palabra. */
  meanings: string[][];
};

/** Entradas por palabra en minúsculas. */
export function parseThesaurus(text: string): Map<string, string[][]> {
  const lines = text.split(/\r?\n/);
  const out = new Map<string, string[][]>();
  let i = 1;
  while (i < lines.length) {
    const header = lines[i++];
    const bar = header.lastIndexOf("|");
    const count = bar > 0 ? Number(header.slice(bar + 1)) : NaN;
    if (!Number.isInteger(count) || count < 0) continue;
    const word = header.slice(0, bar).trim().toLowerCase();
    const meanings: string[][] = [];
    for (let k = 0; k < count && i < lines.length; k++) {
      const words = lines[i++]
        .split("|")
        .slice(1)
        .map((w) => w.trim())
        .filter((w) => w && w.toLowerCase() !== word);
      if (words.length) meanings.push([...new Set(words)]);
    }
    if (word && meanings.length) out.set(word, [...(out.get(word) ?? []), ...meanings]);
  }
  return out;
}

/** Formas que se prueban, en orden: tal cual, singular, masculino. */
export function candidates(word: string): string[] {
  const w = word.toLowerCase();
  const out = [w];
  if (w.endsWith("es") && w.length > 4) out.push(w.slice(0, -2));
  if (w.endsWith("s") && w.length > 3) out.push(w.slice(0, -1));
  for (const x of [...out]) {
    if (x.endsWith("a") && x.length > 3) out.push(`${x.slice(0, -1)}o`);
  }
  // «presiones» → «presión»: la tilde que pierde el plural.
  if (w.endsWith("ones") && w.length > 5) out.push(`${w.slice(0, -4)}ón`);
  return [...new Set(out)];
}

export function lookup(table: Map<string, string[][]>, word: string): Synonyms | null {
  for (const c of candidates(word)) {
    const meanings = table.get(c);
    if (meanings) return { headword: c, meanings };
  }
  return null;
}

let table: Promise<Map<string, string[][]>> | null = null;

/** Los sinónimos de una palabra; `null` si no está en el diccionario. */
export async function synonymsOf(word: string): Promise<Synonyms | null> {
  table ??= fetch(URL)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return r.text();
    })
    .then(parseThesaurus)
    .catch((e: unknown) => {
      table = null; // Se reintenta la próxima vez.
      throw e;
    });
  return lookup(await table, word);
}

/** El sinónimo con las mayúsculas de la palabra que reemplaza. */
export function matchCase(original: string, replacement: string): string {
  if (original.length > 1 && original === original.toUpperCase() && /\p{L}/u.test(original))
    return replacement.toUpperCase();
  if (original[0] && original[0] !== original[0].toLowerCase())
    return replacement[0].toUpperCase() + replacement.slice(1);
  return replacement;
}
