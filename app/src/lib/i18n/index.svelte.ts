import { es } from "./es";
import { en } from "./en";

/**
 * Idioma de la interfaz (ADR-0009, docs/ACCESSIBILITY.md §Idioma).
 *
 * - `es.ts` es la fuente de claves; `Messages` se deriva de él y `en.ts`
 *   debe cumplirlo: una clave que falte o una firma distinta no compila.
 * - `m` da los textos del idioma actual. Es reactivo: leer `m.algo` dentro
 *   de un componente o un `$derived` vuelve a evaluarse al cambiar de
 *   idioma, sin reiniciar la aplicación.
 * - Preferencia de la aplicación en `localStorage` (como el tema); por
 *   defecto, español. El idioma del DOCUMENTO no cambia con esto.
 * - `<html lang>` sigue al idioma (los lectores de pantalla eligen voz).
 */

type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => string
    ? (...args: A) => string
    : { [K in keyof T]: Widen<T[K]> };
export type Messages = Widen<typeof es>;

export type Locale = "es" | "en";
export const LOCALES: Locale[] = ["es", "en"];
const dictionaries: Record<Locale, Messages> = { es, en };
const STORAGE_KEY = "scientific-ink.locale";

function load(): Locale {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "es" || v === "en") return v;
  } catch {
    // localStorage no disponible: idioma por defecto.
  }
  return "es";
}

let locale = $state<Locale>(load());

function applyHtmlLang() {
  if (typeof document !== "undefined")
    document.documentElement.lang = dictionaries[locale].meta.htmlLang;
}
applyHtmlLang();

// Registro de callbacks para código fuera de Svelte (nodos de ecuación,
// MathLive); nada lo lee de forma reactiva, así que no necesita SvelteSet.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const listeners = new Set<(l: Locale) => void>();

export const i18n = {
  get locale(): Locale {
    return locale;
  },
  set locale(next: Locale) {
    if (next === locale) return;
    locale = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ver load()
    }
    applyHtmlLang();
    for (const l of listeners) l(next);
  },
  /** Para lo que no es reactivo por sí solo (p. ej. MathLive). */
  onChange(fn: (l: Locale) => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

/** Textos del idioma actual (reactivo). */
export const m: Messages = new Proxy({} as Messages, {
  get: (_, key: string) => dictionaries[locale][key as keyof Messages],
});

/** Mensajes de un idioma concreto (pruebas, nombres de idioma). */
export function messagesFor(l: Locale): Messages {
  return dictionaries[l];
}
