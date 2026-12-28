import { commandRegistry, isCommandEnabled } from "./commandRegistry.svelte";

/** "Ctrl+N" -> normalizado para comparar contra un KeyboardEvent real. */
function normalize(shortcut: string): { ctrl: boolean; shift: boolean; alt: boolean; key: string } {
  const parts = shortcut.split("+").map((p) => p.trim().toLowerCase());
  return {
    ctrl: parts.includes("ctrl"),
    shift: parts.includes("shift"),
    alt: parts.includes("alt"),
    key: parts[parts.length - 1],
  };
}

/** Teclas con nombre (el "+" no puede ir literal: separa partes). La tecla
    "más" depende de la distribución (en español es "+", en inglés "=" con
    o sin Mayús, y "+" en el teclado numérico): se acepta cualquiera y se
    ignora Mayús. */
const NAMED_KEYS: Record<string, string[]> = {
  más: ["+", "="],
  menos: ["-", "_"],
};

function matches(event: KeyboardEvent, shortcut: string): boolean {
  const s = normalize(shortcut);
  const named = NAMED_KEYS[s.key];
  if (named) {
    return (
      (event.ctrlKey || event.metaKey) === s.ctrl &&
      event.altKey === s.alt &&
      named.includes(event.key)
    );
  }
  return (
    (event.ctrlKey || event.metaKey) === s.ctrl &&
    event.shiftKey === s.shift &&
    event.altKey === s.alt &&
    event.key.toLowerCase() === s.key
  );
}

/**
 * Resuelve un KeyboardEvent a un comando registrado y lo ejecuta si está
 * habilitado. Un solo listener global (ver AppShell.svelte) en vez de
 * handlers sueltos por componente — ver commandTypes.ts.
 */
export function dispatchShortcut(event: KeyboardEvent): boolean {
  for (const command of commandRegistry.list()) {
    const keys = [command.shortcut, ...(command.altShortcuts ?? [])];
    if (keys.some((k) => k && matches(event, k)) && isCommandEnabled(command)) {
      event.preventDefault();
      command.execute();
      return true;
    }
  }
  return false;
}
