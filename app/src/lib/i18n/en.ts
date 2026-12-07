import type { Messages } from "./index.svelte";

/** User interface text in English. Same keys and signatures as `es.ts`. */
export const en: Messages = {
  meta: { language: "English", htmlLang: "en", intl: "en" },

  dataset: {
    prepareRepair: "Prepare repair",
    applyRepair: "Apply repair",
    repairSummary: (added: number, removed: number, marks: number) =>
      `New columns: ${added}. Removed: ${removed}. Missing marks: ${marks}.`,
    repairRemoved: "Charts using these columns will lose their reference:",
    repairFailed: "The dataset could not be repaired safely.",
    editConfiguration: "Edit configuration",
    applyConfiguration: "Apply configuration",
    cancelEdit: "Cancel editing",
    editHint: "Unit and type changes reinterpret data without changing its text.",
    title: "Scientific dataset",
    attach: "Save dataset configuration",
    storedHint: "Configuration saved in the document. Edit data in the table.",
    invalidStored: "Inconsistent dataset. Repair its identities before validating.",
    attachFailed: "Could not save the dataset configuration.",
    previewHint: "Temporary preview. Editing the table resets the configuration.",
    firstRowHeader: "Use first row as header",
    column: (index: number) => `Column ${index}`,
    columnLabel: "Column name",
    type: "Type",
    text: "Text",
    number: "Number",
    unit: "Unit (e.g. mA)",
    decimal: "Decimal separator",
    dot: "Dot",
    comma: "Comma",
    validate: "Validate data",
    validating: "Validating…",
    unavailable: "Could not validate using the scientific engine.",
    valid: (rows: number) => `${rows} valid rows · SI preview (up to 5 rows)`,
    location: (row: number | null, column: number | null) =>
      [row === null ? "" : `Row ${row}`, column === null ? "" : `column ${column}`]
        .filter(Boolean)
        .join(", "),
    unsupported: "Only simple text cells without merges or scientific blocks are supported.",
    tooLarge: "Preview supports up to 50 columns, 1000 cells and 100,000 characters.",
    errors: {
      emptyColumns: "No columns.",
      invalidColumnId: "Invalid identifier.",
      duplicateColumnId: "Duplicate identifier.",
      unknownUnit: "Unknown unit.",
      wrongWidth: "Wrong number of cells.",
      invalidNumber: "Invalid number.",
      outOfRange: "Value out of range.",
    },
  },

  common: {
    close: "Close",
    cancel: "Cancel",
    save: "Save",
    dontSave: "Don't save",
    expand: "Expand",
    collapse: "Collapse",
    moreOptions: "More options",
    dismissNotice: "Dismiss notice",
    noDocument: "No document is open",
    noDocumentAny: "No document is open",
    desktopOnly: "Only available in the desktop app",
    desktopOnlySentence: "Only available in the desktop app.",
    unsavedChanges: "Unsaved changes",
    noChanges: "No changes",
    notOnDisk: "Not saved to disk",
    untitled: (n: number) => `Untitled ${n}`,
    pdfFilter: "PDF document",
    keyNames: { Más: "Plus", Menos: "Minus" },
  },

  app: {
    closeBlocked:
      "The app did not close because some changes could not be saved (see the notices). " +
      "Close again to quit anyway.",
  },

  documentStyles: {
    customize: "Customize styles",
    role: "Style",
    inherit: "Inherit profile",
    reset: "Reset style",
    hint: "Changes affect every block of this style. Direct formatting takes precedence.",
    roles: { p: "Normal text", h1: "Heading 1", h2: "Heading 2", h3: "Heading 3" },
    fields: {
      family: "Font",
      size: "Size",
      weight: "Weight",
      color: "Color",
      align: "Alignment",
      leading: "Line spacing",
      before: "Spacing before",
      after: "Spacing after",
    },
    values: {
      serif: "STIX Two Text",
      sans: "IBM Plex Sans",
      mono: "IBM Plex Mono",
      "400": "Regular",
      "600": "Semibold",
      "700": "Bold",
      text: "Text",
      accent: "Accent",
      secondary: "Secondary",
      left: "Left",
      center: "Center",
      right: "Right",
      justify: "Justify",
    },
    profile: "Style profile",
    classic: "Classic",
    editorial: "Editorial",
    technical: "Technical",
  },

  link: {
    title: "Hyperlink",
    address: "Address",
    text: "Display text",
    visit: "Open link",
    remove: "Remove link",
    hint: "HTTP, HTTPS and email only. Links open only through Open link.",
    changed: "Link not changed: the document changed or the selection is invalid.",
    selectionHint: "Select text within one paragraph or place the cursor inside it.",
  },

  image: {
    resizeHandle: (corner: string) => `Resize image: ${corner}. Arrow keys adjust width.`,
    corners: {
      nw: "top left",
      ne: "top right",
      sw: "bottom left",
      se: "bottom right",
    },
    alt: "Alternative text",
    caption: "Figure caption",
    group: "Images",
    insert: "Insert local image",
    width: "Image width",
    widthOption: (value: string) => `Width: ${value}%`,
    invalid: "Could not open the image. Use PNG, JPEG or WebP up to 5 MB and 16 megapixels.",
  },

  clipboard: {
    invalidTableRange:
      "The range was not pasted: it must be rectangular, fit the table, and not replace calculations or merged cells.",
    pastePlain: "Paste plain text",
    changedSelection: "Paste cancelled: the document or selection changed while reading.",
  },

  paragraphFormat: {
    group: "Paragraph formatting",
    inkAlign: "Alignment",
    inkLineHeight: "Line spacing",
    inkIndent: "Left indent",
    inkFirstLine: "First-line indent",
    option: (name: string, value: string) => `${name}: ${value}`,
    alignments: { left: "Left", center: "Center", right: "Right", justify: "Justify" },
  },

  typography: {
    group: "Typography",
    family: "Font family",
    size: "Font size",
    color: "Text color",
    highlight: "Text highlight",
    default: "Default",
    superscript: "Text superscript",
    subscript: "Text subscript",
    familyOption: (value: string) => `Font: ${value}`,
    sizeOption: (value: string) => `Size: ${value}`,
    colorOption: (value: string) => `Color: ${value}`,
    highlightOption: (value: string) => `Highlight: ${value}`,
    colors: {
      black: "Black",
      blue: "Blue",
      red: "Red",
      green: "Green",
      yellow: "Yellow",
      default: "Default",
    },
  },

  cmd: {
    newDocument: "New document",
    newFromTemplate: (name: string) => `New: ${name}`,
    fileView: "File",
    closeDocument: "Close document",
    save: "Save",
    saveAs: "Save as",
    open: "Open",
    navPane: "Navigation pane",
    inspector: "Properties inspector",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    zoomReset: "100%",
    fitWidth: "Fit to width",
    toggleTheme: "Switch light/dark theme",
    bold: "Bold",
    italic: "Italic",
    underline: "Underline",
    strike: "Strikethrough",
    clearFormatting: "Clear formatting",
    undo: "Undo",
    redo: "Redo",
    copy: "Copy",
    cut: "Cut",
    paste: "Paste",
    selectAll: "Select all",
    find: "Find",
    findReplace: "Find and replace",
    paragraph: "Paragraph",
    heading1: "Heading 1",
    heading2: "Heading 2",
    heading3: "Heading 3",
    bulletList: "Bulleted list",
    orderedList: "Numbered list",
    blockquote: "Quote",
    equation: "Equation",
    equationBlock: "Display equation",
    table: "Table",
    calculation: "Calculation",
    plot: "Chart",
    diagram: "Diagram",
    circuit: "Circuit",
    pageBreak: "Page break",
    horizontalRule: "Horizontal line",
    mergeCells: "Merge cells",
    splitCell: "Split cell",
    addRowBefore: "Insert row above",
    addRowAfter: "Insert row below",
    addColumnBefore: "Insert column to the left",
    addColumnAfter: "Insert column to the right",
    deleteRow: "Delete row",
    deleteColumn: "Delete column",
    deleteTable: "Delete table",
    print: "Print",
    exportPdf: "Export to PDF",
    header: "Header",
    footer: "Footer",
    pageNumber: (position: string) => `Page number: ${position}`,
    removePageNumbers: "Remove page numbers",
    pageSize: (label: string, w: number, h: number) => `${label} (${w} × ${h} mm)`,
    margins: (label: string) => `Margins: ${label}`,
    orientation: (label: string) => `Orientation: ${label}`,
    newPage: "New page",
    newChapter: "New chapter",
    symbol: (glyph: string, name: string) => `${glyph} (${name})`,
    displayInline: "Inline",
    displayBlock: "Display",
    ribbonClassic: "Classic ribbon",
    ribbonSimplified: "Simplified ribbon",
    ribbonCollapsed: "Collapsed ribbon",
    ribbonToggle: "Collapse or expand the ribbon",
  },

  desc: {
    print: "System print dialog; it can also save as PDF.",
    exportPdf: "Vector PDF of the document's sheets, at their paper size.",
    header: "Text in the top margin of every sheet (edited in the inspector).",
    footer: "Text in the bottom margin of every sheet (edited in the inspector).",
    strike: "Draws a line through the selected text.",
    clearFormatting:
      "Removes bold, italic and other marks, and turns the block into a plain paragraph.",
    selectAll: "Selects the whole document (Ctrl+A on the page).",
    find: "Finds text in the document without blocking editing.",
    findReplace: "Finds and replaces text in the document.",
    copy: "Copies the current selection to the clipboard (Ctrl+C on the page).",
    cut: "Cuts the current selection to the clipboard (Ctrl+X on the page).",
    paste: "Pastes supported formatting when available; otherwise pastes plain text.",
    horizontalRule: "Horizontal separator between blocks.",
    newPage:
      "Starts a page on a new sheet that can have its own size, margins and orientation (Inspector › This page).",
    newChapter:
      "Starts a chapter on a new sheet. Variables you define inside it are public to that chapter (visible throughout it) unless you mark them Private (its page only) or Global.",
    mathInsert: "Inserted into the equation being edited, or into a new equation.",
    displayInline: "The equation sits inside the paragraph, with the text.",
    displayBlock: "The equation sits alone on its own centred line.",
    ribbonClassic: "Large commands with their names, and group labels.",
    ribbonSimplified: "A single row of compact commands.",
    ribbonCollapsed: "Tabs only; clicking one shows the ribbon on top.",
  },

  reason: {
    zoomMax: (n: number) => `Maximum zoom (${n}%)`,
    zoomMin: (n: number) => `Minimum zoom (${n}%)`,
    pageBreakPlace: "Only between paragraphs: not inside lists, tables or quotes",
    notInTable: "The cursor is not in a table",
    notInCircuit: "Select a circuit block first",
    notInDiagram: "Select a diagram block first",
    notWithSelection: "Not possible with the current selection",
    notHere: "Not possible at this position",
    noPageNumbers: "The document has no page numbers",
    notInEquation: "The cursor is not in an equation",
    noTextSelected: "Select text first",
  },

  notice: {
    unreadableDrafts: (n: number, folder: string) =>
      (n === 1
        ? "A recovery draft could not be read at startup. It was not deleted: "
        : `${n} recovery drafts could not be read at startup. They were not deleted: `) +
      `moved to ${folder}.`,
    unreadableDraftsStuck: (n: number) =>
      n === 1
        ? "A recovery draft could not be read or moved; it stays where it is and will be retried at the next startup."
        : `${n} recovery drafts could not be read or moved; they stay where they are and will be retried at the next startup.`,
    exportDialogFailed: (e: string) => `Could not open the export dialog: ${e}`,
    pdfExported: (path: string) => `PDF exported: ${path}`,
    pdfFailed: (title: string, e: string) => `Could not export “${title}” to PDF: ${e}`,
    saveFailed: (title: string, path: string, e: string) =>
      `Could not save “${title}” to ${path}: ${e}`,
    saveDialogFailed: (e: string) => `Could not open the save dialog: ${e}`,
    openFailed: (path: string, e: string) => `Could not open ${path}: ${e}`,
    notFound: (path: string) =>
      `${path} was not found. It may have been moved or the drive may not be connected; ` +
      `you can remove it from Recent (the file is not deleted).`,
    openDialogFailed: (e: string) => `Could not open the open dialog: ${e}`,
    recoveryDeleteFailed: (title: string, e: string) =>
      `Could not delete the recovery copy of “${title}”: ${e}`,
    recoveryWriteFailed: (title: string, e: string) =>
      `Could not write the recovery copy of “${title}”: ${e}`,
    newerSchema: (name: string) =>
      `${name} was created with a newer version of Scientific Ink. ` +
      "It was opened, but saving it with this version could lose data this version does not know about.",
    projectCreateFailed: (folder: string, e: string) =>
      `Could not create the project in ${folder}: ${e}`,
    projectOpenFailed: (folder: string, e: string) =>
      `Could not open the project in ${folder}: ${e}`,
    projectManifestMissing: (folder: string) =>
      `${folder} has no project manifest (manifest.json): it is not a project folder, or it is empty.`,
    projectFolderDialogFailed: (e: string) => `Could not open the folder picker: ${e}`,
  },

  ribbon: {
    region: "Ribbon",
    displayOptions: "Ribbon display options",
    displayOptionsTitle: "Ribbon display options (Ctrl+F1 collapses or expands)",
    quickAccessBar: "Quick access toolbar",
    quickAccess: (label: string, shortcut?: string) =>
      `${label} (quick access)${shortcut ? ` — ${shortcut}` : ""}`,
    keytips: {
      file: "F",
      home: "H",
      insert: "N",
      layout: "L",
      math: "M",
      view: "W",
      table: "T",
      equation: "E",
      circuit: "C",
      diagram: "D",
    },
    tabs: {
      home: "Home",
      insert: "Insert",
      layout: "Layout",
      math: "Mathematics",
      view: "View",
      table: "Table",
      equation: "Equation",
    },
    contexts: {
      table: "Table tools",
      equation: "Equation tools",
      circuit: "Circuit tools",
      diagram: "Diagram tools",
    },
    groups: {
      clipboard: "Clipboard",
      insert: "Insert",
      undo: "Undo",
      font: "Font",
      paragraph: "Paragraph",
      styles: "Styles",
      editing: "Editing",
      pages: "Pages",
      tables: "Tables",
      text: "Text",
      science: "Scientific content",
      headerFooter: "Header & footer",
      pageSetup: "Page setup",
      breaks: "Breaks",
      equation: "Equation",
      structures: "Structures",
      calculus: "Calculus",
      algebra: "Linear algebra",
      symbols: "Symbols",
      compute: "Computation",
      panels: "Panes",
      zoom: "Zoom",
      appearance: "Appearance",
      rowsColumns: "Rows & columns",
      merge: "Merge",
      delete: "Delete",
      display: "Display",
    },
    menus: {
      pageNumber: "Page number",
      size: "Size",
      margins: "Margins",
      orientation: "Orientation",
      delete: "Delete",
      greek: "Greek letters",
      operators: "Operators",
    },
  },

  math: {
    structures: {
      frac: "Fraction",
      sup: "Superscript",
      sub: "Subscript",
      sqrt: "Square root",
      root: "Nth root",
      paren: "Parentheses",
      abs: "Absolute value",
      cases: "Cases",
      deriv: "Derivative",
      partial: "Partial derivative",
      int: "Integral",
      defint: "Definite integral",
      iint: "Double integral",
      oint: "Contour integral",
      lim: "Limit",
      sum: "Summation",
      prod: "Product",
      vec: "Vector",
      matrix: "2 × 2 matrix",
      det: "2 × 2 determinant",
      colvec: "Column vector",
    },
    symbols: {
      alpha: "alpha",
      beta: "beta",
      gamma: "gamma",
      delta: "delta",
      epsilon: "epsilon",
      theta: "theta",
      lambda: "lambda",
      mu: "mu",
      pi: "pi",
      rho: "rho",
      sigma: "sigma",
      tau: "tau",
      phi: "phi",
      omega: "omega",
      Gamma: "capital Gamma",
      Delta: "capital Delta",
      Sigma: "capital Sigma",
      Omega: "capital Omega",
      pm: "plus/minus",
      times: "times",
      cdot: "dot product",
      div: "division",
      le: "less than or equal",
      ge: "greater than or equal",
      ne: "not equal",
      approx: "approximately",
      propto: "proportional to",
      infty: "infinity",
      partial: "partial",
      nabla: "nabla",
      to: "tends to",
      in: "element of",
    },
    equationName: "Equation",
    equationBlockName: "Display equation",
    liveCalculation: "Live calculation",
    liveCalculationHint: "Enable evaluation; an equality defines the name on the left.",
    livePending: "Calculating…",
    emptySuffix: "empty",
    expression: "Expression",
    expressionPlaceholder: "e.g. (10 - 2 * 3) / 2",
    evaluationDesktopOnly: "Evaluation is only available in the desktop app",
  },

  plot: {
    name: "Chart",
    expression: "Function",
    expressionPlaceholder: "e.g. sin(x)",
    from: "From",
    to: "To",
    errorPrefix: "Chart error:",
    kind: "Chart type",
    kindFunction: "Function",
    kindDataset: "Data",
    kindBars: "Bars",
    kindLinked: "Linked dataset",
    sourceDataset: "Dataset",
    sourceX: "X column",
    sourceY: "Y column",
    chooseDataset: "Select dataset",
    chooseX: "Select X column",
    chooseY: "Select Y column",
    sourceUnavailable: "Source unavailable",
    linkedErrors: {
      missingDataset: "Linked dataset not found.",
      duplicateDataset: "Duplicate dataset identity.",
      invalidDataset: "Inconsistent dataset.",
      invalidAxes: "Select two distinct numerical columns.",
      missingCoordinate: "Missing coordinate.",
      invalidResult: "Inconsistent scientific result.",
      emptyData: "No data rows.",
      engineUnavailable: "Scientific engine unavailable.",
    },
    points: "Points",
    pointsPlaceholder: "x, y per line",
    bars: "Bars",
    barsPlaceholder: "label, value per line",
    connectPoints: "Connect points",
    title: "Title",
    titlePlaceholder: "Chart title",
    xLabel: "X axis label",
    xLabelPlaceholder: "X axis label",
    yLabel: "Y axis label",
    yLabelPlaceholder: "Y axis label",
    color: "Curve color",
  },

  diagram: {
    name: "Diagram",
    addRectangle: "Add rectangle",
    addLine: "Add line",
    connect: "Connect",
    delete: "Delete shape",
    noSelection: "Select a shape to edit its values",
    connectorSelected: "Connector between two shapes",
    x: "X",
    y: "Y",
    width: "Width",
    height: "Height",
    x1: "X1",
    y1: "Y1",
    x2: "X2",
    y2: "Y2",
  },

  circuit: {
    name: "Circuit",
    addResistor: "Add resistor",
    addSource: "Add source",
    addCapacitor: "Add capacitor",
    addInductor: "Add inductor",
    addAcSource: "Add AC source",
    addGround: "Add ground",
    addWire: "Wire",
    rotate: "Rotate",
    delete: "Delete component",
    wireSelected: "Wire between two terminals",
    x: "X",
    y: "Y",
    fieldName: "Name",
    fieldValue: "Value",
    // Only shown for the AC source (twelfth porción, ADR-0014 §Pendiente
    // "real resolution of capacitor/inductor/AC source") — frequency is
    // a second value of its own, never part of `fieldValue`.
    fieldFrequency: "Frequency",
    // Title for the global Inspector's section for the shape selected
    // inside a circuit (eleventh porción, ADR-0014 §Pendiente
    // "inspector integration") — same purpose as `m.inspector.kinds`,
    // but for `CircuitComponentKind` instead of
    // `SelectionContext["kind"]` (a circuit is a single atom node; its
    // shapes are not a ProseMirror selection).
    kinds: {
      resistor: "Resistor",
      source: "Source",
      capacitor: "Capacitor",
      inductor: "Inductor",
      acSource: "AC source",
      ground: "Ground",
      wire: "Wire",
    },
    // The ordinal index is used only without a custom name — two
    // components of the same kind with no name used to collide on the
    // same bare aria-label ("Resistor" on both).
    resistorLabel: (name: string, index: number) => (name ? `Resistor ${name}` : `Resistor ${index}`),
    sourceLabel: (name: string, index: number) => (name ? `Source ${name}` : `Source ${index}`),
    capacitorLabel: (name: string, index: number) => (name ? `Capacitor ${name}` : `Capacitor ${index}`),
    inductorLabel: (name: string, index: number) => (name ? `Inductor ${name}` : `Inductor ${index}`),
    acSourceLabel: (name: string, index: number) => (name ? `AC source ${name}` : `AC source ${index}`),
    // No name parameter (unlike the others): ground never has one of its
    // own (tenth porción, ADR-0014 §Diseño) — only the ordinal index tells
    // several of them apart.
    groundLabel: (index: number) => `Ground ${index}`,
    // Never starts with "Wire": would collide (substring match, not just
    // exact) with the "Wire" mode-toggle button's accessible name when
    // looked up by role. Includes each endpoint's terminal — without it,
    // the two wires of a closed loop between the same two components
    // shared the same aria-label.
    wireAriaLabel: (from: string, fromTerminal: string, to: string, toTerminal: string) =>
      `Connection from ${from} (${fromTerminal}) to ${to} (${toTerminal})`,
    terminalLabel: (component: string, terminal: string) => `Terminal ${terminal} of ${component}`,
  },

  chapter: {
    caption: "Chapter",
    titleFieldLabel: "Chapter title",
    titlePlaceholder: "Chapter title",
  },
  document: {
    pageBreak: "Page break",
    newPage: (format: string) => (format ? `New page · ${format}` : "New page"),
    label: (title: string) => `Document: ${title}`,
  },

  findReplace: {
    searchPlaceholder: "Find",
    replacePlaceholder: "Replace with",
    matchCase: "Match case",
    previous: "Previous match",
    next: "Next match",
    replace: "Replace",
    replaceAll: "Replace all",
    noResults: "No results",
    resultCount: (current: number, total: number) => `${current} of ${total}`,
    close: "Close",
  },

  page: {
    sizes: { a4: "A4", letter: "Letter" },
    margins: { narrow: "Narrow (12.7 mm)", normal: "Normal (25.4 mm)", wide: "Wide (38.1 mm)" },
    orientations: { portrait: "Portrait", landscape: "Landscape" },
    inherit: (value: string) => `Same as document (${value})`,
    marginsShort: (mm: number) => `margins ${mm} mm`,
    pageNumberPositions: {
      "top-right": "Top, right",
      "bottom-center": "Bottom, centred",
      "bottom-right": "Bottom, right",
      "bottom-center-of": "Bottom, centred: “Page X of N”",
    },
    pageOfPages: "Page {page} of {pages}",
    pageField: "{page}",
  },

  status: {
    bar: "Status bar",
    noActive: "No active document",
    unsavedSuffix: " — unsaved changes",
    pageOf: (x: number, n: number) => `Page ${x} of ${n}`,
    words: (n: number, formatted: string) => `${formatted} ${n === 1 ? "word" : "words"}`,
    pageFormat: (size: string, mm: number) => `${size} · margins ${mm} mm`,
    openDocuments: (n: number) => `${n} ${n === 1 ? "open document" : "open documents"}`,
  },

  zoom: {
    group: "Zoom",
    zoomOut: "Zoom out (Ctrl+Minus)",
    zoomIn: "Zoom in (Ctrl+Plus)",
    percent: "Zoom percentage",
    fitWidth: "Fit to width",
  },

  tabs: {
    openDocuments: "Open documents",
    unsavedTitle: (title: string) => `${title} (unsaved)`,
    close: (title: string) => `Close ${title}`,
    none: "No open documents",
    all: (n: number) => `All documents (${n})`,
    allTitle: "All documents",
  },

  nav: {
    region: "Document navigation",
    title: "Navigation",
    chapters: "Chapters",
    untitledChapter: "(untitled chapter)",
    chaptersEmpty: "No chapters yet. 'New chapter' (Insert) starts the first one.",
    outline: "Outline",
    emptyHeading: "(empty heading)",
    outlineEmpty: "No headings yet. Headings (Heading 1–3) appear here as an outline.",
    openDocuments: "Open documents",
    noDocuments: 'No open documents. Use "New document" to start.',
    recents: "Recent",
    clearRecents: "Clear recent list",
    resizeNav: "Navigation pane width",
    resizeInspector: "Inspector width",
  },

  inspector: {
    region: "Document properties",
    title: "Properties",
    selection: (kind: string) => `Selection: ${kind}`,
    kinds: {
      portableImage: "Image",
      table: "Table",
      mathInline: "Inline equation",
      mathBlock: "Display equation",
      calculation: "Calculation",
      heading: "Heading",
      listItem: "List item",
      blockquote: "Quote",
      paragraph: "Paragraph",
    },
    rows: "Rows",
    columns: "Columns",
    activeCell: "Active cell",
    cellAt: (row: number, col: number) => `Row ${row}, column ${col}`,
    notation: "Notation",
    source: "Source",
    expression: "Expression",
    units: "Units",
    noUnits: "No units",
    dimension: "Dimension (SI)",
    defines: "Defines",
    uses: "Uses",
    usedBy: "Used by",
    value: "Value",
    nothing: "Nothing",
    calcHint:
      "Type 'name := expression' to define a variable (R := 4.7 kΩ); any calculation in the document can use it. Units go after the number: 2.5 mA, 9.81 m/s^2.",
    visibility: "Visibility",
    private: "Private",
    privateHint: "Visible only from its own page.",
    public: "Public",
    publicHint: "Visible from its whole chapter, pages included.",
    global: "Global",
    globalHint: "Visible from any chapter.",
    thisChapter: "Current chapter",
    chapterTitle: "Title",
    noChapterTitle: "(untitled)",
    level: "Level",
    headingLevel: "Heading level",
    listType: "Type",
    numbered: "Numbered",
    bulleted: "Bulleted",
    style: "Style",
    quote: "Quote",
    normalText: "Normal text",
    document: "Document",
    docTitle: "Title",
    state: "Status",
    words: "Words",
    location: "Location",
    identifier: "Identifier",
    page: "Page",
    pageSize: "Page size",
    margins: "Margins",
    orientation: "Orientation",
    thisPage: "This page",
    thisPageNote:
      "Starts on a new sheet. Anything not set here comes from the document; the ribbon changes the document.",
    width: "Width",
    height: "Height",
    textWidth: "Text width",
    headerFooter: "Header & footer",
    header: "Header",
    footer: "Footer",
    left: "Left",
    center: "Centre",
    right: "Right",
    cellName: (band: string, slot: string) => `${band}, ${slot.toLowerCase()}`,
    differentFirstPage: "Different first page (no header or footer)",
    fieldNames: { page: "{page}", pages: "{pages}", title: "{title}" },
    fieldsHintBefore: "Fields:",
    fieldsHintAfter: "are replaced on each sheet.",
    and: "and",
    noActive: "No active document.",
  },

  backstage: {
    file: "File",
    home: "Home",
    sections: "Sections",
    back: "Back to document",
    nav: {
      home: "Home",
      new: "New",
      open: "Open",
      recent: "Recent",
      info: "Info",
      save: "Save",
      saveAs: "Save as",
      print: "Print",
      exportPdf: "Export to PDF",
      close: "Close",
      recovery: "Recovery",
      project: "Project",
      settings: "Settings",
      about: "About",
    },
    noDocument: "No document is open.",
    seeAll: "See all",
    templatesNote:
      "Templates create the section structure; none claims to meet a publication format. " +
      "Templates such as an IEEE article or a thesis will be enabled when validated " +
      "publication profiles exist.",
    browse: "Browse…",
    recentNote:
      "Pinned documents come first. Removing a document from the list does not delete the file.",
    info: {
      title: "Title",
      location: "Location",
      state: "Status",
      words: "Words",
      page: "Page",
      pageFormat: (size: string, mm: number) => `${size} · margins ${mm} mm`,
      origin: "Origin",
      recovered: "Recovered from a draft; save it to keep it as a file.",
    },
    recoveryNote: (s: number) =>
      `Documents that were never saved by hand are backed up every ${s} s in a private ` +
      "folder of the app and reopened at startup. The draft is kept until you save the " +
      "document or close it choosing not to save.",
    recoveryDesktopOnly: "Recovery only works in the desktop app.",
    noRecovered: "No documents were recovered in this session.",
    goToDocument: "Go to document",
    saveAsEllipsis: "Save as…",
    theme: "App theme",
    themeLight: "Light (Paper & Ink)",
    themeDark: "Dark (Graphite & Ink)",
    themeNote:
      "The document page is shown white in both themes; the theme does not change the document.",
    language: "Interface language",
    languageNote:
      "Changes the app's text, not the content of your documents. New templates are created in this language.",
    newDocuments: "New documents",
    newDocumentsDemo: "With the demo document",
    newDocumentsBlank: "Blank",
    newDocumentsNote:
      "Applies to New document (Ctrl+N). Blank document, in File › New, always starts empty.",
    recents: "Recent documents",
    clearRecents: "Clear recent list",
    recentsCount: (n: number) => `${n} in the list. No file is deleted.`,
    saving: "Saving",
    savingNote: (s: number) =>
      `Autosave every ${s} s: documents with a file are saved to their file; the others, ` +
      "as a recovery draft. Everything stays on this computer.",
    aboutTagline: "Scientific engineering notebook",
    version: "Version",
    devVersion: "Development (browser)",
    data: "Data",
    dataText: "Local: no account, no required cloud, no telemetry.",
    fonts: "Typefaces",
    fontsText: "IBM Plex Sans and Plex Mono, STIX Two Text (SIL Open Font License 1.1)",
    icons: "Icons",
    iconsText: "Phosphor Icons (MIT)",
    components: "Components",
    componentsText: "Tauri, Svelte, Tiptap/ProseMirror, MathLive (MIT/Apache 2.0 licences)",
    project: {
      newProject: "New project…",
      openProject: "Open project…",
      intro:
        "A project is a folder with several notebooks. Today it only organizes notebooks " +
        "(ADR-0008); models, data, simulations and references arrive later.",
      folder: "Folder",
      notebooks: "Notebooks",
      newNotebook: "New notebook",
      noNotebooks: "This project has no notebooks yet.",
      closeProject: "Close project",
      untitledNotebook: (n: number) => `Notebook ${n}`,
    },
  },

  recent: {
    empty: "No recent documents yet.",
    notFoundPath: (path: string) => `${path} was not found`,
    notFound: "Not found",
    pin: (title: string) => `Pin "${title}"`,
    unpin: (title: string) => `Unpin "${title}"`,
    remove: (title: string) => `Remove "${title}" from recent`,
  },

  closeDialog: {
    title: "Save changes?",
    text: (title: string) =>
      `“${title}” has unsaved changes. If you don't save them, they will be lost.`,
    desktopOnly: "Saving is only available in the desktop app.",
  },

  palette: {
    close: "Close command palette",
    title: "Command palette",
    placeholder: "Type a command…",
    empty: "No results",
  },

  demo: {
    title: "Demo document",
    intro:
      "This document shows what Scientific Ink can do today: it is ordinary content you can edit or delete. To start blank: File › New › Blank document, or Settings › New documents.",
    text: "Text and formatting",
    bold: "bold",
    italic: "italic",
    underline: "underline",
    strike: "strikethrough",
    boldItalic: "bold italic",
    and: "and",
    lists: "Lists",
    nested: "Item with a nested list:",
    step1: "Prepare the specimen and measure its cross-section.",
    step2: "Apply the load in steps and record the strain.",
    step3: "Compute the stress and compare it with the yield strength.",
    quote: "Quote",
    equations: "Equations",
    inlineIntro: "Inline with the text:",
    blockIntro:
      "Display: fractions, powers, roots, integrals, sums, derivatives, limits, matrices, cases and Greek letters.",
    calculations: "Calculations",
    calculationsIntro:
      "Variables with ':=' and units, evaluated by the Rust core. Change R or I and watch V and P recalculate (order does not matter):",
    unitsIntro:
      "With SI units: they convert on their own and the result comes out in a readable unit (N, J, m/s):",
    functionsIntro: "Powers, scientific notation, functions and constants:",
    calculationError: "And three with errors, to see the diagnostics:",
    tables: "Tables",
    tableIntro: "Results of a tensile test:",
    colSample: "Specimen",
    colLoad: "Load (kN)",
    colStrain: "Strain",
    colStress: "Stress (MPa)",
    longText: "Long text and pagination",
    section: (n: number) => `Section ${n}`,
    chapters: "Chapters and scopes",
    chaptersIntro:
      "'New chapter' (Insert) starts a page and is its own scope: a variable you define inside it is public to that chapter, even if you repeat it in another. This one is shared across chapters — it's marked Global in the inspector:",
    chapterA: "Trial A",
    chapterB: "Trial B",
    landscape: "Landscape page",
    landscapeIntro:
      "This page has its own format (Inspector › This page): A4 landscape for a wide table.",
  },

  userTemplates: {
    library: "My templates",
    save: "Save as template",
    name: "Template name",
    saveHint:
      "Save the current formatting. Including content also copies text, data and images. Review the content before reusing it.",
    includeContent: "Include content and structure",
    storageError: "Could not access local templates. Check storage.",
    retry: "Retry",
    delete: "Delete",
    deleteName: (name: string) => `Delete template ${name}`,
    confirmDelete: "Confirm deletion",
  },

  templates: {
    blank: {
      name: "Blank document",
      description: "Empty page with the default format (A4, normal margins).",
    },
    notebook: {
      name: "Engineering notebook",
      description: "Objective, data and assumptions, calculations, results and conclusions.",
      content:
        "<h1>Calculation title</h1>" +
        "<p><em>Project · Author · Date</em></p>" +
        "<h2>1. Objective</h2>" +
        "<p><em>What is to be determined, and with which acceptance criterion.</em></p>" +
        "<h2>2. Data and assumptions</h2>" +
        "<ul><li><p>Data or assumption, with its source.</p></li></ul>" +
        "<h2>3. Calculations</h2>" +
        "<p><em>Equations and calculation blocks (Insert → Equation / Calculation).</em></p>" +
        "<h2>4. Results</h2>" +
        "<h2>5. Conclusions</h2>",
    },
    lab: {
      name: "Lab report",
      description: "Objective, background, materials, procedure, results and analysis.",
      content:
        "<h1>Experiment title</h1>" +
        "<p><em>Course · Team · Date</em></p>" +
        "<h2>1. Objective</h2>" +
        "<h2>2. Background</h2>" +
        "<h2>3. Materials and equipment</h2>" +
        "<table><tbody>" +
        "<tr><th><p>Item</p></th><th><p>Specification</p></th><th><p>Quantity</p></th></tr>" +
        "<tr><td><p></p></td><td><p></p></td><td><p></p></td></tr>" +
        "</tbody></table>" +
        "<h2>4. Procedure</h2>" +
        "<ol><li><p>First step.</p></li></ol>" +
        "<h2>5. Results</h2>" +
        "<h2>6. Analysis</h2>" +
        "<h2>7. Conclusions</h2>",
    },
    report: {
      name: "Technical report",
      description: "Executive summary, scope, development, results and recommendations.",
      content:
        "<h1>Report title</h1>" +
        "<p><em>Organisation · Author · Version · Date</em></p>" +
        "<h2>Executive summary</h2>" +
        "<h2>1. Introduction</h2>" +
        "<h2>2. Scope</h2>" +
        "<h2>3. Development</h2>" +
        "<h2>4. Results</h2>" +
        "<h2>5. Recommendations</h2>" +
        "<h2>References</h2>",
    },
    ieee: {
      name: "IEEE article",
      description: "Conference or journal article.",
      requires:
        "Two columns, equation and figure numbering, IEEE bibliography and validation against the official template (publication profiles).",
    },
    thesis: {
      name: "University thesis",
      description: "Thesis with cover page, indexes and chapters.",
      requires: "Real pagination (M05), automatic indexes, cover page and institutional rules.",
    },
  },
};
