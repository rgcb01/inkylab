# ADR-0049: Copiar formato (brocha)

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

En Word, «Copiar formato» toma el formato de un texto y lo pone en otro
con el ratón. Aquí no había forma de repetir un formato sin rehacerlo a
mano, botón por botón.

## Decisión

1. **Inicio › Portapapeles › Copiar formato** (y Ctrl+Mayús+C). El botón
   se ve oprimido mientras la brocha está puesta, y sobre la hoja el
   cursor es una brocha.
2. **Qué copia** (`formatPainter.svelte.ts`):
   - **Texto**: negrita, cursiva, subrayado, tachado, código,
     superíndice, subíndice, familia, tamaño, color y resaltado. Se toman
     del primer carácter seleccionado o, sin selección, del cursor.
   - **Párrafo**: alineación, interlineado y sangrías.
   - **No es formato**, así que ni se copia ni se quita: vínculo,
     comentario, término del índice y cambios registrados.
   - **No cambia el tipo de bloque**: un párrafo sigue siendo párrafo y
     un título sigue siendo título.
3. **Cómo se pone**:
   - Al soltar el ratón sobre lo que se seleccionó, se cambia el formato
     de ese texto.
   - Con un clic sin seleccionar, se cambia la palabra del clic.
   - Es un paso de deshacer.
4. **Una vez o fija**:
   - Un clic en el botón: la brocha sirve una vez.
   - Dos clics seguidos (menos de 450 ms): se queda puesta hasta Esc o
     un clic más en el botón.
   - Hay una sola brocha para todos los documentos, como en Word.
5. **Diagramas**: en un diagrama, Ctrl+Mayús+C sigue siendo «Copiar
   estilo» de la figura (ADR-0037), y la brocha de texto está desactivada
   con su motivo.
6. **Ctrl+Mayús+V** sigue pegando sin formato, como hasta ahora. En Word
   pega el formato, pero aquí la brocha se aplica con el ratón.

## Consecuencias

- Sin cambio de esquema: solo cambia marcas y atributos que ya existían.
- Verificado (`format-painter.spec.ts`):
  - un clic: marcas, color y alineación, una sola vez, y deshacer;
  - doble clic: se queda; clic en una palabra; Esc la quita;
  - Ctrl+Mayús+C, y los vínculos se respetan.
- Pendiente: pasar la brocha con el teclado (sin ratón) y copiar el
  formato de un párrafo entero con su estilo de título.
