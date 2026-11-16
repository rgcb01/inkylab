import type { IconName } from "../icons";
import type { MenuItem } from "../ui/menu/menuTypes";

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
};

export type RibbonCommand = RibbonButtonCommand | RibbonToggleCommand | RibbonDropdownCommand;

export type RibbonGroupDef = {
  id: string;
  label: string;
  /** Prioridad: los grupos con número más BAJO colapsan primero al faltar espacio. */
  priority: number;
  commands: RibbonCommand[];
};

export type RibbonGroupMode = "full" | "compact" | "collapsed";
