import { technicalWords } from "./technicalWords";

/**
 * Revisión ortográfica (ADR-0025) — servicio único para toda la app.
 *
 * El diccionario (Hunspell es-MX de LibreOffice, más el vocabulario de
 * `technicalWords.ts`) vive en un trabajador aparte (spell.worker.ts):
 * cargarlo toma casi un segundo, y nada de eso traba la escritura. Aquí
 * solo queda una caché palabra → correcta, que llena el trabajador por
 * tandas; mientras una palabra no tiene respuesta, no se marca.
 *
 * Lo que el usuario agrega («Agregar al diccionario») es suyo, no del
 * documento: se guarda en localStorage, como las demás preferencias. Lo
 * que solo omite vale hasta cerrar la app.
 */

export const SPELLCHECK_KEY = "scientific-ink.spellcheck";
export const PERSONAL_DICTIONARY_KEY = "scientific-ink.personalDictionary";

const DICTIONARY_BASE = "/dictionaries/es-MX";

type Reply =
  | { type: "ready" }
  | { type: "failed"; message: string }
  | { type: "checked"; id: number; words: string[]; wrong: string[] }
  | { type: "suggested"; id: number; suggestions: string[] };

function readEnabled(): boolean {
  try {
    return localStorage.getItem(SPELLCHECK_KEY) !== "off";
  } catch {
    return true;
  }
}

function readPersonal(): string[] {
  try {
    const raw = localStorage.getItem(PERSONAL_DICTIONARY_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((w): w is string => typeof w === "string") : [];
  } catch {
    return [];
  }
}

class SpellService {
  /** Revisión encendida (preferencia; por defecto, sí). */
  enabled = $state(readEnabled());
  /** El diccionario ya está cargado. */
  ready = $state(false);
  /** No se pudo cargar (el motivo, para el aviso). */
  failure = $state<string | null>(null);
  /** Cambia cada vez que llegan respuestas nuevas: quien marca vuelve a
      pintar (ver SpellCheckExtension). */
  generation = $state(0);

  private worker: Worker | null = null;
  private known = new Map<string, boolean>();
  private asked = new Set<string>();
  private ignored = new Set<string>();
  private personal = new Set(readPersonal());
  private pending: string[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private nextId = 1;
  private suggestWaiters = new Map<number, (s: string[]) => void>();
  private listeners = new Set<(words?: string[]) => void>();

  private start() {
    if (this.worker || typeof Worker === "undefined") return;
    const worker = new Worker(new URL("./spell.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<Reply>) => this.receive(event.data);
    worker.onerror = (event) => {
      this.failure = event.message || "worker";
    };
    worker.postMessage({
      type: "init",
      aff: `${DICTIONARY_BASE}/index.aff`,
      dic: `${DICTIONARY_BASE}/index.dic`,
      extra: [...technicalWords(), ...this.personal],
    });
    this.worker = worker;
  }

  private receive(msg: Reply) {
    if (msg.type === "ready") {
      this.ready = true;
    } else if (msg.type === "failed") {
      this.failure = msg.message;
    } else if (msg.type === "checked") {
      const wrong = new Set(msg.wrong);
      for (const w of msg.words) {
        this.known.set(w, !wrong.has(w));
        this.asked.delete(w);
      }
      this.notify(msg.words);
    } else if (msg.type === "suggested") {
      this.suggestWaiters.get(msg.id)?.(msg.suggestions);
      this.suggestWaiters.delete(msg.id);
    }
  }

  /** `words`: solo cambió lo que se sabe de estas (ADR-0087: el plugin
      revisa solo los bloques que las tienen); sin ellas, todo. */
  private notify(words?: string[]) {
    this.generation += 1;
    for (const l of this.listeners) l(words);
  }

  /** Avisa cuando hay respuestas nuevas o cambió qué se marca. */
  subscribe(listener: (words?: string[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * ¿Está mal escrita? `true`/`false` si ya se sabe; `undefined` si
   * todavía no (y queda pedida: llegará con `subscribe`).
   */
  isWrong(word: string): boolean | undefined {
    if (this.ignored.has(word) || this.personal.has(word)) return false;
    const ok = this.known.get(word);
    if (ok !== undefined) return !ok;
    if (!this.asked.has(word)) {
      this.asked.add(word);
      this.pending.push(word);
      this.start();
      if (!this.flushTimer) this.flushTimer = setTimeout(() => this.flush(), 0);
    }
    return undefined;
  }

  private flush() {
    this.flushTimer = null;
    if (!this.pending.length || !this.worker) return;
    this.worker.postMessage({ type: "check", id: this.nextId++, words: this.pending.splice(0) });
  }

  /** Sugerencias para una palabra (hasta seis, la más probable primero). */
  suggest(word: string): Promise<string[]> {
    this.start();
    if (!this.worker) return Promise.resolve([]);
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.suggestWaiters.set(id, resolve);
      this.worker!.postMessage({ type: "suggest", id, word });
    });
  }

  /** «Omitir todo»: deja de marcarla hasta cerrar la app. */
  ignore(word: string) {
    this.ignored.add(word);
    this.notify([word]);
  }

  /** «Agregar al diccionario»: para siempre, en este equipo. */
  addToDictionary(word: string) {
    this.personal.add(word);
    try {
      localStorage.setItem(PERSONAL_DICTIONARY_KEY, JSON.stringify([...this.personal]));
    } catch {
      // Sin almacenamiento: vale para esta sesión.
    }
    this.worker?.postMessage({ type: "add", words: [word] });
    this.notify([word]);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    try {
      localStorage.setItem(SPELLCHECK_KEY, on ? "on" : "off");
    } catch {
      // Sin almacenamiento: vale para esta sesión.
    }
    this.notify();
  }
}

export const spellService = new SpellService();
