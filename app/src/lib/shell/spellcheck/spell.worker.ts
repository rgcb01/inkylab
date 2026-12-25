/// <reference lib="webworker" />
import nspell from "nspell";

/**
 * Revisor ortográfico en segundo plano (ADR-0025): carga el diccionario
 * (≈0,7 s y ≈70 MB la primera vez) sin trabar la ventana, y contesta qué
 * palabras no están y qué sugiere para una. Los archivos del diccionario
 * vienen con la app (static/dictionaries): no hay ninguna llamada a la
 * red.
 */

type Request =
  | { type: "init"; aff: string; dic: string; extra: string[] }
  | { type: "check"; id: number; words: string[] }
  | { type: "suggest"; id: number; word: string }
  | { type: "add"; words: string[] };

let speller: ReturnType<typeof nspell> | null = null;
const queue: Request[] = [];

const scope = self as unknown as DedicatedWorkerGlobalScope;

function handle(msg: Request) {
  if (!speller) {
    queue.push(msg);
    return;
  }
  if (msg.type === "check") {
    const wrong = msg.words.filter((w) => !speller!.correct(w));
    scope.postMessage({ type: "checked", id: msg.id, words: msg.words, wrong });
  } else if (msg.type === "suggest") {
    scope.postMessage({
      type: "suggested",
      id: msg.id,
      suggestions: speller.suggest(msg.word).slice(0, 6),
    });
  } else if (msg.type === "add") {
    for (const w of msg.words) speller.add(w);
  }
}

scope.onmessage = async (event: MessageEvent<Request>) => {
  const msg = event.data;
  if (msg.type !== "init") return handle(msg);
  try {
    const [aff, dic] = await Promise.all([
      fetch(msg.aff).then((r) => r.text()),
      fetch(msg.dic).then((r) => r.text()),
    ]);
    speller = nspell(aff, dic);
    for (const w of msg.extra) speller.add(w);
    scope.postMessage({ type: "ready" });
    queue.splice(0).forEach(handle);
  } catch (error) {
    scope.postMessage({ type: "failed", message: String(error) });
  }
};
