# ADR-0101: Índice de ejemplos

## Estado

Aceptada (2027-01-01). Hecha. Esquema 49.

## Contexto

Los ejemplos resueltos ya existían (ADR-0018): una caja numerada por
capítulo («Ejemplo 3.1»), con Solución, citable, y la edición del
alumno y del profesor (ADR-0088). Muchos libros de ingeniería traen,
después del Contenido, una lista de ejemplos con su página, como la de
figuras. No había cómo hacerla.

## Decisión

1. **Índice de ejemplos**: otro tipo de índice automático
   (`documentIndex`, `kind="examples"`) en Referencias › Índices, junto
   a los de figuras y tablas.
   - Lista las cajas de Ejemplo, con su número y su título, en orden del
     documento. Definición y Teorema no entran.
   - Un ejemplo sin título va con su número solo.
   - Como los otros índices, no guarda lo que muestra: se rehace con cada
     cambio y con la paginación. Cada entrada lleva al ejemplo.
2. **Exportar**:
   - **Word**: igual que los índices de figuras y tablas, una lista con
     la referencia a la hoja de cada ejemplo.
   - **LaTeX**: `\listofexamples`. Cada entorno `ejemplo` se anota en el
     archivo `.loe` con `\addcontentsline`, y la lista lo lee con
     `\@starttoc` y `\@dottedtocline`, como `\listoffigures`, sin
     paquetes nuevos. Solo se anota si el documento tiene el índice.
3. **Esquema 49**. Una versión anterior leería el índice como Contenido;
   la app avisa `newerSchema`.

## Consecuencias

- `indexTitle` y `INDEX_KINDS` son la fuente única de los tipos y de sus
  títulos (hoja, Word, comandos).
- Pruebas:
  - `document-index.spec.ts`:
    - vacío y luego con dos ejemplos (con título y sin él);
    - la Definición no entra;
    - el clic lleva al ejemplo;
    - axe;
    - el LaTeX trae `\listofexamples` y una anotación por ejemplo.
  - `project.spec.ts`: esquema 49.

  El LaTeX exportado se compiló con pdfLaTeX y la lista sale con número,
  título y hoja.
