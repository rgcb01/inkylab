import type { Command, CommandDefinition, CommandId, CommandRegistry } from "./commandTypes";

/**
 * El nombre y la descripción pueden ser funciones (textos del idioma
 * actual, ADR-0009): se exponen como getters, así cada lectura da el texto
 * vigente y quien lea `command.label` dentro de un `$derived` o un
 * componente se actualiza al cambiar de idioma.
 */
function materialize(def: CommandDefinition): Command {
  const { label, description, ...rest } = def;
  const command = rest as Command;
  Object.defineProperty(command, "label", {
    enumerable: true,
    get: typeof label === "function" ? label : () => label,
  });
  Object.defineProperty(command, "description", {
    enumerable: true,
    get: typeof description === "function" ? description : () => description,
  });
  return command;
}

/**
 * Primera implementación real del contrato de commandTypes.ts — ver ahí
 * el porqué se difirió hasta M03. Un registro simple en memoria, reactivo
 * (Svelte $state) para que ribbon/menús/paleta se actualicen solos cuando
 * se registra o desregistra un comando.
 */
function createCommandRegistry(): CommandRegistry {
  const commands = $state<Record<CommandId, Command>>({});

  return {
    register(definition: CommandDefinition) {
      commands[definition.id] = materialize(definition);
    },
    unregister(id: CommandId) {
      delete commands[id];
    },
    get(id: CommandId) {
      return commands[id];
    },
    list() {
      return Object.values(commands);
    },
  };
}

/** Registro único de la aplicación (ver docs/ARCHITECTURE.md). */
export const commandRegistry = createCommandRegistry();

export function isCommandEnabled(command: Command): boolean {
  if (command.isAvailable && !command.isAvailable()) return false;
  if (command.isEnabled && !command.isEnabled()) return false;
  return true;
}
