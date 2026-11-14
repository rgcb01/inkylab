import type { Command } from "../commands/commandTypes";
import type { RibbonCommand } from "../ribbon/ribbonTypes";

/** Convierte un Command genérico en un RibbonButton/RibbonToggle — ver
 * commandTypes.ts: este es exactamente el cableado que se difirió hasta
 * tener comandos reales. */
export function toRibbonCommand(
  command: Command,
  overrides: { size?: "large" | "small" } = {},
): RibbonCommand {
  const base = {
    id: command.id,
    label: command.label,
    icon: command.icon!,
    size: overrides.size,
    disabled: command.isEnabled ? !command.isEnabled() : false,
    disabledReason: command.disabledReason?.(),
    shortcut: command.shortcut,
  };
  if (command.checked !== undefined) {
    // `pressed` necesita ser un accessor, no un valor plano: RibbonToggle
    // lo usa con `bind:pressed`, y el cambio real de estado para estos
    // comandos pasa por `execute()` (que alterna el valor real en
    // shellLayoutState/etc.), no por mutar esta copia efímera. Con
    // getter/setter, escribir `cmd.pressed = x` ejecuta el comando de
    // verdad y leerlo siempre refleja el estado actual.
    return {
      ...base,
      kind: "toggle",
      get pressed() {
        return command.checked!();
      },
      set pressed(_value: boolean) {
        command.execute();
      },
    };
  }
  return { ...base, kind: "button", onSelect: command.execute };
}

/** Convierte Command[] en la forma que espera CommandPalette (primitivo
 * genérico que no conoce commandTypes.ts). */
export function toPaletteCommands(commands: Command[]) {
  return commands
    .filter((c) => !c.isAvailable || c.isAvailable())
    .map((c) => ({ id: c.id, label: c.label, run: c.execute }));
}
