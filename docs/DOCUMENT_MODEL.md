# Modelo de documento

Detalle operativo en skill [[document-editor-engine]]. Este documento fija
las decisiones de modelo a nivel producto.

## Principios

- Modelo de documento estructurado y extensible, con identificadores
  estables, referencias, transacciones, undo/redo y migraciones de esquema.
- Distinguir contenido, resultados computados, estado de presentación y
  metadata — nunca mezclarlos en una sola estructura.
- Objetos embebidos mantienen su representación editable; nunca se aplanan a
  imágenes.
- Un registro de bloques (block registry) permite que extensiones futuras
  definan nuevos tipos de objeto científico, reglas de validación,
  comportamiento de render y serialización.
- Un bloque de extensión desconocido preserva sus datos originales al abrirse
  sin la extensión correspondiente (nunca se descarta silenciosamente).

## Tipos de bloque requeridos (conjunto inicial objetivo)

Párrafos, encabezados, listas, tablas, imágenes, figuras, pies de figura,
ecuaciones, variables, cálculos, matrices, datasets, gráficos, diagramas,
modelos físicos, resultados de simulación, código, citas, referencias,
controles interactivos.

## Paginación

Proyección del modelo de documento sobre un tamaño de página — nunca parte
del modelo en sí. Debe ser determinista: el mismo documento con el mismo
tamaño de página produce siempre el mismo corte de páginas (necesario para
que pantalla, impresión y exportación a PDF coincidan). Soporta reglas
explícitas de "keep together" para tablas pequeñas, fórmulas y diagramas.

## Selección, cursores, undo/redo

Selección como rango lógico (ids de bloque + offsets), nunca coordenadas de
píxel. Comandos reversibles explícitos (`do`/`undo`), con agrupamiento
(coalescing) para operaciones continuas como escribir texto. Comandos que
afectan precisión numérica o unidades son reversibles sin pérdida.

## Documentos reactivos (detalle en M09)

Grafo de dependencias entre variables, ecuaciones, cálculos, tablas, gráficos,
diagramas, modelos físicos, simulaciones y controles interactivos.
Recómputo incremental (solo lo afectado), detección de ciclos inválidos vs.
sistemas de ecuaciones acopladas legítimos (resueltos explícitamente, nunca
confundidos con un ciclo accidental). El cómputo soporta cancelación, reporte
de progreso, propagación de errores, caché, evaluación incremental, ejecución
en background, reproducibilidad y modos de ejecución explícitos. Nunca debe
bloquear la escritura ni la navegación del documento.

## Objetos semánticos de diagrama

Ver skill [[engineering-diagrams]]: cada elemento de un diagrama es un objeto
con tipo y propiedades, con relaciones explícitas (conectado-a, paralelo-a,
restringido-por) — no trazos vectoriales sueltos.

## Estado real (M04)

Ver ADR-0003 (`docs/adr/0003-editor-library.md`) para la decisión de
librería. Implementado en `app/src/lib/shell/DocumentEditor.svelte` +
`app/src/lib/shell/workspaceState.svelte.ts`:

- **Edición real de texto enriquecido** con Tiptap/ProseMirror: párrafos,
  negrita, cursiva, subrayado, undo/redo — todo verificado con pruebas
  reales (`app/tests/e2e/editor.spec.ts`: escribir, formatear, deshacer/
  rehacer, aislamiento de contenido entre documentos), no solo montado.
- Cada `OpenDocument` guarda su contenido como HTML serializado
  (`editor.getHTML()`) en `content`. Esto **todavía no es** el modelo de
  bloques científicos descrito arriba (variables, ecuaciones, diagramas
  como objetos tipados con identidad estable) — es el modelo de documento
  de ProseMirror (nodos párrafo/texto + marcas), que es sobre el que se
  construirán esos bloques como nodos/extensiones de Tiptap en M07+.
- **Undo/redo real**, no simulado: es el plugin de historial de
  ProseMirror (incluido en `StarterKit`), con agrupamiento de operaciones
  continuas ya resuelto por ProseMirror mismo.
- **Selección**: nativa de ProseMirror (rango dentro del documento del
  editor), no todavía el modelo cruzando-bloques-de-tipos-distintos
  (texto + fórmula + diagrama en una sola selección) que describe la
  sección de arriba — eso requiere los nodos de bloque científicos de
  M07+ para existir primero.
- **Resuelto**: cada documento abierto tiene su propia instancia de
  `Editor` que vive mientras el documento esté abierto, no mientras esté
  visible (`EditorInstance.svelte`, uno por documento, todos montados a la
  vez con solo el activo mostrado vía CSS). El historial de deshacer de
  cada documento sobrevive a cambiar de pestaña y volver — verificado con
  una prueba dedicada (`app/tests/e2e/editor.spec.ts`: "el historial de
  deshacer... sobrevive a cambiar de pestaña"). El costo en memoria de N
  editores vivos a la vez no se ha medido todavía contra el presupuesto de
  `docs/PERFORMANCE_BUDGET.md`; revisar si crece a un número grande de
  documentos abiertos simultáneos.
- **Portapapeles**: copiar/pegar funciona de forma nativa a través del
  navegador/WebView (ProseMirror lo maneja automáticamente); no se
  construyó manejo propio.
- **Encabezados y listas reales expuestos** (grupo "Párrafo" del ribbon):
  título 1/2/3, lista con viñetas, lista numerada, cita — todos ya
  incluidos en `StarterKit`, solo faltaba conectarlos a comandos (ver
  `format.heading1/2/3`, `format.bulletList`, `format.orderedList`,
  `format.blockquote` en `appCommands.ts`).
