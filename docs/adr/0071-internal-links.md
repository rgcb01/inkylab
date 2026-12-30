# ADR-0071: Vínculos a un lugar del documento

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

El hipervínculo solo aceptaba direcciones web o de correo. En un libro
se quiere «ver la sección de energía» como vínculo, que lleve ahí, sin
el número de la referencia cruzada.

## Decisión

1. **Dónde**: el diálogo de Hipervínculo (Insertar › Texto) tiene
   «Vincular a»: «Una página web o un correo» o «Un lugar de este
   documento». El segundo lista, en orden, los títulos y las figuras,
   tablas y ecuaciones numeradas (`linkTargets`).
2. **En el archivo**: `<a href="#id">`, con el id del destino. Esquema
   42. `safeLinkAddress` acepta `#` y un id (letras, cifras, `-`, `_`).
3. **En la hoja**: Ctrl+clic (⌘+clic) lleva el cursor al destino y lo
   muestra; un clic normal sigue siendo para escribir. Si el destino ya
   no existe, el vínculo se subraya ondulado en rojo y lo dice al pasar
   el ratón. En el diálogo, «Visitar» también lleva ahí.
4. **Word**: vínculo interno (`w:hyperlink w:anchor`) al marcador
   `_ink…` del destino (ADR-0062).
5. **LaTeX**: `\hyperref[etiqueta]{texto}`. Un título destino lleva su
   `\label{sec:…}` aunque no esté numerado.

## Consecuencias

- Verificado: `internal-link.spec.ts` (crear desde el diálogo, Ctrl+clic,
  vínculo roto, Word y LaTeX), `hyperlink.spec.ts` sin cambios y
  «esquema 42» de `project.spec.ts`.
