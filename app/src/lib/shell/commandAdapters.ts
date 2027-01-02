import type { Command } from "../commands/commandTypes";
import type { MenuItem } from "../ui/menu/menuTypes";
import type {
  RibbonCommand,
  RibbonDropdownCommand,
  RibbonGalleryCommand,
  RibbonGalleryItem,
} from "../ribbon/ribbonTypes";
import { activeEditorState } from "./activeEditorState.svelte";

/**
 * Los estados de un comando (`isEnabled`, `checked`) leen el editor de
 * Tiptap, que no es reactivo por sí solo. Cada getter de abajo lee antes
 * `activeEditorState.version` (sube en cada transacción): así Svelte
 * vuelve a evaluar SOLO ese getter cuando cambia la selección, sin
 * reconstruir los grupos de la cinta (auditoría R01: antes `groupsByTab`
 * se rehacía entero en cada tecla).
 */
const track = () => void activeEditorState.version;

function enabled(command: Command): boolean {
  track();
  if (command.isAvailable && !command.isAvailable()) return false;
  return command.isEnabled ? command.isEnabled() : true;
}

/** Convierte un Command del registro en un botón o alternador de la cinta. */
export function toRibbonCommand(
  command: Command,
  overrides: { size?: "large" | "small" } = {},
): RibbonCommand {
  const common = {
    id: command.id,
    label: command.label,
    icon: command.icon!,
    size: overrides.size,
    shortcut: command.shortcut,
    description: command.description,
    get disabled() {
      return !enabled(command);
    },
    get disabledReason() {
      track();
      return command.disabledReason?.();
    },
  };
  if (command.checked !== undefined) {
    // `pressed` es un accessor: RibbonToggle lo usa con `bind:pressed`, y
    // escribirlo ejecuta el comando de verdad; leerlo refleja el estado.
    return Object.defineProperties(
      { ...stripGetters(common), kind: "toggle" as const },
      {
        ...getterDescriptors(common),
        pressed: {
          enumerable: true,
          get() {
            track();
            return command.checked!();
          },
          set() {
            command.execute();
          },
        },
      },
    ) as RibbonCommand;
  }
  return Object.defineProperties(
    { ...stripGetters(common), kind: "button" as const, onSelect: command.execute },
    getterDescriptors(common),
  ) as RibbonCommand;
}

/** Un elemento de menú vivo a partir de un comando (estados por getter). */
export function toMenuItem(command: Command, label = command.label): MenuItem {
  return {
    id: command.id,
    label,
    get disabled() {
      return !enabled(command);
    },
    get checked() {
      track();
      return command.checked?.();
    },
    onSelect: command.execute,
  };
}

/** Desplegable de la cinta cuyas opciones son comandos del registro. */
export function toRibbonMenu(
  spec: {
    id: string;
    label: string;
    icon: RibbonCommand["icon"];
    size?: "large" | "small";
    preview?: string;
  },
  commands: Command[],
): RibbonDropdownCommand {
  return {
    ...spec,
    kind: "dropdown",
    items: commands.map((c) => toMenuItem(c)),
    get disabled() {
      return commands.every((c) => !enabled(c));
    },
  };
}

/** Galería de la cinta: cada muestra es un comando del registro. */
export function toRibbonGallery(
  spec: {
    id: string;
    label: string;
    icon: RibbonCommand["icon"];
    layout: RibbonGalleryCommand["layout"];
    description?: string;
    emptyText?: string;
    pressed?: boolean;
  },
  items: { command: Command; preview: string; section?: string }[],
  actions: Command[] = [],
): RibbonGalleryCommand {
  return {
    ...spec,
    kind: "gallery",
    ...(actions.length
      ? {
          actions: actions.map(
            (a) => toRibbonCommand(a) as Extract<RibbonCommand, { kind: "button" }>,
          ),
        }
      : {}),
    items: items.map(({ command, preview, section }): RibbonGalleryItem => ({
      id: command.id,
      section,
      label: command.label,
      preview,
      description: command.description,
      shortcut: command.shortcut,
      get disabled() {
        return !enabled(command);
      },
      get disabledReason() {
        track();
        return command.disabledReason?.();
      },
      get checked() {
        track();
        return command.checked?.() ?? false;
      },
      onSelect: command.execute,
      onDragStart: command.dragStart,
    })),
    get disabled() {
      // Un panel con acciones (Guardar, Administrar) sirve aunque no
      // tenga fichas.
      if (actions.length) return false;
      return items.every(({ command }) => !enabled(command));
    },
  };
}

type Common = Record<string, unknown>;
function getterNames(obj: Common): string[] {
  return Object.entries(Object.getOwnPropertyDescriptors(obj))
    .filter(([, d]) => d.get)
    .map(([k]) => k);
}
/** Copia las propiedades planas (un spread evaluaría los getters). */
function stripGetters(obj: Common): Common {
  const getters = new Set(getterNames(obj));
  return Object.fromEntries(
    Object.entries(Object.getOwnPropertyDescriptors(obj))
      .filter(([k]) => !getters.has(k))
      .map(([k, d]) => [k, d.value]),
  );
}
function getterDescriptors(obj: Common): PropertyDescriptorMap {
  return Object.fromEntries(
    Object.entries(Object.getOwnPropertyDescriptors(obj)).filter(([, d]) => d.get),
  );
}

/** Convierte Command[] en la forma que espera CommandPalette (primitivo
 * genérico que no conoce commandTypes.ts). */
export function toPaletteCommands(commands: Command[]) {
  return commands
    .filter((c) => !c.isAvailable || c.isAvailable())
    .map((c) => ({ id: c.id, label: c.label, run: c.execute }));
}
