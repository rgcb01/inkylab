import {
  ATOM_TOOLS,
  BOND_TOOLS,
  ELECTRON_TOOLS,
  RING_TOOLS,
  moleculeTool,
  type MoleculeTool,
} from "./moleculeTool.svelte";
import { setNumberAttrs } from "./numbering";
import { canBreakColumn } from "./columnBreak";
import { canStepChapter, canStepSection, stepChapterTr, stepSectionTr } from "./sectionMove";
import { canStepFloat, stepFloatTr } from "./floatMove";
import { TEXT_SYMBOLS } from "./textSymbols";
import { autocorrectPref } from "./autocorrect.svelte";
import {
  TEXT_BOX_SIDES,
  TEXT_BOX_WIDTHS,
  removeTextBoxTr,
  setTextBoxAttr,
  textBoxAt,
  validBoxWidth,
  validSide,
} from "./textBox";
import { sortBlocker, sortTableTr } from "./tableSort";
import { columnDecimalAligned, toggleDecimalColumnTr } from "./decimalAlign";
import { LIST_STYLES, LIST_STYLE_SAMPLE, inProblemList, orderedListAt } from "./listStyle";
import { figureGroupAt, groupableFigures } from "./figureGroup";
import { tick } from "svelte";
import { ALIGNED_TEMPLATE, flattenAligned, isAligned, withNewRow } from "./alignedMath";
import { closeHistory } from "@tiptap/pm/history";
import { compareActiveWith } from "./compareRun";
import { CELL_FILLS, TABLE_STYLES, tableAt, validTableStyle } from "./tableStyle";
import { commandRegistry } from "../commands/commandRegistry.svelte";
import { workspace, type OpenDocument } from "./workspaceState.svelte";
import { edition } from "./edition.svelte";
import { problemInfos } from "./problems";
import { INDEX_KINDS, refreshDocumentIndexes } from "./documentIndex";
import { shellLayout } from "./shellLayoutState.svelte";
import { setZoom, toggleFitWidth, zoomStep, effectiveZoom } from "./zoomState.svelte";
import { ZOOM_MAX, ZOOM_MIN } from "./zoom";
import { activeEditorState } from "./activeEditorState.svelte";
import { requestRelayout } from "./pagination";
import { IMAGE_CROP_EVENT, imageCrop, setImageCrop } from "./imageCrop.svelte";
import { FIGURE_WRAPS, WRAPPABLE_NODES, validWrap, type FigureWrap } from "./figureWrap";
import {
  changeAt,
  changesView,
  type ChangesView,
  isTracking,
  neighbourChange,
  resolveChanges,
  selectChange,
} from "./trackChanges";
import { spellService } from "./spellcheck/spellService.svelte";
import { synonymMenu } from "./thesaurus/synonymMenu.svelte";
import { wordAt } from "./thesaurus/wordAt";
import { BOX_KINDS } from "./textbookBox";
import {
  commentAt,
  commentTarget,
  neighbourComment,
  removeComment,
  selectComment,
} from "./comments";
import { getCommentAuthor } from "./commentAuthor";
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
import { demoDocumentContent, demoHeaderFooter } from "./demoDocument";
import { getNewDocumentMode } from "./newDocumentPref";
import { m } from "../i18n/index.svelte";
import { syncSelectionFromDOM } from "./PageBreakExtension";
import { findBarState } from "./findBarState.svelte";
import {
  PARAGRAPH_OPTIONS,
  DEFAULT_PARAGRAPH_FORMAT,
  applyParagraphFormat,
  selectedParagraphs,
  type ParagraphAttribute,
} from "./ParagraphFormatExtension";
import { FONT_FAMILIES, FONT_SIZES, TEXT_COLORS, HIGHLIGHT_COLORS } from "./TextFormatExtension";
import type { ChainedCommands, Editor } from "@tiptap/core";
import type { IconName } from "../icons";
import { NodeSelection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { insertPortableImage } from "./PortableImageExtension";
import { crossRefDialog } from "./crossRefDialogState.svelte";
import { citationDialog } from "./citationDialogState.svelte";
import { linkDialog } from "./linkDialogState.svelte";
import {
  chooseLocalImage,
  hasCrop,
  IMAGE_WIDTHS,
  NO_CROP,
  parseCrop,
  readPortableImage,
} from "./portableImage";
import {
  MARGIN_PRESETS,
  ORIENTATIONS,
  PAGE_SIZES,
  sheetSizeMm,
  type MarginsPreset,
  type Orientation,
  type PageSize,
} from "./pageFormat";
import "./PageStartExtension";
import { mathContext, setCurrentMathField } from "./mathContext.svelte";
import { circuitContext, type CircuitComponentKind } from "./circuitContext.svelte";
import { freeBodyContext, type FreeBodyItemKind } from "./freeBodyContext.svelte";
import { diagramContext, DIAGRAM_ALIGN_MODES, DIAGRAM_FIGURES } from "./diagramContext.svelte";
import { formatPainter } from "./formatPainter.svelte";
import { DROP_CAP_LINES, dropCapParagraph, setDropCap, validDropCap } from "./dropCap";
import { LINE_NUMBERING, WATERMARK_PRESETS, watermarkPresetOf } from "./watermark";
import { LIBRARIES, SHAPE_EXTRA_ITEMS } from "./diagramSymbols";
import { DIAGRAM_TEMPLATES } from "./diagramTemplates";
import { diagramLibrary } from "./diagramLibrary.svelte";
import { MAX_LAYERS } from "./diagramLayers";
import { BUILTIN_STYLES, figureStyles } from "./figureStyles.svelte";
import { figureDialogs } from "./figureDialogs.svelte";
import { LIBRARY_ITEM } from "./DiagramExtension";
import { GREEK_LETTERS, MATH_STRUCTURES, OPERATORS } from "./mathTemplates";
import { ribbonPrefs } from "./ribbonPrefs.svelte";
import {
  GUTTERS,
  PAGE_NUMBER_PRESETS,
  applyPageNumberPreset,
  cellsFor,
  type Gutter,
  type HeaderFooter,
  hasPageNumbers,
  isPresetActive,
  removePageNumbers,
  validPageStart,
} from "./headerFooter";
import { DEFAULT_CODE_LANGUAGE } from "./codeBlock";
import { inspectorRequest } from "./inspectorRequest.svelte";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { readText as readClipboardText } from "@tauri-apps/plugin-clipboard-manager";
import { readRichClipboard } from "./clipboardFormatting";
import { notices, describeError } from "./notices.svelte";
import { spreadView } from "./spreadView.svelte";
import { formatEntry, importBibTr, parseBibtex, serializeBibtex } from "./bibtex";
import { pickBibFile } from "./bibFile";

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
  executeCommand(command: string | [string, ...unknown[]]): boolean;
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
    label: () => m.cmd.newDocument,
    icon: "newDocument",
    shortcut: "Ctrl+N",
    // Documento de demostración por defecto (demoDocument.ts); en blanco
    // si así se eligió en Configuración › Documentos nuevos.
    execute: () =>
      workspace.newDocument(
        getNewDocumentMode() === "demo"
          ? { content: demoDocumentContent(), headerFooter: demoHeaderFooter() }
          : {},
      ),
  });

  // Plantillas reales (D04, ver templates.ts): un comando por plantilla
  // disponible, así aparecen también en la paleta de comandos. "En blanco"
  // crea siempre un documento vacío (Nuevo documento puede abrir la
  // demostración).
  for (const template of availableTemplates) {
    commandRegistry.register({
      id: `doc.newFromTemplate.${template.id}`,
      label: () => m.cmd.newFromTemplate(template.name),
      icon: "newDocument",
      execute: () => {
        workspace.newDocument({
          content: template.content,
          styleProfile: template.styleProfile,
        });
        backstage.close();
      },
    });
  }

  // Vista Archivo (D04): el mismo registro que ribbon, atajos y paleta.
  commandRegistry.register({
    id: "app.fileView",
    label: () => m.cmd.fileView,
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
    label: () => m.cmd.closeDocument,
    icon: "close",
    shortcut: "Ctrl+W",
    isEnabled: () => !!workspace.active,
    disabledReason: () => (workspace.active ? undefined : m.common.noDocumentAny),
    // Pide confirmación si hay cambios sin guardar (ver closeFlow.svelte.ts).
    execute: () => {
      if (workspace.active) requestCloseDocument(workspace.active.id);
    },
  });

  commandRegistry.register({
    id: "file.save",
    label: () => m.cmd.save,
    icon: "save",
    shortcut: "Ctrl+S",
    isEnabled: () => !!workspace.active && isPersistenceAvailable(),
    disabledReason: () => {
      if (!workspace.active) return m.common.noDocumentAny;
      if (!isPersistenceAvailable()) return m.common.desktopOnly;
      return undefined;
    },
    execute: () => {
      if (workspace.active) void saveDocument(workspace.active);
    },
  });

  commandRegistry.register({
    id: "file.saveAs",
    label: () => m.cmd.saveAs,
    icon: "saveAs",
    shortcut: "Ctrl+Shift+S",
    isEnabled: () => !!workspace.active && isPersistenceAvailable(),
    disabledReason: () => {
      if (!workspace.active) return m.common.noDocumentAny;
      if (!isPersistenceAvailable()) return m.common.desktopOnly;
      return undefined;
    },
    execute: () => {
      if (workspace.active) void saveDocumentAs(workspace.active);
    },
  });

  commandRegistry.register({
    id: "file.open",
    label: () => m.cmd.open,
    icon: "openDocument",
    shortcut: "Ctrl+O",
    isEnabled: () => isPersistenceAvailable(),
    disabledReason: () => (isPersistenceAvailable() ? undefined : m.common.desktopOnly),
    execute: () => void openDocumentFromDisk(),
  });

  commandRegistry.register({
    id: "view.toggleNavPane",
    label: () => m.cmd.navPane,
    icon: "toggleNavigationPane",
    checked: () => !shellLayout.navPaneCollapsed,
    execute: () => shellLayout.toggleNavPane(),
  });

  commandRegistry.register({
    id: "view.toggleInspector",
    label: () => m.cmd.inspector,
    icon: "toggleInspector",
    checked: () => !shellLayout.inspectorCollapsed,
    execute: () => shellLayout.toggleInspector(),
  });

  // M05 — zoom de vista (docs/DOCUMENT_DESIGN.md §Zoom). Nunca cambia el
  // formato de la página; por pestaña, no se guarda en el archivo.
  const noDocReason = () => (workspace.active ? undefined : m.common.noDocument);
  commandRegistry.register({
    id: "view.zoomIn",
    label: () => m.cmd.zoomIn,
    icon: "zoomIn",
    shortcut: "Ctrl+Más",
    isEnabled: () => !!workspace.active && effectiveZoom(workspace.active) < ZOOM_MAX,
    disabledReason: () => noDocReason() ?? m.reason.zoomMax(ZOOM_MAX),
    execute: () => zoomStep(1),
  });
  commandRegistry.register({
    id: "view.zoomOut",
    label: () => m.cmd.zoomOut,
    icon: "zoomOut",
    shortcut: "Ctrl+Menos",
    isEnabled: () => !!workspace.active && effectiveZoom(workspace.active) > ZOOM_MIN,
    disabledReason: () => noDocReason() ?? m.reason.zoomMin(ZOOM_MIN),
    execute: () => zoomStep(-1),
  });
  commandRegistry.register({
    id: "view.zoomReset",
    label: () => m.cmd.zoomReset,
    icon: "zoomReset",
    shortcut: "Ctrl+0",
    isEnabled: () => !!workspace.active,
    disabledReason: noDocReason,
    execute: () => setZoom(100),
  });
  commandRegistry.register({
    id: "view.fitWidth",
    label: () => m.cmd.fitWidth,
    icon: "fitWidth",
    checked: () => !!workspace.active?.fitWidth,
    isEnabled: () => !!workspace.active,
    disabledReason: noDocReason,
    execute: () => toggleFitWidth(),
  });

  // Vista de dos páginas (ADR-0077): el libro abierto, de lectura.
  commandRegistry.register({
    id: "view.twoPages",
    label: () => m.spread.command,
    description: () => m.spread.description,
    icon: "twoPages",
    checked: () => spreadView.open,
    isEnabled: () => !!workspace.active,
    disabledReason: noDocReason,
    execute: () => {
      if (spreadView.open) spreadView.close();
      else spreadView.show((workspace.active?.currentPage ?? 1) - 1);
    },
  });

  commandRegistry.register({
    id: "view.toggleTheme",
    label: () => m.cmd.toggleTheme,
    icon: "toggleTheme",
    execute: () => toggleTheme(),
  });

  commandRegistry.register({
    id: "format.bold",
    label: () => m.cmd.bold,
    icon: "bold",
    shortcut: "Ctrl+B",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("bold") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleBold().run(),
  });

  commandRegistry.register({
    id: "format.italic",
    label: () => m.cmd.italic,
    icon: "italic",
    shortcut: "Ctrl+I",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("italic") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleItalic().run(),
  });

  commandRegistry.register({
    id: "format.underline",
    label: () => m.cmd.underline,
    icon: "underline",
    shortcut: "Ctrl+U",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("underline") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleUnderline().run(),
  });

  commandRegistry.register({
    id: "edit.undo",
    label: () => m.cmd.undo,
    icon: "undo",
    shortcut: "Ctrl+Z",
    isEnabled: () => activeEditorState.editor?.can().undo() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().undo().run(),
  });

  commandRegistry.register({
    id: "edit.redo",
    label: () => m.cmd.redo,
    icon: "redo",
    shortcut: "Ctrl+Shift+Z",
    // Ctrl+Y, como en Word, también con el foco fuera de la página (en la
    // cinta, después de usar un menú).
    altShortcuts: ["Ctrl+Y"],
    isEnabled: () => activeEditorState.editor?.can().redo() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().redo().run(),
  });

  commandRegistry.register({
    id: "format.paragraph",
    label: () => m.cmd.paragraph,
    icon: "paragraph",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("paragraph") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().setParagraph().run(),
  });

  commandRegistry.register({
    id: "format.heading1",
    label: () => m.cmd.heading1,
    icon: "heading1",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("heading", { level: 1 }) ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleHeading({ level: 1 }).run(),
  });

  commandRegistry.register({
    id: "format.heading2",
    label: () => m.cmd.heading2,
    icon: "heading2",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("heading", { level: 2 }) ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleHeading({ level: 2 }).run(),
  });

  commandRegistry.register({
    id: "format.heading3",
    label: () => m.cmd.heading3,
    icon: "heading3",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("heading", { level: 3 }) ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleHeading({ level: 3 }).run(),
  });

  commandRegistry.register({
    id: "format.bulletList",
    label: () => m.cmd.bulletList,
    icon: "bulletList",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("bulletList") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleBulletList().run(),
  });

  // Cuadro de texto (ADR-0069): insertar, lado, ancho y quitar.
  commandRegistry.register({
    id: "insert.textBox",
    label: () => m.textBox.insert,
    description: () => m.textBox.hint,
    icon: "textBox",
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertTextBox();
    },
    disabledReason: () => m.textBox.unavailable,
    execute: () => {
      activeEditorState.editor?.chain().focus().insertTextBox().run();
    },
  });
  const inTextBox = () => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? textBoxAt(editor.state) : null;
  };
  const applyTextBox = (make: (state: EditorState) => Transaction | null) => {
    const editor = activeEditorState.editor;
    if (!editor) return;
    const tr = make(editor.state);
    if (tr) editor.view.dispatch(tr);
    editor.view.focus();
    requestRelayout(editor.view);
  };
  for (const side of TEXT_BOX_SIDES) {
    commandRegistry.register({
      id: `textBox.side.${side}`,
      label: () => m.textBox.sides[side],
      icon: side === "left" ? "wrapLeft" : "wrapRight",
      isEnabled: () => !!inTextBox(),
      disabledReason: () => m.textBox.notInBox,
      checked: () => validSide(inTextBox()?.node.attrs.wrap) === side && !!inTextBox(),
      execute: () => applyTextBox((s) => setTextBoxAttr(s, { wrap: side })),
    });
  }
  for (const width of TEXT_BOX_WIDTHS) {
    commandRegistry.register({
      id: `textBox.width.${width}`,
      label: () => m.textBox.width.replace("{n}", String(width)),
      icon: "textBox",
      isEnabled: () => !!inTextBox(),
      disabledReason: () => m.textBox.notInBox,
      checked: () => !!inTextBox() && validBoxWidth(inTextBox()?.node.attrs.width) === width,
      execute: () => applyTextBox((s) => setTextBoxAttr(s, { width })),
    });
  }
  commandRegistry.register({
    id: "textBox.remove",
    label: () => m.textBox.remove,
    icon: "delete",
    isEnabled: () => !!inTextBox(),
    disabledReason: () => m.textBox.notInBox,
    execute: () => applyTextBox(removeTextBoxTr),
  });

  // Ordenar la tabla por la columna de la selección (ADR-0068).
  for (const direction of ["asc", "desc"] as const) {
    commandRegistry.register({
      id: `table.sort.${direction}`,
      label: () => m.tableSort[direction],
      description: () => m.tableSort.hint,
      icon: direction === "asc" ? "sortAsc" : "sortDesc",
      isEnabled: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && sortBlocker(editor.state) === null;
      },
      disabledReason: () => {
        const editor = activeEditorState.editor;
        const why = editor ? sortBlocker(editor.state) : "noTable";
        return m.tableSort[why ?? "noTable"];
      },
      execute: () => {
        const editor = activeEditorState.editor;
        if (!editor) return;
        const tr = sortTableTr(editor.state, direction);
        if (tr) editor.view.dispatch(tr.scrollIntoView());
        editor.view.focus();
      },
    });
  }

  // Fórmula en la celda (ADR-0096): se escribe en el Inspector.
  commandRegistry.register({
    id: "table.formula",
    label: () => m.tableFormula.command,
    description: () => m.tableFormula.description,
    icon: "tableFormula",
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertTableFormula();
    },
    disabledReason: () => m.tableFormula.unavailable,
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor?.commands.insertTableFormula()) return;
      requestAnimationFrame(() =>
        (document.getElementById("inspector-table-formula") as HTMLInputElement | null)?.select(),
      );
    },
  });

  // Alinear al punto decimal (ADR-0065): la columna de la selección.
  commandRegistry.register({
    id: "table.decimalAlign",
    label: () => m.decimalAlign.label,
    description: () => m.decimalAlign.hint,
    icon: "decimalAlign",
    isEnabled: () => {
      const editor = activeEditorState.editor;
      return !!editor && columnDecimalAligned(editor.state) !== null;
    },
    disabledReason: () => m.decimalAlign.unavailable,
    checked: () => {
      const editor = activeEditorState.editor;
      return !!editor && columnDecimalAligned(editor.state) === true;
    },
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      const tr = toggleDecimalColumnTr(editor.state);
      if (tr) editor.view.dispatch(tr);
      editor.view.focus();
    },
  });

  // Estilos de numeración (ADR-0063): ponen la lista si no la hay, en un
  // solo paso de deshacer.
  for (const style of LIST_STYLES)
    commandRegistry.register({
      id: `format.listStyle.${style}`,
      label: () => `${LIST_STYLE_SAMPLE[style]}  ${m.listStyle[style]}`,
      description: () => m.listStyle.hint,
      icon: "orderedList",
      isEnabled: () => {
        const editor = activeEditorState.editor;
        return !!editor && !inProblemList(editor.state);
      },
      disabledReason: () => m.listStyle.problemsUnavailable,
      checked: () => {
        const editor = activeEditorState.editor;
        const list = editor ? orderedListAt(editor.state) : null;
        return !!list && (list.style ?? "decimal") === style;
      },
      execute: () => {
        const editor = activeEditorState.editor;
        if (!editor) return;
        let chain = editor.chain().focus();
        if (!editor.isActive("orderedList")) chain = chain.toggleOrderedList();
        chain
          .command(({ tr }) => {
            // Su propio paso de deshacer, aparte de lo que se escribió antes.
            closeHistory(tr);
            const $from = tr.selection.$from;
            for (let d = $from.depth; d > 0; d--) {
              const node = $from.node(d);
              if (node.type.name !== "orderedList") continue;
              tr.setNodeMarkup($from.before(d), undefined, {
                ...node.attrs,
                listStyle: style === "decimal" ? null : style,
              });
              return true;
            }
            return false;
          })
          .run();
      },
    });

  commandRegistry.register({
    id: "format.orderedList",
    label: () => m.cmd.orderedList,
    icon: "orderedList",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("orderedList") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleOrderedList().run(),
  });

  commandRegistry.register({
    id: "format.blockquote",
    label: () => m.cmd.blockquote,
    icon: "blockquote",
    isEnabled: () => !!activeEditorState.editor,
    checked: () => activeEditorState.editor?.isActive("blockquote") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleBlockquote().run(),
  });

  commandRegistry.register({
    id: "insert.equation",
    label: () => m.cmd.equation,
    icon: "equationInline",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => insertAndFocusMath((chain) => chain.insertMathInline()),
  });

  commandRegistry.register({
    id: "insert.equationBlock",
    label: () => m.cmd.equationBlock,
    icon: "equationBlock",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => insertAndFocusMath((chain) => chain.insertMathBlock()),
  });

  // Ecuaciones alineadas (ADR-0056).
  commandRegistry.register({
    id: "insert.equationAligned",
    label: () => m.alignedMath.insert,
    description: () => m.alignedMath.insertHint,
    icon: "equationAligned",
    isEnabled: () => !!activeEditorState.editor,
    execute: () =>
      insertAndFocusMath(
        (chain) => chain.insertMathBlock(ALIGNED_TEMPLATE),
        // Al primer hueco: desde el final, «siguiente hueco» no hay y
        // MathLive sacaría el foco de la ecuación.
        (mf) => {
          mf.executeCommand("moveToMathfieldStart");
          mf.executeCommand("moveToNextPlaceholder");
        },
      ),
  });

  commandRegistry.register({
    id: "insert.table",
    label: () => m.cmd.table,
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
    label: () => m.cmd.mergeCells,
    icon: "mergeCells",
    isEnabled: () => activeEditorState.editor?.can().mergeCells() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().mergeCells().run(),
  });

  // Tablas de libro (ADR-0055): estilo y sombreado.
  const inTable = () => activeEditorState.editor?.isActive("table") ?? false;
  for (const style of TABLE_STYLES) {
    commandRegistry.register({
      id: `table.style.${style}`,
      label: () => m.tableStyle[style],
      description: () => m.tableStyle.hint,
      icon: "tableStyle",
      isEnabled: inTable,
      disabledReason: () => m.tableStyle.unavailable,
      checked: () => {
        const editor = activeEditorState.editor;
        const t = editor ? tableAt(editor.state) : null;
        return !!t && validTableStyle(t.node.attrs.tableStyle) === style;
      },
      execute: () => {
        const editor = activeEditorState.editor;
        const t = editor ? tableAt(editor.state) : null;
        if (!editor || !t) return;
        // Un paso de Deshacer propio (no se junta con lo anterior).
        editor.view.dispatch(
          closeHistory(editor.state.tr).setNodeMarkup(t.pos, undefined, {
            ...t.node.attrs,
            tableStyle: style,
          }),
        );
        editor.commands.focus();
      },
    });
  }
  for (const fill of ["none", ...CELL_FILLS] as const) {
    commandRegistry.register({
      id: `table.shading.${fill}`,
      label: () => m.tableStyle.fills[fill],
      description: () => m.tableStyle.fillHint,
      icon: "cellShading",
      isEnabled: inTable,
      disabledReason: () => m.tableStyle.unavailable,
      execute: () =>
        activeEditorState.editor
          ?.chain()
          .focus()
          .setCellAttribute("background", fill === "none" ? null : fill)
          .run(),
    });
  }

  commandRegistry.register({
    id: "table.splitCell",
    label: () => m.cmd.splitCell,
    icon: "splitCell",
    isEnabled: () => activeEditorState.editor?.can().splitCell() ?? false,
    execute: () => activeEditorState.editor?.chain().focus().splitCell().run(),
  });

  commandRegistry.register({
    id: "insert.pageBreak",
    label: () => m.cmd.pageBreak,
    icon: "pageBreak",
    shortcut: "Ctrl+Enter",
    isEnabled: () => activeEditorState.editor?.can().setPageBreak() ?? false,
    disabledReason: () =>
      activeEditorState.editor ? m.reason.pageBreakPlace : m.common.noDocument,
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      syncSelectionFromDOM(editor.view);
      editor.view.focus();
      editor.commands.setPageBreak();
    },
  });

  // Página conceptual (ADR-0008): empieza hoja nueva con formato propio
  // (Inspector › Esta página). Mismos sitios válidos que el salto de página.
  commandRegistry.register({
    id: "insert.newPage",
    label: () => m.cmd.newPage,
    icon: "newPage",
    description: () => m.desc.newPage,
    isEnabled: () => activeEditorState.editor?.can().setPageStart() ?? false,
    disabledReason: () =>
      activeEditorState.editor ? m.reason.pageBreakPlace : m.common.noDocument,
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      syncSelectionFromDOM(editor.view);
      editor.view.focus();
      editor.commands.setPageStart();
    },
  });

  // Capítulo (ADR-0008, resto): empieza hoja nueva y delimita el alcance
  // de sus cálculos (ADR-0007 §3). Mismos sitios válidos que el salto de
  // página; el título se edita directamente en el marcador insertado.
  commandRegistry.register({
    id: "insert.newChapter",
    label: () => m.cmd.newChapter,
    icon: "newChapter",
    description: () => m.desc.newChapter,
    isEnabled: () => activeEditorState.editor?.can().setChapterStart() ?? false,
    disabledReason: () =>
      activeEditorState.editor ? m.reason.pageBreakPlace : m.common.noDocument,
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      syncSelectionFromDOM(editor.view);
      editor.view.focus();
      editor.commands.setChapterStart();
    },
  });

  // Apéndice (ADR-0024): un capítulo que se nombra con letra.
  commandRegistry.register({
    id: "insert.newAppendix",
    label: () => m.chapter.newAppendix,
    icon: "newAppendix",
    description: () => m.chapter.newAppendixDescription,
    isEnabled: () => activeEditorState.editor?.can().setChapterStart(true) ?? false,
    disabledReason: () =>
      activeEditorState.editor ? m.reason.pageBreakPlace : m.common.noDocument,
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      syncSelectionFromDOM(editor.view);
      editor.view.focus();
      editor.commands.setChapterStart(true);
    },
  });
  // Portada (ADR-0024): siempre al principio del documento.
  commandRegistry.register({
    id: "insert.titlePage",
    label: () => m.titlePage.insert,
    icon: "titlePage",
    description: () => m.titlePage.description,
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertTitlePage();
    },
    disabledReason: () =>
      activeEditorState.editor ? m.titlePage.unavailable : m.common.noDocument,
    execute: () => {
      activeEditorState.editor?.chain().focus().insertTitlePage().run();
    },
  });

  // Herramientas de tabla (pestaña contextual "Tabla"): comandos reales de
  // @tiptap/extension-table. Habilitados solo si se pueden ejecutar en la
  // selección actual (`can()`), con su motivo si no.
  const tableCommand = (
    id: string,
    label: () => string,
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
          ? m.reason.notWithSelection
          : m.reason.notInTable,
      execute: () => {
        const e = activeEditorState.editor;
        if (e) run(e.chain().focus()).run();
      },
    });
  tableCommand(
    "table.addRowBefore",
    () => m.cmd.addRowBefore,
    "rowAbove",
    (c) => c.addRowBefore(),
    (e) => e.can().addRowBefore(),
  );
  tableCommand(
    "table.addRowAfter",
    () => m.cmd.addRowAfter,
    "rowBelow",
    (c) => c.addRowAfter(),
    (e) => e.can().addRowAfter(),
  );
  tableCommand(
    "table.addColumnBefore",
    () => m.cmd.addColumnBefore,
    "columnLeft",
    (c) => c.addColumnBefore(),
    (e) => e.can().addColumnBefore(),
  );
  tableCommand(
    "table.addColumnAfter",
    () => m.cmd.addColumnAfter,
    "columnRight",
    (c) => c.addColumnAfter(),
    (e) => e.can().addColumnAfter(),
  );
  tableCommand(
    "table.deleteRow",
    () => m.cmd.deleteRow,
    "delete",
    (c) => c.deleteRow(),
    (e) => e.can().deleteRow(),
  );
  tableCommand(
    "table.deleteColumn",
    () => m.cmd.deleteColumn,
    "delete",
    (c) => c.deleteColumn(),
    (e) => e.can().deleteColumn(),
  );
  tableCommand(
    "table.deleteTable",
    () => m.cmd.deleteTable,
    "delete",
    (c) => c.deleteTable(),
    (e) => e.can().deleteTable(),
  );

  commandRegistry.register({
    id: "insert.calculation",
    label: () => m.cmd.calculation,
    icon: "calculation",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertCalculation().run(),
  });

  commandRegistry.register({
    id: "insert.plot",
    label: () => m.cmd.plot,
    icon: "plot",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertPlot().run(),
  });

  commandRegistry.register({
    id: "insert.diagram",
    label: () => m.cmd.diagram,
    icon: "diagram",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertDiagram().run(),
  });

  commandRegistry.register({
    id: "insert.molecule",
    label: () => m.cmd.molecule,
    description: () => m.cmd.moleculeDescription,
    icon: "drawBonds",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertMolecule().run(),
  });

  commandRegistry.register({
    id: "insert.circuit",
    label: () => m.cmd.circuit,
    icon: "circuit",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertCircuit().run(),
  });

  commandRegistry.register({
    id: "insert.freeBody",
    label: () => m.cmd.freeBody,
    icon: "freeBody",
    isEnabled: () => !!activeEditorState.editor,
    execute: () => activeEditorState.editor?.chain().focus().insertFreeBody().run(),
  });

  // Herramientas de cuerpo libre (pestaña contextual), mismo criterio que
  // las de circuito: actúan sobre el bloque "actual" (freeBodyContext).
  const freeBodyItemCommand = (id: string, label: () => string, kind: FreeBodyItemKind) =>
    commandRegistry.register({
      id,
      label,
      icon: "addComponent",
      isAvailable: () => !!freeBodyContext.active,
      isEnabled: () => !!freeBodyContext.active,
      disabledReason: () => (freeBodyContext.active ? undefined : m.reason.notInFreeBody),
      execute: () => freeBodyContext.active?.addItem(kind),
    });
  freeBodyItemCommand("freeBody.addForce", () => m.freeBody.addForce, "force");
  freeBodyItemCommand("freeBody.addCouple", () => m.freeBody.addCouple, "couple");
  freeBodyItemCommand("freeBody.addDistributed", () => m.freeBody.addDistributed, "distributed");
  freeBodyItemCommand("freeBody.addPin", () => m.freeBody.addPin, "pin");
  freeBodyItemCommand("freeBody.addRoller", () => m.freeBody.addRoller, "roller");
  freeBodyItemCommand("freeBody.addFixed", () => m.freeBody.addFixed, "fixed");

  commandRegistry.register({
    id: "freeBody.delete",
    label: () => m.freeBody.delete,
    icon: "delete",
    isAvailable: () => !!freeBodyContext.active,
    isEnabled: () => freeBodyContext.active?.canDelete ?? false,
    disabledReason: () =>
      freeBodyContext.active ? m.reason.nothingSelectedInFreeBody : m.reason.notInFreeBody,
    execute: () => freeBodyContext.active?.deleteSelected(),
  });

  // Herramientas de circuito (pestaña contextual "Circuito"): actúan sobre
  // el circuito "actual" (circuitContext.svelte.ts), nunca sobre
  // `activeEditorState.editor` directamente — el lienzo es un NodeView con
  // su propio estado (formas, modo "Cable"), no contenido de ProseMirror.
  const circuitComponentCommand = (id: string, label: () => string, kind: CircuitComponentKind) =>
    commandRegistry.register({
      id,
      label,
      icon: "addComponent",
      isAvailable: () => !!circuitContext.active,
      isEnabled: () => !!circuitContext.active,
      disabledReason: () => (circuitContext.active ? undefined : m.reason.notInCircuit),
      execute: () => circuitContext.active?.addComponent(kind),
    });
  circuitComponentCommand("circuit.addResistor", () => m.circuit.addResistor, "resistor");
  circuitComponentCommand("circuit.addSource", () => m.circuit.addSource, "source");
  circuitComponentCommand("circuit.addCapacitor", () => m.circuit.addCapacitor, "capacitor");
  circuitComponentCommand("circuit.addInductor", () => m.circuit.addInductor, "inductor");
  circuitComponentCommand("circuit.addAcSource", () => m.circuit.addAcSource, "acSource");
  circuitComponentCommand("circuit.addGround", () => m.circuit.addGround, "ground");

  commandRegistry.register({
    id: "circuit.toggleWire",
    label: () => m.circuit.addWire,
    icon: "connect",
    isAvailable: () => !!circuitContext.active,
    isEnabled: () => !!circuitContext.active,
    disabledReason: () => (circuitContext.active ? undefined : m.reason.notInCircuit),
    checked: () => circuitContext.active?.wireMode ?? false,
    execute: () => circuitContext.active?.toggleWireMode(),
  });

  commandRegistry.register({
    id: "circuit.rotate",
    label: () => m.circuit.rotate,
    icon: "rotate",
    isAvailable: () => !!circuitContext.active,
    isEnabled: () => circuitContext.active?.canRotate ?? false,
    disabledReason: () =>
      circuitContext.active ? m.reason.notWithSelection : m.reason.notInCircuit,
    execute: () => circuitContext.active?.rotateSelected(),
  });

  commandRegistry.register({
    id: "circuit.delete",
    label: () => m.circuit.delete,
    icon: "delete",
    isAvailable: () => !!circuitContext.active,
    isEnabled: () => circuitContext.active?.canDelete ?? false,
    disabledReason: () =>
      circuitContext.active ? m.reason.notWithSelection : m.reason.notInCircuit,
    execute: () => circuitContext.active?.deleteSelected(),
  });

  // Herramientas de diagrama (pestaña contextual "Diagrama"), mismo criterio.
  // Galería "Formas": clic o teclado agrega la forma en un hueco libre;
  // arrastrarla hasta el lienzo la deja donde se suelta.
  for (const figure of DIAGRAM_FIGURES) {
    commandRegistry.register({
      id: `diagram.shape.${figure}`,
      label: () => m.diagram.figures[figure],
      isAvailable: () => !!diagramContext.active,
      isEnabled: () => !!diagramContext.active,
      disabledReason: () => (diagramContext.active ? undefined : m.reason.notInDiagram),
      execute: () => diagramContext.active?.addFigure(figure),
      dragStart: (event) => diagramContext.active?.beginFigureDrag(figure, event),
    });
  }

  // Bibliotecas de símbolos (ADR-0016): mismo trato que las formas.
  for (const item of [...LIBRARIES.flatMap((library) => library.items), ...SHAPE_EXTRA_ITEMS]) {
    commandRegistry.register({
      id: `diagram.symbol.${item}`,
      label: () => m.diagram.symbols[item],
      isAvailable: () => !!diagramContext.active,
      isEnabled: () => !!diagramContext.active,
      disabledReason: () => (diagramContext.active ? undefined : m.reason.notInDiagram),
      execute: () => diagramContext.active?.addFigure(item),
      dragStart: (event) => diagramContext.active?.beginFigureDrag(item, event),
    });
  }

  commandRegistry.register({
    id: "diagram.rotate",
    label: () => m.diagram.rotate,
    icon: "rotate",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canRotate ?? false,
    disabledReason: () =>
      diagramContext.active ? m.reason.notWithSelection : m.reason.notInDiagram,
    execute: () => diagramContext.active?.rotateSelected(),
  });

  commandRegistry.register({
    id: "diagram.flip",
    label: () => m.diagram.flip,
    icon: "flip",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canTransform ?? false,
    disabledReason: () =>
      diagramContext.active ? m.reason.notWithSelection : m.reason.notInDiagram,
    execute: () => diagramContext.active?.flipSelected(),
  });

  commandRegistry.register({
    id: "diagram.toggleConnect",
    label: () => m.diagram.connect,
    icon: "connect",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => !!diagramContext.active,
    disabledReason: () => (diagramContext.active ? undefined : m.reason.notInDiagram),
    checked: () => diagramContext.active?.connectMode ?? false,
    execute: () => diagramContext.active?.toggleConnectMode(),
  });

  // Molécula (ADR-0112): dibujar enlace por enlace, como ChemDraw.
  commandRegistry.register({
    id: "diagram.toggleBonds",
    label: () => m.diagram.bonds,
    description: () => m.diagram.bondsDescription,
    icon: "drawBonds",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => !!diagramContext.active,
    disabledReason: () => (diagramContext.active ? undefined : m.reason.notInDiagram),
    checked: () => diagramContext.active?.bondMode ?? false,
    execute: () => diagramContext.active?.toggleBondMode(),
  });

  // Herramientas de Química (ADR-0113): elegir una la pone y prende el
  // modo Molécula; la puesta se ve presionada mientras el modo dura.
  for (const tool of [
    ...BOND_TOOLS,
    ...RING_TOOLS,
    ...ELECTRON_TOOLS,
    ...ATOM_TOOLS,
  ] as MoleculeTool[]) {
    const element = tool.startsWith("atom") ? tool.slice(4) : null;
    commandRegistry.register({
      id: `chem.tool.${tool}`,
      label: () =>
        element
          ? `${m.chem.tools.atom} ${element}`
          : m.chem.tools[tool as Exclude<MoleculeTool, `atom${string}`>],
      description: () =>
        element
          ? m.chem.toolDescriptions.atom
          : tool === "chain"
            ? m.chem.toolDescriptions.chain
            : tool === "chargePlus" || tool === "chargeMinus"
              ? m.chem.toolDescriptions.charge
              : tool === "pair" || tool === "arrow"
                ? m.chem.toolDescriptions[tool]
                : tool === "wedge" || tool === "hash"
                  ? m.chem.toolDescriptions.wedge
                  : tool.startsWith("bond")
                    ? m.chem.toolDescriptions.bond
                    : m.chem.toolDescriptions.ring,
      icon: "drawBonds",
      isAvailable: () => !!diagramContext.active,
      isEnabled: () => !!diagramContext.active,
      disabledReason: () => (diagramContext.active ? undefined : m.reason.notInDiagram),
      checked: () => !!diagramContext.active?.bondMode && moleculeTool.tool === tool,
      execute: () => {
        moleculeTool.tool = tool;
        diagramContext.active?.startMolecule();
      },
    });
  }

  commandRegistry.register({
    id: "diagram.delete",
    label: () => m.diagram.delete,
    icon: "delete",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canDelete ?? false,
    disabledReason: () =>
      diagramContext.active ? m.reason.notWithSelection : m.reason.notInDiagram,
    execute: () => diagramContext.active?.deleteSelected(),
  });

  // Sin `shortcut`: Ctrl+D lo atiende el teclado del diagrama
  // (`DiagramKeys`), solo con formas seleccionadas en el lienzo.
  commandRegistry.register({
    id: "diagram.duplicate",
    label: () => m.diagram.duplicate,
    icon: "duplicate",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canDuplicate ?? false,
    disabledReason: () =>
      diagramContext.active ? m.reason.notWithSelection : m.reason.notInDiagram,
    execute: () => diagramContext.active?.duplicateSelected(),
  });

  const alignIcons = {
    left: "alignLeft",
    center: "alignCenter",
    right: "alignRight",
    top: "alignTop",
    middle: "alignMiddle",
    bottom: "alignBottom",
  } as const;
  for (const mode of DIAGRAM_ALIGN_MODES) {
    commandRegistry.register({
      id: `diagram.align.${mode}`,
      label: () => m.diagram.alignModes[mode],
      icon: alignIcons[mode],
      isAvailable: () => !!diagramContext.active,
      isEnabled: () => diagramContext.active?.canAlign ?? false,
      disabledReason: () =>
        diagramContext.active ? m.reason.needsTwoShapes : m.reason.notInDiagram,
      execute: () => diagramContext.active?.alignSelected(mode),
    });
  }
  const orderIcons = {
    front: "bringToFront",
    forward: "bringForward",
    backward: "sendBackward",
    back: "sendToBack",
  } as const;
  for (const mode of ["front", "forward", "backward", "back"] as const) {
    commandRegistry.register({
      id: `diagram.order.${mode}`,
      label: () => m.diagram.orderModes[mode],
      icon: orderIcons[mode],
      isAvailable: () => !!diagramContext.active,
      isEnabled: () => diagramContext.active?.canReorder ?? false,
      disabledReason: () =>
        diagramContext.active ? m.reason.notWithSelection : m.reason.notInDiagram,
      execute: () => diagramContext.active?.reorderSelected(mode),
    });
  }
  // Sin `shortcut`: Ctrl+G y Ctrl+Mayús+G los atiende `DiagramKeys`.
  commandRegistry.register({
    id: "diagram.group",
    label: () => m.diagram.group,
    icon: "group",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canGroup ?? false,
    disabledReason: () => (diagramContext.active ? m.reason.needsGroupable : m.reason.notInDiagram),
    execute: () => diagramContext.active?.groupSelected(),
  });
  commandRegistry.register({
    id: "diagram.ungroup",
    label: () => m.diagram.ungroup,
    icon: "ungroup",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canUngroup ?? false,
    disabledReason: () => (diagramContext.active ? m.reason.needsGroup : m.reason.notInDiagram),
    execute: () => diagramContext.active?.ungroupSelected(),
  });
  commandRegistry.register({
    id: "diagram.unglue",
    label: () => m.diagram.unglue,
    icon: "unglue",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canUnglue ?? false,
    disabledReason: () => (diagramContext.active ? m.reason.needsGlued : m.reason.notInDiagram),
    execute: () => diagramContext.active?.unglueSelected(),
  });
  for (const template of DIAGRAM_TEMPLATES) {
    commandRegistry.register({
      id: `diagram.template.${template.id}`,
      label: () => m.diagram.templates[template.id as keyof typeof m.diagram.templates],
      icon: "template",
      isAvailable: () => !!diagramContext.active,
      isEnabled: () => !!diagramContext.active,
      disabledReason: () => m.reason.notInDiagram,
      execute: () => diagramContext.active?.insertTemplate(template.id),
    });
  }
  // Mis figuras y Buscar figura (ADR-0034).
  commandRegistry.register({
    id: "diagram.saveToLibrary",
    label: () => m.diagram.library.save,
    description: () => m.diagram.library.saveDescription,
    icon: "saveFigure",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canDuplicate ?? false,
    disabledReason: () =>
      diagramContext.active ? m.diagram.library.nothingSelected : m.reason.notInDiagram,
    execute: () => {
      const figure = diagramContext.active?.captureFigure();
      if (!figure) {
        notices.reportError(m.diagram.library.nothingSelected);
        return;
      }
      // El nombre que se propone: el primer texto del dibujo que diga algo
      // (no una sola letra como "R"), o "Figura".
      const text = figure.shapes
        .map((shape) => (shape.text ?? "").replace(/\$[^$]*\$/g, "").trim())
        .find((t) => t.length >= 3);
      figureDialogs.openSave(
        figure,
        diagramLibrary.suggestName((text ?? "").slice(0, 40) || m.diagram.library.defaultName),
      );
    },
  });
  commandRegistry.register({
    id: "diagram.manageLibrary",
    label: () => m.diagram.library.manage,
    description: () => m.diagram.library.manageDescription,
    icon: "manageFigures",
    execute: () => figureDialogs.openManage(),
  });
  // Estilos de figura (ADR-0037).
  const hasSelection = () => diagramContext.active?.canDelete ?? false;
  const styleReason = () =>
    diagramContext.active ? m.diagram.styles.needsSelection : m.reason.notInDiagram;
  for (const { id } of BUILTIN_STYLES) {
    commandRegistry.register({
      id: `diagram.style.${id}`,
      label: () => m.diagram.styles.builtin[id],
      description: () => m.diagram.styles.builtinDescription[id],
      icon: "figureStyles",
      isAvailable: () => !!diagramContext.active,
      isEnabled: hasSelection,
      disabledReason: styleReason,
      execute: () => {
        const style = figureStyles.get(id);
        if (style) diagramContext.active?.applyStyle(style);
      },
    });
  }
  const syncStyleCommands = () => {
    const now = new Set(figureStyles.saved.map((s) => `diagram.ustyle.${s.id}`));
    for (const cmd of commandRegistry.list()) {
      if (cmd.id.startsWith("diagram.ustyle.") && !now.has(cmd.id)) {
        commandRegistry.unregister(cmd.id);
      }
    }
    for (const saved of figureStyles.saved) {
      commandRegistry.register({
        id: `diagram.ustyle.${saved.id}`,
        label: () => figureStyles.saved.find((s) => s.id === saved.id)?.name ?? saved.name,
        description: () => m.diagram.styles.mine(saved.name),
        icon: "figureStyles",
        isAvailable: () => !!diagramContext.active,
        isEnabled: hasSelection,
        disabledReason: styleReason,
        execute: () => {
          const style = figureStyles.get(saved.id);
          if (style) diagramContext.active?.applyStyle(style);
        },
      });
    }
  };
  syncStyleCommands();
  figureStyles.onChange(syncStyleCommands);
  commandRegistry.register({
    id: "diagram.style.copy",
    label: () => m.diagram.styles.copy,
    description: () => m.diagram.styles.copyDescription,
    icon: "copyStyle",
    isAvailable: () => !!diagramContext.active,
    isEnabled: hasSelection,
    disabledReason: styleReason,
    execute: () => {
      const style = diagramContext.active?.captureStyle();
      if (!style) return;
      figureStyles.copy(style);
      notices.reportInfo(m.diagram.styles.copied);
    },
  });
  commandRegistry.register({
    id: "diagram.style.paste",
    label: () => m.diagram.styles.paste,
    description: () => m.diagram.styles.pasteDescription,
    icon: "pasteStyle",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => hasSelection() && !!figureStyles.copied,
    disabledReason: () => (figureStyles.copied ? styleReason() : m.diagram.styles.nothingCopied),
    execute: () => {
      if (figureStyles.copied) diagramContext.active?.applyStyle(figureStyles.copied);
    },
  });
  commandRegistry.register({
    id: "diagram.style.save",
    label: () => m.diagram.styles.save,
    description: () => m.diagram.styles.saveDescription,
    icon: "saveStyle",
    isAvailable: () => !!diagramContext.active,
    isEnabled: hasSelection,
    disabledReason: styleReason,
    execute: () => {
      const style = diagramContext.active?.captureStyle();
      if (style) {
        figureDialogs.openSaveStyle(style, figureStyles.suggestName(m.diagram.styles.defaultName));
      }
    },
  });
  commandRegistry.register({
    id: "diagram.style.manage",
    label: () => m.diagram.styles.manage,
    icon: "manageStyles",
    execute: () => figureDialogs.openStyles(),
  });
  // Exportar e importar Mis figuras (ADR-0036); también en Administrar.
  commandRegistry.register({
    id: "diagram.exportLibrary",
    label: () => m.diagram.library.exportCommand,
    description: () => m.diagram.library.exportDescription,
    icon: "exportImage",
    isEnabled: () => diagramLibrary.figures.length > 0,
    disabledReason: () => m.diagram.library.empty,
    execute: () => {
      void import("./figureFiles").then((f) => f.exportFigures());
    },
  });
  commandRegistry.register({
    id: "diagram.importLibrary",
    label: () => m.diagram.library.importCommand,
    description: () => m.diagram.library.importDescription,
    icon: "importDocx",
    execute: () => {
      void import("./figureFiles").then((f) => f.importFigures());
    },
  });
  // Capas del lienzo (ADR-0035). "Mover a" tiene un comando por lugar
  // de la lista (hasta MAX_LAYERS): su nombre lee la capa de ese lugar
  // del diagrama actual.
  const layersOf = () => diagramContext.active?.layers ?? [];
  commandRegistry.register({
    id: "diagram.layer.new",
    label: () => m.diagram.layers.add,
    description: () => m.diagram.layers.addDescription,
    icon: "newLayer",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => layersOf().length < MAX_LAYERS,
    disabledReason: () =>
      diagramContext.active ? m.diagram.layers.full(MAX_LAYERS) : m.reason.notInDiagram,
    execute: () => diagramContext.active?.addLayer(),
  });
  for (let i = 0; i < MAX_LAYERS; i++) {
    commandRegistry.register({
      id: `diagram.layer.to.${i}`,
      label: () => m.diagram.layers.moveTo(layersOf()[i]?.name ?? ""),
      description: () => m.diagram.layers.moveToDescription,
      icon: "toLayer",
      isAvailable: () => !!diagramContext.active && i < layersOf().length,
      isEnabled: () => (diagramContext.active?.canDelete ?? false) && layersOf().length > 1,
      disabledReason: () =>
        !diagramContext.active
          ? m.reason.notInDiagram
          : layersOf().length < 2
            ? m.diagram.layers.needsLayers
            : m.diagram.layers.needsSelection,
      checked: () => {
        const id = layersOf()[i]?.id;
        return !!id && diagramContext.active?.selectionLayer === id;
      },
      execute: () => {
        const layer = layersOf()[i];
        if (layer) diagramContext.active?.moveSelectionToLayer(layer.id);
      },
    });
  }
  commandRegistry.register({
    id: "diagram.layer.showAll",
    label: () => m.diagram.layers.showAll,
    icon: "changesView",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => layersOf().some((l) => l.hidden),
    disabledReason: () => m.reason.notInDiagram,
    execute: () => {
      for (const l of layersOf()) if (l.hidden) diagramContext.active?.setLayerHidden(l.id, false);
    },
  });
  commandRegistry.register({
    id: "diagram.layer.panel",
    label: () => m.diagram.layers.panel,
    description: () => m.diagram.layers.panelDescription,
    icon: "layers",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => !!diagramContext.active,
    disabledReason: () => m.reason.notInDiagram,
    execute: () => inspectorRequest.focus("inspector-layers-new"),
  });
  commandRegistry.register({
    id: "diagram.findShape",
    label: () => m.diagram.findShape,
    description: () => m.diagram.findShapeDescription,
    icon: "search",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => !!diagramContext.active,
    disabledReason: () => m.reason.notInDiagram,
    execute: () => {
      const target = diagramContext.active;
      if (target) figureDialogs.openFind(target);
    },
  });
  // Un comando por figura guardada: la galería Mis figuras los muestra y
  // se rehacen al guardar, renombrar o eliminar.
  const libraryCommands = new Set<string>();
  const syncLibraryCommands = () => {
    const now = new Set(diagramLibrary.figures.map((f) => `diagram.lib.${f.id}`));
    for (const id of libraryCommands) {
      if (!now.has(id)) {
        commandRegistry.unregister(id);
        libraryCommands.delete(id);
      }
    }
    for (const figure of diagramLibrary.figures) {
      const id = `diagram.lib.${figure.id}`;
      const item = `${LIBRARY_ITEM}${figure.id}`;
      commandRegistry.register({
        id,
        label: () => diagramLibrary.get(figure.id)?.name ?? figure.name,
        isAvailable: () => !!diagramContext.active,
        isEnabled: () => !!diagramContext.active,
        disabledReason: () => m.reason.notInDiagram,
        execute: () => diagramContext.active?.addFigure(item),
        dragStart: (event) => diagramContext.active?.beginFigureDrag(item, event),
      });
      libraryCommands.add(id);
    }
  };
  syncLibraryCommands();
  diagramLibrary.onChange(syncLibraryCommands);
  commandRegistry.register({
    id: "diagram.shadeCycle",
    label: () => m.diagram.shadeCycle,
    icon: "shadeCycle",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canShadeCycle ?? false,
    disabledReason: () => (diagramContext.active ? m.reason.needsCycle : m.reason.notInDiagram),
    execute: () => diagramContext.active?.shadeCycle(),
  });
  commandRegistry.register({
    id: "diagram.fitCanvas",
    label: () => m.diagram.fitCanvas,
    icon: "fitCanvas",
    isAvailable: () => !!diagramContext.active,
    isEnabled: () => diagramContext.active?.canFitCanvas ?? false,
    disabledReason: () => (diagramContext.active ? m.reason.needsDrawing : m.reason.notInDiagram),
    execute: () => diagramContext.active?.fitCanvas(),
  });
  // Exportar el diagrama como imagen: también en el navegador (descarga).
  for (const format of ["svg", "png"] as const) {
    commandRegistry.register({
      id: `diagram.export.${format}`,
      label: () => m.diagram.exportAs[format],
      icon: format === "svg" ? "exportSvg" : "exportPng",
      isAvailable: () => !!diagramContext.active,
      isEnabled: () => !!diagramContext.active,
      disabledReason: () => (diagramContext.active ? undefined : m.reason.notInDiagram),
      execute: () =>
        diagramContext.active?.exportImage(
          format,
          m.diagram.exportName(workspace.active?.title ?? m.diagram.name),
        ),
    });
  }
  for (const axis of ["horizontal", "vertical"] as const) {
    commandRegistry.register({
      id: `diagram.distribute.${axis}`,
      label: () => m.diagram.distributeModes[axis],
      icon: axis === "horizontal" ? "distributeHorizontal" : "distributeVertical",
      isAvailable: () => !!diagramContext.active,
      isEnabled: () => diagramContext.active?.canDistribute ?? false,
      disabledReason: () =>
        diagramContext.active ? m.reason.needsThreeShapes : m.reason.notInDiagram,
      execute: () => diagramContext.active?.distributeSelected(axis),
    });
  }

  registerRibbonRefinementCommands();
  registerHeaderFooterCommands();
  registerWordCommands();
  registerPrintCommands();
}

/**
 * Imprimir y Exportar a PDF (M05, docs/DOCUMENT_DESIGN.md §Impresión y
 * PDF). Los dos imprimen la vista con el medio `print` (print.css): cada
 * hoja en su página de papel, con su encabezado y pie, y nada más de la
 * interfaz. El documento no cambia.
 */
function registerPrintCommands() {
  const noDoc = () => (workspace.active ? undefined : m.common.noDocument);
  let busy = false;

  commandRegistry.register({
    id: "file.print",
    label: () => m.cmd.print,
    icon: "print",
    shortcut: "Ctrl+P",
    description: () => m.desc.print,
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
    label: () => m.cmd.exportPdf,
    icon: "exportPdf",
    description: () => m.desc.exportPdf,
    isEnabled: () => !!workspace.active && isPersistenceAvailable() && !busy,
    disabledReason: () =>
      !workspace.active
        ? m.common.noDocument
        : !isPersistenceAvailable()
          ? m.common.desktopOnly
          : undefined,
    execute: async () => {
      const doc = workspace.active;
      if (!doc || busy || !isPersistenceAvailable()) return;
      let path: string | null;
      try {
        path = await saveDialog({
          defaultPath: `${doc.title}.pdf`,
          filters: [{ name: m.common.pdfFilter, extensions: ["pdf"] }],
        });
      } catch (e) {
        notices.reportError(m.notice.exportDialogFailed(describeError(e)));
        return;
      }
      if (!path) return;
      if (!path.toLowerCase().endsWith(".pdf")) path += ".pdf";
      busy = true;
      // Papel del documento; las páginas con formato propio usan el suyo
      // (reglas @page con nombre, printPage.ts).
      const size = sheetSizeMm(doc.pageSize, doc.orientation);
      try {
        await invoke("export_pdf", {
          path,
          widthIn: size.widthMm / 25.4,
          heightIn: size.heightMm / 25.4,
        });
        notices.reportInfo(m.notice.pdfExported(path));
      } catch (e) {
        notices.reportError(m.notice.pdfFailed(doc.title, describeError(e)));
      } finally {
        busy = false;
      }
    },
  });
}

/**
 * Word (ADR-0028): exportar el documento a `.docx` e importar un `.docx`
 * como documento nuevo. En escritorio y en el navegador (descarga y
 * selector de archivos): no hace falta guardar en disco para usarlo. Las
 * librerías se cargan al usarlas, no al abrir la app.
 */
function registerWordCommands() {
  let busy = false;
  commandRegistry.register({
    id: "file.exportDocx",
    label: () => m.cmd.exportDocx,
    icon: "exportDocx",
    description: () => m.desc.exportDocx,
    isEnabled: () => !!workspace.active && !!activeEditorState.editor && !busy,
    disabledReason: () => m.common.noDocument,
    execute: async () => {
      const doc = workspace.active;
      const editor = activeEditorState.editor;
      if (!doc || !editor || busy) return;
      busy = true;
      try {
        const [{ documentToDocx }, { saveBytes, safeFileName }] = await Promise.all([
          import("./docx/docxExport"),
          import("./diagramExport"),
        ]);
        const { bytes, warnings } = await documentToDocx(editor.view, doc);
        const saved = await saveBytes(bytes, {
          fileName: `${safeFileName(doc.title)}.docx`,
          filterName: m.common.docxFilter,
          extension: "docx",
          mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        });
        if (!saved) return;
        const notes = warnings
          .map((w) => m.notice.docxNotes[w as keyof typeof m.notice.docxNotes])
          .filter(Boolean);
        notices.reportInfo(
          m.notice.docxExported(
            doc.title,
            notes.length ? `${m.notice.docxNotesLead}${notes.join("; ")}.` : "",
          ),
        );
      } catch (e) {
        notices.reportError(m.notice.docxFailed(doc.title, describeError(e)));
      } finally {
        busy = false;
      }
    },
  });
  commandRegistry.register({
    id: "file.exportHtml",
    label: () => m.cmd.exportHtml,
    icon: "exportHtml",
    description: () => m.desc.exportHtml,
    isEnabled: () => !!workspace.active && !!activeEditorState.editor && !busy,
    disabledReason: () => m.common.noDocument,
    execute: async () => {
      const doc = workspace.active;
      const editor = activeEditorState.editor;
      if (!doc || !editor || busy) return;
      busy = true;
      try {
        const [{ documentToHtml }, { saveBytes, safeFileName }] = await Promise.all([
          import("./html/htmlExport"),
          import("./diagramExport"),
        ]);
        const { html } = documentToHtml(editor.view, doc);
        const saved = await saveBytes(html, {
          fileName: `${safeFileName(doc.title)}.html`,
          filterName: m.common.htmlFilter,
          extension: "html",
          mime: "text/html",
        });
        if (saved) notices.reportInfo(m.notice.htmlExported(doc.title));
      } catch (e) {
        notices.reportError(m.notice.htmlFailed(doc.title, describeError(e)));
      } finally {
        busy = false;
      }
    },
  });
  commandRegistry.register({
    id: "file.exportEpub",
    label: () => m.cmd.exportEpub,
    icon: "exportEpub",
    description: () => m.desc.exportEpub,
    isEnabled: () => !!workspace.active && !!activeEditorState.editor && !busy,
    disabledReason: () => m.common.noDocument,
    execute: async () => {
      const doc = workspace.active;
      const editor = activeEditorState.editor;
      if (!doc || !editor || busy) return;
      busy = true;
      try {
        const [{ documentToEpub }, { saveBytes, safeFileName }] = await Promise.all([
          import("./html/epubExport"),
          import("./diagramExport"),
        ]);
        const bytes = await documentToEpub(editor.view, doc);
        const saved = await saveBytes(bytes, {
          fileName: `${safeFileName(doc.title)}.epub`,
          filterName: m.common.epubFilter,
          extension: "epub",
          mime: "application/epub+zip",
        });
        if (saved) notices.reportInfo(m.notice.epubExported(doc.title));
      } catch (e) {
        notices.reportError(m.notice.epubFailed(doc.title, describeError(e)));
      } finally {
        busy = false;
      }
    },
  });
  commandRegistry.register({
    id: "file.exportLatex",
    label: () => m.cmd.exportLatex,
    icon: "exportLatex",
    description: () => m.desc.exportLatex,
    isEnabled: () => !!workspace.active && !!activeEditorState.editor && !busy,
    disabledReason: () => m.common.noDocument,
    execute: async () => {
      const doc = workspace.active;
      const editor = activeEditorState.editor;
      if (!doc || !editor || busy) return;
      busy = true;
      try {
        const [{ documentToLatex }, { saveBytes, safeFileName }] = await Promise.all([
          import("./latex/latexExport"),
          import("./diagramExport"),
        ]);
        const { bytes, warnings } = await documentToLatex(editor.view, doc);
        const saved = await saveBytes(bytes, {
          fileName: `${safeFileName(doc.title)}-latex.zip`,
          filterName: m.common.latexFilter,
          extension: "zip",
          mime: "application/zip",
        });
        if (!saved) return;
        const notes = warnings
          .map((w) => m.notice.latexNotes[w as keyof typeof m.notice.latexNotes])
          .filter(Boolean);
        notices.reportInfo(
          m.notice.latexExported(
            doc.title,
            notes.length ? `${m.notice.latexNotesLead}${notes.join("; ")}.` : "",
          ),
        );
      } catch (e) {
        notices.reportError(m.notice.latexFailed(doc.title, describeError(e)));
      } finally {
        busy = false;
      }
    },
  });
  commandRegistry.register({
    id: "file.importDocx",
    label: () => m.cmd.importDocx,
    icon: "importDocx",
    description: () => m.desc.importDocx,
    isEnabled: () => !busy,
    execute: async () => {
      if (busy) return;
      const { pickDocx, titleFromFileName } = await import("./docx/docxFiles");
      let picked: Awaited<ReturnType<typeof pickDocx>>;
      try {
        picked = await pickDocx();
      } catch (e) {
        notices.reportError(m.notice.openDialogFailed(describeError(e)));
        return;
      }
      if (!picked) return;
      busy = true;
      try {
        const { docxToHtml } = await import("./docx/docxImport");
        const { html, droppedImages, comments, changes } = await docxToHtml(picked.bytes);
        const doc = workspace.newDocument({ content: html });
        doc.title = titleFromFileName(picked.name);
        // Hay que guardarlo: todavía no tiene archivo propio.
        doc.dirty = true;
        notices.reportInfo(m.notice.docxImported(doc.title, droppedImages, comments, changes));
      } catch (e) {
        notices.reportError(m.notice.docxImportFailed(picked.name, describeError(e)));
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
  const noDoc = () => m.common.noDocument;
  const editBand = (band: "header" | "footer") => () => {
    // Visible aunque la ventana sea estrecha: el usuario lo pidió.
    shellLayout.inspectorCollapsed = false;
    inspectorRequest.focus(`inspector-${band}-center`);
  };
  commandRegistry.register({
    id: "insert.header",
    label: () => m.cmd.header,
    icon: "pageHeader",
    description: () => m.desc.header,
    isEnabled: () => !!workspace.active,
    disabledReason: noDoc,
    execute: editBand("header"),
  });
  commandRegistry.register({
    id: "insert.footer",
    label: () => m.cmd.footer,
    icon: "pageFooter",
    description: () => m.desc.footer,
    isEnabled: () => !!workspace.active,
    disabledReason: noDoc,
    execute: editBand("footer"),
  });
  for (const preset of PAGE_NUMBER_PRESETS) {
    commandRegistry.register({
      id: `insert.pageNumber.${preset.id}`,
      label: () => m.cmd.pageNumber(preset.label),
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
  // Principio del libro en romanos (ADR-0022): solo con capítulos.
  commandRegistry.register({
    id: "insert.pageNumber.roman",
    label: () => m.page.frontMatterRoman,
    icon: "pageNumber",
    description: () => m.page.frontMatterRomanHint,
    isEnabled: () => !!workspace.active && documentHasChapters(),
    disabledReason: () =>
      workspace.active ? m.page.frontMatterNeedsChapters : m.common.noDocument,
    checked: () => !!workspace.active?.headerFooter.frontMatterRoman,
    execute: () => {
      const doc = workspace.active;
      if (doc) setFrontMatterRoman(doc, !doc.headerFooter.frontMatterRoman);
    },
  });
  // Primer número (ADR-0043): se escribe en el Inspector.
  commandRegistry.register({
    id: "insert.pageNumber.start",
    label: () => m.page.pageStartCommand,
    icon: "pageNumber",
    description: () => m.page.pageStartHint,
    isEnabled: () => !!workspace.active,
    disabledReason: noDoc,
    execute: () => {
      shellLayout.inspectorCollapsed = false;
      inspectorRequest.focus("inspector-page-start");
    },
  });
  commandRegistry.register({
    id: "insert.pageNumber.remove",
    label: () => m.cmd.removePageNumbers,
    icon: "pageNumber",
    isEnabled: () => !!workspace.active && hasPageNumbers(workspace.active.headerFooter),
    disabledReason: () => (workspace.active ? m.reason.noPageNumbers : m.common.noDocument),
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
  const registerMark = (
    mark: string,
    choices: readonly string[],
    label: (value: string) => string,
    icon: IconName,
  ) => {
    for (const value of [...choices, "default"]) {
      commandRegistry.register({
        id: `format.${mark}.${value}`,
        label: () => label(value),
        icon,
        isEnabled: editorOpen,
        checked: () => {
          const editor = activeEditorState.editor;
          if (!editor) return false;
          return value === "default" ? !editor.isActive(mark) : editor.isActive(mark, { value });
        },
        execute: () => {
          const chain = activeEditorState.editor?.chain().focus();
          if (!chain) return;
          if (value === "default") chain.unsetMark(mark).run();
          else chain.setMark(mark, { value }).run();
        },
      });
    }
  };
  registerMark(
    "textFamily",
    Object.keys(FONT_FAMILIES),
    (v) =>
      m.typography.familyOption(
        v === "default" ? m.typography.default : FONT_FAMILIES[v as keyof typeof FONT_FAMILIES],
      ),
    "paragraph",
  );
  registerMark(
    "textSize",
    FONT_SIZES,
    (v) => m.typography.sizeOption(v === "default" ? m.typography.default : `${v} pt`),
    "heading1",
  );
  registerMark(
    "textColor",
    Object.keys(TEXT_COLORS),
    (v) => m.typography.colorOption(m.typography.colors[v as keyof typeof m.typography.colors]),
    "underline",
  );
  registerMark(
    "textHighlight",
    Object.keys(HIGHLIGHT_COLORS),
    (v) => m.typography.highlightOption(m.typography.colors[v as keyof typeof m.typography.colors]),
    "bold",
  );
  for (const mark of ["superscript", "subscript"] as const) {
    commandRegistry.register({
      id: `format.${mark}`,
      label: () => m.typography[mark],
      icon: "equationInline",
      isEnabled: editorOpen,
      checked: () => activeEditorState.editor?.isActive(mark) ?? false,
      execute: () => {
        const editor = activeEditorState.editor;
        if (!editor) return;
        const opposite = mark === "superscript" ? "subscript" : "superscript";
        const chain = editor.chain().focus();
        if (editor.isActive(mark)) chain.unsetMark(mark).run();
        else chain.unsetMark(opposite).setMark(mark).run();
      },
    });
  }

  commandRegistry.register({
    id: "format.strike",
    label: () => m.cmd.strike,
    icon: "strike",
    description: () => m.desc.strike,
    isEnabled: editorOpen,
    checked: () => activeEditorState.editor?.isActive("strike") ?? false,
    execute: () => activeEditorState.editor?.chain().focus().toggleStrike().run(),
  });
  commandRegistry.register({
    id: "format.clearFormatting",
    label: () => m.cmd.clearFormatting,
    icon: "clearFormatting",
    description: () => m.desc.clearFormatting,
    isEnabled: editorOpen,
    execute: () =>
      activeEditorState.editor
        ?.chain()
        .focus()
        .unsetAllMarks()
        .command(({ tr }) => {
          applyParagraphFormat(tr, DEFAULT_PARAGRAPH_FORMAT);
          return true;
        })
        .clearNodes()
        .run(),
  });

  // ── Párrafo ──────────────────────────────────────────────────────────
  const paragraphChoices = Object.keys(PARAGRAPH_OPTIONS) as ParagraphAttribute[];
  for (const key of paragraphChoices) {
    for (const value of [...PARAGRAPH_OPTIONS[key], "default"]) {
      const attr = value === "default" ? null : value;
      commandRegistry.register({
        id: `format.${key}.${value}`,
        label: () => {
          const label =
            value === "default"
              ? m.typography.default
              : key === "inkAlign"
                ? m.paragraphFormat.alignments[value as keyof typeof m.paragraphFormat.alignments]
                : key === "inkLineHeight"
                  ? value
                  : key === "inkSpaceBefore" || key === "inkSpaceAfter"
                    ? `${value} pt`
                    : `${value} mm`;
          return m.paragraphFormat.option(m.paragraphFormat[key], label);
        },
        icon: "paragraph",
        isEnabled: () => {
          const editor = activeEditorState.editor;
          return !!editor && selectedParagraphs(editor.state.doc, editor.state.selection).size > 0;
        },
        checked: () => {
          const editor = activeEditorState.editor;
          if (!editor) return false;
          const blocks = [...selectedParagraphs(editor.state.doc, editor.state.selection).values()];
          return blocks.length > 0 && blocks.every((node) => node.attrs[key] === attr);
        },
        execute: () => {
          activeEditorState.editor
            ?.chain()
            .focus()
            .command(({ tr }) => applyParagraphFormat(tr, { [key]: attr }))
            .run();
        },
      });
    }
  }

  // Subfiguras (ADR-0060).
  commandRegistry.register({
    id: "figure.group",
    label: () => m.figureGroup.group,
    description: () => m.figureGroup.groupHint,
    icon: "figureGroup",
    isEnabled: () => {
      const editor = activeEditorState.editor;
      return !!editor && !!groupableFigures(editor.state);
    },
    disabledReason: () => m.figureGroup.groupUnavailable,
    execute: () => activeEditorState.editor?.chain().focus().groupFigures().run(),
  });
  commandRegistry.register({
    id: "figure.ungroup",
    label: () => m.figureGroup.ungroup,
    description: () => m.figureGroup.ungroupHint,
    icon: "figureGroup",
    isEnabled: () => {
      const editor = activeEditorState.editor;
      return !!editor && !!figureGroupAt(editor.state);
    },
    disabledReason: () => m.figureGroup.ungroupUnavailable,
    execute: () => activeEditorState.editor?.chain().focus().ungroupFigures().run(),
  });

  // Conservar con el siguiente (ADR-0057).
  commandRegistry.register({
    id: "format.keepNext",
    label: () => m.paragraphFormat.keepNext,
    description: () => m.paragraphFormat.keepNextHint,
    icon: "keepNext",
    isEnabled: () => {
      const editor = activeEditorState.editor;
      return !!editor && selectedParagraphs(editor.state.doc, editor.state.selection).size > 0;
    },
    checked: () => {
      const editor = activeEditorState.editor;
      if (!editor) return false;
      const blocks = [...selectedParagraphs(editor.state.doc, editor.state.selection).values()];
      return blocks.length > 0 && blocks.every((node) => node.attrs.inkKeepNext === true);
    },
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      const blocks = selectedParagraphs(editor.state.doc, editor.state.selection);
      const on = ![...blocks.values()].every((node) => node.attrs.inkKeepNext === true);
      editor
        .chain()
        .focus()
        .command(({ tr }) => {
          for (const [pos, node] of blocks)
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, inkKeepNext: on }, node.marks);
          return blocks.size > 0;
        })
        .run();
    },
  });

  // ── Edición ───────────────────────────────────────────────────────────
  commandRegistry.register({
    id: "edit.selectAll",
    label: () => m.cmd.selectAll,
    icon: "selectAll",
    // Sin `shortcut` a propósito: el despachador global también actuaría
    // con el foco en un campo de texto del inspector. Ctrl+A ya lo maneja
    // el propio editor.
    description: () => m.desc.selectAll,
    isEnabled: editorOpen,
    execute: () => activeEditorState.editor?.chain().focus().selectAll().run(),
  });

  // Buscar/Reemplazar (ADR-0013): la barra es no modal — ambos solo
  // abren/preparan la barra, `FindReplaceBar.svelte` hace el resto.
  commandRegistry.register({
    id: "edit.find",
    label: () => m.cmd.find,
    icon: "search",
    shortcut: "Ctrl+F",
    description: () => m.desc.find,
    isEnabled: editorOpen,
    disabledReason: () => m.common.noDocument,
    execute: () => findBarState.show(false),
  });
  commandRegistry.register({
    id: "edit.findReplace",
    label: () => m.cmd.findReplace,
    icon: "findReplace",
    shortcut: "Ctrl+H",
    description: () => m.desc.findReplace,
    isEnabled: editorOpen,
    disabledReason: () => m.common.noDocument,
    execute: () => findBarState.show(true),
  });

  // ── Portapapeles (M04): Ctrl+C/X/V ya funcionan nativos (contenteditable
  // real del navegador) en cualquier campo, no solo el editor — estos
  // botones son la versión de la cinta de lo mismo, sin atajo propio a
  // propósito (mismo motivo que Seleccionar todo) y sin robarle el foco a
  // lo que esté seleccionado (ribbon spec: un comando de la cinta nunca
  // roba el foco al pulsarse con el mouse).
  const hasTextSelection = () => !(activeEditorState.editor?.state.selection.empty ?? true);
  commandRegistry.register({
    id: "edit.copy",
    label: () => m.cmd.copy,
    icon: "copy",
    description: () => m.desc.copy,
    isEnabled: hasTextSelection,
    disabledReason: () =>
      activeEditorState.editor ? m.reason.noTextSelected : m.common.noDocument,
    execute: () => {
      document.execCommand("copy");
    },
  });
  commandRegistry.register({
    id: "edit.cut",
    label: () => m.cmd.cut,
    icon: "cut",
    description: () => m.desc.cut,
    isEnabled: hasTextSelection,
    disabledReason: () =>
      activeEditorState.editor ? m.reason.noTextSelected : m.common.noDocument,
    execute: () => {
      document.execCommand("cut");
    },
  });
  const paste = async (plain: boolean) => {
    const editor = activeEditorState.editor;
    if (!editor) return;
    const { doc, selection } = editor.state;
    const stillCurrent = () =>
      activeEditorState.editor === editor &&
      !editor.isDestroyed &&
      editor.state.doc === doc &&
      editor.state.selection.eq(selection);
    const html = plain ? undefined : await readRichClipboard();
    let text = "";
    if (!html) {
      try {
        text = await readClipboardText();
      } catch (e) {
        notices.reportError(describeError(e));
        return;
      }
    }
    // No insertar en una pestaña o selección distinta durante una lectura.
    if (!stillCurrent()) {
      notices.reportInfo(m.clipboard.changedSelection);
      return;
    }
    editor.view.focus();
    if (html) editor.view.pasteHTML(html);
    else if (text) editor.view.pasteText(text);
  };
  commandRegistry.register({
    id: "edit.paste",
    label: () => m.cmd.paste,
    icon: "paste",
    description: () => m.desc.paste,
    isEnabled: () => editorOpen() && isTauri(),
    disabledReason: () => (editorOpen() ? m.common.desktopOnly : m.common.noDocument),
    execute: () => paste(false),
  });
  // Letra capitular (ADR-0052).
  for (const lines of DROP_CAP_LINES) {
    commandRegistry.register({
      id: `format.dropCap.${lines}`,
      label: () => m.dropCap.options[lines],
      description: () => m.dropCap.hint,
      icon: "dropCap",
      isEnabled: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && !!dropCapParagraph(editor.state);
      },
      disabledReason: () => (editorOpen() ? m.dropCap.unavailable : m.common.noDocument),
      checked: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        const found = editor ? dropCapParagraph(editor.state) : null;
        return !!found && validDropCap(found.node.attrs.dropCap) === lines;
      },
      execute: () => {
        const editor = activeEditorState.editor;
        const tr = editor ? setDropCap(editor.state, lines) : null;
        if (editor && tr) editor.view.dispatch(tr);
        editor?.view.focus();
      },
    });
  }
  // Copiar formato (ADR-0049): la brocha. Ctrl+Mayús+C la toma (en un
  // diagrama, Ctrl+Mayús+C copia el estilo de la figura).
  commandRegistry.register({
    id: "edit.formatPainter",
    label: () => m.formatPainter.label,
    icon: "formatPainter",
    shortcut: "Ctrl+Shift+C",
    description: () => m.formatPainter.description,
    isEnabled: () => editorOpen() && !diagramContext.active,
    disabledReason: () => (editorOpen() ? m.formatPainter.inDiagram : m.common.noDocument),
    checked: () => formatPainter.armed,
    execute: () => {
      const editor = activeEditorState.editor;
      formatPainter.toggle(editor?.state);
      if (formatPainter.armed) notices.reportInfo(m.formatPainter.armedNotice);
      editor?.view.focus();
    },
  });
  // También disponible en la paleta; Ctrl+Shift+V sigue siendo nativo.
  commandRegistry.register({
    id: "edit.pastePlain",
    label: () => m.clipboard.pastePlain,
    icon: "paste",
    isEnabled: () => editorOpen() && isTauri(),
    disabledReason: () => (editorOpen() ? m.common.desktopOnly : m.common.noDocument),
    execute: () => paste(true),
  });

  // ── Insertar ──────────────────────────────────────────────────────────
  commandRegistry.register({
    id: "insert.link",
    label: () => m.link.title,
    icon: "link",
    isEnabled: linkDialog.canOpen,
    disabledReason: () => m.link.selectionHint,
    execute: () => linkDialog.open(),
  });
  // Cajas de libro (ADR-0018, ADR-0026): sin caja dentro de otra caja.
  for (const kind of BOX_KINDS) {
    commandRegistry.register({
      id: `insert.${kind}Box`,
      label: () => m.boxes[kind],
      icon: `${kind}Box`,
      description: () => m.boxes.descriptions[kind],
      isEnabled: () => {
        void activeEditorState.version;
        return !!activeEditorState.editor?.can().insertTextbookBox(kind);
      },
      disabledReason: () => m.boxes.unavailable,
      execute: () => {
        activeEditorState.editor?.chain().focus().insertTextbookBox(kind).run();
      },
    });
  }
  // Índices automáticos (ADR-0019): contenido, figuras, tablas, ejemplos
  // (ADR-0101) y alfabético.
  for (const kind of INDEX_KINDS) {
    commandRegistry.register({
      id: `insert.index.${kind}`,
      label: () => m.documentIndex[kind],
      icon: "documentIndex",
      isEnabled: editorOpen,
      execute: () => {
        activeEditorState.editor?.chain().focus().insertDocumentIndex(kind).run();
      },
    });
  }
  // Notas al pie, citas, bibliografía y dos columnas (ADR-0020).
  commandRegistry.register({
    id: "insert.footnote",
    label: () => m.footnotes.insert,
    icon: "footnote",
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertFootnote();
    },
    disabledReason: () => m.footnotes.unavailable,
    execute: () => {
      const editor = activeEditorState.editor;
      // La nota queda seleccionada y su texto se escribe en el Inspector.
      // Sin foco en el texto (está en la cinta) y sin selección del
      // navegador: si quedara la vieja, la próxima medición de la
      // paginación (que toca el DOM del editor) haría que ProseMirror la
      // releyera y el cursor de texto le quitaría la selección a la nota.
      window.getSelection()?.removeAllRanges();
      if (!editor?.commands.insertFootnote()) return;
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>("#inspector-footnote-text")?.focus(),
      );
    },
  });
  // Notas al margen (ADR-0044): como la nota al pie, el texto se escribe
  // en el Inspector.
  commandRegistry.register({
    id: "insert.marginNote",
    label: () => m.marginNotes.insert,
    icon: "marginNote",
    description: () => m.marginNotes.description,
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertMarginNote();
    },
    disabledReason: () => m.marginNotes.unavailable,
    execute: () => {
      const editor = activeEditorState.editor;
      window.getSelection()?.removeAllRanges();
      if (!editor?.commands.insertMarginNote()) return;
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>("#inspector-margin-note-text")?.focus(),
      );
    },
  });
  // Índice alfabético, nomenclatura y glosario (ADR-0023).
  commandRegistry.register({
    id: "insert.indexTerm",
    label: () => m.indexTerm.mark,
    icon: "indexTerm",
    description: () => m.indexTerm.description,
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().markIndexTerm();
    },
    disabledReason: () => m.indexTerm.unavailable,
    execute: () => {
      activeEditorState.editor?.chain().focus().markIndexTerm().run();
    },
  });
  for (const kind of ["symbols", "glossary"] as const) {
    commandRegistry.register({
      id: kind === "symbols" ? "insert.nomenclature" : "insert.glossary",
      label: () => m.termList.title[kind],
      icon: kind === "symbols" ? "nomenclature" : "glossary",
      description: () => m.termList.description[kind],
      isEnabled: () => {
        void activeEditorState.version;
        return !!activeEditorState.editor?.can().insertTermList(kind);
      },
      disabledReason: () => m.termList.unavailable,
      execute: () => {
        activeEditorState.editor?.chain().focus().insertTermList(kind).run();
      },
    });
  }
  // Respuestas a problemas seleccionados (ADR-0024).
  commandRegistry.register({
    id: "insert.problemAnswer",
    label: () => m.answers.insert,
    icon: "problemAnswer",
    description: () => m.answers.description,
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertProblemAnswer();
    },
    disabledReason: () => m.answers.unavailable,
    execute: () => {
      const editor = activeEditorState.editor;
      // Como la nota al pie: queda seleccionada, sin selección del
      // navegador (la paginación la releería), y se escribe en el Inspector.
      window.getSelection()?.removeAllRanges();
      if (!editor?.commands.insertProblemAnswer()) return;
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>("#inspector-answer-text")?.focus(),
      );
    },
  });
  // Edición del alumno y del profesor (ADR-0088).
  commandRegistry.register({
    id: "insert.problemSolution",
    label: () => m.problemSolution.insert,
    icon: "problemSolution",
    description: () => m.problemSolution.description,
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertProblemSolution();
    },
    disabledReason: () => m.problemSolution.unavailable,
    execute: async () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      const { edition } = await import("./edition.svelte");
      // Para escribirla hay que verla.
      if (!edition.showSolutions) {
        edition.set("teacher");
        notices.reportInfo(m.problemSolution.switched);
      }
      editor.chain().focus().insertProblemSolution().run();
    },
  });
  commandRegistry.register({
    id: "review.teacherEdition",
    label: () => m.problemSolution.teacherEdition,
    icon: "teacherEdition",
    description: () => m.problemSolution.teacherEditionDescription,
    checked: () => edition.showSolutions,
    execute: () => edition.set(edition.showSolutions ? "student" : "teacher"),
  });
  commandRegistry.register({
    id: "review.solutionsManual",
    label: () => m.problemSolution.manual,
    icon: "solutionsManual",
    description: () => m.problemSolution.manualDescription,
    isEnabled: () => {
      void activeEditorState.version;
      const editor = activeEditorState.editor;
      return !!editor && problemInfos(editor.state.doc).length > 0;
    },
    disabledReason: () => m.problemSolution.manualUnavailable,
    execute: async () => {
      const editor = activeEditorState.editor;
      const source = workspace.active;
      if (!editor || !source) return;
      const { solutionsManualHtml } = await import("./solutionsManual");
      const r = solutionsManualHtml(editor.state.doc, source.title);
      const doc = workspace.newDocument({ content: r.html, styleProfile: source.styleProfile });
      doc.title = m.problemSolution.manualTitle(source.title);
      doc.dirty = true;
      notices.reportInfo(m.problemSolution.manualDone(r.problems, r.solved));
    },
  });
  commandRegistry.register({
    id: "insert.answerList",
    label: () => m.answers.insertList,
    icon: "answerList",
    description: () => m.answers.listDescription,
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertAnswerList();
    },
    disabledReason: () => m.answers.listUnavailable,
    execute: () => {
      activeEditorState.editor?.chain().focus().insertAnswerList().run();
    },
  });
  // Comentarios (ADR-0027).
  commandRegistry.register({
    id: "review.addComment",
    label: () => m.comments.add,
    icon: "commentAdd",
    shortcut: "Ctrl+Alt+M",
    description: () => m.comments.addDescription,
    isEnabled: () => {
      void activeEditorState.version;
      const editor = activeEditorState.editor;
      return !!editor && !!commentTarget(editor.state);
    },
    disabledReason: () => m.comments.addUnavailable,
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      // Un atajo justo después de Mayús+Fin llega antes de que el editor
      // lea la selección nueva: sin esto comentaría solo la palabra.
      syncSelectionFromDOM(editor.view);
      const author = getCommentAuthor() || m.comments.defaultAuthor;
      // Sin `.focus()`: Tiptap lo hace un cuadro después y le quitaría el
      // foco al Inspector.
      if (!editor.commands.addComment(author)) return;
      // El comentario se escribe en el Inspector (como una respuesta). En
      // cuanto Svelte lo dibuja (una microtarea, no un cuadro): una tecla
      // que llegara antes reemplazaría el texto comentado.
      window.getSelection()?.removeAllRanges();
      void tick().then(() => document.getElementById("inspector-comment-text")?.focus());
    },
  });
  for (const dir of [-1, 1] as const) {
    commandRegistry.register({
      id: dir === 1 ? "review.nextComment" : "review.previousComment",
      label: () => (dir === 1 ? m.comments.next : m.comments.previous),
      icon: dir === 1 ? "commentNext" : "commentPrevious",
      description: () => (dir === 1 ? m.comments.nextDescription : m.comments.previousDescription),
      isEnabled: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && !!neighbourComment(editor.state, dir);
      },
      disabledReason: () => m.comments.none,
      execute: () => {
        const editor = activeEditorState.editor;
        const target = editor ? neighbourComment(editor.state, dir) : null;
        if (!editor || !target) return;
        selectComment(editor.view, target);
        editor.view.focus();
      },
    });
  }
  // Responder (ADR-0092): la respuesta se escribe en el Inspector.
  commandRegistry.register({
    id: "review.replyComment",
    label: () => m.comments.replyCommand,
    icon: "commentReply",
    description: () => m.comments.replyDescription,
    isEnabled: () => {
      void activeEditorState.version;
      const editor = activeEditorState.editor;
      return !!editor && !!commentAt(editor.state);
    },
    disabledReason: () => m.comments.notInComment,
    execute: () => {
      void tick().then(() => document.getElementById("inspector-comment-reply")?.focus());
    },
  });
  commandRegistry.register({
    id: "review.removeComment",
    label: () => m.comments.remove,
    icon: "commentRemove",
    description: () => m.comments.removeDescription,
    isEnabled: () => {
      void activeEditorState.version;
      const editor = activeEditorState.editor;
      return !!editor && !!commentAt(editor.state);
    },
    disabledReason: () => m.comments.notInComment,
    execute: () => {
      const editor = activeEditorState.editor;
      const c = editor ? commentAt(editor.state) : null;
      if (!editor || !c) return;
      removeComment(editor.view, c.id);
      editor.view.focus();
    },
  });
  // Control de cambios (ADR-0031).
  commandRegistry.register({
    id: "review.trackChanges",
    label: () => m.changes.track,
    icon: "trackChanges",
    shortcut: "Ctrl+Shift+E",
    description: () => m.changes.trackDescription,
    isEnabled: () => !!activeEditorState.editor,
    disabledReason: () => m.common.noDocument,
    checked: () => {
      void activeEditorState.version;
      const editor = activeEditorState.editor;
      return !!editor && isTracking(editor.state);
    },
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      const on = !isTracking(editor.state);
      editor.commands.setTrackChanges(on);
      notices.reportInfo(on ? m.changes.on : m.changes.off);
    },
  });
  for (const accept of [true, false]) {
    commandRegistry.register({
      id: accept ? "review.acceptChange" : "review.rejectChange",
      label: () => (accept ? m.changes.accept : m.changes.reject),
      icon: accept ? "changeAccept" : "changeReject",
      description: () => (accept ? m.changes.acceptDescription : m.changes.rejectDescription),
      isEnabled: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && !!changeAt(editor.state);
      },
      disabledReason: () => m.changes.notInChange,
      execute: () => {
        const editor = activeEditorState.editor;
        const change = editor ? changeAt(editor.state) : null;
        if (!editor || !change) return;
        resolveChanges(editor.view, accept, [change]);
        // Como en Word: sigue al cambio siguiente.
        const next = neighbourChange(editor.state, 1);
        if (next) selectChange(editor.view, next);
        editor.view.focus();
      },
    });
    commandRegistry.register({
      id: accept ? "review.acceptAllChanges" : "review.rejectAllChanges",
      label: () => (accept ? m.changes.acceptAll : m.changes.rejectAll),
      icon: accept ? "changeAcceptAll" : "changeRejectAll",
      description: () => (accept ? m.changes.acceptAllDescription : m.changes.rejectAllDescription),
      isEnabled: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && !!neighbourChange(editor.state, 1);
      },
      disabledReason: () => m.changes.none,
      execute: () => {
        const editor = activeEditorState.editor;
        if (!editor) return;
        const n = resolveChanges(editor.view, accept);
        notices.reportInfo(accept ? m.changes.acceptedAll(n) : m.changes.rejectedAll(n));
        editor.view.focus();
      },
    });
  }
  // Revisar antes de publicar (ADR-0089).
  commandRegistry.register({
    id: "review.publishCheck",
    label: () => m.publishCheck.label,
    icon: "publishCheck",
    description: () => m.publishCheck.description,
    isEnabled: () => !!activeEditorState.editor,
    disabledReason: () => m.common.noDocument,
    execute: async () => {
      const { publishCheckDialog } = await import("./publishCheckState.svelte");
      publishCheckDialog.open();
    },
  });
  // Comparar con otra versión (ADR-0085).
  let comparing = false;
  commandRegistry.register({
    id: "review.compare",
    label: () => m.compare.label,
    icon: "compare",
    description: () => m.compare.description,
    isEnabled: () => !!activeEditorState.editor && !comparing,
    disabledReason: () => m.common.noDocument,
    execute: async () => {
      const editor = activeEditorState.editor;
      if (!editor || comparing) return;
      if (neighbourChange(editor.state, 1) || neighbourChange(editor.state, -1)) {
        notices.reportError(m.compare.pendingChanges);
        return;
      }
      const { pickEngnb } = await import("./compareFiles");
      let picked: Awaited<ReturnType<typeof pickEngnb>>;
      try {
        picked = await pickEngnb();
      } catch (e) {
        notices.reportError(m.notice.openDialogFailed(describeError(e)));
        return;
      }
      if (!picked) return;
      comparing = true;
      try {
        await compareActiveWith(picked.text, picked.name);
      } finally {
        comparing = false;
      }
    },
  });
  // Vista de los cambios: con marcas, final u original.
  for (const view of ["markup", "final", "original"] as ChangesView[]) {
    commandRegistry.register({
      id: `review.changesView.${view}`,
      label: () => m.changes.views[view],
      icon: "changesView",
      description: () => m.changes.viewDescriptions[view],
      isEnabled: () => !!activeEditorState.editor,
      disabledReason: () => m.common.noDocument,
      checked: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && changesView(editor.state) === view;
      },
      execute: () => {
        const editor = activeEditorState.editor;
        if (!editor) return;
        editor.commands.setChangesView(view);
        // Lo que se oculta o se muestra cambia el largo de las hojas.
        requestRelayout(editor.view);
        editor.view.focus();
      },
    });
  }
  for (const dir of [-1, 1] as const) {
    commandRegistry.register({
      id: dir === 1 ? "review.nextChange" : "review.previousChange",
      label: () => (dir === 1 ? m.changes.next : m.changes.previous),
      icon: dir === 1 ? "changeNext" : "changePrevious",
      description: () => (dir === 1 ? m.changes.nextDescription : m.changes.previousDescription),
      isEnabled: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && !!neighbourChange(editor.state, dir);
      },
      disabledReason: () => m.changes.none,
      execute: () => {
        const editor = activeEditorState.editor;
        const target = editor ? neighbourChange(editor.state, dir) : null;
        if (!editor || !target) return;
        selectChange(editor.view, target);
        editor.view.focus();
      },
    });
  }
  // Símbolos en el texto (ADR-0070): como texto, con el formato del cursor.
  for (const sym of TEXT_SYMBOLS) {
    commandRegistry.register({
      id: `insert.symbol.${sym.id}`,
      label: () =>
        `${sym.glyph}  ${m.textSymbols.names[sym.id as keyof typeof m.textSymbols.names]}`,
      icon: "symbol",
      isEnabled: () => !!activeEditorState.editor,
      disabledReason: () => m.common.noDocument,
      execute: () => {
        const editor = activeEditorState.editor;
        editor
          ?.chain()
          .focus()
          .command(({ tr }) => {
            tr.insertText(sym.glyph, tr.selection.from, tr.selection.to);
            return true;
          })
          .run();
        // El foco, ya: `focus()` de Tiptap lo devuelve en el cuadro
        // siguiente, y el panel de símbolos se cierra antes y lo deja en
        // el cuerpo de la página (con la máquina cargada, la letra que se
        // escribía enseguida se perdía).
        editor?.view.focus();
      },
    });
  }
  // Autocorrección (ADR-0070): preferencia de la máquina.
  commandRegistry.register({
    id: "review.toggleAutocorrect",
    label: () => m.autocorrect.toggle,
    icon: "autocorrect",
    description: () => m.autocorrect.description,
    checked: () => autocorrectPref.enabled,
    execute: () => autocorrectPref.setEnabled(!autocorrectPref.enabled),
  });
  // Revisión ortográfica (ADR-0025).
  commandRegistry.register({
    id: "review.toggleSpelling",
    label: () => m.spelling.toggle,
    icon: "spelling",
    description: () => m.spelling.toggleDescription,
    checked: () => spellService.enabled,
    execute: () => spellService.setEnabled(!spellService.enabled),
  });
  commandRegistry.register({
    id: "review.nextSpellingError",
    label: () => m.spelling.next,
    icon: "nextSpellingError",
    shortcut: "F7",
    description: () => m.spelling.nextDescription,
    isEnabled: () => !!activeEditorState.editor && spellService.enabled,
    disabledReason: () => (spellService.enabled ? m.common.noDocument : m.spelling.off),
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      if (!editor.commands.nextSpellingError()) notices.reportInfo(m.spelling.none);
    },
  });
  // Sinónimos (ADR-0095).
  commandRegistry.register({
    id: "review.synonyms",
    label: () => m.synonyms.command,
    icon: "synonyms",
    shortcut: "Shift+F7",
    description: () => m.synonyms.description,
    isEnabled: () => !!activeEditorState.editor,
    disabledReason: () => m.common.noDocument,
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      const view = editor.view;
      const found = wordAt(view.state);
      if (!found) {
        notices.reportInfo(m.synonyms.noWord);
        return;
      }
      view.dispatch(
        view.state.tr
          .setSelection(TextSelection.create(view.state.doc, found.from, found.to))
          .scrollIntoView(),
      );
      // Las coordenadas, ya con la selección y el desplazamiento hechos.
      requestAnimationFrame(() => {
        if (view.isDestroyed) return;
        const c = view.coordsAtPos(found.from);
        synonymMenu.open({ view, ...found, x: c.left, y: c.bottom + 2 });
      });
    },
  });
  // Notas al final del capítulo (ADR-0022).
  commandRegistry.register({
    id: "insert.chapterNotes",
    label: () => m.chapterNotes.insert,
    icon: "chapterNotes",
    description: () => m.chapterNotes.description,
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertChapterNotes();
    },
    disabledReason: () => m.chapterNotes.unavailable,
    execute: () => {
      activeEditorState.editor?.chain().focus().insertChapterNotes().run();
    },
  });
  commandRegistry.register({
    id: "insert.bibliography",
    label: () => m.references.bibliography,
    icon: "bibliography",
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertBibliography();
    },
    disabledReason: () => m.references.bibUnavailable,
    execute: () => {
      activeEditorState.editor?.chain().focus().insertBibliography().run();
    },
  });
  // Importar BibTeX (ADR-0076): un .bib a la bibliografía.
  commandRegistry.register({
    id: "references.importBib",
    label: () => m.references.importBib,
    description: () => m.references.importBibHint,
    icon: "bibliography",
    isEnabled: () => !!activeEditorState.editor,
    disabledReason: () => m.common.noDocument,
    execute: async () => {
      let text: string | null;
      try {
        text = await pickBibFile();
      } catch (e) {
        notices.reportError(m.references.bibFailed(describeError(e)));
        return;
      }
      const editor = activeEditorState.editor;
      if (text === null || !editor) return;
      const parsed = parseBibtex(text);
      const entries = parsed.map((e) => formatEntry(e, m.references.bibWords));
      const { tr, added, skipped } = importBibTr(
        editor.state,
        entries,
        parsed.map(serializeBibtex),
      );
      if (!tr) {
        notices.reportInfo(m.references.bibNothing);
        return;
      }
      editor.view.dispatch(tr);
      editor.view.focus();
      notices.reportInfo(m.references.bibImported(added, skipped));
    },
  });
  commandRegistry.register({
    id: "insert.citation",
    label: () => m.references.cite,
    icon: "citation",
    isEnabled: () => citationDialog.canOpen(),
    disabledReason: () => m.references.citeUnavailable,
    execute: () => citationDialog.open(),
  });
  commandRegistry.register({
    id: "layout.columns",
    label: () => m.columns.insert,
    icon: "columns",
    isEnabled: () => {
      void activeEditorState.version;
      return !!activeEditorState.editor?.can().insertColumns();
    },
    disabledReason: () => m.columns.unavailable,
    execute: () => {
      activeEditorState.editor?.chain().focus().insertColumns().run();
    },
  });
  // Salto de columna (ADR-0067), Ctrl+Mayús+Enter como en Word.
  commandRegistry.register({
    id: "layout.columnBreak",
    label: () => m.columns.break,
    description: () => m.columns.breakHint,
    icon: "columnBreak",
    shortcut: "Ctrl+Shift+Enter",
    isEnabled: () => {
      void activeEditorState.version;
      const editor = activeEditorState.editor;
      return !!editor && canBreakColumn(editor.state);
    },
    disabledReason: () => m.columns.breakUnavailable,
    execute: () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      syncSelectionFromDOM(editor.view);
      editor.view.focus();
      editor.commands.setColumnBreak();
    },
  });
  commandRegistry.register({
    id: "insert.crossRef",
    label: () => m.numbering.dialogTitle,
    icon: "crossRef",
    isEnabled: () => crossRefDialog.canOpen(),
    disabledReason: () => m.numbering.unavailable,
    execute: () => crossRefDialog.open(),
  });
  commandRegistry.register({
    id: "insert.portableImage",
    label: () => m.image.insert,
    icon: "image",
    isEnabled: editorOpen,
    execute: async () => {
      const editor = activeEditorState.editor;
      if (!editor) return;
      const { doc, selection } = editor.state;
      try {
        const file = await chooseLocalImage();
        if (!file) return;
        const src = await readPortableImage(file);
        if (
          activeEditorState.editor !== editor ||
          editor.isDestroyed ||
          editor.state.doc !== doc ||
          !editor.state.selection.eq(selection)
        ) {
          notices.reportInfo(m.clipboard.changedSelection);
          return;
        }
        if (!insertPortableImage(editor.view, src, file.name)) {
          notices.reportError(m.image.invalid);
        }
      } catch {
        notices.reportError(m.image.invalid);
      }
    },
  });
  // Texto alrededor (ADR-0040): la imagen seleccionada o el diagrama
  // activo flotan a un lado.
  const wrapTarget = (): { wrap: FigureWrap; set: (w: FigureWrap) => void } | undefined => {
    const editor = activeEditorState.editor;
    const selection = editor?.state.selection;
    if (
      editor &&
      selection instanceof NodeSelection &&
      WRAPPABLE_NODES.has(selection.node.type.name)
    ) {
      const pos = selection.from;
      const node = selection.node;
      return {
        wrap: validWrap(node.attrs.wrap),
        set: (wrap) => {
          const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, wrap });
          tr.setSelection(NodeSelection.create(tr.doc, pos));
          editor.view.dispatch(tr);
        },
      };
    }
    const diagram = diagramContext.active;
    return diagram ? { wrap: diagram.wrap, set: (w) => diagram.setWrap(w) } : undefined;
  };
  for (const wrap of FIGURE_WRAPS) {
    commandRegistry.register({
      id: `figure.wrap.${wrap}`,
      label: () => m.figureWrap.options[wrap],
      description: () => m.figureWrap.description,
      icon: (
        {
          none: "image",
          left: "wrapLeft",
          right: "wrapRight",
          top: "alignTop",
          bottom: "alignBottom",
          page: "pageBreak",
        } satisfies Record<FigureWrap, IconName>
      )[wrap],
      isEnabled: () => !!wrapTarget(),
      disabledReason: () => m.figureWrap.needsFigure,
      checked: () => wrapTarget()?.wrap === wrap,
      execute: () => {
        const target = wrapTarget();
        if (!target || target.wrap === wrap) return;
        target.set(wrap);
        const view = activeEditorState.editor?.view;
        if (view) requestRelayout(view);
      },
    });
  }

  // Mover una sección entera (ADR-0075): con el cursor en su título.
  for (const dir of [-1, 1] as const) {
    commandRegistry.register({
      id: dir < 0 ? "section.moveUp" : "section.moveDown",
      label: () => (dir < 0 ? m.sectionMove.up : m.sectionMove.down),
      description: () => m.sectionMove.hint,
      icon: dir < 0 ? "moveUp" : "moveDown",
      shortcut: dir < 0 ? "Alt+Shift+↑" : "Alt+Shift+↓",
      isEnabled: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && canStepSection(editor.state, dir);
      },
      disabledReason: () => m.sectionMove.unavailable,
      execute: () => {
        const editor = activeEditorState.editor;
        if (!editor) return;
        const tr = stepSectionTr(editor.state, dir);
        if (tr) editor.view.dispatch(tr);
        editor.view.focus();
      },
    });
  }

  // Mover un capítulo entero (ADR-0079): el del cursor, antes del anterior
  // o después del siguiente.
  for (const dir of [-1, 1] as const) {
    commandRegistry.register({
      id: dir < 0 ? "chapter.moveUp" : "chapter.moveDown",
      label: () => (dir < 0 ? m.chapterMove.up : m.chapterMove.down),
      description: () => m.chapterMove.hint,
      icon: dir < 0 ? "moveUp" : "moveDown",
      isEnabled: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && canStepChapter(editor.state, dir);
      },
      disabledReason: () => m.chapterMove.unavailable,
      execute: () => {
        const editor = activeEditorState.editor;
        if (!editor) return;
        const tr = stepChapterTr(editor.state, dir);
        if (tr) editor.view.dispatch(tr);
        editor.view.focus();
      },
    });
  }

  // Mover una figura flotante o un cuadro de texto (ADR-0073): de a un
  // bloque con el teclado; con el ratón, su manija.
  for (const dir of [-1, 1] as const) {
    commandRegistry.register({
      id: dir < 0 ? "figure.moveUp" : "figure.moveDown",
      label: () => (dir < 0 ? m.floatMove.up : m.floatMove.down),
      description: () => m.floatMove.hint,
      icon: dir < 0 ? "moveUp" : "moveDown",
      shortcut: dir < 0 ? "Alt+Shift+↑" : "Alt+Shift+↓",
      isEnabled: () => {
        void activeEditorState.version;
        const editor = activeEditorState.editor;
        return !!editor && canStepFloat(editor.state, dir);
      },
      disabledReason: () => m.floatMove.unavailable,
      execute: () => {
        const editor = activeEditorState.editor;
        if (!editor) return;
        const tr = stepFloatTr(editor.state, dir);
        if (tr) editor.view.dispatch(tr);
        editor.view.focus();
        requestRelayout(editor.view);
      },
    });
  }

  // Recorte (ADR-0041).
  const selectedPortableImage = () => {
    const selection = activeEditorState.editor?.state.selection;
    return selection instanceof NodeSelection && selection.node.type.name === "portableImage"
      ? selection
      : undefined;
  };
  commandRegistry.register({
    id: "format.image.crop",
    label: () => m.image.crop,
    description: () => m.image.cropDescription,
    icon: "crop",
    isEnabled: () => !!selectedPortableImage(),
    disabledReason: () => m.image.needsImage,
    checked: () => imageCrop.active,
    execute: () => {
      const editor = activeEditorState.editor;
      const selection = selectedPortableImage();
      if (!editor || !selection) return;
      editor.view.nodeDOM(selection.from)?.dispatchEvent(new CustomEvent(IMAGE_CROP_EVENT));
    },
  });
  commandRegistry.register({
    id: "format.image.resetCrop",
    label: () => m.image.resetCrop,
    description: () => m.image.resetCropDescription,
    icon: "cropReset",
    isEnabled: () => {
      const selection = selectedPortableImage();
      return !!selection && hasCrop(parseCrop(selection.node.attrs.crop));
    },
    disabledReason: () => (selectedPortableImage() ? m.image.noCrop : m.image.needsImage),
    execute: () => {
      const editor = activeEditorState.editor;
      const selection = selectedPortableImage();
      if (!editor || !selection) return;
      setImageCrop(editor.view, selection.from, NO_CROP);
      editor.view.focus();
    },
  });

  for (const width of IMAGE_WIDTHS) {
    const selectedImage = () => {
      const selection = activeEditorState.editor?.state.selection;
      return selection instanceof NodeSelection && selection.node.type.name === "portableImage"
        ? selection
        : undefined;
    };
    commandRegistry.register({
      id: `format.imageWidth.${width}`,
      label: () => m.image.widthOption(width),
      icon: "image",
      isEnabled: () => !!selectedImage(),
      checked: () => selectedImage()?.node.attrs.width === width,
      execute: () => {
        const editor = activeEditorState.editor;
        const selection = selectedImage();
        if (!editor || !selection) return;
        editor.view.dispatch(
          editor.state.tr.setNodeMarkup(selection.from, undefined, {
            ...selection.node.attrs,
            width,
          }),
        );
        editor.view.focus();
      },
    });
  }

  commandRegistry.register({
    id: "insert.horizontalRule",
    label: () => m.cmd.horizontalRule,
    icon: "horizontalRule",
    description: () => m.desc.horizontalRule,
    isEnabled: () => activeEditorState.editor?.can().setHorizontalRule() ?? false,
    disabledReason: () => (activeEditorState.editor ? m.reason.notHere : m.common.noDocument),
    execute: () => activeEditorState.editor?.chain().focus().setHorizontalRule().run(),
  });

  // Cantidad con unidad (ADR-0046): valor y unidad en el Inspector.
  commandRegistry.register({
    id: "insert.quantity",
    label: () => m.quantity.insert,
    icon: "quantity",
    description: () => m.quantity.description,
    isEnabled: () => {
      void activeEditorState.version;
      return activeEditorState.editor?.can().insertQuantity() ?? false;
    },
    disabledReason: () => (activeEditorState.editor ? m.quantity.unavailable : m.common.noDocument),
    execute: () => {
      const editor = activeEditorState.editor;
      window.getSelection()?.removeAllRanges();
      if (!editor?.commands.insertQuantity()) return;
      const empty = !String(
        (editor.state.selection as { node?: { attrs: { value: string } } }).node?.attrs.value ?? "",
      );
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(
            empty ? "#inspector-quantity-value" : "#inspector-quantity-unit",
          )
          ?.focus(),
      );
    },
  });
  // Código con colores (ADR-0047): el lenguaje se elige en el Inspector.
  commandRegistry.register({
    id: "insert.codeBlock",
    label: () => m.cmd.codeBlock,
    icon: "codeBlock",
    description: () => m.desc.codeBlock,
    isEnabled: () => {
      void activeEditorState.version;
      return (
        activeEditorState.editor?.can().setCodeBlock({ language: DEFAULT_CODE_LANGUAGE }) ?? false
      );
    },
    disabledReason: () => (activeEditorState.editor ? m.reason.notHere : m.common.noDocument),
    execute: () =>
      activeEditorState.editor
        ?.chain()
        .focus()
        .setCodeBlock({ language: DEFAULT_CODE_LANGUAGE })
        .run(),
  });

  // ── Disposición: tamaño de página y márgenes (los mismos valores que el
  // inspector; cambian el formato del documento, que se guarda).
  for (const [value, def] of Object.entries(PAGE_SIZES) as [
    PageSize,
    (typeof PAGE_SIZES)[PageSize],
  ][]) {
    commandRegistry.register({
      id: `layout.pageSize.${value}`,
      label: () => m.cmd.pageSize(def.label, def.widthMm, def.heightMm),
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
      label: () => m.cmd.margins(def.label),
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

  // Libro impreso a doble cara (ADR-0039).
  const setPrinting = (change: (hf: HeaderFooter) => void, relayout = false) => {
    const doc = workspace.active;
    if (!doc) return;
    change(doc.headerFooter);
    workspace.markChanged(doc);
    const view = activeEditorState.editor?.view;
    if (relayout && view) requestRelayout(view);
  };
  // Marca de agua (ADR-0050): las de siempre, o la propia en el Inspector.
  for (const preset of WATERMARK_PRESETS) {
    commandRegistry.register({
      id: `layout.watermark.${preset}`,
      label: () => m.watermark.presets[preset],
      description: () => m.watermark.hint,
      icon: "watermark",
      isEnabled: () => !!workspace.active,
      disabledReason: () => m.common.noDocument,
      checked: () => {
        const doc = workspace.active;
        if (!doc) return false;
        if (preset === "custom")
          return !!doc.watermark && !watermarkPresetOf(doc.watermark, m.watermark.texts);
        return watermarkPresetOf(doc.watermark, m.watermark.texts) === preset;
      },
      execute: () => {
        const doc = workspace.active;
        if (!doc) return;
        if (preset === "custom") {
          inspectorRequest.focus("inspector-watermark");
          return;
        }
        const text = preset === "none" ? "" : m.watermark.texts[preset];
        if (doc.watermark === text) return;
        doc.watermark = text;
        workspace.markChanged(doc);
      },
    });
  }
  // Números de renglón (ADR-0051).
  for (const mode of LINE_NUMBERING) {
    commandRegistry.register({
      id: `layout.lineNumbers.${mode}`,
      label: () => m.lineNumbers[mode],
      description: () => m.lineNumbers.hint,
      icon: "lineNumbers",
      isEnabled: () => !!workspace.active,
      disabledReason: () => m.common.noDocument,
      checked: () => workspace.active?.lineNumbers === mode,
      execute: () => {
        const doc = workspace.active;
        if (!doc || doc.lineNumbers === mode) return;
        doc.lineNumbers = mode;
        workspace.markChanged(doc);
      },
    });
  }
  // Títulos numerados (ADR-0054).
  commandRegistry.register({
    id: "references.sectionNumbers",
    label: () => m.numbering.sectionNumbers,
    description: () => m.numbering.sectionNumbersHint,
    icon: "sectionNumbers",
    isEnabled: () => !!workspace.active,
    disabledReason: () => m.common.noDocument,
    checked: () => !!workspace.active?.sectionNumbers,
    execute: () => {
      const doc = workspace.active;
      if (!doc) return;
      doc.sectionNumbers = !doc.sectionNumbers;
      workspace.markChanged(doc);
    },
  });
  // Separación con guion (ADR-0048).
  for (const on of [false, true]) {
    commandRegistry.register({
      id: `layout.hyphenation.${on ? "auto" : "none"}`,
      label: () => (on ? m.page.hyphenationAuto : m.page.hyphenationNone),
      description: () => m.page.hyphenationHint,
      icon: "hyphenation",
      isEnabled: () => !!workspace.active,
      disabledReason: () => m.common.noDocument,
      checked: () => !!workspace.active && workspace.active.hyphenation === on,
      execute: () => {
        const doc = workspace.active;
        if (!doc || doc.hyphenation === on) return;
        doc.hyphenation = on;
        workspace.markChanged(doc);
      },
    });
  }
  commandRegistry.register({
    id: "layout.twoSided",
    label: () => m.page.twoSided,
    description: () => m.page.twoSidedHint,
    icon: "twoSided",
    isEnabled: () => !!workspace.active,
    checked: () => !!workspace.active?.headerFooter.twoSided,
    execute: () => setPrinting((hf) => (hf.twoSided = !hf.twoSided)),
  });
  for (const g of Object.keys(GUTTERS) as Gutter[]) {
    commandRegistry.register({
      id: `layout.gutter.${g}`,
      label: () => m.page.gutters[g],
      icon: "margins",
      isEnabled: () => !!workspace.active?.headerFooter.twoSided,
      disabledReason: () => (workspace.active ? m.page.gutterNeedsTwoSided : m.common.noDocument),
      checked: () =>
        !!workspace.active?.headerFooter.twoSided && workspace.active.headerFooter.gutter === g,
      execute: () => setPrinting((hf) => (hf.gutter = g)),
    });
  }
  commandRegistry.register({
    id: "layout.chaptersOnRight",
    label: () => m.page.chaptersOnRight,
    description: () => m.page.chaptersOnRightHint,
    icon: "newChapter",
    isEnabled: () => !!workspace.active,
    checked: () => !!workspace.active?.headerFooter.chaptersOnRight,
    execute: () => setPrinting((hf) => (hf.chaptersOnRight = !hf.chaptersOnRight), true),
  });
  commandRegistry.register({
    id: "insert.header.differentOddEven",
    label: () => m.page.differentOddEven,
    description: () => m.page.differentOddEvenHint,
    icon: "pageHeader",
    isEnabled: () => !!workspace.active,
    checked: () => !!workspace.active?.headerFooter.differentOddEven,
    execute: () =>
      setPrinting((hf) => {
        // Al encenderlo por primera vez, las pares empiezan como se veían
        // hasta ahora (con doble cara, izquierda y derecha intercambiadas).
        const empty = [hf.even.header, hf.even.footer].every(
          (c) => !c.left && !c.center && !c.right,
        );
        if (!hf.differentOddEven && empty)
          hf.even = {
            header: { ...cellsFor(hf, "header", 1) },
            footer: { ...cellsFor(hf, "footer", 1) },
          };
        hf.differentOddEven = !hf.differentOddEven;
      }),
  });
  commandRegistry.register({
    id: "insert.header.chapter",
    label: () => m.page.chapterHeader,
    description: () => m.page.chapterHeaderHint,
    icon: "newChapter",
    isEnabled: () => !!workspace.active && documentHasChapters(),
    disabledReason: () =>
      workspace.active ? m.page.chapterHeaderNeedsChapters : m.common.noDocument,
    execute: () =>
      // Afuera: a la derecha en las impares (con doble cara, a la
      // izquierda en las pares). Con pares propias, en las pares también.
      setPrinting((hf) => {
        hf.header.right = m.page.chapterField;
        if (hf.differentOddEven) hf.even.header.left = m.page.chapterField;
      }),
  });

  for (const [value, def] of Object.entries(ORIENTATIONS) as [
    Orientation,
    (typeof ORIENTATIONS)[Orientation],
  ][]) {
    commandRegistry.register({
      id: `layout.orientation.${value}`,
      label: () => m.cmd.orientation(def.label),
      icon: "orientation",
      isEnabled: () => !!workspace.active,
      checked: () => workspace.active?.orientation === value,
      execute: () => {
        const doc = workspace.active;
        if (!doc || doc.orientation === value) return;
        doc.orientation = value;
        workspace.markChanged(doc);
      },
    });
  }

  // ── Matemáticas: estructuras y símbolos (plantillas de MathLive) ──────
  for (const group of MATH_STRUCTURES) {
    for (const t of group.templates) {
      commandRegistry.register({
        id: `math.insert.${t.id}`,
        label: () => t.label,
        icon: "equationInline",
        description: () => m.desc.mathInsert,
        isEnabled: editorOpen,
        execute: () => insertMath(t.latex),
      });
    }
  }
  for (const sym of [...GREEK_LETTERS, ...OPERATORS]) {
    commandRegistry.register({
      id: `math.symbol.${sym.id}`,
      label: () => m.cmd.symbol(sym.glyph, sym.name),
      icon: "equationInline",
      isEnabled: editorOpen,
      execute: () => insertMath(sym.latex),
    });
  }

  // ── Ecuación actual: en línea / en bloque ─────────────────────────────
  const noEquation = () =>
    activeEditorState.editor ? m.reason.notInEquation : m.common.noDocument;
  commandRegistry.register({
    id: "math.display.inline",
    label: () => m.cmd.displayInline,
    icon: "equationInline",
    description: () => m.desc.displayInline,
    isEnabled: () => !!activeEditorState.editor && !!mathContext.field,
    disabledReason: noEquation,
    checked: () => !!mathContext.field && !mathContext.isBlock,
    execute: () => convertCurrentMath(false),
  });
  commandRegistry.register({
    id: "math.display.block",
    label: () => m.cmd.displayBlock,
    icon: "equationBlock",
    description: () => m.desc.displayBlock,
    isEnabled: () => !!activeEditorState.editor && !!mathContext.field,
    disabledReason: noEquation,
    checked: () => mathContext.isBlock,
    execute: () => convertCurrentMath(true),
  });

  // Ecuación alineada (ADR-0056): renglón nuevo y volver a un renglón,
  // sobre la ecuación en bloque actual.
  const currentLatex = () => {
    const mf = mathContext.field as (MathField & { value: string }) | null;
    return mf && mathContext.isBlock ? mf : null;
  };
  /** El nodo de la ecuación en bloque actual, con su posición. */
  const currentMathNode = () => {
    const editor = activeEditorState.editor;
    const mf = currentLatex();
    if (!editor || !mf) return null;
    const pos = editor.view.posAtDOM(mf.closest(".math-node-block") ?? mf, 0);
    const node = editor.state.doc.nodeAt(pos);
    return node?.type.name === "mathBlock" ? { node, pos } : null;
  };
  const setLatex = (mf: MathField & { value: string }, latex: string) => {
    mf.value = latex;
    mf.focus();
    mf.executeCommand("moveToMathfieldEnd");
    mf.executeCommand("moveToPreviousPlaceholder");
    mf.dispatchEvent(new Event("input"));
  };
  commandRegistry.register({
    id: "math.aligned.addRow",
    label: () => m.alignedMath.addRow,
    description: () => m.alignedMath.addRowHint,
    icon: "equationAligned",
    // Sin atajo en el registro: dentro de la ecuación, Ctrl+; ya es de
    // MathLive (addRowAfter) y se ejecutaría dos veces.
    isEnabled: () => !!activeEditorState.editor && !!currentLatex(),
    disabledReason: () => m.alignedMath.needsBlock,
    execute: () => {
      const mf = currentLatex();
      if (!mf) return;
      // Ya alineada: MathLive agrega el renglón bajo el del cursor.
      if (isAligned(mf.value)) {
        mf.focus();
        mf.executeCommand("addRowAfter");
        mf.dispatchEvent(new Event("input"));
      } else setLatex(mf, withNewRow(mf.value));
    },
  });
  commandRegistry.register({
    id: "math.aligned.numberRows",
    label: () => m.alignedMath.numberRows,
    description: () => m.alignedMath.numberRowsHint,
    icon: "equationNumber",
    isEnabled: () => {
      const mf = currentLatex();
      return !!mf && isAligned(mf.value);
    },
    disabledReason: () => m.alignedMath.notAligned,
    checked: () => {
      const node = currentMathNode();
      return !!node && node.node.attrs.numbered && node.node.attrs.numberRows === true;
    },
    execute: () => {
      const editor = activeEditorState.editor;
      const found = currentMathNode();
      if (!editor || !found) return;
      const on = !(found.node.attrs.numbered && found.node.attrs.numberRows === true);
      // Numerar por renglón numera la ecuación; quitarlo deja un número.
      setNumberAttrs(
        editor.view,
        found.pos,
        on ? { numbered: true, numberRows: true } : { numberRows: false },
      );
    },
  });
  commandRegistry.register({
    id: "math.aligned.flatten",
    label: () => m.alignedMath.flatten,
    description: () => m.alignedMath.flattenHint,
    icon: "equationBlock",
    isEnabled: () => {
      const mf = currentLatex();
      return !!mf && isAligned(mf.value);
    },
    disabledReason: () => m.alignedMath.notAligned,
    execute: () => {
      const mf = currentLatex();
      if (mf && isAligned(mf.value)) setLatex(mf, flattenAligned(mf.value));
    },
  });

  // ── Presentación de la cinta (preferencia de la app, no del documento)
  const modes = [
    ["classic", () => m.cmd.ribbonClassic, () => m.desc.ribbonClassic],
    ["simplified", () => m.cmd.ribbonSimplified, () => m.desc.ribbonSimplified],
    ["collapsed", () => m.cmd.ribbonCollapsed, () => m.desc.ribbonCollapsed],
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
    label: () => m.cmd.ribbonToggle,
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

/** El documento activo tiene al menos un capítulo (ADR-0022). */
export function documentHasChapters(): boolean {
  void activeEditorState.version;
  let found = false;
  activeEditorState.editor?.state.doc.forEach((n) => {
    if (n.type.name === "chapterStart") found = true;
  });
  return found;
}

/** Primer número de la numeración (ADR-0043). Los índices se rehacen. */
export function setPageStart(doc: OpenDocument, value: number): void {
  const next = validPageStart(Math.round(value));
  if (doc.headerFooter.pageStart === next) return;
  doc.headerFooter.pageStart = next;
  workspace.markChanged(doc);
  const view = activeEditorState.editor?.view;
  if (view && workspace.active === doc) refreshDocumentIndexes(view);
}

/** Numera (o no) el principio del libro en romanos (ADR-0022). Los
    índices se rehacen: cambia el número que muestra cada hoja. */
export function setFrontMatterRoman(doc: OpenDocument, value: boolean): void {
  if (doc.headerFooter.frontMatterRoman === value) return;
  doc.headerFooter.frontMatterRoman = value;
  workspace.markChanged(doc);
  const view = activeEditorState.editor?.view;
  if (view && workspace.active === doc) refreshDocumentIndexes(view);
}
