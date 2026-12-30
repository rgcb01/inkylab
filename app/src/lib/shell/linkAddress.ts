/** Vínculo a un lugar del documento (ADR-0071): «#» y el id del destino
    (un título, una figura, una tabla, una ecuación). */
const INTERNAL = /^#([A-Za-z0-9_-]{1,128})$/;

/** El id del destino de un vínculo interno, o null. */
export function internalLinkTarget(href: unknown): string | null {
  return typeof href === "string" ? (INTERNAL.exec(href.trim())?.[1] ?? null) : null;
}

/** Solo destinos web explícitos, correo o un lugar del documento. No
 * rutas locales ni esquemas ejecutables. Rechaza controles, espacios y
 * credenciales ambiguas.
 */
export function safeLinkAddress(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const address = value.trim();
  if (INTERNAL.test(address)) return address;
  if (
    !address ||
    address.length > 2048 ||
    /\s/u.test(address) ||
    [...address].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)
  )
    return null;
  if (!/^(https?:\/\/|mailto:)/i.test(address)) return null;
  try {
    const url = new URL(address);
    if (url.protocol === "mailto:") return url.pathname ? address : null;
    if (!url.hostname || url.username || url.password) return null;
    return address;
  } catch {
    return null;
  }
}
