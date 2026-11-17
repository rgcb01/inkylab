import { displayShortcut } from "../i18n/shortcut";

/**
 * Texto del tooltip de un comando de la cinta: nombre y atajo, y debajo la
 * descripción si la hay. Deshabilitado: el motivo (docs/INTERACTION_SPEC.md
 * §Estados). Se muestra con `title` (tooltip nativo del sistema): también
 * lo leen los lectores de pantalla como descripción.
 */
export function ribbonTooltip(c: {
  label: string;
  shortcut?: string;
  description?: string;
  disabled?: boolean;
  disabledReason?: string;
}): string {
  if (c.disabled && c.disabledReason) return c.disabledReason;
  const shortcut = displayShortcut(c.shortcut);
  const head = shortcut ? `${c.label} (${shortcut})` : c.label;
  return c.description ? `${head}\n${c.description}` : head;
}
