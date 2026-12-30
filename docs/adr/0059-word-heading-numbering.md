# ADR-0059: Títulos numerados con la numeración de Word

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Con «Títulos numerados» (ADR-0054) el número llegaba a Word como texto
fijo («3.1» y un tabulador). Quien seguía el libro en Word y movía o
agregaba una sección tenía que renumerar a mano.

## Decisión

1. Los títulos numerados van en una **lista multinivel de Word**
   (`ink-sections`). Con capítulos, el nivel 0 es el párrafo del
   capítulo: cuenta pero no escribe nada (`«Capítulo 3»` ya está en su
   texto). Los Títulos 1, 2 y 3 son los niveles 1 a 3 (`%1.%2`,
   `%1.%2.%3`, `%1.%2.%3.%4`), con tabulador después. Sin capítulos, el
   Título 1 es el nivel 0 (`%1`).
2. Los apéndices van en otra lista igual, con el nivel 0 en letras
   mayúsculas (A.1, B.2).
3. Los estilos Título 1 a 3 llevan la lista, así un título nuevo escrito
   en Word también se numera. El estilo del capítulo se sale de ella.
4. Un título que la hoja no numera (dentro de una caja) se sale de la
   lista de su estilo (`numbering: false`).
5. Con más de 26 apéndices se vuelve al número como texto: después de la
   Z, Word escribe «AA, BB» y la hoja «AA, AB».

## Consecuencias

- `docx` no escribe un `w:lvlText` vacío; sin él el nivel no muestra
  texto, que es lo que se quiere.
- Verificado: el XML (`w:numPr`, `w:lvlText`, el estilo) y LibreOffice,
  que muestra «1.1 Primera», «1.1.1 Detalle», «2.1 Segunda»,
  «A.1 Vapor», y «Capítulo 2» sin número delante.
- La hoja no cambia; tampoco LaTeX.
