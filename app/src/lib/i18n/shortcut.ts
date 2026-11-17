import { m } from "./index.svelte";

/**
 * Atajo para MOSTRAR (tooltips, paleta, acceso rápido) en el idioma actual:
 * "Ctrl+Más" → "Ctrl+Plus" en inglés. El atajo del registro no cambia: es
 * también el identificador que usa el despachador de teclado.
 */
export function displayShortcut(shortcut: string | undefined): string | undefined {
  if (!shortcut) return shortcut;
  const names = m.common.keyNames as Record<string, string>;
  return shortcut
    .split("+")
    .map((part) => names[part] ?? part)
    .join("+");
}
