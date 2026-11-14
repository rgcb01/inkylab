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

function matches(event: KeyboardEvent, shortcut: string): boolean {
  const s = normalize(shortcut);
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
    if (command.shortcut && matches(event, command.shortcut) && isCommandEnabled(command)) {
      event.preventDefault();
      command.execute();
      return true;
    }
  }
  return false;
}
