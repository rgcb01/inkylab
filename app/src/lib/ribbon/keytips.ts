import type { RibbonGroupDef } from "./ribbonTypes";

/**
 * Sugerencias de teclas (keytips) de la cinta, como en Office: Alt muestra
 * una letra sobre cada pestaña; la letra de una pestaña muestra las de sus
 * comandos. Ver docs/RIBBON_SPEC.md §Teclas de acceso.
 *
 * Las letras de los comandos se asignan solas, a partir de los datos de la
 * pestaña (no del DOM), para que no cambien cuando un grupo se compacta o
 * se pliega por falta de ancho. Orden de preferencia para cada comando:
 * la tecla de su atajo (Negrita, Ctrl+B → B), los dígitos de su etiqueta
 * ("Título 2" → 2), las iniciales de sus
 * palabras, el resto de sus letras y, por último, cualquier carácter libre.
 * Los grupos también reciben una (solo se ve cuando el grupo está plegado
 * en un menú).
 */

const POOL = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"];

/** Mayúsculas sin acentos: "Cálculo" → "CALCULO". */
export function normalizeKeytipText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
}

function candidates(label: string): string[] {
  const text = normalizeKeytipText(label);
  const words = text.split(/[^A-Z0-9]+/).filter(Boolean);
  const digits = [...text].filter((c) => /[0-9]/.test(c));
  const initials = words.map((w) => w[0]);
  const letters = [...text].filter((c) => /[A-Z0-9]/.test(c));
  return [...new Set([...digits, ...initials, ...letters])];
}

/** "Ctrl+B" → "B"; "Ctrl+0" → "0"; "Ctrl+Enter" o "Ctrl+Más" → nada. */
function shortcutKey(shortcut: string | undefined): string | undefined {
  const last = shortcut?.split("+").pop()?.trim();
  if (!last) return undefined;
  const key = normalizeKeytipText(last);
  return /^[A-Z0-9]$/.test(key) ? key : undefined;
}

/** Clave de un grupo plegado en el mapa que devuelve `assignKeytips`. */
export const groupKeytipId = (groupId: string) => `group:${groupId}`;

/**
 * Asigna una tecla a cada comando y grupo de una pestaña. Con hasta 36
 * elementos, todas son de un carácter; con más, las últimas son de dos,
 * con un prefijo libre (así ninguna es prefijo de otra).
 */
export function assignKeytips(groups: RibbonGroupDef[]): Map<string, string> {
  const items: { id: string; label: string; shortcutKey?: string }[] = [
    ...groups
      .filter((g) => !g.menuOnly)
      .flatMap((g) =>
        g.commands.flatMap((c) => [
          { id: c.id, label: c.label, shortcutKey: shortcutKey(c.shortcut) },
          // Cada muestra de una galería tiene su propia letra (la galería
          // también, para cuando se presenta como desplegable). Las de un
          // panel (Mis figuras, Símbolo) solo se ven al abrirlo: llevan
          // letra solo el panel, y se eligen con las flechas.
          ...(c.kind === "gallery" && c.layout !== "panel"
            ? c.items.map((i) => ({
                id: i.id,
                label: i.label,
                shortcutKey: shortcutKey(i.shortcut),
              }))
            : []),
        ]),
      ),
    ...groups.map((g) => ({ id: groupKeytipId(g.id), label: g.label })),
  ];
  const result = new Map<string, string>();
  const used = new Set<string>();
  // Con más de 36, como en Office: los primeros conservan su letra (los
  // comandos van antes que los grupos) y los que sobran llevan dos, con
  // un prefijo que ninguna letra sola usa (así ninguna es prefijo de otra).
  const prefixes =
    items.length <= POOL.length ? 0 : Math.ceil((items.length - POOL.length) / (POOL.length - 1));
  const singles = items.slice(0, POOL.length - prefixes);
  const rest = items.slice(singles.length);

  // Primero, la letra del propio atajo (Negrita, Ctrl+B → B): es la que
  // el usuario ya conoce, y no debe quitársela un comando anterior.
  for (const item of singles) {
    if (item.shortcutKey && !used.has(item.shortcutKey)) {
      used.add(item.shortcutKey);
      result.set(item.id, item.shortcutKey);
    }
  }
  for (const item of singles) {
    if (result.has(item.id)) continue;
    const key = candidates(item.label).find((c) => !used.has(c)) ?? POOL.find((c) => !used.has(c))!;
    used.add(key);
    result.set(item.id, key);
  }

  const free = POOL.filter((c) => !used.has(c));
  for (const item of rest) {
    const label = candidates(item.label);
    const key =
      free.flatMap((a) => label.map((b) => a + b)).find((k) => !used.has(k)) ??
      free.flatMap((a) => POOL.map((b) => a + b)).find((k) => !used.has(k))!;
    used.add(key);
    result.set(item.id, key);
  }
  return result;
}
