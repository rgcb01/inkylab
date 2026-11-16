import { commandRegistry } from "../commands/commandRegistry.svelte";
import { workspace } from "./workspaceState.svelte";
import { shellLayout } from "./shellLayoutState.svelte";
import { setZoom, toggleFitWidth, zoomStep, effectiveZoom } from "./zoomState.svelte";
import { ZOOM_MAX, ZOOM_MIN } from "./zoom";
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
import { syncSelectionFromDOM } from "./PageBreakExtension";
import type { ChainedCommands, Editor } from "@tiptap/core";
import type { IconName } from "../icons";

/**
 * Comandos reales de la aplicación — primer uso real del contrato de
 * commandTypes.ts (ver docs/ARCHITECTURE.md, M02B → M03). Se registran una
 * sola vez al iniciar el shell (ver AppShell.svelte).
 */
/**
 * Inserta una ecuación y deja el cursor DENTRO de ella (como Word): antes
 * quedaba fuera y había que hacer clic en el hueco vacío. La nueva se
 * identifica comparando los `<math-field>` del documento antes y después
 * (no depende de posiciones de ProseMirror ni del tipo inline/bloque).
 */
function insertAndFocusMath(
  insert: (
    chain: ReturnType<NonNullable<typeof activeEditorState.editor>["chain"]>,
  ) => ReturnType<NonNullable<typeof activeEditorState.editor>["chain"]>,
) {
  const editor = activeEditorState.editor;
  if (!editor) return;
  const before = new Set(editor.view.dom.querySelectorAll("math-field"));
  // Sin `.focus()` en la cadena: Tiptap lo aplica en el siguiente
  // fotograma y le quitaría el foco a la ecuación recién creada. La
  // selección se conserva en el estado aunque la página no tenga el foco.
  editor.view.focus();
  insert(editor.chain()).run();
  const created = [...editor.view.dom.querySelectorAll<HTMLElement>("math-field")].find(
    (el) => !before.has(el),
  );
  if (created) focusMathWhenReady(created);
}

/**
 * MathLive prepara su campo de forma asíncrona: tras insertar, el foco
 * tarda unos milisegundos en llegar a su campo interno y las teclas de ese
 * intervalo se perdían (medido en la app nativa: al escribir `v_C(t)`
 * justo tras insertar quedaba `C(t)`). Hasta que el foco está de verdad
 * dentro, las teclas imprimibles se retienen y luego se reproducen con
 * `typedText`, que las trata como tecleo real (atajos `^`, `_`, etc.).
 */
function focusMathWhenReady(mf: HTMLElement) {
  // "Listo" = el foco está de verdad en el campo interno de MathLive (su
  // `keyboard-sink`), no solo que el elemento exista.
  const isReady = () =>
    document.activeElement === mf &&
    mf.shadowRoot?.activeElement?.getAttribute("part") === "keyboard-sink";
  mf.focus();
  if (isReady()) return;

  let pending = "";
  const hold = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    pending += e.key;
  };
  window.addEventListener("keydown", hold, true);
  const started = Date.now();
  const tick = () => {
    if (!mf.isConnected) return window.removeEventListener("keydown", hold, true);
    if (!isReady()) mf.focus();
    // Red de seguridad: nunca retener teclas más de medio segundo.
    if (!isReady() && Date.now() - started < 500) return void setTimeout(tick, 16);
    window.removeEventListener("keydown", hold, true);
    if (pending) {
      (mf as unknown as { executeCommand(cmd: [string, string]): boolean }).executeCommand([
        "typedText",
        pending,
      ]);
    }
  };
  setTimeout(tick, 0);
}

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

  // M05 — zoom de vista (docs/DOCUMENT_DESIGN.md §Zoom). Nunca cambia el
  // formato de la página; por pestaña, no se guarda en el archivo.
  const noDocReason = () => (workspace.active ? undefined : "No hay documento abierto");
  commandRegistry.register({
    id: "view.zoomIn",
    label: "Acercar",
    icon: "zoomIn",
    shortcut: "Ctrl+Más",
    isEnabled: () => !!workspace.active && effectiveZoom(workspace.active) < ZOOM_MAX,
    disabledReason: () => noDocReason() ?? `Zoom máximo (${ZOOM_MAX} %)`,
    execute: () => zoomStep(1),
  });
  commandRegistry.register({
    id: "view.zoomOut",
    label: "Alejar",
    icon: "zoomOut",
    shortcut: "Ctrl+Menos",
    isEnabled: () => !!workspace.active && effectiveZoom(workspace.active) > ZOOM_MIN,
    disabledReason: () => noDocReason() ?? `Zoom mínimo (${ZOOM_MIN} %)`,
    execute: () => zoomStep(-1),
  });
  commandRegistry.register({
    id: "view.zoomReset",
    label: "100 %",
    icon: "zoomReset",
    shortcut: "Ctrl+0",
    isEnabled: () => !!workspace.active,
    disabledReason: noDocReason,
    execute: () => setZoom(100),
  });
  commandRegistry.register({
    id: "view.fitWidth",
    label: "Ajustar al ancho",
    icon: "fitWidth",
    checked: () => !!workspace.active?.fitWidth,
    isEnabled: () => !!workspace.active,
    disabledReason: noDocReason,
    execute: () => toggleFitWidth(),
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
    execute: () => insertAndFocusMath((chain) => chain.insertMathInline()),
  });

  commandRegistry.register({
    id: "insert.equationBlock",
    label: "Ecuación en bloque",
    icon: "equationBlock",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => insertAndFocusMath((chain) => chain.insertMathBlock()),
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
    id: "insert.pageBreak",
    label: "Salto de página",
    icon: "pageBreak",
    shortcut: "Ctrl+Enter",
    isEnabled: () => activeEditorState.editor?.can().setPageBreak() ?? false,
    disabledReason: () =>
      activeEditorState.editor
        ? "Solo entre párrafos: no dentro de listas, tablas ni citas"
        : "No hay documento abierto",
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      syncSelectionFromDOM(editor.view);
      editor.view.focus();
      editor.commands.setPageBreak();
    },
  });

  // Herramientas de tabla (pestaña contextual "Tabla"): comandos reales de
  // @tiptap/extension-table. Habilitados solo si se pueden ejecutar en la
  // selección actual (`can()`), con su motivo si no.
  const tableCommand = (
    id: string,
    label: string,
    icon: IconName,
    run: (c: ChainedCommands) => ChainedCommands,
    can: (e: Editor) => boolean,
  ) =>
    commandRegistry.register({
      id,
      label,
      icon,
      isEnabled: () => {
        const e = activeEditorState.editor;
        return !!e && e.isActive("table") && can(e);
      },
      disabledReason: () =>
        activeEditorState.editor?.isActive("table")
          ? "No se puede con la selección actual"
          : "El cursor no está en una tabla",
      execute: () => {
        const e = activeEditorState.editor;
        if (e) run(e.chain().focus()).run();
      },
    });
  tableCommand(
    "table.addRowBefore",
    "Insertar fila arriba",
    "rowAbove",
    (c) => c.addRowBefore(),
    (e) => e.can().addRowBefore(),
  );
  tableCommand(
    "table.addRowAfter",
    "Insertar fila debajo",
    "rowBelow",
    (c) => c.addRowAfter(),
    (e) => e.can().addRowAfter(),
  );
  tableCommand(
    "table.addColumnBefore",
    "Insertar columna a la izquierda",
    "columnLeft",
    (c) => c.addColumnBefore(),
    (e) => e.can().addColumnBefore(),
  );
  tableCommand(
    "table.addColumnAfter",
    "Insertar columna a la derecha",
    "columnRight",
    (c) => c.addColumnAfter(),
    (e) => e.can().addColumnAfter(),
  );
  tableCommand(
    "table.deleteRow",
    "Eliminar fila",
    "delete",
    (c) => c.deleteRow(),
    (e) => e.can().deleteRow(),
  );
  tableCommand(
    "table.deleteColumn",
    "Eliminar columna",
    "delete",
    (c) => c.deleteColumn(),
    (e) => e.can().deleteColumn(),
  );
  tableCommand(
    "table.deleteTable",
    "Eliminar tabla",
    "delete",
    (c) => c.deleteTable(),
    (e) => e.can().deleteTable(),
  );

  commandRegistry.register({
    id: "insert.calculation",
    label: "Cálculo",
    icon: "calculation",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertCalculation().run(),
  });
}
