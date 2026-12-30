/**
 * Vista de dos páginas (ADR-0077): el libro abierto. Muestra las hojas de
 * a dos, la par a la izquierda y la impar a la derecha, como quedan en el
 * libro impreso (la página 1 va sola, a la derecha). Es de lectura, como el
 * Modo de lectura de Word: para escribir se vuelve a la hoja (Esc o un
 * clic en una página, que lleva ahí). No cambia el documento.
 */

/** Pliego de la página `index` (desde 0): 0 para la 1, k para 2k y 2k+1. */
export const spreadOf = (index: number) => (index <= 0 ? 0 : Math.floor((index + 1) / 2));

/** Páginas (índices desde 0, o null) del pliego `spread`: [izquierda, derecha]. */
export function spreadPages(spread: number, pages: number): [number | null, number | null] {
  if (spread <= 0) return [null, pages > 0 ? 0 : null];
  const left = 2 * spread - 1;
  const right = 2 * spread;
  return [left < pages ? left : null, right < pages ? right : null];
}

export const spreadCount = (pages: number) => (pages <= 0 ? 0 : spreadOf(pages - 1) + 1);

function createSpreadView() {
  let open = $state(false);
  let spread = $state(0);
  return {
    get open() {
      return open;
    },
    get spread() {
      return spread;
    },
    show(fromPage: number) {
      spread = spreadOf(fromPage);
      open = true;
    },
    close() {
      open = false;
    },
    go(next: number, pages: number) {
      spread = Math.max(0, Math.min(spreadCount(pages) - 1, next));
    },
  };
}

export const spreadView = createSpreadView();
