import FilePlus from "@lucide/svelte/icons/file-plus";
import X from "@lucide/svelte/icons/x";
import PanelLeft from "@lucide/svelte/icons/panel-left";
import PanelRight from "@lucide/svelte/icons/panel-right";
import SunMoon from "@lucide/svelte/icons/sun-moon";
import Bold from "@lucide/svelte/icons/bold";
import Italic from "@lucide/svelte/icons/italic";
import Underline from "@lucide/svelte/icons/underline";
import Undo2 from "@lucide/svelte/icons/undo-2";
import Redo2 from "@lucide/svelte/icons/redo-2";
import Heading1 from "@lucide/svelte/icons/heading-1";
import Heading2 from "@lucide/svelte/icons/heading-2";
import Heading3 from "@lucide/svelte/icons/heading-3";
import List from "@lucide/svelte/icons/list";
import ListOrdered from "@lucide/svelte/icons/list-ordered";
import Quote from "@lucide/svelte/icons/quote";
import Pilcrow from "@lucide/svelte/icons/pilcrow";
import Save from "@lucide/svelte/icons/save";
import SaveAll from "@lucide/svelte/icons/save-all";
import FolderOpen from "@lucide/svelte/icons/folder-open";
import Sigma from "@lucide/svelte/icons/sigma";
import SquareSigma from "@lucide/svelte/icons/square-sigma";
import Table from "@lucide/svelte/icons/table";
import Calculator from "@lucide/svelte/icons/calculator";
import TableCellsMerge from "@lucide/svelte/icons/table-cells-merge";
import TableCellsSplit from "@lucide/svelte/icons/table-cells-split";
import { commandRegistry } from "../commands/commandRegistry.svelte";
import { workspace } from "./workspaceState.svelte";
import { shellLayout } from "./shellLayoutState.svelte";
import { activeEditorState } from "./activeEditorState.svelte";
import { toggleTheme } from "../theme";
import {
  isPersistenceAvailable,
  saveDocument,
  saveDocumentAs,
  openDocumentFromDisk,
} from "./persistence";
import { clearRecoveryDraft } from "./crashRecovery";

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
      if (!workspace.active) return;
      const doc = workspace.active;
      workspace.closeDocument(doc.id);
      // Si nunca se guardó a mano, su único rastro era el borrador de
      // recuperación (ver crashRecovery.ts) — cerrarlo explícitamente es
      // que el usuario decidió descartarlo, así que se limpia también.
      if (!doc.filePath) void clearRecoveryDraft(doc.id);
    },
  });

  commandRegistry.register({
    id: "file.save",
    label: "Guardar",
    icon: Save,
    shortcut: "Ctrl+S",
    isEnabled: () => !!workspace.active && isPersistenceAvailable(),
    disabledReason: () => {
      if (!workspace.active) return "No hay ningún documento abierto";
      if (!isPersistenceAvailable()) return "Solo disponible en la aplicación de escritorio";
      return undefined;
    },
    execute: () => {
      if (workspace.active) void saveDocument(workspace.active);
    },
  });

  commandRegistry.register({
    id: "file.saveAs",
    label: "Guardar como",
    icon: SaveAll,
    shortcut: "Ctrl+Shift+S",
    isEnabled: () => !!workspace.active && isPersistenceAvailable(),
    disabledReason: () => {
      if (!workspace.active) return "No hay ningún documento abierto";
      if (!isPersistenceAvailable()) return "Solo disponible en la aplicación de escritorio";
      return undefined;
    },
    execute: () => {
      if (workspace.active) void saveDocumentAs(workspace.active);
    },
  });

  commandRegistry.register({
    id: "file.open",
    label: "Abrir",
    icon: FolderOpen,
    shortcut: "Ctrl+O",
    isEnabled: () => isPersistenceAvailable(),
    disabledReason: () =>
      isPersistenceAvailable() ? undefined : "Solo disponible en la aplicación de escritorio",
    execute: () => void openDocumentFromDisk(),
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

  commandRegistry.register({
    id: "format.bold",
    label: "Negrita",
    icon: Bold,
    shortcut: "Ctrl+B",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("bold") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleBold().run(),
  });

  commandRegistry.register({
    id: "format.italic",
    label: "Cursiva",
    icon: Italic,
    shortcut: "Ctrl+I",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("italic") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleItalic().run(),
  });

  commandRegistry.register({
    id: "format.underline",
    label: "Subrayado",
    icon: Underline,
    shortcut: "Ctrl+U",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("underline") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleUnderline().run(),
  });

  commandRegistry.register({
    id: "edit.undo",
    label: "Deshacer",
    icon: Undo2,
    shortcut: "Ctrl+Z",
    isEnabled: () => activeEditorState.editor?.can().undo() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().undo().run(),
  });

  commandRegistry.register({
    id: "edit.redo",
    label: "Rehacer",
    icon: Redo2,
    shortcut: "Ctrl+Shift+Z",
    isEnabled: () => activeEditorState.editor?.can().redo() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().redo().run(),
  });

  commandRegistry.register({
    id: "format.paragraph",
    label: "Párrafo",
    icon: Pilcrow,
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("paragraph") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().setParagraph().run(),
  });

  commandRegistry.register({
    id: "format.heading1",
    label: "Título 1",
    icon: Heading1,
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("heading", { level: 1 }) ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleHeading({ level: 1 }).run(),
  });

  commandRegistry.register({
    id: "format.heading2",
    label: "Título 2",
    icon: Heading2,
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("heading", { level: 2 }) ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleHeading({ level: 2 }).run(),
  });

  commandRegistry.register({
    id: "format.heading3",
    label: "Título 3",
    icon: Heading3,
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("heading", { level: 3 }) ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleHeading({ level: 3 }).run(),
  });

  commandRegistry.register({
    id: "format.bulletList",
    label: "Lista con viñetas",
    icon: List,
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("bulletList") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleBulletList().run(),
  });

  commandRegistry.register({
    id: "format.orderedList",
    label: "Lista numerada",
    icon: ListOrdered,
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("orderedList") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleOrderedList().run(),
  });

  commandRegistry.register({
    id: "format.blockquote",
    label: "Cita",
    icon: Quote,
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("blockquote") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleBlockquote().run(),
  });

  commandRegistry.register({
    id: "insert.equation",
    label: "Ecuación",
    icon: Sigma,
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertMathInline().run(),
  });

  commandRegistry.register({
    id: "insert.equationBlock",
    label: "Ecuación en bloque",
    icon: SquareSigma,
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertMathBlock().run(),
  });

  commandRegistry.register({
    id: "insert.table",
    label: "Tabla",
    icon: Table,
    isEnabled: () => !!activeEditorState.editor,
    execute: () =>
      activeEditorState.editor
        ?.chain()
        .focus()
        .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
        .run(),
  });

  commandRegistry.register({
    id: "table.mergeCells",
    label: "Combinar celdas",
    icon: TableCellsMerge,
    isEnabled: () => activeEditorState.editor?.can().mergeCells() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().mergeCells().run(),
  });

  commandRegistry.register({
    id: "table.splitCell",
    label: "Dividir celda",
    icon: TableCellsSplit,
    isEnabled: () => activeEditorState.editor?.can().splitCell() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().splitCell().run(),
  });

  commandRegistry.register({
    id: "insert.calculation",
    label: "Cálculo",
    icon: Calculator,
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertCalculation().run(),
  });
}
