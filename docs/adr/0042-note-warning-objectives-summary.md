# ADR-0042: Cajas Nota, Advertencia, Objetivos y Resumen

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Un libro de ingeniería tiene más cajas que las numeradas (Ejemplo,
Problemas, Definición y Teorema; ADR-0018, ADR-0026):
- **Objetivos** al empezar el capítulo;
- **Nota** para un comentario aparte del texto;
- **Advertencia** para un cuidado o un error común;
- **Resumen** de ideas y ecuaciones clave al final del capítulo.

Ninguna se numera ni se cita.

## Decisión

1. **Cuatro tipos nuevos de `textbookBox`**: `note`, `warning`,
   `objectives` y `summary`. Se guardan como
   `data-textbook-box="…"` (esquema 32). El modelo, la inserción, Quitar
   la caja y «una caja no va dentro de otra» son los de siempre.
2. **Sin número.** El encabezado es el nombre de la caja y, si hay
   título, va a su lado («Nota  Calor y trabajo»). La caja no entra en
   la numeración: un Ejemplo después sigue siendo el 1.1.
3. **Contenido inicial.**
   - Objetivos y Resumen: una lista de viñetas.
   - Nota y Advertencia: un párrafo.
4. **Estilo**, con la misma raya arriba y abajo de las demás cajas (corta
   bien entre hojas):
   - Nota: raya fina y encabezado gris;
   - Advertencia: ámbar (`--document-caution`, ≥ 4.5:1) con ⚠ delante;
   - Objetivos y Resumen: como Ejemplo.
5. **Cinta:** el menú Insertar › Caja suma las cuatro, después de las
   numeradas. Cada una tiene su icono (Info, Warning, Target,
   ListChecks).
6. **Inspector:** el título con la ayuda «El encabezado (Nota,
   Advertencia…) lo pone la caja; el título va a su lado.».
7. **Exportar.**
   - **Word:** la misma tabla de una celda que las demás cajas; la
     Advertencia lleva fondo y filete ámbar.
   - **LaTeX:** `quote` con el encabezado en negrita, sin paquetes
     nuevos.

## Consecuencias

- Un archivo del esquema 31 abre igual.
- Una versión anterior leería estas cajas como Ejemplo: tomarían número
  y cambiaría la numeración. Por eso sube el esquema.
- Verificado:
  - `textbook-boxes.spec.ts`: encabezados, título, color ámbar, listas,
    que no tomen número y que no vayan dentro de otra caja;
  - Word: colores y título en el `.docx`;
  - LaTeX: los cuatro `quote`, compilado con pdfLaTeX.
- Pendiente: Objetivos y Resumen en el índice del capítulo.
