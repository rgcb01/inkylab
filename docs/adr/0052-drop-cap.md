# ADR-0052: Letra capitular

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Los libros empiezan a veces el primer párrafo de un capítulo con una
letra grande que ocupa varios renglones. Word lo hace en Insertar › Letra
capital.

## Decisión

1. **Atributo del párrafo** `data-drop-cap="2|3"` (`dropCap.ts`). Solo va
   en párrafos, no en títulos. **Esquema 37.**
2. **Insertar › Libro › Letra capitular**: Ninguna, En 2 renglones o En 3
   renglones. Necesita el cursor en un párrafo; en un título está
   desactivada y dice por qué. Cambiarla es un paso de deshacer.
3. **Dibujo**:
   - CSS `initial-letter` sobre `::first-letter`, con la variante
     `-webkit-` para WebKitGTK;
   - el texto no cambia: la letra sigue en el párrafo, se busca y se
     corrige la ortografía igual;
   - la copia oculta de la paginación hereda la misma regla, así que la
     paginación la mide.
4. **Exportar**:
   - **Word**: la letra capital propia de Word. Un párrafo con marco
     (`w:framePr w:dropCap="drop" w:lines="N"`) lleva la primera letra,
     con su acento, y el párrafo siguiente lleva el resto del texto.
   - **LaTeX**: `\lettrine[lines=N]{É}{}rase…`.

## Consecuencias

- Si el párrafo empieza con una ecuación o una imagen, en pantalla la
  regla no tiene letra que agrandar, y al exportar se omite.
- Verificado:
  - `drop-cap.spec.ts`: tres renglones, quitar y deshacer; en un título
    no se puede;
  - Word (XML y LibreOffice) y LaTeX (compilado);
  - esquema 37.
- Pendiente: letra capitular en el margen (`DropCapType.MARGIN`) y otra
  tipografía para la letra.
