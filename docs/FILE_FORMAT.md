# Formato de archivo

Detalle operativo en skill [[local-first-architecture]]. Decisión formal en
[ADR-0002](adr/0002-file-format-baseline.md).

## Estado

Baseline inicial definido en M00/M01; el esquema completo se formaliza en M04
(modelo de documento) y M06 (persistencia). Este documento se actualiza en
cada cambio de esquema.

## Principios

- Formato propio, abierto, versionado (campo de esquema explícito) y
  documentado — nunca un blob binario opaco.
- Legible/depurable: contenedor estructurado con partes inspeccionables, para
  poder diagnosticar archivos corruptos y dar soporte.
- Escritura atómica: se escribe a un archivo temporal y se reemplaza el
  original (rename atómico); nunca se sobrescribe el archivo original in-situ.
- Migraciones explícitas y probadas: abrir un archivo de una versión de
  esquema anterior soportada debe funcionar, con una prueba que lo verifique.
- Contenido de bloques de extensión desconocidos se preserva al abrir sin la
  extensión correspondiente.

## Extensión de archivo (temporal)

`.engnb` — working title, sujeto a cambio junto con el nombre del producto.

## Import/export planeado

PDF, DOCX, LaTeX, Markdown, HTML, SVG, PNG, CSV, XLSX, JSON. Cada formato
documenta su subconjunto soportado y sus limitaciones de round-trip. Nunca se
afirma compatibilidad perfecta con DOCX (o cualquier otro formato) sin
demostrarla con archivos reales validados. La exportación a PDF debe
preservar notación matemática, texto legible, layout de página y diagramas
vectoriales donde sea posible.

## Persistencia local vs. formato portable

SQLite (u equivalente) puede usarse para metadatos de workspace, indexado,
recuperación y persistencia local, pero el documento portable en sí nunca
depende de una base de datos específica de la aplicación.
