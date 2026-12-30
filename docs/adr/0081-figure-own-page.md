# ADR-0081: Figura en página aparte

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Un diagrama de planta completa o una tabla de vapor grande no caben con
texto en la misma hoja. En un libro van solas en una página, la que sigue
a donde se citan (LaTeX `[p]`), y el texto sigue sin cortarse.
Completa ADR-0074.

## Decisión

1. **«En página aparte»** en Texto alrededor (Insertar › Imágenes y el
   Inspector), para imágenes y diagramas: `data-ink-wrap="page"`
   (esquema 44).
2. **Paginación**: la figura espera el siguiente salto de hoja del texto
   y ahí se abre una hoja solo para ella, centrada en el área de texto;
   el texto sigue en la hoja de después. Varias seguidas, una hoja cada
   una. Si el salto cae a media tabla o a medio párrafo partido, espera
   el siguiente. Al final del documento, una hoja más.
3. **Al imprimir**, cada hoja de figura es un salto de papel más antes
   del texto que sigue (el mismo mecanismo que la hoja en blanco de un
   capítulo en página impar, ADR-0039).
4. **LaTeX**: `\begin{figure}[p]`. **Word** no mueve figuras a otra
   página: va sola en una hoja, con un salto antes y otro después, donde
   está su ancla.

## Consecuencias

- Un lector anterior deja la figura en línea.
- Verificado: `figure-place.spec.ts` (sola en la hoja 2, centrada, ningún
  párrafo en ella; PDF de tres páginas con la figura en la segunda; al
  final del documento, una hoja más también en papel; LaTeX `[p]`; Word
  con dos saltos). Revisión visual del PDF impreso.
