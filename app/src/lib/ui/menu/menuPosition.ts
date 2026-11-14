/**
 * Posicionamiento de menús con detección de colisión contra el viewport.
 * Usado por DropdownMenu/ContextMenu para que un menú abierto cerca del
 * borde de la ventana se voltee en vez de salirse de la pantalla.
 */

export type Rect = { top: number; left: number; width: number; height: number };

export type MenuPosition = {
  top: number;
  left: number;
  /** Lado por el que se abrió realmente, útil para animaciones/estilos. */
  verticalFlip: boolean;
  horizontalFlip: boolean;
};

/**
 * Calcula dónde ubicar un menú de tamaño `menuSize` anclado a `anchor`
 * (normalmente el rect del trigger, o un punto de 0x0 para un menú
 * contextual anclado al cursor), de forma que quepa dentro de `viewport`.
 */
export function computeMenuPosition(
  anchor: Rect,
  menuSize: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 4,
): MenuPosition {
  let top = anchor.top + anchor.height + margin;
  let verticalFlip = false;
  if (top + menuSize.height > viewport.height) {
    const above = anchor.top - menuSize.height - margin;
    if (above >= 0) {
      top = above;
      verticalFlip = true;
    } else {
      // Ni arriba ni abajo caben enteros: se deja pegado al borde inferior
      // visible en vez de salirse de la pantalla.
      top = Math.max(0, viewport.height - menuSize.height);
    }
  }

  let left = anchor.left;
  let horizontalFlip = false;
  if (left + menuSize.width > viewport.width) {
    const flipped = anchor.left + anchor.width - menuSize.width;
    if (flipped >= 0) {
      left = flipped;
      horizontalFlip = true;
    } else {
      left = Math.max(0, viewport.width - menuSize.width);
    }
  }

  return { top, left, verticalFlip, horizontalFlip };
}
