# ADR-0057: Espacio de párrafo y conservar con el siguiente

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Los estilos ya tenían espacio antes y después propio («Personalizar
estilos»). Faltaba lo que Word da por párrafo: más aire antes de un
párrafo concreto, y que un rótulo («Solución:», «Datos:») no se quede al
pie de una hoja separado de lo que presenta.

## Decisión

1. **Espacio antes** y **Espacio después** (`data-ink-space-before`,
   `data-ink-space-after`), en Inicio › Formato de párrafo. Son valores
   cerrados en pt (0, 6, 12, 18, 24) o Predeterminado (el del estilo),
   como el resto del formato de párrafo.
2. **Conservar con el siguiente** (`data-ink-keep-next`), botón de
   Inicio › Párrafo. La paginación ya tenía esa regla para los títulos
   (ADR-0025); ahora vale también para el párrafo marcado.
3. **Word**: `w:spacing` (before/after en veinteavos de punto) y
   `w:keepNext`. **LaTeX**: `\vspace{…pt}` antes, `\par\vspace{…pt}`
   después y `\par\nopagebreak`.
4. Son atributos del HTML del contenido, así que no cambian la raíz del
   archivo. El esquema 38 los menciona solo por ir en la misma entrega.
