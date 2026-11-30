/** Solo destinos web explícitos o correo. No rutas locales ni esquemas
 * ejecutables. Rechaza controles, espacios y credenciales ambiguas.
 */
export function safeLinkAddress(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const address = value.trim();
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
