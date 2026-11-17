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
import { TextSelection } from "@tiptap/pm/state";
import { MARGIN_PRESETS, PAGE_SIZES, type MarginsPreset, type PageSize } from "./pageFormat";
import { mathContext, setCurrentMathField } from "./mathContext.svelte";
import { GREEK_LETTERS, MATH_STRUCTURES, OPERATORS } from "./mathTemplates";
import { ribbonPrefs } from "./ribbonPrefs.svelte";
import {
  PAGE_NUMBER_PRESETS,
  applyPageNumberPreset,
  hasPageNumbers,
  isPresetActive,
  removePageNumbers,
} from "./headerFooter";
import { inspectorRequest } from "./inspectorRequest.svelte";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { notices, describeError } from "./notices.svelte";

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
  onReady?: (mf: MathField) => void,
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
  if (created) {
    setCurrentMathField(created);
    focusMathWhenReady(created, onReady);
  }
}

/** Lo que se usa de `MathfieldElement` (MathLive 0.111, ver sus tipos). */
type MathField = HTMLElement & {
  insert(
    s: string,
    options?: {
      format?: "latex";
      selectionMode?: "placeholder" | "after";
      focus?: boolean;
    },
  ): boolean;
};

/** Inserta LaTeX en un campo y sincroniza el nodo del documento. */
function insertIntoField(mf: MathField, latex: string) {
  mf.insert(latex, { format: "latex", selectionMode: "placeholder", focus: true });
  // El NodeView guarda `latex` en el nodo al recibir "input"; se emite
  // siempre, por si MathLive no lo hace para inserciones programáticas.
  mf.dispatchEvent(new Event("input"));
}

/**
 * Estructura o símbolo de la pestaña Matemáticas: dentro de la ecuación
 * actual si la hay (en la posición de su cursor, tomando su selección), o
 * en una ecuación en línea nueva con el cursor en el primer hueco.
 */
function insertMath(latex: string) {
  const current = mathContext.field as MathField | null;
  if (current) return insertIntoField(current, latex);
  insertAndFocusMath(
    (chain) => chain.insertMathInline(),
    (mf) => insertIntoField(mf, latex),
  );
}

/**
 * MathLive prepara su campo de forma asíncrona: tras insertar, el foco
 * tarda unos milisegundos en llegar a su campo interno y las teclas de ese
 * intervalo se perdían (medido en la app nativa: al escribir `v_C(t)`
 * justo tras insertar quedaba `C(t)`). Hasta que el foco está de verdad
 * dentro, las teclas imprimibles se retienen y luego se reproducen con
 * `typedText`, que las trata como tecleo real (atajos `^`, `_`, etc.).
 */
function focusMathWhenReady(mf: HTMLElement, onReady?: (mf: MathField) => void) {
  // "Listo" = el foco está de verdad en el campo interno de MathLive (su
  // `keyboard-sink`), no solo que el elemento exista.
  const isReady = () =>
    document.activeElement === mf &&
    mf.shadowRoot?.activeElement?.getAttribute("part") === "keyboard-sink";
  mf.focus();
  if (isReady()) return onReady?.(mf as MathField);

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
    onReady?.(mf as MathField);
    if (pending) {
      (mf as unknown as { executeCommand(cmd: [string, string]): boolean }).executeCommand([
        "typedText",
        pending,
      ]);
      // Las teclas reproducidas no siempre emiten "input": sin esto el
      // campo mostraba lo escrito pero el nodo del documento (lo que se
      // guarda) seguía vacío hasta la siguiente tecla.
      mf.dispatchEvent(new Event("input"));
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

  registerRibbonRefinementCommands();
  registerHeaderFooterCommands();
  registerPrintCommands();
}

/**
 * Imprimir y Exportar a PDF (M05, docs/DOCUMENT_DESIGN.md §Impresión y
 * PDF). Los dos imprimen la vista con el medio `print` (print.css): cada
 * hoja en su página de papel, con su encabezado y pie, y nada más de la
 * interfaz. El documento no cambia.
 */
function registerPrintCommands() {
  const noDoc = () => (workspace.active ? undefined : "No hay documento abierto");
  let busy = false;

  commandRegistry.register({
    id: "file.print",
    label: "Imprimir",
    icon: "print",
    shortcut: "Ctrl+P",
    description: "Diálogo de impresión del sistema; también permite guardar como PDF.",
    isEnabled: () => !!workspace.active && !busy,
    disabledReason: noDoc,
    execute: async () => {
      if (!workspace.active || busy) return;
      busy = true;
      try {
        window.print();
      } finally {
        busy = false;
      }
    },
  });

  commandRegistry.register({
    id: "file.exportPdf",
    label: "Exportar a PDF",
    icon: "exportPdf",
    description: "PDF vectorial con las hojas del documento, a su tamaño de papel.",
    isEnabled: () => !!workspace.active && isPersistenceAvailable() && !busy,
    disabledReason: () =>
      !workspace.active
        ? "No hay documento abierto"
        : !isPersistenceAvailable()
          ? "Solo disponible en la aplicación de escritorio"
          : undefined,
    execute: async () => {
      const doc = workspace.active;
      if (!doc || busy || !isPersistenceAvailable()) return;
      let path: string | null;
      try {
        path = await saveDialog({
          defaultPath: `${doc.title}.pdf`,
          filters: [{ name: "Documento PDF", extensions: ["pdf"] }],
        });
      } catch (e) {
        notices.reportError(`No se pudo abrir el diálogo de exportación: ${describeError(e)}`);
        return;
      }
      if (!path) return;
      if (!path.toLowerCase().endsWith(".pdf")) path += ".pdf";
      busy = true;
      const size = PAGE_SIZES[doc.pageSize];
      try {
        await invoke("export_pdf", {
          path,
          widthIn: size.widthMm / 25.4,
          heightIn: size.heightMm / 25.4,
        });
        notices.reportInfo(`PDF exportado: ${path}`);
      } catch (e) {
        notices.reportError(`No se pudo exportar «${doc.title}» a PDF: ${describeError(e)}`);
      } finally {
        busy = false;
      }
    },
  });
}

/**
 * Encabezado, pie y número de página (M05, headerFooter.ts). Encabezado y
 * Pie de página llevan al inspector (donde se escribe el texto, con
 * nombre accesible); el número de página tiene posiciones predefinidas.
 */
function registerHeaderFooterCommands() {
  const noDoc = () => "No hay documento abierto";
  const editBand = (band: "header" | "footer") => () => {
    // Visible aunque la ventana sea estrecha: el usuario lo pidió.
    shellLayout.inspectorCollapsed = false;
    inspectorRequest.focus(`inspector-${band}-center`);
  };
  commandRegistry.register({
    id: "insert.header",
    label: "Encabezado",
    icon: "pageHeader",
    description: "Texto en el margen superior de cada hoja (se edita en el inspector).",
    isEnabled: () => !!workspace.active,
    disabledReason: noDoc,
    execute: editBand("header"),
  });
  commandRegistry.register({
    id: "insert.footer",
    label: "Pie de página",
    icon: "pageFooter",
    description: "Texto en el margen inferior de cada hoja (se edita en el inspector).",
    isEnabled: () => !!workspace.active,
    disabledReason: noDoc,
    execute: editBand("footer"),
  });
  for (const preset of PAGE_NUMBER_PRESETS) {
    commandRegistry.register({
      id: `insert.pageNumber.${preset.id}`,
      label: `Número de página: ${preset.label}`,
      icon: "pageNumber",
      isEnabled: () => !!workspace.active,
      disabledReason: noDoc,
      checked: () => !!workspace.active && isPresetActive(workspace.active.headerFooter, preset),
      execute: () => {
        const doc = workspace.active;
        if (!doc || isPresetActive(doc.headerFooter, preset)) return;
        applyPageNumberPreset(doc.headerFooter, preset);
        workspace.markChanged(doc);
      },
    });
  }
  commandRegistry.register({
    id: "insert.pageNumber.remove",
    label: "Quitar números de página",
    icon: "pageNumber",
    isEnabled: () => !!workspace.active && hasPageNumbers(workspace.active.headerFooter),
    disabledReason: () =>
      workspace.active ? "El documento no tiene números de página" : "No hay documento abierto",
    execute: () => {
      const doc = workspace.active;
      if (!doc) return;
      removePageNumbers(doc.headerFooter);
      workspace.markChanged(doc);
    },
  });
}

/**
 * Comandos añadidos en el refinamiento de la cinta (R03/R04, ver
 * docs/RIBBON_SPEC.md). Todos son funcionalidad real sobre el esquema que
 * ya existe: no cambian el formato de archivo.
 */
function registerRibbonRefinementCommands() {
  const editorOpen = () => !!activeEditorState.editor;

  // ── Fuente ────────────────────────────────────────────────────────────
  commandRegistry.register({
    id: "format.strike",
    label: "Tachado",
    icon: "strike",
    description: "Traza una línea sobre el texto seleccionado.",
    isEnabled: editorOpen,
    checked: () => activeEditorState.editor?.isActive("strike") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleStrike().run(),
  });
  commandRegistry.register({
    id: "format.clearFormatting",
    label: "Borrar formato",
    icon: "clearFormatting",
    description: "Quita negrita, cursiva y demás marcas, y vuelve el bloque a párrafo normal.",
    isEnabled: editorOpen,
    execute: () => activeEditorState.editor?.chain().focus().unsetAllMarks().clearNodes().run(),
  });

  // ── Edición ───────────────────────────────────────────────────────────
  commandRegistry.register({
    id: "edit.selectAll",
    label: "Seleccionar todo",
    icon: "selectAll",
    // Sin `shortcut` a propósito: el despachador global también actuaría
    // con el foco en un campo de texto del inspector. Ctrl+A ya lo maneja
    // el propio editor.
    description: "Selecciona todo el documento (Ctrl+A en la página).",
    isEnabled: editorOpen,
    execute: () => activeEditorState.editor?.chain().focus().selectAll().run(),
  });

  // ── Insertar ──────────────────────────────────────────────────────────
  commandRegistry.register({
    id: "insert.horizontalRule",
    label: "Línea horizontal",
    icon: "horizontalRule",
    description: "Separador horizontal entre bloques.",
    isEnabled: () => activeEditorState.editor?.can().setHorizontalRule() ?? false,
    disabledReason: () =>
      activeEditorState.editor ? "No se puede en esta posición" : "No hay documento abierto",
    execute: () => activeEditorState.editor?.chain().focus().setHorizontalRule().run(),
  });

  // ── Disposición: tamaño de página y márgenes (los mismos valores que el
  // inspector; cambian el formato del documento, que se guarda).
  for (const [value, def] of Object.entries(PAGE_SIZES) as [
    PageSize,
    (typeof PAGE_SIZES)[PageSize],
  ][]) {
    commandRegistry.register({
      id: `layout.pageSize.${value}`,
      label: `${def.label} (${def.widthMm} × ${def.heightMm} mm)`,
      icon: "pageSize",
      isEnabled: () => !!workspace.active,
      checked: () => workspace.active?.pageSize === value,
      execute: () => {
        const doc = workspace.active;
        if (!doc || doc.pageSize === value) return;
        doc.pageSize = value;
        workspace.markChanged(doc);
      },
    });
  }
  for (const [value, def] of Object.entries(MARGIN_PRESETS) as [
    MarginsPreset,
    (typeof MARGIN_PRESETS)[MarginsPreset],
  ][]) {
    commandRegistry.register({
      id: `layout.margins.${value}`,
      label: `Márgenes: ${def.label}`,
      icon: "margins",
      isEnabled: () => !!workspace.active,
      checked: () => workspace.active?.margins === value,
      execute: () => {
        const doc = workspace.active;
        if (!doc || doc.margins === value) return;
        doc.margins = value;
        workspace.markChanged(doc);
      },
    });
  }

  // ── Matemáticas: estructuras y símbolos (plantillas de MathLive) ──────
  for (const group of MATH_STRUCTURES) {
    for (const t of group.templates) {
      commandRegistry.register({
        id: `math.insert.${t.id}`,
        label: t.label,
        icon: "equationInline",
        description: "Se inserta en la ecuación en edición, o en una ecuación nueva.",
        isEnabled: editorOpen,
        execute: () => insertMath(t.latex),
      });
    }
  }
  for (const sym of [...GREEK_LETTERS, ...OPERATORS]) {
    commandRegistry.register({
      id: `math.symbol.${sym.id}`,
      label: `${sym.glyph} (${sym.name})`,
      icon: "equationInline",
      isEnabled: editorOpen,
      execute: () => insertMath(sym.latex),
    });
  }

  // ── Ecuación actual: en línea / en bloque ─────────────────────────────
  const noEquation = () =>
    activeEditorState.editor ? "El cursor no está en una ecuación" : "No hay documento abierto";
  commandRegistry.register({
    id: "math.display.inline",
    label: "En línea",
    icon: "equationInline",
    description: "La ecuación va dentro del párrafo, con el texto.",
    isEnabled: () => !!activeEditorState.editor && !!mathContext.field,
    disabledReason: noEquation,
    checked: () => !!mathContext.field && !mathContext.isBlock,
    execute: () => convertCurrentMath(false),
  });
  commandRegistry.register({
    id: "math.display.block",
    label: "En bloque",
    icon: "equationBlock",
    description: "La ecuación va sola en su propia línea, centrada.",
    isEnabled: () => !!activeEditorState.editor && !!mathContext.field,
    disabledReason: noEquation,
    checked: () => mathContext.isBlock,
    execute: () => convertCurrentMath(true),
  });

  // ── Presentación de la cinta (preferencia de la app, no del documento)
  const modes = [
    ["classic", "Cinta clásica", "Comandos grandes con su nombre y rótulos de grupo."],
    ["simplified", "Cinta simplificada", "Una sola fila de comandos compactos."],
    ["collapsed", "Cinta contraída", "Solo las pestañas; al pulsar una se muestra encima."],
  ] as const;
  for (const [mode, label, description] of modes) {
    commandRegistry.register({
      id: `view.ribbon.${mode}`,
      label,
      icon: "ribbonDisplay",
      description,
      checked: () => ribbonPrefs.mode === mode,
      execute: () => (ribbonPrefs.mode = mode),
    });
  }
  commandRegistry.register({
    id: "view.ribbon.toggleCollapsed",
    label: "Contraer o expandir la cinta",
    icon: "ribbonDisplay",
    shortcut: "Ctrl+F1",
    execute: () => ribbonPrefs.toggleCollapsed(),
  });
}

/**
 * Cambia la ecuación actual entre en línea y en bloque conservando su
 * LaTeX, y deja el foco dentro de ella. En línea → bloque: si la ecuación
 * es lo único del párrafo, el párrafo pasa a ser la ecuación; si no, la
 * ecuación sale del párrafo y va justo debajo.
 */
function convertCurrentMath(toBlock: boolean) {
  const editor = activeEditorState.editor;
  const field = mathContext.field;
  if (!editor || !field) return;
  const wrapper = field.closest(".math-node");
  const { state, view } = editor;
  let pos = -1;
  state.doc.descendants((node, p) => {
    if (pos >= 0) return false;
    if (
      (node.type.name === "mathInline" || node.type.name === "mathBlock") &&
      view.nodeDOM(p) === wrapper
    )
      pos = p;
  });
  if (pos < 0) return;
  const node = state.doc.nodeAt(pos)!;
  const isBlock = node.type.name === "mathBlock";
  if (isBlock === toBlock) return;
  const { mathInline, mathBlock, paragraph } = state.schema.nodes;
  const tr = state.tr;
  let target: number;
  if (toBlock) {
    const $pos = state.doc.resolve(pos);
    const block = mathBlock.create({ latex: node.attrs.latex });
    if ($pos.parent.childCount === 1) {
      tr.replaceWith($pos.before(), $pos.after(), block);
      target = $pos.before();
    } else {
      const after = $pos.after();
      tr.insert(after, block);
      tr.delete(pos, pos + node.nodeSize);
      target = tr.mapping.map(after, -1);
    }
  } else {
    tr.replaceWith(
      pos,
      pos + node.nodeSize,
      paragraph.create(null, mathInline.create({ latex: node.attrs.latex })),
    );
    target = pos + 1;
  }
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(target + 1, tr.doc.content.size))));
  view.dispatch(tr);
  const dom = view.nodeDOM(target) as HTMLElement | null;
  const mf = dom?.querySelector?.("math-field") as HTMLElement | null;
  if (mf) {
    // La ecuación convertida sigue siendo la actual: sin esto, entre el
    // cambio de nodo y el foco la pestaña Ecuación desaparecía y la cinta
    // volvía a Inicio.
    setCurrentMathField(mf);
    focusMathWhenReady(mf);
  }
}
