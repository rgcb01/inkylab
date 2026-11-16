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
import { requestCloseDocument } from "./closeFlow.svelte";
import { backstage } from "./backstageState.svelte";
import { availableTemplates } from "./templates";

/**
 * Comandos reales de la aplicación — primer uso real del contrato de
 * commandTypes.ts (ver docs/ARCHITECTURE.md, M02B → M03). Se registran una
 * sola vez al iniciar el shell (ver AppShell.svelte).
 */
export function registerAppCommands() {
  commandRegistry.register({
    id: "doc.new",
    label: "Nuevo documento",
    icon: "newDocument",
    shortcut: "Ctrl+N",
    execute: () => workspace.newDocument(),
  });

  // Plantillas reales (D04, ver templates.ts): un comando por plantilla
  // disponible, así aparecen también en la paleta de comandos. "En blanco"
  // es exactamente "doc.new".
  for (const template of availableTemplates) {
    if (template.id === "blank") continue;
    commandRegistry.register({
      id: `doc.newFromTemplate.${template.id}`,
      label: `Nuevo: ${template.name}`,
      icon: "newDocument",
      execute: () => {
        workspace.newDocument({ content: template.content });
        backstage.close();
      },
    });
  }

  // Vista Archivo (D04): el mismo registro que ribbon, atajos y paleta.
  commandRegistry.register({
    id: "app.fileView",
    label: "Archivo",
    icon: "fileView",
    // Sin documentos, el inicio ya ocupa el área de trabajo: solo se lleva
    // a su sección principal (no se superpone una segunda copia).
    execute: () => {
      if (workspace.active) backstage.show("info");
      else backstage.section = "home";
    },
  });

  commandRegistry.register({
    id: "doc.close",
    label: "Cerrar documento",
    icon: "close",
    shortcut: "Ctrl+W",
    isEnabled: () => !!workspace.active,
    disabledReason: () => (workspace.active ? undefined : "No hay ningún documento abierto"),
    // Pide confirmación si hay cambios sin guardar (ver closeFlow.svelte.ts).
    execute: () => {
      if (workspace.active) requestCloseDocument(workspace.active.id);
    },
  });

  commandRegistry.register({
    id: "file.save",
    label: "Guardar",
    icon: "save",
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
    icon: "saveAs",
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
    icon: "openDocument",
    shortcut: "Ctrl+O",
    isEnabled: () => isPersistenceAvailable(),
    disabledReason: () =>
      isPersistenceAvailable() ? undefined : "Solo disponible en la aplicación de escritorio",
    execute: () => void openDocumentFromDisk(),
  });

  commandRegistry.register({
    id: "view.toggleNavPane",
    label: "Panel de navegación",
    icon: "toggleNavigationPane",
    checked: () => !shellLayout.navPaneCollapsed,
    execute: () => shellLayout.toggleNavPane(),
  });

  commandRegistry.register({
    id: "view.toggleInspector",
    label: "Inspector de propiedades",
    icon: "toggleInspector",
    checked: () => !shellLayout.inspectorCollapsed,
    execute: () => shellLayout.toggleInspector(),
  });

  commandRegistry.register({
    id: "view.toggleTheme",
    label: "Alternar tema claro/oscuro",
    icon: "toggleTheme",
    execute: () => toggleTheme(),
  });

  commandRegistry.register({
    id: "format.bold",
    label: "Negrita",
    icon: "bold",
    shortcut: "Ctrl+B",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("bold") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleBold().run(),
  });

  commandRegistry.register({
    id: "format.italic",
    label: "Cursiva",
    icon: "italic",
    shortcut: "Ctrl+I",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("italic") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleItalic().run(),
  });

  commandRegistry.register({
    id: "format.underline",
    label: "Subrayado",
    icon: "underline",
    shortcut: "Ctrl+U",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("underline") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleUnderline().run(),
  });

  commandRegistry.register({
    id: "edit.undo",
    label: "Deshacer",
    icon: "undo",
    shortcut: "Ctrl+Z",
    isEnabled: () => activeEditorState.editor?.can().undo() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().undo().run(),
  });

  commandRegistry.register({
    id: "edit.redo",
    label: "Rehacer",
    icon: "redo",
    shortcut: "Ctrl+Shift+Z",
    isEnabled: () => activeEditorState.editor?.can().redo() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().redo().run(),
  });

  commandRegistry.register({
    id: "format.paragraph",
    label: "Párrafo",
    icon: "paragraph",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("paragraph") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().setParagraph().run(),
  });

  commandRegistry.register({
    id: "format.heading1",
    label: "Título 1",
    icon: "heading1",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("heading", { level: 1 }) ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleHeading({ level: 1 }).run(),
  });

  commandRegistry.register({
    id: "format.heading2",
    label: "Título 2",
    icon: "heading2",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("heading", { level: 2 }) ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleHeading({ level: 2 }).run(),
  });

  commandRegistry.register({
    id: "format.heading3",
    label: "Título 3",
    icon: "heading3",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("heading", { level: 3 }) ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleHeading({ level: 3 }).run(),
  });

  commandRegistry.register({
    id: "format.bulletList",
    label: "Lista con viñetas",
    icon: "bulletList",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("bulletList") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleBulletList().run(),
  });

  commandRegistry.register({
    id: "format.orderedList",
    label: "Lista numerada",
    icon: "orderedList",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("orderedList") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleOrderedList().run(),
  });

  commandRegistry.register({
    id: "format.blockquote",
    label: "Cita",
    icon: "blockquote",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("blockquote") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleBlockquote().run(),
  });

  commandRegistry.register({
    id: "insert.equation",
    label: "Ecuación",
    icon: "equationInline",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertMathInline().run(),
  });

  commandRegistry.register({
    id: "insert.equationBlock",
    label: "Ecuación en bloque",
    icon: "equationBlock",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertMathBlock().run(),
  });

  commandRegistry.register({
    id: "insert.table",
    label: "Tabla",
    icon: "table",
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
    icon: "mergeCells",
    isEnabled: () => activeEditorState.editor?.can().mergeCells() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().mergeCells().run(),
  });

  commandRegistry.register({
    id: "table.splitCell",
    label: "Dividir celda",
    icon: "splitCell",
    isEnabled: () => activeEditorState.editor?.can().splitCell() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().splitCell().run(),
  });

  commandRegistry.register({
    id: "insert.calculation",
    label: "Cálculo",
    icon: "calculation",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertCalculation().run(),
  });
}
