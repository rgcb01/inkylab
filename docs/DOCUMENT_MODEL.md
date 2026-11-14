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
