import { ATOM_TOOLS, BOND_TOOLS, ELECTRON_TOOLS, RING_TOOLS } from "./moleculeTool.svelte";
import { LINE_NUMBERING, WATERMARK_PRESETS } from "./watermark";
import { LIST_STYLES } from "./listStyle";
import { CELL_FILLS, TABLE_STYLES } from "./tableStyle";
import { DROP_CAP_LINES } from "./dropCap";
import type { Command } from "../commands/commandTypes";
import type { IconName } from "../icons";
import type { RibbonGroupDef, RibbonGalleryCommand } from "../ribbon/ribbonTypes";
import { toRibbonCommand, toRibbonGallery, toRibbonMenu } from "./commandAdapters";
import { TEXT_SYMBOLS } from "./textSymbols";
import { GREEK_LETTERS, MATH_STRUCTURES, OPERATORS } from "./mathTemplates";
import { GUTTERS, PAGE_NUMBER_PRESETS, type Gutter } from "./headerFooter";
import { m } from "../i18n/index.svelte";
import { DIAGRAM_ALIGN_MODES, DIAGRAM_FIGURES } from "./diagramContext.svelte";
import { LIBRARIES, SHAPE_EXTRA_ITEMS } from "./diagramSymbols";
import { diagramLibrary } from "./diagramLibrary.svelte";
import { BUILTIN_STYLES, figureStyles } from "./figureStyles.svelte";
import { DIAGRAM_TEMPLATES } from "./diagramTemplates";
import { IMAGE_WIDTHS } from "./portableImage";
import { FIGURE_WRAPS } from "./figureWrap";
import { PARAGRAPH_OPTIONS, type ParagraphAttribute } from "./ParagraphFormatExtension";
import { FONT_FAMILIES, FONT_SIZES, TEXT_COLORS, HIGHLIGHT_COLORS } from "./TextFormatExtension";

/**
 * Configuración DECLARATIVA de la cinta de producción (R01, ver
 * docs/RIBBON_SPEC.md §Esquema): qué pestañas, grupos y comandos hay y
 * cómo se presentan. No contiene lógica: cada elemento nombra un comando
 * del registro (`appCommands.ts`), que es el único que sabe ejecutarlo. Las
 * pestañas futuras (Dibujar, Ingeniería, Datos…) están en la
 * especificación, no aquí: aquí solo va lo que funciona.
 */

type ItemSpec =
  | { command: string; size?: "large" | "small" }
  | {
      menu: string;
      label: string;
      icon: IconName;
      size?: "large" | "small";
      preview?: string;
      commands: string[];
    }
  | {
      gallery: string;
      label: string;
      icon: IconName;
      layout: RibbonGalleryCommand["layout"];
      description?: string;
      /** Solo "panel" (ADR-0034): texto sin fichas y botones al pie. */
      emptyText?: string;
      actions?: string[];
      /** Herramientas (ADR-0113): la ficha puesta se ve presionada. */
      pressed?: boolean;
      items: { command: string; preview: string; section?: string }[];
    };

type GroupSpec = {
  id: string;
  label: string;
  priority: number;
  menuOnly?: boolean;
  items: ItemSpec[];
};

const GUTTER_IDS = Object.keys(GUTTERS) as Gutter[];

export type TabSpec = {
  id: string;
  label: string;
  keytip: string;
  /** Pestaña contextual: su rótulo ("Herramientas de tabla"). Cuándo se
      muestra lo decide AppShell (`contextualTabs`). */
  contextLabel?: string;
  groups: GroupSpec[];
};

const mathGallery = (groupId: string): ItemSpec => {
  const g = MATH_STRUCTURES.find((x) => x.id === groupId)!;
  return {
    gallery: `math.gallery.${g.id}`,
    label: g.label,
    icon: "equationInline",
    layout: "tile",
    items: g.templates.map((t) => ({
      command: `math.insert.${t.id}`,
      preview: `math:${t.preview}`,
    })),
  };
};

const symbolMenus = (): ItemSpec[] => [
  {
    menu: "math.menu.greek",
    label: m.ribbon.menus.greek,
    icon: "equationInline",
    preview: "math:greek",
    commands: GREEK_LETTERS.map((s) => `math.symbol.${s.id}`),
  },
  {
    menu: "math.menu.operators",
    label: m.ribbon.menus.operators,
    icon: "equationInline",
    preview: "math:ops",
    commands: OPERATORS.map((s) => `math.symbol.${s.id}`),
  },
];

/** Una galería de herramientas de Química (ADR-0113). */
function chemGallery(
  id: "bonds" | "rings" | "atoms" | "electrons",
  tools: readonly string[],
): ItemSpec {
  return {
    gallery: `chem.gallery.${id}`,
    label: m.chem[id],
    icon: "drawBonds",
    layout: "tile",
    pressed: true,
    description: m.chem.hint,
    items: tools.map((tool) => ({ command: `chem.tool.${tool}`, preview: `chem:${tool}` })),
  };
}

/** Galerías de notación compartidas por Matemáticas y la contextual. */
const notationGroups = (): GroupSpec[] => [
  {
    id: "structures",
    label: m.ribbon.groups.structures,
    priority: 9,
    items: [mathGallery("structures")],
  },
  {
    id: "calculus",
    label: m.ribbon.groups.calculus,
    priority: 8,
    items: [mathGallery("calculus")],
  },
  { id: "algebra", label: m.ribbon.groups.algebra, priority: 7, items: [mathGallery("algebra")] },
  { id: "symbols", label: m.ribbon.groups.symbols, priority: 6, items: symbolMenus() },
];

/** Configuración en el idioma actual: AppShell la recalcula al cambiarlo. */
/** `diagramLayers`: capas del diagrama activo. Llega como número y no se
    lee aquí: `diagramContext.active` cambia con cada transacción, y leerlo
    aquí rehacía la cinta entera en cada tecla (ADR-0087). */
/** Encabezado de un símbolo en el panel «Más» de su galería (ADR-0111):
    su disciplina, por el prefijo del id; las gráficas de termodinámica
    van con la termodinámica, y lo propio de la galería, con su nombre. */
function librarySection(item: string, library: (typeof LIBRARIES)[number]["id"]): string {
  const prefix = item.split(".")[0];
  const key = (prefix === "graphs" ? "thermo" : prefix) as keyof typeof m.diagram.disciplines;
  return m.diagram.disciplines[key] ?? m.diagram.libraries[library];
}

export function ribbonTabs({ diagramLayers = 0 }: { diagramLayers?: number } = {}): TabSpec[] {
  return [
    {
      id: "home",
      label: m.ribbon.tabs.home,
      keytip: m.ribbon.keytips.home,
      groups: [
        {
          id: "clipboard",
          label: m.ribbon.groups.clipboard,
          // Con Copiar formato (ADR-0049) el grupo es ancho: se compacta en
          // botones chicos (como Cortar/Copiar/Copiar formato en Word)
          // antes de plegar la galería de Estilos.
          priority: 6,
          items: [
            { command: "edit.copy", size: "large" },
            { command: "edit.cut", size: "large" },
            { command: "edit.paste", size: "large" },
            { command: "edit.formatPainter", size: "large" },
          ],
        },
        {
          id: "undo",
          label: m.ribbon.groups.undo,
          priority: 9,
          items: [{ command: "edit.undo" }, { command: "edit.redo" }],
        },
        {
          id: "font",
          label: m.ribbon.groups.font,
          priority: 10,
          items: [
            { command: "format.bold" },
            { command: "format.italic" },
            { command: "format.underline" },
            { command: "format.strike" },
            { command: "format.clearFormatting" },
          ],
        },
        {
          id: "typography",
          label: m.typography.group,
          priority: 2,
          items: [
            {
              menu: "home.fontFamily",
              label: m.typography.family,
              icon: "paragraph",
              commands: [...Object.keys(FONT_FAMILIES), "default"].map(
                (v) => `format.textFamily.${v}`,
              ),
            },
            {
              menu: "home.fontSize",
              label: m.typography.size,
              icon: "heading1",
              commands: [...FONT_SIZES, "default"].map((v) => `format.textSize.${v}`),
            },
            {
              menu: "home.textColor",
              label: m.typography.color,
              icon: "underline",
              commands: [...Object.keys(TEXT_COLORS), "default"].map(
                (v) => `format.textColor.${v}`,
              ),
            },
            {
              menu: "home.textHighlight",
              label: m.typography.highlight,
              icon: "bold",
              commands: [...Object.keys(HIGHLIGHT_COLORS), "default"].map(
                (v) => `format.textHighlight.${v}`,
              ),
            },
            { command: "format.superscript" },
            { command: "format.subscript" },
          ],
        },
        {
          id: "paragraph",
          label: m.ribbon.groups.paragraph,
          priority: 8,
          items: [
            { command: "format.bulletList" },
            { command: "format.orderedList" },
            // Estilo de numeración (ADR-0063).
            {
              menu: "format.listStyle",
              label: m.listStyle.menu,
              icon: "listStyle",
              commands: LIST_STYLES.map((s) => `format.listStyle.${s}`),
            },
            // Conservar con el siguiente (ADR-0057).
            { command: "format.keepNext" },
          ],
        },
        {
          id: "paragraph-format",
          label: m.paragraphFormat.group,
          priority: 1,
          menuOnly: true,
          items: (Object.keys(PARAGRAPH_OPTIONS) as ParagraphAttribute[]).map((key) => ({
            menu: `home.${key}`,
            label: m.paragraphFormat[key],
            icon: "paragraph",
            commands: [...PARAGRAPH_OPTIONS[key], "default"].map((v) => `format.${key}.${v}`),
          })),
        },
        {
          id: "styles",
          label: m.ribbon.groups.styles,
          priority: 7,
          items: [
            {
              gallery: "home.styles",
              label: m.ribbon.groups.styles,
              icon: "paragraph",
              layout: "slip",
              items: [
                { command: "format.paragraph", preview: "style:paragraph" },
                { command: "format.heading1", preview: "style:heading1" },
                { command: "format.heading2", preview: "style:heading2" },
                { command: "format.heading3", preview: "style:heading3" },
                { command: "format.blockquote", preview: "style:blockquote" },
              ],
            },
          ],
        },
        {
          id: "editing",
          label: m.ribbon.groups.editing,
          priority: 5,
          items: [
            { command: "edit.selectAll", size: "large" },
            { command: "edit.find" },
            { command: "edit.findReplace" },
          ],
        },
      ],
    },
    {
      id: "insert",
      label: m.ribbon.tabs.insert,
      keytip: m.ribbon.keytips.insert,
      groups: [
        {
          id: "pages",
          label: m.ribbon.groups.pages,
          priority: 7,
          items: [
            { command: "insert.pageBreak", size: "large" },
            { command: "insert.newPage", size: "large" },
            { command: "insert.newChapter", size: "large" },
          ],
        },
        {
          id: "tables",
          label: m.ribbon.groups.tables,
          priority: 9,
          items: [{ command: "insert.table", size: "large" }],
        },
        {
          id: "text",
          label: m.ribbon.groups.text,
          priority: 6,
          items: [
            { command: "insert.horizontalRule", size: "large" },
            { command: "insert.link", size: "large" },
            { command: "insert.codeBlock", size: "large" },
            // Cuadro de texto (ADR-0069): insertar y, dentro de uno, su
            // lado, su ancho o quitarlo.
            {
              menu: "insert.textBoxMenu",
              label: m.textBox.menu,
              icon: "textBox",
              size: "large",
              commands: [
                "insert.textBox",
                "textBox.side.left",
                "textBox.side.right",
                "textBox.width.30",
                "textBox.width.40",
                "textBox.width.50",
                "figure.moveUp",
                "figure.moveDown",
                "textBox.remove",
              ],
            },
          ],
        },
        {
          // Símbolos en el texto (ADR-0070): panel de fichas, como el
          // «Símbolo» de Word.
          id: "symbols",
          label: m.textSymbols.group,
          priority: 5,
          items: [
            {
              gallery: "insert.symbol",
              label: m.textSymbols.menu,
              icon: "symbol",
              layout: "panel",
              description: m.textSymbols.hint,
              items: TEXT_SYMBOLS.map((s) => ({
                command: `insert.symbol.${s.id}`,
                preview: `glyph:${s.id}`,
              })),
            },
          ],
        },
        {
          id: "media",
          label: m.image.group,
          priority: 1,
          menuOnly: true,
          items: [
            { command: "insert.portableImage" },
            {
              menu: "format.imageWidth",
              label: m.image.width,
              icon: "image",
              commands: IMAGE_WIDTHS.map((v) => `format.imageWidth.${v}`),
            },
            { command: "format.image.crop" },
            { command: "format.image.resetCrop" },
            {
              menu: "figure.wrap",
              label: m.figureWrap.menu,
              icon: "wrapLeft",
              commands: [
                ...FIGURE_WRAPS.map((w) => `figure.wrap.${w}`),
                "figure.moveUp",
                "figure.moveDown",
              ],
            },
            // Subfiguras (ADR-0060).
            {
              menu: "figure.group",
              label: m.figureGroup.menu,
              icon: "figureGroup",
              commands: ["figure.group", "figure.ungroup"],
            },
          ],
        },
        {
          id: "science",
          label: m.ribbon.groups.science,
          priority: 10,
          items: [
            { command: "insert.equation", size: "large" },
            { command: "insert.equationBlock", size: "large" },
            { command: "insert.calculation", size: "large" },
            { command: "insert.plot", size: "large" },
            { command: "insert.diagram", size: "large" },
            { command: "insert.molecule", size: "large" },
            { command: "insert.circuit", size: "large" },
            { command: "insert.freeBody", size: "large" },
          ],
        },
        {
          // Cajas de libro de texto (ADR-0018). Después de Contenido
          // científico: las teclas de acceso se reparten en orden y
          // Ecuación conserva la "E".
          id: "book",
          label: m.boxes.group,
          priority: 5,
          // Las cuatro cajas en un solo botón con menú (ADR-0026): así
          // Insertar sigue cabiendo con nombres a 1366–1500 px.
          items: [
            {
              menu: "insert.boxMenu",
              label: m.boxes.menu,
              icon: "boxMenu",
              size: "large",
              commands: [
                "insert.exampleBox",
                "insert.problemsBox",
                "insert.definitionBox",
                "insert.theoremBox",
                "insert.noteBox",
                "insert.warningBox",
                "insert.objectivesBox",
                "insert.summaryBox",
              ],
            },
            {
              // Letra capitular (ADR-0052): va en Libro, después de Ciencia, para
              // que no le quite la «E» de su tecla de acceso a Ecuación.
              menu: "format.dropCap",
              label: m.ribbon.menus.dropCap,
              icon: "dropCap",
              size: "large",
              commands: DROP_CAP_LINES.map((n) => `format.dropCap.${n}`),
            },
          ],
        },
        {
          id: "header-footer",
          label: m.ribbon.groups.headerFooter,
          priority: 5,
          items: [
            { command: "insert.header", size: "large" },
            { command: "insert.footer", size: "large" },
            {
              menu: "insert.pageNumber",
              label: m.ribbon.menus.pageNumber,
              icon: "pageNumber",
              size: "large",
              commands: [
                ...PAGE_NUMBER_PRESETS.map((p) => `insert.pageNumber.${p.id}`),
                "insert.pageNumber.roman",
                "insert.pageNumber.start",
                "insert.pageNumber.remove",
              ],
            },
          ],
        },
      ],
    },
    {
      id: "layout",
      label: m.ribbon.tabs.layout,
      keytip: m.ribbon.keytips.layout,
      groups: [
        {
          id: "page-setup",
          label: m.ribbon.groups.pageSetup,
          priority: 10,
          items: [
            {
              menu: "layout.size",
              label: m.ribbon.menus.size,
              icon: "pageSize",
              size: "large",
              commands: ["layout.pageSize.a4", "layout.pageSize.letter"],
            },
            {
              menu: "layout.margins",
              label: m.ribbon.menus.margins,
              icon: "margins",
              size: "large",
              commands: ["layout.margins.narrow", "layout.margins.normal", "layout.margins.wide"],
            },
            {
              menu: "layout.orientation",
              label: m.ribbon.menus.orientation,
              icon: "orientation",
              size: "large",
              commands: ["layout.orientation.portrait", "layout.orientation.landscape"],
            },
            {
              // Libro impreso a doble cara (ADR-0039).
              menu: "layout.printing",
              label: m.ribbon.menus.printing,
              icon: "twoSided",
              size: "large",
              commands: [
                "layout.twoSided",
                ...GUTTER_IDS.map((g) => `layout.gutter.${g}`),
                "layout.chaptersOnRight",
                "insert.header.differentOddEven",
                "insert.header.chapter",
              ],
            },
            {
              // Separación con guion (ADR-0048).
              menu: "layout.hyphenation",
              label: m.ribbon.menus.hyphenation,
              icon: "hyphenation",
              size: "large",
              commands: ["layout.hyphenation.none", "layout.hyphenation.auto"],
            },
            {
              // Marca de agua (ADR-0050).
              menu: "layout.watermark",
              label: m.ribbon.menus.watermark,
              icon: "watermark",
              size: "large",
              commands: WATERMARK_PRESETS.map((p) => `layout.watermark.${p}`),
            },
            {
              // Números de renglón (ADR-0051).
              menu: "layout.lineNumbers",
              label: m.ribbon.menus.lineNumbers,
              icon: "lineNumbers",
              size: "large",
              commands: LINE_NUMBERING.map((n) => `layout.lineNumbers.${n}`),
            },
          ],
        },
        {
          id: "breaks",
          label: m.ribbon.groups.breaks,
          priority: 8,
          items: [
            { command: "insert.pageBreak", size: "large" },
            { command: "insert.newPage", size: "large" },
            { command: "insert.newChapter", size: "large" },
            // Apéndice (ADR-0024): aquí y no en Insertar, que ya no cabe
            // con nombres a 1500 px.
            { command: "insert.newAppendix", size: "large" },
          ],
        },
        {
          // Portada (ADR-0024).
          id: "book-cover",
          label: m.titlePage.group,
          priority: 7,
          items: [{ command: "insert.titlePage", size: "large" }],
        },
        {
          // Dos columnas (ADR-0020).
          id: "columns",
          label: m.columns.group,
          priority: 6,
          items: [
            { command: "layout.columns", size: "large" },
            // Salto de columna (ADR-0067).
            { command: "layout.columnBreak" },
          ],
        },
      ],
    },
    {
      // Referencias (ADR-0020), como en Word: lo que arma el aparato de un
      // libro — índices, notas al pie, citas y bibliografía, referencias
      // cruzadas (estas dos últimas vivían en Insertar).
      id: "references",
      label: m.ribbon.tabs.references,
      keytip: m.ribbon.keytips.references,
      groups: [
        {
          id: "indexes",
          label: m.documentIndex.menu,
          priority: 9,
          items: [
            {
              menu: "insert.menu.indexes",
              label: m.documentIndex.menu,
              icon: "documentIndex",
              size: "large",
              commands: [
                "insert.index.contents",
                "insert.index.figures",
                "insert.index.tables",
                "insert.index.examples",
                "insert.index.terms",
              ],
            },
            { command: "insert.indexTerm", size: "large" },
          ],
        },
        {
          // Respuestas a problemas seleccionados (ADR-0024): un bloque del
          // final del libro, como la bibliografía.
          id: "answers",
          label: m.answers.group,
          priority: 8,
          items: [
            { command: "insert.problemAnswer", size: "large" },
            { command: "insert.problemSolution", size: "large" },
            { command: "insert.answerList", size: "large" },
          ],
        },
        {
          id: "glossary",
          label: m.termList.group,
          priority: 9,
          items: [
            { command: "insert.nomenclature", size: "large" },
            { command: "insert.glossary", size: "large" },
          ],
        },
        {
          id: "footnotes",
          label: m.footnotes.group,
          priority: 10,
          items: [
            { command: "insert.footnote", size: "large" },
            { command: "insert.marginNote", size: "large" },
            { command: "insert.chapterNotes", size: "large" },
          ],
        },
        {
          id: "citations",
          label: m.references.group,
          priority: 10,
          items: [
            { command: "insert.citation", size: "large" },
            { command: "insert.bibliography", size: "large" },
            { command: "references.importBib", size: "large" },
          ],
        },
        {
          id: "crossrefs",
          label: m.references.crossRefs,
          priority: 8,
          items: [
            { command: "insert.crossRef", size: "large" },
            // Títulos numerados (ADR-0054): junto a lo que los cita.
            { command: "references.sectionNumbers", size: "large" },
          ],
        },
      ],
    },
    {
      id: "math",
      label: m.ribbon.tabs.math,
      keytip: m.ribbon.keytips.math,
      groups: [
        {
          id: "equation",
          label: m.ribbon.groups.equation,
          priority: 10,
          items: [
            { command: "insert.equation", size: "large" },
            { command: "insert.equationBlock", size: "large" },
            { command: "insert.equationAligned", size: "large" },
            { command: "insert.quantity", size: "large" },
          ],
        },
        ...notationGroups(),
        {
          // Matemática de cómputo, separada de la de presentación.
          id: "compute",
          label: m.ribbon.groups.compute,
          priority: 5,
          items: [{ command: "insert.calculation", size: "large" }],
        },
      ],
    },
    {
      id: "review",
      label: m.ribbon.tabs.review,
      keytip: m.ribbon.keytips.review,
      groups: [
        {
          id: "proofing",
          label: m.ribbon.groups.proofing,
          priority: 10,
          items: [
            { command: "review.toggleSpelling", size: "large" },
            { command: "review.nextSpellingError", size: "large" },
            { command: "review.synonyms", size: "large" },
            { command: "review.toggleAutocorrect", size: "large" },
          ],
        },
        {
          // Comentarios (ADR-0027): el texto va en el Inspector y la lista
          // en el panel de navegación.
          id: "comments",
          label: m.ribbon.groups.comments,
          priority: 9,
          items: [
            { command: "review.addComment", size: "large" },
            { command: "review.replyComment", size: "large" },
            { command: "review.previousComment", size: "large" },
            { command: "review.nextComment", size: "large" },
            { command: "review.removeComment", size: "large" },
          ],
        },
        {
          // Control de cambios (ADR-0031): seguir, y aceptar o rechazar.
          id: "changes",
          label: m.ribbon.groups.changes,
          priority: 8,
          items: [
            { command: "review.trackChanges", size: "large" },
            {
              menu: "review.changesView",
              label: m.changes.show,
              icon: "changesView",
              size: "large",
              commands: [
                "review.changesView.markup",
                "review.changesView.final",
                "review.changesView.original",
              ],
            },
            { command: "review.acceptChange", size: "large" },
            { command: "review.rejectChange", size: "large" },
            { command: "review.acceptAllChanges", size: "large" },
            { command: "review.rejectAllChanges", size: "large" },
            { command: "review.previousChange", size: "large" },
            { command: "review.nextChange", size: "large" },
            { command: "review.compare", size: "large" },
          ],
        },
        {
          // Antes de publicar (ADR-0088, ADR-0089): revisar el libro y
          // elegir qué edición sale.
          id: "publish",
          label: m.publishCheck.group,
          priority: 3,
          items: [
            { command: "review.publishCheck", size: "large" },
            { command: "review.teacherEdition", size: "large" },
            { command: "review.solutionsManual", size: "large" },
          ],
        },
      ],
    },
    {
      id: "view",
      label: m.ribbon.tabs.view,
      keytip: m.ribbon.keytips.view,
      groups: [
        {
          id: "panels",
          label: m.ribbon.groups.panels,
          priority: 10,
          items: [{ command: "view.toggleNavPane" }, { command: "view.toggleInspector" }],
        },
        {
          id: "views",
          label: m.spread.group,
          priority: 9,
          items: [{ command: "view.twoPages", size: "large" }],
        },
        {
          id: "zoom",
          label: m.ribbon.groups.zoom,
          priority: 8,
          items: [
            { command: "view.zoomIn" },
            { command: "view.zoomOut" },
            { command: "view.zoomReset" },
            { command: "view.fitWidth", size: "large" },
          ],
        },
        {
          id: "appearance",
          label: m.ribbon.groups.appearance,
          priority: 5,
          items: [{ command: "view.toggleTheme" }],
        },
      ],
    },
    {
      id: "table",
      label: m.ribbon.tabs.table,
      keytip: m.ribbon.keytips.table,
      contextLabel: m.ribbon.contexts.table,
      groups: [
        {
          id: "table-rows-cols",
          label: m.ribbon.groups.rowsColumns,
          priority: 10,
          items: [
            { command: "table.addRowBefore" },
            { command: "table.addRowAfter" },
            { command: "table.addColumnBefore" },
            { command: "table.addColumnAfter" },
          ],
        },
        {
          id: "table-merge",
          label: m.ribbon.groups.merge,
          priority: 9,
          items: [
            { command: "table.mergeCells", size: "large" },
            { command: "table.splitCell", size: "large" },
          ],
        },
        {
          // Tablas de libro (ADR-0055).
          id: "table-style",
          label: m.tableStyle.group,
          priority: 7,
          items: [
            {
              menu: "table.style",
              label: m.tableStyle.menu,
              icon: "tableStyle",
              size: "large",
              commands: TABLE_STYLES.map((s) => `table.style.${s}`),
            },
            {
              menu: "table.shading",
              label: m.tableStyle.fillMenu,
              icon: "cellShading",
              size: "large",
              commands: ["none", ...CELL_FILLS].map((f) => `table.shading.${f}`),
            },
            // Alinear al punto decimal (ADR-0065).
            { command: "table.decimalAlign" },
          ],
        },
        {
          // Ordenar (ADR-0068), como «Datos › Ordenar» de Word.
          id: "table-data",
          label: m.tableSort.group,
          priority: 6,
          items: [
            {
              menu: "table.sort",
              label: m.tableSort.menu,
              icon: "sortAsc",
              size: "large",
              commands: ["table.sort.asc", "table.sort.desc"],
            },
            // Fórmula (ADR-0096), como «Datos › Fórmula» de Word.
            { command: "table.formula", size: "large" },
          ],
        },
        {
          id: "table-delete",
          label: m.ribbon.groups.delete,
          priority: 8,
          items: [
            {
              menu: "table.delete",
              label: m.ribbon.menus.delete,
              icon: "delete",
              size: "large",
              commands: ["table.deleteRow", "table.deleteColumn", "table.deleteTable"],
            },
          ],
        },
      ],
    },
    {
      id: "equation",
      label: m.ribbon.tabs.equation,
      keytip: m.ribbon.keytips.equation,
      contextLabel: m.ribbon.contexts.equation,
      groups: [
        {
          id: "display",
          label: m.ribbon.groups.display,
          priority: 10,
          items: [
            { command: "math.display.inline", size: "large" },
            { command: "math.display.block", size: "large" },
          ],
        },
        {
          // Ecuación alineada (ADR-0056).
          id: "aligned",
          label: m.alignedMath.group,
          priority: 9,
          items: [
            { command: "math.aligned.addRow", size: "large" },
            { command: "math.aligned.numberRows", size: "large" },
            { command: "math.aligned.flatten", size: "large" },
          ],
        },
        ...notationGroups(),
      ],
    },
    {
      id: "circuit",
      label: m.circuit.name,
      keytip: m.ribbon.keytips.circuit,
      contextLabel: m.ribbon.contexts.circuit,
      groups: [
        {
          id: "circuit-insert",
          label: m.ribbon.groups.insert,
          priority: 10,
          items: [
            { command: "circuit.addResistor", size: "large" },
            { command: "circuit.addSource", size: "large" },
            { command: "circuit.addCapacitor", size: "large" },
            { command: "circuit.addInductor", size: "large" },
            { command: "circuit.addAcSource", size: "large" },
            { command: "circuit.addGround", size: "large" },
          ],
        },
        {
          id: "circuit-editing",
          label: m.ribbon.groups.editing,
          priority: 9,
          items: [
            { command: "circuit.toggleWire", size: "large" },
            { command: "circuit.rotate", size: "large" },
            { command: "circuit.delete", size: "large" },
          ],
        },
      ],
    },
    {
      id: "freeBody",
      label: m.freeBody.tab,
      keytip: m.ribbon.keytips.freeBody,
      contextLabel: m.ribbon.contexts.freeBody,
      groups: [
        {
          id: "freebody-loads",
          label: m.freeBody.groupLoads,
          priority: 10,
          items: [
            { command: "freeBody.addForce", size: "large" },
            { command: "freeBody.addCouple", size: "large" },
            { command: "freeBody.addDistributed", size: "large" },
          ],
        },
        {
          id: "freebody-supports",
          label: m.freeBody.groupSupports,
          priority: 9,
          items: [
            { command: "freeBody.addPin", size: "large" },
            { command: "freeBody.addRoller", size: "large" },
            { command: "freeBody.addFixed", size: "large" },
          ],
        },
        {
          id: "freebody-editing",
          label: m.freeBody.groupEdit,
          priority: 8,
          items: [{ command: "freeBody.delete", size: "large" }],
        },
      ],
    },
    {
      id: "diagram",
      label: m.diagram.name,
      keytip: m.ribbon.keytips.diagram,
      contextLabel: m.ribbon.contexts.diagram,
      groups: [
        {
          id: "diagram-insert",
          label: m.diagram.palette,
          priority: 10,
          items: [
            {
              gallery: "diagram.gallery.shapes",
              label: m.diagram.palette,
              icon: "addRect",
              layout: "tile",
              description: m.diagram.paletteHint,
              items: [
                ...DIAGRAM_FIGURES.map((figure) => ({
                  command: `diagram.shape.${figure}`,
                  preview: `shape:${figure}`,
                })),
                // Curva, ejes y punto (ADR-0016 §Curvas y gráficas).
                ...SHAPE_EXTRA_ITEMS.map((item) => ({
                  command: `diagram.symbol.${item}`,
                  preview: `symbol:${item}`,
                })),
              ],
            },
          ],
        },
        // Una galería por biblioteca de símbolos (ADR-0016).
        // Con poco ancho son lo primero que se compacta (cada una queda
        // con sus primeras fichas y un panel "Más"); "Formas" y "Edición"
        // (botones con nombre visible) aguantan más.
        ...LIBRARIES.map((library) => ({
          id: `diagram-${library.id}`,
          label: m.diagram.libraries[library.id],
          priority: 9,
          items: [
            {
              gallery: `diagram.gallery.${library.id}`,
              label: m.diagram.libraries[library.id],
              icon: "addRect" as const,
              layout: "tile" as const,
              description: m.diagram.paletteHint,
              items: library.items.map((item) => ({
                command: `diagram.symbol.${item}`,
                preview: `symbol:${item}`,
                // Encabezados del panel «Más» por disciplina (ADR-0111).
                section: librarySection(item, library.id),
              })),
            },
          ],
        })),
        {
          id: "diagram-editing",
          label: m.ribbon.groups.editing,
          priority: 10,
          items: [
            // Los dos modos y Eliminar, grandes y con su nombre; girar,
            // voltear y duplicar, chicos (ADR-0112: así cabe Molécula).
            { command: "diagram.toggleConnect", size: "large" },
            { command: "diagram.toggleBonds", size: "large" },
            { command: "diagram.rotate", size: "small" },
            { command: "diagram.flip", size: "small" },
            { command: "diagram.duplicate", size: "small" },
            { command: "diagram.delete", size: "large" },
          ],
        },
        {
          id: "diagram-arrange",
          label: m.diagram.arrange,
          priority: 8,
          items: [
            {
              menu: "diagram.menu.align",
              label: m.diagram.align,
              icon: "alignLeft",
              // Como en Word: Repartir va en el mismo menú.
              commands: [
                ...DIAGRAM_ALIGN_MODES.map((mode) => `diagram.align.${mode}`),
                "diagram.distribute.horizontal",
                "diagram.distribute.vertical",
              ],
            },
            {
              menu: "diagram.menu.order",
              label: m.diagram.order,
              icon: "bringToFront",
              commands: [
                "diagram.order.front",
                "diagram.order.forward",
                "diagram.order.backward",
                "diagram.order.back",
              ],
            },
            {
              menu: "diagram.menu.group",
              label: m.diagram.grouping,
              icon: "group",
              commands: [
                "diagram.group",
                "diagram.ungroup",
                "diagram.unglue",
                "diagram.shadeCycle",
              ],
            },
            // Estilos de figura (ADR-0037): un desplegable con panel, como
            // Mis figuras: las muestras de fábrica y las del usuario, y al
            // pie copiar, pegar, guardar y administrar.
            {
              gallery: "diagram.gallery.styles",
              label: m.diagram.styles.menu,
              icon: "figureStyles" as const,
              layout: "panel" as const,
              description: m.diagram.styles.galleryDescription,
              items: [
                ...BUILTIN_STYLES.map(({ id }) => ({
                  command: `diagram.style.${id}`,
                  preview: `figstyle:${id}`,
                })),
                ...figureStyles.saved.map((s) => ({
                  command: `diagram.ustyle.${s.id}`,
                  preview: `figstyle:${s.id}`,
                })),
              ],
              actions: [
                "diagram.style.copy",
                "diagram.style.paste",
                "diagram.style.save",
                "diagram.style.manage",
              ],
            },
            // Capas (ADR-0035): "Mover a" una por capa, la de arriba
            // primero, como se ven en el Inspector.
            {
              menu: "diagram.menu.layers",
              label: m.diagram.layers.menu,
              icon: "layers",
              commands: [
                "diagram.layer.new",
                ...(diagramLayers > 1
                  ? Array.from(
                      { length: diagramLayers },
                      (_, i) => `diagram.layer.to.${i}`,
                    ).reverse()
                  : []),
                "diagram.layer.showAll",
                "diagram.layer.panel",
              ],
            },
          ],
        },
        // Lienzo: su tamaño, sacarlo como imagen y las plantillas. Un solo
        // grupo para que con poco ancho se recoja en un solo menú.
        {
          id: "diagram-canvas",
          label: m.diagram.canvasGroup,
          priority: 8,
          items: [
            { command: "diagram.fitCanvas", size: "large" },

            {
              menu: "diagram.menu.export",
              label: m.diagram.exportImage,
              icon: "exportImage",
              size: "large",
              commands: ["diagram.export.svg", "diagram.export.png"],
            },
            // Plantillas de libro (ADR-0016 §Plantillas).
            {
              menu: "diagram.menu.templates",
              label: m.diagram.template,
              icon: "template",
              size: "large",
              commands: DIAGRAM_TEMPLATES.map((t) => `diagram.template.${t.id}`),
            },
            // Mis figuras (ADR-0034): un desplegable con las figuras
            // guardadas (se arrastran al lienzo) y, al pie, Buscar figura,
            // Guardar y Administrar. Ocupa el lugar libre de la cuadrícula
            // del grupo: no le quita ancho a las galerías.
            {
              gallery: "diagram.gallery.library",
              label: m.diagram.library.group,
              icon: "manageFigures" as const,
              layout: "panel" as const,
              description: m.diagram.library.galleryDescription,
              emptyText: m.diagram.library.empty,
              items: diagramLibrary.figures.map((figure) => ({
                command: `diagram.lib.${figure.id}`,
                preview: `lib:${figure.id}`,
              })),
              actions: ["diagram.findShape", "diagram.saveToLibrary", "diagram.manageLibrary"],
            },
          ],
        },
      ],
    },
    // Química (ADR-0113): las herramientas de dibujar moléculas, como la
    // paleta de ChemDraw; está con el diagrama activo y elegir cualquiera
    // prende el modo Molécula.
    {
      id: "chemistry",
      label: m.chem.tab,
      keytip: m.ribbon.keytips.chemistry,
      contextLabel: m.ribbon.contexts.diagram,
      groups: [
        {
          id: "chem-bonds",
          label: m.chem.bonds,
          priority: 10,
          items: [chemGallery("bonds", BOND_TOOLS)],
        },
        {
          id: "chem-rings",
          label: m.chem.rings,
          priority: 9,
          items: [chemGallery("rings", RING_TOOLS)],
        },
        {
          id: "chem-atoms",
          label: m.chem.atoms,
          priority: 8,
          items: [chemGallery("atoms", ATOM_TOOLS)],
        },
        {
          id: "chem-electrons",
          label: m.chem.electrons,
          priority: 8,
          items: [chemGallery("electrons", ELECTRON_TOOLS)],
        },
        {
          id: "chem-mode",
          label: m.chem.mode,
          priority: 10,
          items: [{ command: "diagram.toggleBonds", size: "large" }],
        },
      ],
    },
  ];
}

/** Construye los grupos de una pestaña a partir del registro. Un comando
    que no existe en el registro es un error de configuración: falla en
    desarrollo en vez de dejar un botón muerto. */
export function buildRibbonGroups(
  tab: TabSpec,
  get: (id: string) => Command | undefined,
): RibbonGroupDef[] {
  const need = (id: string): Command => {
    const c = get(id);
    if (!c) throw new Error(`Cinta: el comando "${id}" no está registrado`);
    return c;
  };
  return tab.groups.map((g) => ({
    id: g.id,
    label: g.label,
    priority: g.priority,
    menuOnly: g.menuOnly,
    commands: g.items.map((item) => {
      if ("command" in item) return toRibbonCommand(need(item.command), { size: item.size });
      if ("menu" in item)
        return toRibbonMenu(
          {
            id: item.menu,
            label: item.label,
            icon: item.icon,
            size: item.size,
            preview: item.preview,
          },
          item.commands.map(need),
        );
      return toRibbonGallery(
        {
          id: item.gallery,
          label: item.label,
          icon: item.icon,
          layout: item.layout,
          description: item.description,
          emptyText: item.emptyText,
          ...(item.pressed ? { pressed: true } : {}),
        },
        item.items.map((i) => ({
          command: need(i.command),
          preview: i.preview,
          section: i.section,
        })),
        (item.actions ?? []).map(need),
      );
    }),
  }));
}
