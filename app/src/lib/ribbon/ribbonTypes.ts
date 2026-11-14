import type { Component } from "svelte";
import type { MenuItem } from "../ui/menu/menuTypes";

type RibbonCommandBase = {
  id: string;
  label: string;
  /** Componente de icono (p. ej. de @lucide/svelte), no un snippet — se
      renderiza dinámicamente para poder vivir en datos planos. */
  icon: Component<{ size?: number }>;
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
