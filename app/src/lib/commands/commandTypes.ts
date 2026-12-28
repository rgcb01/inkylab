import type { IconName } from "../icons";

/**
 * Contrato del futuro registro de comandos — ver docs/ARCHITECTURE.md
 * (M02B, sección "Command system foundation") y docs/PROJECT_STATUS.md.
 *
 * Esto es SOLO el contrato de tipos. Deliberadamente NO se implementa un
 * registro central ni se conecta a ribbon/menús/paleta/atajos todavía: no
 * existen comandos reales de la aplicación hasta M03 (workspace) en
 * adelante, y conectar la infraestructura antes de tener qué conectar sería
 * acoplamiento prematuro — exactamente lo que docs/SECURITY.md y la skill
 * milestone-workflow piden evitar. Cuando M03 cree los primeros comandos
 * reales (nuevo documento, guardar, deshacer, etc.), ese es el momento de
 * implementar el registro siguiendo este contrato y conectar:
 *   - Ribbon (RibbonCommand, ver ../ribbon/ribbonTypes.ts) debería poder
 *     construirse a partir de un Command + overrides de presentación
 *     (tamaño large/small).
 *   - Menús (MenuItem, ver ../ui/menu/menuTypes.ts) debería poder
 *     construirse a partir de un Command sin duplicar su lógica.
 *   - CommandPalette debería listar comandos del registro filtrados por
 *     disponibilidad contextual, no una lista hardcodeada como hoy en la
 *     galería.
 *   - Atajos de teclado globales deberían resolver a `command.id` y llamar
 *     `command.execute()`, no a handlers sueltos por componente.
 */
export type CommandId = string;

export type Command = {
  id: CommandId;
  label: string;
  /** Nombre semántico del registro central de iconos (../icons). */
  icon?: IconName;
  /** Combinación de teclado mostrada en UI, p. ej. "Ctrl+S". No registra el
      listener global por sí sola — eso es responsabilidad del futuro
      despachador de atajos, no de este tipo. */
  shortcut?: string;
  /** Otras combinaciones que hacen lo mismo y no se muestran, como
      Ctrl+Y para rehacer (además de Ctrl+Mayús+Z). */
  altShortcuts?: readonly string[];
  /** Una frase sobre qué hace, para el tooltip (nombre + descripción +
      atajo). Opcional: solo cuando el nombre no basta. */
  description?: string;
  /** Si el comando es un toggle, su estado actual (checkbox/pressed).
      Función, no booleano estático: se re-evalúa cada vez que se muestra,
      igual que isEnabled/isAvailable — ajuste hecho al implementar el
      registro real en M03 (el contrato original lo tenía estático, lo que
      hubiera congelado el check en el valor de cuando se registró el
      comando). */
  checked?: () => boolean;
  /** Evaluado en el momento de mostrar el comando (ribbon/menú/paleta) para
      decidir si está habilitado; nunca acoplado a una feature científica
      específica — recibe solo el contexto genérico que el host le pase. */
  isEnabled?: () => boolean;
  /** Por qué está deshabilitado, para mostrarlo al usuario (ver
      RibbonButton.disabledReason). */
  disabledReason?: () => string | undefined;
  /** Disponibilidad contextual: por ejemplo, un comando de "insertar fila"
      solo aplica con una tabla seleccionada. Se evalúa igual que
      isEnabled, con el mismo contexto genérico. */
  isAvailable?: () => boolean;
  execute: () => void;
  /** Arrastre desde la cinta (p. ej. una forma de la galería hasta el
      lienzo de un diagrama): se llama en el `mousedown` de la muestra.
      Un clic sin arrastre sigue siendo `execute`. */
  dragStart?: (event: MouseEvent) => void;
};

/**
 * Lo que se registra: como un Command, pero nombre y descripción pueden
 * ser funciones que leen los textos del idioma actual (ADR-0009).
 */
export type CommandDefinition = Omit<Command, "label" | "description"> & {
  label: string | (() => string);
  description?: string | (() => string);
};

/**
 * Forma mínima de un registro, para cuando se implemente en M03. No se
 * instancia nada de esto todavía.
 */
export type CommandRegistry = {
  register: (command: CommandDefinition) => void;
  unregister: (id: CommandId) => void;
  get: (id: CommandId) => Command | undefined;
  list: () => Command[];
};
