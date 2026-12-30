# ADR-0069: Cuadro de texto

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Un libro pone un dato, una nota lateral o una fórmula clave en un
recuadro a un lado, con el texto alrededor, como el cuadro de texto de
Word. Las cajas de ADR-0042 ocupan todo el ancho.

## Decisión

1. **Dónde**: Insertar › Texto › Cuadro de texto. El menú tiene
   «Insertar cuadro de texto», el lado (izquierda, derecha), el ancho
   (30, 40 o 50 % de la columna) y «Quitar el cuadro (deja el texto)».
   Con párrafos seleccionados, los pone dentro. Cada cambio es un paso
   de deshacer. No se puede dentro de una tabla, una caja, dos columnas
   u otro cuadro.
2. **En el archivo**: `<aside data-text-box data-ink-wrap="left|right"
   data-width="30|40|50">` con párrafos, listas, ecuaciones o títulos.
   Esquema 41.
3. **En la hoja**: flota como una figura con el texto alrededor
   (ADR-0040), con borde fino. La paginación lo trata como figura
   flotante (`isFloatingFigure`): no se parte entre hojas.
4. **Word**: tabla flotante de una celda con borde (como las figuras
   flotantes), del ancho elegido. Se edita en Word como texto normal.
   No se usó el cuadro de texto de Word (`Textbox`, VML): su alto es
   fijo y el texto se corta.
5. **LaTeX**: `wrapfigure` del ancho elegido con un `\fbox` y una
   `minipage` adentro.

## Consecuencias

- Verificado: `text-box.spec.ts` (insertar con el párrafo dentro, el
  texto a su lado, lado, ancho, deshacer, quitar; HTML; Word y LaTeX),
  el `.tex` compilado y el `.docx` abierto en LibreOffice.
