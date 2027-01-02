import type { IconName } from "../icons";
import type { MenuItem } from "../ui/menu/menuTypes";

/**
 * Datos de la cinta. Los estados (`disabled`, `pressed`, `checked`…) pueden
 * ser getters: la cinta los lee en cada render y Svelte rastrea lo que el
 * getter lea, así un cambio de selección solo actualiza los botones
 * afectados en vez de reconstruir la cinta entera (ver
 * shell/commandAdapters.ts).
 */
type RibbonCommandBase = {
  id: string;
  label: string;
  /** Nombre semántico del registro central de iconos (../icons): datos
      planos, sin acoplar el ribbon a una librería de iconos. */
  icon: IconName;
  /** Preferencia de tamaño cuando el grupo está en modo "full". */
  size?: "large" | "small";
  disabled?: boolean;
  disabledReason?: string;
  shortcut?: string;
  /** Frase para el tooltip (nombre + descripción + atajo). */
  description?: string;
};

export type RibbonButtonCommand = RibbonCommandBase & {
  kind: "button";
  onSelect: () => void;
};

export type RibbonToggleCommand = RibbonCommandBase & {
  kind: "toggle";
  pressed: boolean;
};

export type RibbonDropdownCommand = RibbonCommandBase & {
  kind: "dropdown";
  items: MenuItem[];
  /** Muestra en lugar del icono (p. ej. `math:greek` → α β θ). */
  preview?: string;
};

/**
 * Elemento de una galería: una muestra visual del resultado (un estilo de
 * párrafo con su tipografía real, una estructura matemática con notación
 * real), no un icono. `preview` es la clave de la muestra en
 * `$lib/previews` (sistema B, docs/SCIENTIFIC_VISUAL_LANGUAGE.md).
 */
export type RibbonGalleryItem = {
  id: string;
  label: string;
  preview: string;
  description?: string;
  shortcut?: string;
  disabled?: boolean;
  disabledReason?: string;
  /** Estado actual (p. ej. el estilo del párrafo del cursor). */
  checked?: boolean;
  onSelect: () => void;
  /** Ver `Command.dragStart`. */
  onDragStart?: (event: MouseEvent) => void;
  /** Encabezado bajo el que va en el panel «Más» (ADR-0111): la
      disciplina de un símbolo en una galería que junta varias. */
  section?: string;
};

export type RibbonGalleryCommand = RibbonCommandBase & {
  kind: "gallery";
  /** "slip": muestras anchas de una fila (estilos); "tile": muestras
      chicas en dos filas (notación matemática); "panel": un desplegable
      con nombre que abre las fichas (que se arrastran) y, al pie, sus
      `actions`, como Elementos rápidos de Word (Mis figuras, ADR-0034). */
  layout: "slip" | "tile" | "panel";
  items: RibbonGalleryItem[];
  /** Solo "panel": botones al pie del panel. */
  actions?: RibbonButtonCommand[];
  /** Solo "panel": texto del panel sin fichas. */
  emptyText?: string;
  /** Fichas que son una herramienta a elegir (Química, ADR-0113): cada
      una dice con `aria-pressed` si es la puesta. */
  pressed?: boolean;
};

export type RibbonCommand =
  RibbonButtonCommand | RibbonToggleCommand | RibbonDropdownCommand | RibbonGalleryCommand;

export type RibbonGroupDef = {
  id: string;
  label: string;
  /** Prioridad: los grupos con número más BAJO colapsan primero al faltar espacio. */
  priority: number;
  /** Grupo de opciones avanzadas que siempre se presenta como menú. */
  menuOnly?: boolean;
  commands: RibbonCommand[];
};

/**
 * Presentación de un grupo según el espacio:
 * - `full`: botones grandes y chicos, galerías desplegadas, rótulo abajo.
 * - `compact`: todo en botones chicos; las galerías pasan a un desplegable.
 * - `collapsed`: un solo botón con el menú del grupo entero.
 * - `simplified`: una sola fila sin rótulo (cinta simplificada).
 */
export type RibbonGroupMode = "full" | "compact" | "collapsed" | "simplified";

/** Clásica (cuerpo de ~104 px), simplificada (una fila) o contraída. */
export type RibbonDisplayMode = "classic" | "simplified" | "collapsed";
