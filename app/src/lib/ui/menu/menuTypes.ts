/**
 * Infraestructura de menú compartida — ver docs/DESIGN_SYSTEM.md y
 * docs/PROJECT_STATUS.md (M02B). Usada por DropdownMenu, ContextMenu,
 * SplitButton (vía DropdownMenu) y los grupos colapsados del ribbon.
 *
 * ComboBox y CommandPalette NO usan esta infraestructura a propósito: su
 * patrón (filtrado por texto, aria-activedescendant sobre un <input>) es
 * suficientemente distinto al de un menú con roving focus real como para
 * que forzarlos aquí sería sobre-abstracción, no simplificación.
 */

export type MenuItem = {
  id: string;
  label: string;
  disabled?: boolean;
  /** Muestra una marca de check a la izquierda (comandos tipo toggle). */
  checked?: boolean;
  /** Si tiene sub-items, el item se vuelve un trigger de submenú. */
  items?: MenuItem[];
  onSelect?: () => void;
};
