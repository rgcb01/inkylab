/**
 * Textos de la interfaz en español: la FUENTE de todas las claves
 * (ADR-0009). `en.ts` debe tener exactamente las mismas claves y firmas:
 * si falta una, el proyecto no compila. Lo que es contenido del documento
 * del usuario no va aquí (salvo el contenido inicial de las plantillas).
 */
export const es = {
  meta: { language: "Español", htmlLang: "es", intl: "es" },

  dataset: {
    prepareRepair: "Preparar reparación",
    applyRepair: "Aplicar reparación",
    repairSummary: (added: number, removed: number, marks: number) =>
      `Columnas nuevas: ${added}. Eliminadas: ${removed}. Marcas a recuperar: ${marks}.`,
    repairRemoved: "Las gráficas que usen estas columnas perderán su referencia:",
    repairFailed: "No se pudo reparar el dataset de forma segura.",
    editConfiguration: "Editar configuración",
    applyConfiguration: "Aplicar configuración",
    cancelEdit: "Cancelar edición",
    editHint: "Los cambios de unidad y tipo reinterpretan los datos sin modificar su texto.",
    title: "Dataset científico",
    attach: "Guardar configuración del dataset",
    storedHint: "Configuración guardada en el documento. Los datos se editan en la tabla.",
    invalidStored: "Dataset inconsistente. No se puede validar hasta reparar sus identidades.",
    attachFailed: "No se pudo guardar la configuración del dataset.",
    previewHint: "Vista previa temporal. Editar la tabla reinicia la configuración.",
    firstRowHeader: "Primera fila como encabezado",
    column: (index: number) => `Columna ${index}`,
    columnLabel: "Nombre de columna",
    type: "Tipo",
    text: "Texto",
    number: "Número",
    unit: "Unidad (p. ej. mA)",
    decimal: "Separador decimal",
    dot: "Punto",
    comma: "Coma",
    validate: "Validar datos",
    validating: "Validando…",
    unavailable: "No se pudo validar con el motor científico.",
    valid: (rows: number) => `${rows} filas válidas · vista previa SI (hasta 5 filas)`,
    location: (row: number | null, column: number | null) =>
      [row === null ? "" : `Fila ${row}`, column === null ? "" : `columna ${column}`]
        .filter(Boolean)
        .join(", "),
    unsupported:
      "Solo se admiten celdas de texto simples, sin combinaciones ni bloques científicos.",
    tooLarge: "La vista previa admite hasta 50 columnas, 1000 celdas y 100 000 caracteres.",
    errors: {
      emptyColumns: "Sin columnas.",
      invalidColumnId: "Identificador inválido.",
      duplicateColumnId: "Identificador duplicado.",
      unknownUnit: "Unidad desconocida.",
      wrongWidth: "Número incorrecto de celdas.",
      invalidNumber: "Número inválido.",
      outOfRange: "Valor fuera de rango.",
    },
  },

  common: {
    close: "Cerrar",
    cancel: "Cancelar",
    save: "Guardar",
    dontSave: "No guardar",
    expand: "Expandir",
    collapse: "Contraer",
    moreOptions: "Más opciones",
    dismissNotice: "Descartar aviso",
    noDocument: "No hay documento abierto",
    noDocumentAny: "No hay ningún documento abierto",
    desktopOnly: "Solo disponible en la aplicación de escritorio",
    desktopOnlySentence: "Solo disponible en la aplicación de escritorio.",
    unsavedChanges: "Cambios sin guardar",
    noChanges: "Sin cambios",
    notOnDisk: "Sin guardar en disco",
    untitled: (n: number) => `Sin título ${n}`,
    pdfFilter: "Documento PDF",
    /** Nombres de teclas para mostrar atajos ("Ctrl+Más"). */
    keyNames: { Más: "Más", Menos: "Menos" },
  },

  app: {
    closeBlocked:
      "No se cerró la aplicación porque algunos cambios no se pudieron guardar (ver avisos). " +
      "Vuelve a cerrar para salir de todos modos.",
  },

  /** Nombres de los comandos del registro (cinta, paleta, menús, atajos). */
  documentStyles: {
    customize: "Personalizar estilos",
    role: "Estilo",
    inherit: "Heredar del perfil",
    reset: "Restablecer estilo",
    hint: "Los cambios afectan a todos los bloques de este estilo. El formato directo tiene prioridad.",
    roles: { p: "Texto normal", h1: "Título 1", h2: "Título 2", h3: "Título 3" },
    fields: {
      family: "Fuente",
      size: "Tamaño",
      weight: "Peso",
      color: "Color",
      align: "Alineación",
      leading: "Interlineado",
      before: "Espacio anterior",
      after: "Espacio posterior",
    },
    values: {
      serif: "STIX Two Text",
      sans: "IBM Plex Sans",
      mono: "IBM Plex Mono",
      "400": "Normal",
      "600": "Seminegrita",
      "700": "Negrita",
      text: "Texto",
      accent: "Acento",
      secondary: "Secundario",
      left: "Izquierda",
      center: "Centro",
      right: "Derecha",
      justify: "Justificar",
    },
    profile: "Perfil de estilo",
    classic: "Clásico",
    editorial: "Editorial",
    technical: "Técnico",
  },

  link: {
    title: "Hipervínculo",
    address: "Dirección",
    text: "Texto visible",
    visit: "Abrir enlace",
    remove: "Quitar enlace",
    hint: "Solo HTTP, HTTPS y correo. El enlace se abre únicamente al elegir Abrir enlace.",
    changed: "No se modificó el enlace: cambió el documento o la selección no es válida.",
    selectionHint: "Selecciona texto dentro de un párrafo o coloca el cursor en él.",
  },

  image: {
    resizeHandle: (corner: string) =>
      `Redimensionar imagen: ${corner}. Flechas para ajustar ancho.`,
    corners: {
      nw: "superior izquierda",
      ne: "superior derecha",
      sw: "inferior izquierda",
      se: "inferior derecha",
    },
    alt: "Texto alternativo",
    caption: "Pie de figura",
    group: "Imágenes",
    insert: "Insertar imagen local",
    width: "Ancho de imagen",
    widthOption: (value: string) => `Ancho: ${value} %`,
    invalid: "No se pudo abrir la imagen. Usa PNG, JPEG o WebP de hasta 5 MB y 16 megapíxeles.",
  },

  clipboard: {
    invalidTableRange:
      "No se pegó el rango: debe ser rectangular, caber en la tabla y no reemplazar cálculos ni celdas combinadas.",
    pastePlain: "Pegar solo texto",
    changedSelection: "No se pegó: cambió el documento o la selección durante la lectura.",
  },

  paragraphFormat: {
    group: "Formato de párrafo",
    inkAlign: "Alineación",
    inkLineHeight: "Interlineado",
    inkIndent: "Sangría izquierda",
    inkFirstLine: "Sangría de primera línea",
    option: (name: string, value: string) => `${name}: ${value}`,
    alignments: { left: "Izquierda", center: "Centro", right: "Derecha", justify: "Justificar" },
  },

  typography: {
    group: "Tipografía",
    family: "Familia tipográfica",
    size: "Tamaño de fuente",
    color: "Color de texto",
    highlight: "Resaltado de texto",
    default: "Predeterminado",
    superscript: "Superíndice de texto",
    subscript: "Subíndice de texto",
    familyOption: (value: string) => `Fuente: ${value}`,
    sizeOption: (value: string) => `Tamaño: ${value}`,
    colorOption: (value: string) => `Color: ${value}`,
    highlightOption: (value: string) => `Resaltado: ${value}`,
    colors: {
      black: "Negro",
      blue: "Azul",
      red: "Rojo",
      green: "Verde",
      yellow: "Amarillo",
      default: "Predeterminado",
    },
  },

  cmd: {
    newDocument: "Nuevo documento",
    newFromTemplate: (name: string) => `Nuevo: ${name}`,
    fileView: "Archivo",
    closeDocument: "Cerrar documento",
    save: "Guardar",
    saveAs: "Guardar como",
    open: "Abrir",
    navPane: "Panel de navegación",
    inspector: "Inspector de propiedades",
    zoomIn: "Acercar",
    zoomOut: "Alejar",
    zoomReset: "100 %",
    fitWidth: "Ajustar al ancho",
    toggleTheme: "Alternar tema claro/oscuro",
    bold: "Negrita",
    italic: "Cursiva",
    underline: "Subrayado",
    strike: "Tachado",
    clearFormatting: "Borrar formato",
    undo: "Deshacer",
    redo: "Rehacer",
    copy: "Copiar",
    cut: "Cortar",
    paste: "Pegar",
    selectAll: "Seleccionar todo",
    find: "Buscar",
    findReplace: "Buscar y reemplazar",
    paragraph: "Párrafo",
    heading1: "Título 1",
    heading2: "Título 2",
    heading3: "Título 3",
    bulletList: "Lista con viñetas",
    orderedList: "Lista numerada",
    blockquote: "Cita",
    equation: "Ecuación",
    equationBlock: "Ecuación en bloque",
    table: "Tabla",
    calculation: "Cálculo",
    plot: "Gráfica",
    diagram: "Diagrama",
    circuit: "Circuito",
    freeBody: "Cuerpo libre",
    pageBreak: "Salto de página",
    horizontalRule: "Línea horizontal",
    mergeCells: "Combinar celdas",
    splitCell: "Dividir celda",
    addRowBefore: "Insertar fila arriba",
    addRowAfter: "Insertar fila debajo",
    addColumnBefore: "Insertar columna a la izquierda",
    addColumnAfter: "Insertar columna a la derecha",
    deleteRow: "Eliminar fila",
    deleteColumn: "Eliminar columna",
    deleteTable: "Eliminar tabla",
    print: "Imprimir",
    exportPdf: "Exportar a PDF",
    header: "Encabezado",
    footer: "Pie de página",
    pageNumber: (position: string) => `Número de página: ${position}`,
    removePageNumbers: "Quitar números de página",
    pageSize: (label: string, w: number, h: number) => `${label} (${w} × ${h} mm)`,
    margins: (label: string) => `Márgenes: ${label}`,
    orientation: (label: string) => `Orientación: ${label}`,
    newPage: "Página nueva",
    newChapter: "Capítulo nuevo",
    symbol: (glyph: string, name: string) => `${glyph} (${name})`,
    displayInline: "En línea",
    displayBlock: "En bloque",
    ribbonClassic: "Cinta clásica",
    ribbonSimplified: "Cinta simplificada",
    ribbonCollapsed: "Cinta contraída",
    ribbonToggle: "Contraer o expandir la cinta",
  },

  desc: {
    print: "Diálogo de impresión del sistema; también permite guardar como PDF.",
    exportPdf: "PDF vectorial con las hojas del documento, a su tamaño de papel.",
    header: "Texto en el margen superior de cada hoja (se edita en el inspector).",
    footer: "Texto en el margen inferior de cada hoja (se edita en el inspector).",
    strike: "Traza una línea sobre el texto seleccionado.",
    clearFormatting: "Quita negrita, cursiva y demás marcas, y vuelve el bloque a párrafo normal.",
    selectAll: "Selecciona todo el documento (Ctrl+A en la página).",
    find: "Busca texto en el documento sin bloquear la edición.",
    findReplace: "Busca y reemplaza texto en el documento.",
    copy: "Copia la selección actual al portapapeles (Ctrl+C en la página).",
    cut: "Corta la selección actual al portapapeles (Ctrl+X en la página).",
    paste: "Pega con formato compatible si está disponible; si no, pega texto plano.",
    horizontalRule: "Separador horizontal entre bloques.",
    newPage:
      "Empieza una página en hoja nueva que puede tener su propio tamaño, márgenes y orientación (Inspector › Esta página).",
    newChapter:
      "Empieza un capítulo en hoja nueva. Las variables que defines dentro son públicas a su capítulo (visibles en todo él), salvo que las marques Privadas (solo su página) o Global.",
    mathInsert: "Se inserta en la ecuación en edición, o en una ecuación nueva.",
    displayInline: "La ecuación va dentro del párrafo, con el texto.",
    displayBlock: "La ecuación va sola en su propia línea, centrada.",
    ribbonClassic: "Comandos grandes con su nombre y rótulos de grupo.",
    ribbonSimplified: "Una sola fila de comandos compactos.",
    ribbonCollapsed: "Solo las pestañas; al pulsar una se muestra encima.",
  },

  /** Motivos por los que un comando está deshabilitado. */
  reason: {
    zoomMax: (n: number) => `Zoom máximo (${n} %)`,
    zoomMin: (n: number) => `Zoom mínimo (${n} %)`,
    pageBreakPlace: "Solo entre párrafos: no dentro de listas, tablas ni citas",
    notInTable: "El cursor no está en una tabla",
    notInCircuit: "Seleccioná primero un bloque de circuito",
    notInFreeBody: "Seleccioná primero un bloque de cuerpo libre",
    nothingSelectedInFreeBody: "Seleccioná primero una carga o un apoyo",
    notInDiagram: "Seleccioná primero un bloque de diagrama",
    notWithSelection: "No se puede con la selección actual",
    notHere: "No se puede en esta posición",
    noPageNumbers: "El documento no tiene números de página",
    notInEquation: "El cursor no está en una ecuación",
    noTextSelected: "Seleccioná texto primero",
  },

  notice: {
    unreadableDrafts: (n: number, folder: string) =>
      (n === 1
        ? "Un borrador de recuperación no se pudo leer al arrancar. No se borró: se apartó en "
        : `${n} borradores de recuperación no se pudieron leer al arrancar. No se borraron: se apartaron en `) +
      `${folder}.`,
    unreadableDraftsStuck: (n: number) =>
      n === 1
        ? "Un borrador de recuperación no se pudo leer ni apartar; se deja donde está y se reintentará al próximo arranque."
        : `${n} borradores de recuperación no se pudieron leer ni apartar; se dejan donde están y se reintentará al próximo arranque.`,
    exportDialogFailed: (e: string) => `No se pudo abrir el diálogo de exportación: ${e}`,
    pdfExported: (path: string) => `PDF exportado: ${path}`,
    pdfFailed: (title: string, e: string) => `No se pudo exportar «${title}» a PDF: ${e}`,
    saveFailed: (title: string, path: string, e: string) =>
      `No se pudo guardar «${title}» en ${path}: ${e}`,
    saveDialogFailed: (e: string) => `No se pudo abrir el diálogo de guardado: ${e}`,
    openFailed: (path: string, e: string) => `No se pudo abrir ${path}: ${e}`,
    notFound: (path: string) =>
      `No se encontró ${path}. Puede que se haya movido o que la unidad no esté conectada; ` +
      `puedes quitarlo de Recientes (el archivo no se borra).`,
    openDialogFailed: (e: string) => `No se pudo abrir el diálogo de apertura: ${e}`,
    recoveryDeleteFailed: (title: string, e: string) =>
      `No se pudo borrar la copia de recuperación de «${title}»: ${e}`,
    recoveryWriteFailed: (title: string, e: string) =>
      `No se pudo escribir la copia de recuperación de «${title}»: ${e}`,
    newerSchema: (name: string) =>
      `${name} se creó con una versión más nueva de Scientific Ink. ` +
      "Se abrió, pero si lo guardas con esta versión podrían perderse datos que esta no conoce.",
    projectCreateFailed: (folder: string, e: string) =>
      `No se pudo crear el proyecto en ${folder}: ${e}`,
    projectOpenFailed: (folder: string, e: string) =>
      `No se pudo abrir el proyecto en ${folder}: ${e}`,
    projectManifestMissing: (folder: string) =>
      `${folder} no tiene un manifiesto de proyecto (manifest.json): no es una carpeta de proyecto, o está vacía.`,
    projectFolderDialogFailed: (e: string) =>
      `No se pudo abrir el diálogo para elegir la carpeta: ${e}`,
  },

  ribbon: {
    region: "Cinta de opciones",
    galleryMore: (label: string) => `Más: ${label}`,
    displayOptions: "Opciones de presentación de la cinta",
    displayOptionsTitle: "Opciones de presentación de la cinta (Ctrl+F1 contrae o expande)",
    quickAccessBar: "Barra de acceso rápido",
    quickAccess: (label: string, shortcut?: string) =>
      `${label} (acceso rápido)${shortcut ? ` — ${shortcut}` : ""}`,
    /** Teclas de acceso de las pestañas (Alt + letra). */
    keytips: {
      file: "A",
      home: "I",
      insert: "N",
      layout: "D",
      math: "M",
      view: "V",
      table: "T",
      equation: "E",
      circuit: "C",
      diagram: "G",
      freeBody: "B",
    },
    tabs: {
      home: "Inicio",
      insert: "Insertar",
      layout: "Disposición",
      math: "Matemáticas",
      view: "Vista",
      table: "Tabla",
      equation: "Ecuación",
    },
    contexts: {
      table: "Herramientas de tabla",
      equation: "Herramientas de ecuación",
      circuit: "Herramientas de circuito",
      diagram: "Herramientas de diagrama",
      freeBody: "Herramientas de cuerpo libre",
    },
    groups: {
      clipboard: "Portapapeles",
      insert: "Insertar",
      undo: "Deshacer",
      font: "Fuente",
      paragraph: "Párrafo",
      styles: "Estilos",
      editing: "Edición",
      pages: "Páginas",
      tables: "Tablas",
      text: "Texto",
      science: "Contenido científico",
      headerFooter: "Encabezado y pie",
      pageSetup: "Configurar página",
      breaks: "Saltos",
      equation: "Ecuación",
      structures: "Estructuras",
      calculus: "Cálculo infinitesimal",
      algebra: "Álgebra lineal",
      symbols: "Símbolos",
      compute: "Cómputo",
      panels: "Paneles",
      zoom: "Zoom",
      appearance: "Apariencia",
      rowsColumns: "Filas y columnas",
      merge: "Combinar",
      delete: "Eliminar",
      display: "Presentación",
    },
    menus: {
      pageNumber: "Número de página",
      size: "Tamaño",
      margins: "Márgenes",
      orientation: "Orientación",
      delete: "Eliminar",
      greek: "Letras griegas",
      operators: "Operadores",
    },
  },

  math: {
    structures: {
      frac: "Fracción",
      sup: "Superíndice",
      sub: "Subíndice",
      sqrt: "Raíz cuadrada",
      root: "Raíz n-ésima",
      paren: "Paréntesis",
      abs: "Valor absoluto",
      cases: "Casos",
      deriv: "Derivada",
      partial: "Derivada parcial",
      int: "Integral",
      defint: "Integral definida",
      iint: "Integral doble",
      oint: "Integral de contorno",
      lim: "Límite",
      sum: "Sumatoria",
      prod: "Productoria",
      vec: "Vector",
      matrix: "Matriz 2 × 2",
      det: "Determinante 2 × 2",
      colvec: "Vector columna",
    },
    symbols: {
      alpha: "alfa",
      beta: "beta",
      gamma: "gamma",
      delta: "delta",
      epsilon: "épsilon",
      theta: "theta",
      lambda: "lambda",
      mu: "mu",
      pi: "pi",
      rho: "rho",
      sigma: "sigma",
      tau: "tau",
      phi: "phi",
      omega: "omega",
      Gamma: "Gamma mayúscula",
      Delta: "Delta mayúscula",
      Sigma: "Sigma mayúscula",
      Omega: "Omega mayúscula",
      pm: "más/menos",
      times: "por",
      cdot: "producto punto",
      div: "división",
      le: "menor o igual",
      ge: "mayor o igual",
      ne: "distinto",
      approx: "aproximadamente",
      propto: "proporcional a",
      infty: "infinito",
      partial: "parcial",
      nabla: "nabla",
      to: "tiende a",
      in: "pertenece a",
    },
    equationName: "Ecuación",
    equationBlockName: "Ecuación en bloque",
    liveCalculation: "Cálculo vivo",
    liveCalculationHint: "Activa la evaluación; una igualdad define el nombre a la izquierda.",
    livePending: "Calculando…",
    emptySuffix: "vacía",
    expression: "Expresión",
    expressionPlaceholder: "p. ej. (10 - 2 * 3) / 2",
    evaluationDesktopOnly: "Evaluación solo disponible en la aplicación de escritorio",
  },

  plot: {
    name: "Gráfica",
    expression: "Función",
    expressionPlaceholder: "p. ej. sin(x)",
    from: "Desde",
    to: "Hasta",
    errorPrefix: "Error de la gráfica:",
    kind: "Tipo de gráfica",
    kindFunction: "Función",
    kindDataset: "Datos",
    kindBars: "Barras",
    kindLinked: "Dataset vinculado",
    sourceDataset: "Dataset",
    sourceX: "Columna X",
    sourceY: "Columna Y",
    chooseDataset: "Seleccionar dataset",
    chooseX: "Seleccionar columna X",
    chooseY: "Seleccionar columna Y",
    sourceUnavailable: "Fuente no disponible",
    linkedErrors: {
      missingDataset: "No se encontró el dataset vinculado.",
      duplicateDataset: "Identidad de dataset duplicada.",
      invalidDataset: "Dataset inconsistente.",
      invalidAxes: "Selecciona dos columnas numéricas distintas.",
      missingCoordinate: "Coordenada ausente.",
      invalidResult: "Resultado científico inconsistente.",
      emptyData: "No hay filas de datos.",
      engineUnavailable: "Motor científico no disponible.",
    },
    points: "Puntos",
    pointsPlaceholder: "x, y por línea",
    bars: "Barras",
    barsPlaceholder: "etiqueta, valor por línea",
    connectPoints: "Unir puntos",
    title: "Título",
    titlePlaceholder: "Título de la gráfica",
    xLabel: "Etiqueta del eje X",
    xLabelPlaceholder: "Etiqueta del eje X",
    yLabel: "Etiqueta del eje Y",
    yLabelPlaceholder: "Etiqueta del eje Y",
    color: "Color de la curva",
  },

  diagram: {
    name: "Diagrama",
    connect: "Conectar",
    delete: "Eliminar forma",
    noSelection:
      "Seleccioná una forma para editar sus valores. Doble clic en una forma para escribir en ella.",
    connectorSelected: "Conector entre dos formas",
    text: "Texto",
    kinds: { rect: "Rectángulo", line: "Línea", connector: "Conector" },
    palette: "Formas",
    statics: "Estática",
    libraries: { statics: "Estática", electrical: "Eléctrica" },
    symbols: {
      "statics.beam": "Viga",
      "statics.pin": "Apoyo articulado",
      "statics.roller": "Apoyo de rodillo",
      "statics.fixed": "Apoyo empotrado",
      "statics.ground": "Suelo",
      "statics.joint": "Nudo",
      "statics.force": "Flecha de fuerza",
      "statics.moment": "Par (momento)",
      "statics.distributed": "Carga distribuida",
      "statics.triangular": "Carga triangular",
      "statics.dimension": "Cota",
      "electrical.resistor": "Resistencia",
      "electrical.capacitor": "Capacitor",
      "electrical.inductor": "Inductor",
      "electrical.battery": "Batería",
      "electrical.voltageSource": "Fuente de voltaje",
      "electrical.currentSource": "Fuente de corriente",
      "electrical.acSource": "Fuente de CA",
      "electrical.ground": "Tierra",
      "electrical.switch": "Interruptor",
      "electrical.diode": "Diodo",
      "electrical.ammeter": "Amperímetro",
      "electrical.voltmeter": "Voltímetro",
      "electrical.opamp": "Amplificador operacional",
      "electrical.node": "Nodo (unión)",
      "electrical.wire": "Conductor",
    } as Record<string, string>,
    rotate: "Girar 90°",
    flip: "Voltear",
    label: "Etiqueta",
    labelHint: "F_1 subíndice · x^2 superíndice · \\theta griega · \\dot{Q} punto",
    arrowStart: "Flecha al inicio",
    arrowEnd: "Flecha al final",
    dashed: "Línea punteada",
    paletteHint: "Arrastrá una forma al lienzo, o hacé clic para agregarla",
    figures: {
      rect: "Rectángulo",
      rounded: "Rectángulo redondeado",
      ellipse: "Elipse",
      diamond: "Rombo (decisión)",
      parallelogram: "Paralelogramo (entrada/salida)",
      text: "Texto",
      line: "Línea",
    } as Record<string, string>,
    x: "X",
    y: "Y",
    width: "Ancho",
    height: "Alto",
    x1: "X1",
    y1: "Y1",
    x2: "X2",
    y2: "Y2",
  },

  circuit: {
    name: "Circuito",
    addResistor: "Agregar resistencia",
    addSource: "Agregar fuente",
    addCapacitor: "Agregar capacitor",
    addInductor: "Agregar inductor",
    addAcSource: "Agregar fuente AC",
    addGround: "Agregar tierra",
    addWire: "Cable",
    rotate: "Rotar",
    delete: "Eliminar componente",
    wireSelected: "Cable entre dos terminales",
    x: "X",
    y: "Y",
    fieldName: "Nombre",
    fieldValue: "Valor",
    // Solo se muestra para la fuente AC (décima-segunda porción, ADR-0014
    // §Pendiente "resolución real de capacitor/inductor/fuente AC") — la
    // frecuencia es un segundo valor propio, nunca parte de `fieldValue`.
    fieldFrequency: "Frecuencia",
    // Título de la sección del Inspector global para la forma
    // seleccionada dentro de un circuito (décima-primera porción,
    // ADR-0014 §Pendiente "integración con el inspector") — mismo
    // propósito que `m.inspector.kinds`, pero para `CircuitComponentKind`
    // en vez de `SelectionContext["kind"]` (un circuito es un solo nodo
    // átomo; sus formas no son selección de ProseMirror).
    kinds: {
      resistor: "Resistencia",
      source: "Fuente",
      capacitor: "Capacitor",
      inductor: "Inductor",
      acSource: "Fuente AC",
      ground: "Tierra",
      wire: "Cable",
    },
    // El índice ordinal (revisión final, cuarta porción: hallazgo
    // Importante de la revisión fresca) solo se usa sin nombre propio —
    // dos componentes del mismo tipo sin nombre colisionaban en el mismo
    // aria-label ("Resistencia" a secas en ambos).
    resistorLabel: (name: string, index: number) => (name ? `Resistencia ${name}` : `Resistencia ${index}`),
    sourceLabel: (name: string, index: number) => (name ? `Fuente ${name}` : `Fuente ${index}`),
    capacitorLabel: (name: string, index: number) => (name ? `Capacitor ${name}` : `Capacitor ${index}`),
    inductorLabel: (name: string, index: number) => (name ? `Inductor ${name}` : `Inductor ${index}`),
    acSourceLabel: (name: string, index: number) => (name ? `Fuente AC ${name}` : `Fuente AC ${index}`),
    // Sin parámetro de nombre (a diferencia de las demás): la tierra nunca
    // tiene uno propio (décima porción, ADR-0014 §Diseño) — solo distingue
    // entre varias por el índice ordinal.
    groundLabel: (index: number) => `Tierra ${index}`,
    // Nunca empieza con "Cable": colisionaría (coincidencia de
    // subcadena, no solo exacta) con el nombre accesible del botón
    // "Cable" (interruptor de modo) al buscarlo por rol — confirmado por
    // una regresión real de axe/Playwright en la cuarta porción. Incluye
    // la terminal de cada extremo (revisión final: hallazgo Importante de
    // la revisión fresca) — sin esto, los dos cables de un lazo cerrado
    // entre los mismos dos componentes compartían el mismo aria-label.
    wireAriaLabel: (from: string, fromTerminal: string, to: string, toTerminal: string) =>
      `Conexión de ${from} (${fromTerminal}) a ${to} (${toTerminal})`,
    terminalLabel: (component: string, terminal: string) => `Terminal ${terminal} de ${component}`,
  },

  freeBody: {
    name: "Cuerpo libre",
    tab: "Cuerpo libre",
    groupLoads: "Cargas",
    groupSupports: "Apoyos",
    groupEdit: "Edición",
    addForce: "Fuerza",
    addCouple: "Par",
    addDistributed: "Distribuida",
    addPin: "Articulación",
    addRoller: "Rodillo",
    addFixed: "Empotramiento",
    delete: "Eliminar elemento",
    body: "Barra",
    fieldName: "Nombre",
    fieldForce: "Magnitud",
    fieldMoment: "Momento",
    fieldPosition: "Posición",
    fieldAngle: "Ángulo (°)",
    fieldLength: "Largo",
    fieldStart: "Inicio",
    fieldEnd: "Fin",
    fieldStartIntensity: "Intensidad inicial",
    fieldEndIntensity: "Intensidad final",
    endIntensityPlaceholder: "Igual a la inicial",
    shearShort: "V",
    momentShort: "M",
    shearExtreme: (v: string) => `Vmáx = ${v}`,
    momentMax: (v: string) => `Mmáx = ${v}`,
    momentMin: (v: string) => `Mmín = ${v}`,
    kinds: {
      force: "Fuerza",
      couple: "Par",
      distributed: "Carga distribuida",
      pin: "Articulación",
      roller: "Rodillo",
      fixed: "Empotramiento",
    },
    itemLabel: (kind: string, name: string, index: number) =>
      name ? `${kind} ${name}` : `${kind} ${index}`,
    residual: (force: string, moment: string) => `Residuo: ΣF = ${force} · ΣM = ${moment}`,
  },

  chapter: {
    caption: "Capítulo",
    titleFieldLabel: "Título del capítulo",
    titlePlaceholder: "Título del capítulo",
  },
  document: {
    pageBreak: "Salto de página",
    /** Marca de una página nueva; `format`: lo que fija (vacío: como el documento). */
    newPage: (format: string) => (format ? `Página nueva · ${format}` : "Página nueva"),
    label: (title: string) => `Documento: ${title}`,
  },

  findReplace: {
    searchPlaceholder: "Buscar",
    replacePlaceholder: "Reemplazar por",
    matchCase: "Coincidir mayúsculas/minúsculas",
    previous: "Coincidencia anterior",
    next: "Coincidencia siguiente",
    replace: "Reemplazar",
    replaceAll: "Reemplazar todo",
    noResults: "Sin resultados",
    resultCount: (current: number, total: number) => `${current} de ${total}`,
    close: "Cerrar",
  },

  page: {
    sizes: { a4: "A4", letter: "Carta (Letter)" },
    margins: { narrow: "Estrecho (12.7 mm)", normal: "Normal (25.4 mm)", wide: "Ancho (38.1 mm)" },
    orientations: { portrait: "Vertical", landscape: "Horizontal" },
    /** Opción «heredar» de una página: usa el valor del documento. */
    inherit: (value: string) => `Como el documento (${value})`,
    marginsShort: (mm: number) => `márgenes ${mm} mm`,
    pageNumberPositions: {
      "top-right": "Arriba, a la derecha",
      "bottom-center": "Abajo, centrado",
      "bottom-right": "Abajo, a la derecha",
      "bottom-center-of": "Abajo, centrado: «Página X de N»",
    },
    /** Texto que se escribe en la celda con «Página X de N». */
    pageOfPages: "Página {página} de {páginas}",
    /** Campo del número de página en este idioma. */
    pageField: "{página}",
  },

  status: {
    bar: "Barra de estado",
    noActive: "Sin documento activo",
    unsavedSuffix: " — cambios sin guardar",
    pageOf: (x: number, n: number) => `Página ${x} de ${n}`,
    words: (n: number, formatted: string) => `${formatted} ${n === 1 ? "palabra" : "palabras"}`,
    pageFormat: (size: string, mm: number) => `${size} · márgenes ${mm} mm`,
    openDocuments: (n: number) => `${n} ${n === 1 ? "documento abierto" : "documentos abiertos"}`,
  },

  zoom: {
    group: "Zoom",
    zoomOut: "Alejar (Ctrl+Menos)",
    zoomIn: "Acercar (Ctrl+Más)",
    percent: "Porcentaje de zoom",
    fitWidth: "Ajustar al ancho",
  },

  tabs: {
    openDocuments: "Documentos abiertos",
    unsavedTitle: (title: string) => `${title} (sin guardar)`,
    close: (title: string) => `Cerrar ${title}`,
    none: "Sin documentos abiertos",
    all: (n: number) => `Todos los documentos (${n})`,
    allTitle: "Todos los documentos",
  },

  nav: {
    region: "Navegación de documentos",
    title: "Navegación",
    chapters: "Capítulos",
    untitledChapter: "(capítulo sin título)",
    chaptersEmpty: "Sin capítulos todavía. «Capítulo nuevo» (Insertar) empieza el primero.",
    outline: "Esquema",
    emptyHeading: "(título vacío)",
    outlineEmpty: "Sin títulos todavía. Los títulos (Título 1–3) aparecen aquí como esquema.",
    openDocuments: "Documentos abiertos",
    noDocuments: 'No hay documentos abiertos. Usa "Nuevo documento" para empezar.',
    recents: "Recientes",
    clearRecents: "Limpiar lista de recientes",
    resizeNav: "Ancho del panel de navegación",
    resizeInspector: "Ancho del inspector",
  },

  inspector: {
    region: "Propiedades del documento",
    title: "Propiedades",
    selection: (kind: string) => `Selección: ${kind}`,
    kinds: {
      portableImage: "Imagen",
      table: "Tabla",
      mathInline: "Ecuación en línea",
      mathBlock: "Ecuación en bloque",
      calculation: "Cálculo",
      heading: "Título",
      listItem: "Elemento de lista",
      blockquote: "Cita",
      paragraph: "Párrafo",
    },
    rows: "Filas",
    columns: "Columnas",
    activeCell: "Celda activa",
    cellAt: (row: number, col: number) => `Fila ${row}, columna ${col}`,
    notation: "Notación",
    source: "Fuente",
    expression: "Expresión",
    units: "Unidades",
    noUnits: "Sin unidades",
    dimension: "Dimensión (SI)",
    defines: "Define",
    uses: "Usa",
    usedBy: "Usada por",
    value: "Valor",
    nothing: "Nada",
    calcHint:
      "Escribe «nombre := expresión» para definir una variable (R := 4.7 kΩ); cualquier cálculo del documento puede usarla. Las unidades van tras el número: 2.5 mA, 9.81 m/s^2.",
    visibility: "Visibilidad",
    private: "Privada",
    privateHint: "Visible solo desde su propia página.",
    public: "Pública",
    publicHint: "Visible desde todo su capítulo, sus páginas incluidas.",
    global: "Global",
    globalHint: "Visible desde cualquier capítulo.",
    thisChapter: "Capítulo actual",
    chapterTitle: "Título",
    noChapterTitle: "(sin título)",
    level: "Nivel",
    headingLevel: "Nivel de título",
    listType: "Tipo",
    numbered: "Numerada",
    bulleted: "Con viñetas",
    style: "Estilo",
    quote: "Cita",
    normalText: "Texto normal",
    document: "Documento",
    docTitle: "Título",
    state: "Estado",
    words: "Palabras",
    location: "Ubicación",
    identifier: "Identificador",
    page: "Página",
    pageSize: "Tamaño de página",
    margins: "Márgenes",
    orientation: "Orientación",
    thisPage: "Esta página",
    thisPageNote:
      "Empieza en hoja nueva. Lo que no se fija aquí se toma del documento; la cinta cambia el documento.",
    width: "Ancho",
    height: "Alto",
    textWidth: "Ancho de texto",
    headerFooter: "Encabezado y pie de página",
    header: "Encabezado",
    footer: "Pie de página",
    left: "Izquierda",
    center: "Centro",
    right: "Derecha",
    cellName: (band: string, slot: string) => `${band}, ${slot.toLowerCase()}`,
    differentFirstPage: "Primera página diferente (sin encabezado ni pie)",
    fieldNames: { page: "{página}", pages: "{páginas}", title: "{título}" },
    fieldsHintBefore: "Campos:",
    fieldsHintAfter: "se reemplazan en cada hoja.",
    and: "y",
    noActive: "Sin documento activo.",
  },

  backstage: {
    file: "Archivo",
    home: "Inicio",
    sections: "Secciones",
    back: "Volver al documento",
    nav: {
      home: "Inicio",
      new: "Nuevo",
      open: "Abrir",
      recent: "Recientes",
      info: "Información",
      save: "Guardar",
      saveAs: "Guardar como",
      print: "Imprimir",
      exportPdf: "Exportar a PDF",
      close: "Cerrar",
      recovery: "Recuperación",
      project: "Proyecto",
      settings: "Configuración",
      about: "Acerca de",
    },
    noDocument: "No hay ningún documento abierto.",
    seeAll: "Ver todos",
    templatesNote:
      "Las plantillas crean la estructura de secciones; ninguna afirma cumplir un formato de " +
      "publicación. Plantillas como artículo IEEE o tesis se habilitarán cuando existan los " +
      "perfiles de publicación validados.",
    browse: "Examinar…",
    recentNote:
      "Los documentos fijados aparecen primero. Quitar un documento de la lista no borra el archivo.",
    info: {
      title: "Título",
      location: "Ubicación",
      state: "Estado",
      words: "Palabras",
      page: "Página",
      pageFormat: (size: string, mm: number) => `${size} · márgenes ${mm} mm`,
      origin: "Origen",
      recovered: "Recuperado de un borrador; guárdalo para conservarlo como archivo.",
    },
    recoveryNote: (s: number) =>
      `Los documentos que nunca se guardaron a mano se respaldan cada ${s} s en una carpeta ` +
      "privada de la aplicación y se reabren al iniciar. El borrador se conserva hasta que " +
      "guardes el documento o lo cierres eligiendo no guardar.",
    recoveryDesktopOnly: "La recuperación solo funciona en la aplicación de escritorio.",
    noRecovered: "No hay documentos recuperados en esta sesión.",
    goToDocument: "Ir al documento",
    saveAsEllipsis: "Guardar como…",
    theme: "Tema de la aplicación",
    themeLight: "Claro (Paper & Ink)",
    themeDark: "Oscuro (Graphite & Ink)",
    themeNote:
      "La página del documento se muestra blanca en ambos temas; el tema no cambia el documento.",
    language: "Idioma de la interfaz",
    languageNote:
      "Cambia los textos de la aplicación, no el contenido de tus documentos. Las plantillas nuevas se crean en este idioma.",
    newDocuments: "Documentos nuevos",
    newDocumentsDemo: "Con el documento de demostración",
    newDocumentsBlank: "En blanco",
    newDocumentsNote:
      "Afecta a Nuevo documento (Ctrl+N). Documento en blanco, en Archivo › Nuevo, siempre empieza vacío.",
    recents: "Documentos recientes",
    clearRecents: "Vaciar lista de recientes",
    recentsCount: (n: number) => `${n} en la lista. No se borra ningún archivo.`,
    saving: "Guardado",
    savingNote: (s: number) =>
      `Autoguardado cada ${s} s: los documentos con archivo se guardan en su archivo; los ` +
      "demás, como borrador de recuperación. Todo queda en este equipo.",
    aboutTagline: "Cuaderno científico de ingeniería",
    version: "Versión",
    devVersion: "Desarrollo (navegador)",
    data: "Datos",
    dataText: "Local: sin cuenta, sin nube obligatoria, sin telemetría.",
    fonts: "Tipografías",
    fontsText: "IBM Plex Sans y Plex Mono, STIX Two Text (SIL Open Font License 1.1)",
    icons: "Iconos",
    iconsText: "Phosphor Icons (MIT)",
    components: "Componentes",
    componentsText: "Tauri, Svelte, Tiptap/ProseMirror, MathLive (licencias MIT/Apache 2.0)",
    project: {
      newProject: "Nuevo proyecto…",
      openProject: "Abrir proyecto…",
      intro:
        "Un proyecto es una carpeta con varios cuadernos. Hoy solo organiza cuadernos " +
        "(ADR-0008); modelos, datos, simulaciones y referencias llegarán más adelante.",
      folder: "Carpeta",
      notebooks: "Cuadernos",
      newNotebook: "Nuevo cuaderno",
      noNotebooks: "Este proyecto todavía no tiene cuadernos.",
      closeProject: "Cerrar proyecto",
      untitledNotebook: (n: number) => `Cuaderno ${n}`,
    },
  },

  recent: {
    empty: "Todavía no hay documentos recientes.",
    notFoundPath: (path: string) => `No se encontró ${path}`,
    notFound: "No encontrado",
    pin: (title: string) => `Fijar "${title}"`,
    unpin: (title: string) => `Desfijar "${title}"`,
    remove: (title: string) => `Quitar "${title}" de recientes`,
  },

  closeDialog: {
    title: "¿Guardar los cambios?",
    text: (title: string) =>
      `«${title}» tiene cambios sin guardar. Si no los guardas, se perderán.`,
    desktopOnly: "Guardar solo está disponible en la aplicación de escritorio.",
  },

  palette: {
    close: "Cerrar paleta de comandos",
    title: "Paleta de comandos",
    placeholder: "Escribe un comando…",
    empty: "Sin resultados",
  },

  demo: {
    title: "Documento de demostración",
    intro:
      "Este documento muestra lo que Scientific Ink sabe hacer hoy: es contenido normal, se puede editar o borrar. Para empezar en blanco: Archivo › Nuevo › Documento en blanco, o Configuración › Documentos nuevos.",
    text: "Texto y formato",
    bold: "negrita",
    italic: "cursiva",
    underline: "subrayado",
    strike: "tachado",
    boldItalic: "negrita cursiva",
    and: "y",
    lists: "Listas",
    nested: "Elemento con una lista anidada:",
    step1: "Preparar la probeta y medir su sección.",
    step2: "Aplicar la carga en pasos y registrar la deformación.",
    step3: "Calcular el esfuerzo y comparar con el límite elástico.",
    quote: "Cita",
    equations: "Ecuaciones",
    inlineIntro: "En línea con el texto:",
    blockIntro:
      "En bloque: fracciones, potencias, raíces, integrales, sumatorias, derivadas, límites, matrices, casos y letras griegas.",
    calculations: "Cálculos",
    calculationsIntro:
      "Variables con «:=» y unidades, evaluadas por el núcleo de Rust. Cambia R o I y mira cómo se recalculan V y P (el orden no importa):",
    unitsIntro:
      "Con unidades del SI: se convierten solas y el resultado sale en una unidad legible (N, J, m/s):",
    functionsIntro: "Potencias, notación científica, funciones y constantes:",
    calculationError: "Y tres con error, para ver los diagnósticos:",
    tables: "Tablas",
    tableIntro: "Resultados de un ensayo de tracción:",
    colSample: "Probeta",
    colLoad: "Carga (kN)",
    colStrain: "Deformación",
    colStress: "Esfuerzo (MPa)",
    longText: "Texto largo y paginación",
    section: (n: number) => `Sección ${n}`,
    chapters: "Capítulos y alcances",
    chaptersIntro:
      "«Capítulo nuevo» (Insertar) empieza una página y es su propio alcance: una variable que defines dentro es pública a su capítulo, aunque la repitas en otro. Esta sí es compartida entre capítulos — está marcada Global en el inspector:",
    chapterA: "Ensayo A",
    chapterB: "Ensayo B",
    landscape: "Página horizontal",
    landscapeIntro:
      "Esta página tiene formato propio (Inspector › Esta página): A4 horizontal para una tabla ancha.",
  },

  userTemplates: {
    library: "Mis plantillas",
    save: "Guardar como plantilla",
    name: "Nombre de la plantilla",
    saveHint:
      "Guarda el formato actual. Si incluyes contenido, también se copian textos, datos e imágenes. Revisa el contenido antes de reutilizarlo.",
    includeContent: "Incluir contenido y estructura",
    storageError: "No se pudo acceder a las plantillas locales. Revisa el almacenamiento.",
    retry: "Reintentar",
    delete: "Eliminar",
    deleteName: (name: string) => `Eliminar plantilla ${name}`,
    confirmDelete: "Confirmar eliminación",
  },

  templates: {
    blank: {
      name: "Documento en blanco",
      description: "Página vacía con el formato por defecto (A4, márgenes normales).",
    },
    notebook: {
      name: "Cuaderno de ingeniería",
      description: "Objetivo, datos y supuestos, cálculos, resultados y conclusiones.",
      content:
        "<h1>Título del cálculo</h1>" +
        "<p><em>Proyecto · Autor · Fecha</em></p>" +
        "<h2>1. Objetivo</h2>" +
        "<p><em>Qué se quiere determinar y con qué criterio de aceptación.</em></p>" +
        "<h2>2. Datos y supuestos</h2>" +
        "<ul><li><p>Dato o supuesto, con su fuente.</p></li></ul>" +
        "<h2>3. Cálculos</h2>" +
        "<p><em>Ecuaciones y bloques de cálculo (Insertar → Ecuación / Cálculo).</em></p>" +
        "<h2>4. Resultados</h2>" +
        "<h2>5. Conclusiones</h2>",
    },
    lab: {
      name: "Reporte de laboratorio",
      description: "Objetivo, marco teórico, materiales, procedimiento, resultados y análisis.",
      content:
        "<h1>Título de la práctica</h1>" +
        "<p><em>Asignatura · Equipo · Fecha</em></p>" +
        "<h2>1. Objetivo</h2>" +
        "<h2>2. Marco teórico</h2>" +
        "<h2>3. Materiales y equipo</h2>" +
        "<table><tbody>" +
        "<tr><th><p>Elemento</p></th><th><p>Especificación</p></th><th><p>Cantidad</p></th></tr>" +
        "<tr><td><p></p></td><td><p></p></td><td><p></p></td></tr>" +
        "</tbody></table>" +
        "<h2>4. Procedimiento</h2>" +
        "<ol><li><p>Primer paso.</p></li></ol>" +
        "<h2>5. Resultados</h2>" +
        "<h2>6. Análisis</h2>" +
        "<h2>7. Conclusiones</h2>",
    },
    report: {
      name: "Reporte técnico",
      description: "Resumen ejecutivo, alcance, desarrollo, resultados y recomendaciones.",
      content:
        "<h1>Título del reporte</h1>" +
        "<p><em>Organización · Autor · Versión · Fecha</em></p>" +
        "<h2>Resumen ejecutivo</h2>" +
        "<h2>1. Introducción</h2>" +
        "<h2>2. Alcance</h2>" +
        "<h2>3. Desarrollo</h2>" +
        "<h2>4. Resultados</h2>" +
        "<h2>5. Recomendaciones</h2>" +
        "<h2>Referencias</h2>",
    },
    ieee: {
      name: "Artículo IEEE",
      description: "Artículo de conferencia o revista.",
      requires:
        "Dos columnas, numeración de ecuaciones y figuras, bibliografía IEEE y validación contra la plantilla oficial (perfiles de publicación).",
    },
    thesis: {
      name: "Tesis universitaria",
      description: "Tesis con portada, índices y capítulos.",
      requires: "Paginación real (M05), índices automáticos, portada y reglas institucionales.",
    },
  },
};
