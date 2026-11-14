import FilePlus from "@lucide/svelte/icons/file-plus";
import X from "@lucide/svelte/icons/x";
import PanelLeft from "@lucide/svelte/icons/panel-left";
import PanelRight from "@lucide/svelte/icons/panel-right";
import SunMoon from "@lucide/svelte/icons/sun-moon";
import { commandRegistry } from "../commands/commandRegistry.svelte";
import { workspace } from "./workspaceState.svelte";
import { shellLayout } from "./shellLayoutState.svelte";
import { toggleTheme } from "../theme";

/**
 * Comandos reales de la aplicación — primer uso real del contrato de
 * commandTypes.ts (ver docs/ARCHITECTURE.md, M02B → M03). Se registran una
 * sola vez al iniciar el shell (ver AppShell.svelte).
 */
export function registerAppCommands() {
  commandRegistry.register({
    id: "doc.new",
    label: "Nuevo documento",
    icon: FilePlus,
    shortcut: "Ctrl+N",
    execute: () => workspace.newDocument(),
  });

  commandRegistry.register({
    id: "doc.close",
    label: "Cerrar documento",
    icon: X,
    shortcut: "Ctrl+W",
    isEnabled: () => !!workspace.active,
    disabledReason: () => (workspace.active ? undefined : "No hay ningún documento abierto"),
    execute: () => {
      if (workspace.active) workspace.closeDocument(workspace.active.id);
    },
  });

  commandRegistry.register({
    id: "view.toggleNavPane",
    label: "Panel de navegación",
    icon: PanelLeft,
    checked: () => !shellLayout.navPaneCollapsed,
    execute: () => shellLayout.toggleNavPane(),
  });

  commandRegistry.register({
    id: "view.toggleInspector",
    label: "Inspector de propiedades",
    icon: PanelRight,
    checked: () => !shellLayout.inspectorCollapsed,
    execute: () => shellLayout.toggleInspector(),
  });

  commandRegistry.register({
    id: "view.toggleTheme",
    label: "Alternar tema claro/oscuro",
    icon: SunMoon,
    execute: () => toggleTheme(),
  });
}
