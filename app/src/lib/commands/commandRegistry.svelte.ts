import type { Command, CommandId, CommandRegistry } from "./commandTypes";

/**
 * Primera implementación real del contrato de commandTypes.ts — ver ahí
 * el porqué se difirió hasta M03. Un registro simple en memoria, reactivo
 * (Svelte $state) para que ribbon/menús/paleta se actualicen solos cuando
 * se registra o desregistra un comando.
 */
function createCommandRegistry(): CommandRegistry {
  const commands = $state<Record<CommandId, Command>>({});

  return {
    register(command: Command) {
      commands[command.id] = command;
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
