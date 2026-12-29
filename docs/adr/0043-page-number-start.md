# ADR-0043: Empezar la numeración de páginas en otro número

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Hay libros que no empiezan en la página 1:
- un segundo tomo sigue donde terminó el primero (201);
- un capítulo suelto que irá dentro de un libro ya tiene su número
  (57);
- un anexo se entrega aparte, con la numeración del informe.

Word lo llama «Comenzar en» y LaTeX lo hace con `\setcounter{page}`.

## Decisión

1. **Campo `pageStart`** en `headerFooter`: entero de 1 a 9999, por
   omisión 1 (esquema 33). Un valor ausente o inválido se lee como 1.
2. **Qué numera.** Empieza en `pageStart` la numeración en arábigos:
   - sin romanos, desde la primera hoja;
   - con el principio en romanos (ADR-0022), el principio sigue en i,
     ii… y el primer capítulo empieza en `pageStart`.
3. **`{páginas}` es el número de la última hoja**, no la cantidad de
   hojas. Un segundo tomo de 100 páginas que empieza en 201 dice «Página
   205 de 300». LaTeX hace lo mismo con `\pageref{LastPage}`.
4. **Índices.** El índice general, de figuras, de tablas y el
   alfabético ya leían el número de cada hoja (`data-page-label`), así
   que siguen el nuevo número. Cambiar el inicio los rehace.
5. **Cinta e Inspector.**
   - Insertar › Número de página › «Empezar la numeración en…» abre el
     Inspector y enfoca el campo.
   - En el Inspector, «Empezar en», debajo de «Principio en romanos», con
     la ayuda del segundo tomo.
6. **Exportar.**
   - **Word:** `w:pgNumType w:start` en la sección. Word no numera el
     principio en romanos aparte, así que cuenta desde la primera hoja.
   - **LaTeX:** `\setcounter{page}{N}` al empezar el documento o,
     con romanos, después de `\mainmatter`.

## Consecuencias

- Un archivo del esquema 32 abre igual y numera desde 1.
- Una versión anterior perdería el campo al guardar y volvería a
  numerar desde 1.
- Cada archivo guarda ahora `pageStart` (1 por omisión), como los demás
  campos de `headerFooter`.
- Verificado:
  - `header-footer.spec.ts`: 201 con «Página X de N» y la vuelta a 1;
    romanos más el capítulo en 57, con el índice general;
  - Word: `w:pgNumType w:start="201"`;
  - LaTeX: `\setcounter{page}{201}`, compilado: el pie dice 201;
  - esquema 33 en `project.spec.ts`.
- Pendiente:
  - A doble cara, la hoja derecha se decide por su posición, no por su
    número. Un inicio par (200) deja la primera hoja a la derecha con
    número par. Conviene empezar en impar.
  - En Word, romanos y otro inicio a la vez: hace falta una sección para
    el principio.
