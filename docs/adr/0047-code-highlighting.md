# ADR-0047: Código con colores

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Los libros de ingeniería traen programas en Python, MATLAB o C para
métodos numéricos. El editor ya tenía el bloque de código de Tiptap,
pero sin colores y sin un comando visible: solo se creaba con el atajo
de Markdown de tres comillas invertidas.

## Decisión

1. **Nodo.** `CodeBlockLowlight` de Tiptap (3.34) en lugar del
   `codeBlock` de StarterKit. Es el mismo nodo, `codeBlock`, con el mismo
   atributo `language`, y se guarda igual:
   `<pre><code class="language-python">`. **El formato del archivo no
   cambia** y no se sube el esquema.
2. **Colores.** Son decoraciones de lowlight (highlight.js 11) y no se
   guardan.
   - Solo se cargan once lenguajes: Python, MATLAB, Julia, C, C++,
     Fortran, Java, JavaScript, R, Bash y JSON.
   - Un lenguaje desconocido se conserva y se muestra sin colores.
   - **Nunca se adivina:** sin lenguaje, la extensión llamaría a
     `highlightAuto`; se le pasa una versión que devuelve el texto tal
     cual.
3. **Paleta** (`CODE_COLORS`): tinta sobria que se lee impresa en blanco
   y negro. Las palabras clave van en azul y negrita, los comentarios en
   gris cursiva, los textos entre comillas en verde y los números en
   ámbar. La misma tabla sirve a la pantalla, a Word y a LaTeX.
4. **Cinta e Inspector.**
   - Insertar › Texto › «Código» crea un bloque en Python.
   - Con el cursor en el bloque, el Inspector muestra «Lenguaje» con la
     lista y «Sin colores». Cambiarlo es un paso de deshacer.
   - Tab escribe cuatro espacios y Mayús+Tab los quita.
5. **Exportar.**
   - **Word:** un párrafo por línea en letra monoespaciada de 9 pt, sobre
     fondo gris claro, con un tramo por color.
   - **LaTeX:** `Verbatim` de fancyvrb con `commandchars`, y
     `\textcolor[HTML]` en cada tramo, cortado en cada salto de línea.
     La barra y las llaves van como `\Cbs`, `\Clb` y `\Crb`.

## Consecuencias

- Dependencias nuevas: `@tiptap/extension-code-block-lowlight`,
  `lowlight` y `highlight.js`. Solo se empaquetan los once lenguajes.
- Verificado:
  - `code-blocks.spec.ts`: colores al escribir, cambiar de lenguaje,
    sin colores, deshacer, bloque pegado con su lenguaje, Tab, axe;
  - Word: colores en el XML, revisado en LibreOffice;
  - LaTeX: compilado con pdfLaTeX, colores y escapes bien;
  - captura.
- Pendiente: números de línea; tema oscuro de código (la hoja siempre es
  blanca); importar de Word el código con su lenguaje.
