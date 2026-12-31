# ADR-0091: Cambios de bloque al comparar versiones

## Estado

Aceptada (2026-12-31). Hecha.

## Contexto

Comparar dos versiones (ADR-0085) marca el texto palabra por palabra,
pero lo que no es texto (ecuación en bloque, imagen, diagrama, circuito,
cuerpo libre, gráfica, cálculo, bloque de código) no admite las marcas de
insertado y eliminado (ADR-0031). Antes se tomaba el de la otra versión
sin marca y el aviso solo decía cuántos. El autor no sabía *cuál* ecuación
cambió, ni podía rechazar ese cambio: un diagrama quitado desaparecía y
un pie de figura cambiado pasaba sin aviso.

## Decisión

1. Esos bloques llevan el atributo `blockChange` (archivo:
   `data-block-change`, JSON; esquema 46): `kind` (`insertion`,
   `deletion` o `replace`), `id`, `author`, `date` y, en `replace`,
   `before`, el bloque de antes en el JSON de ProseMirror.
2. Comparar los marca: agregado, quitado (el bloque se queda,
   hasta aceptar) o cambiado (queda el de la otra versión; el de antes,
   en `before`). Un pie o un ajuste de la imagen cuenta como cambio del
   bloque. El aviso de «sin marca» queda solo para lo que no admite
   ninguna de las dos marcas.
3. En la hoja: un filete al costado del color del cambio (verde, rojo o
   violeta, los de las marcas de texto) y un rótulo arriba («Agregado»,
   «Quitado», «Cambió»); al pasar el ratón, quién y cuándo. Mostrar
   Final esconde lo quitado; Original, lo agregado (de lo cambiado solo
   se ve el bloque nuevo, sin marca).
4. Revisar los trata como a los demás cambios: están en la lista
   (`listChanges`, tipo `replace` o el de inserción y borrado), Cambio
   siguiente los selecciona (la ecuación o la figura como nodo; el
   código, su texto) y Aceptar o Rechazar los resuelven: aceptar quita
   la marca o el bloque quitado; rechazar quita el agregado o vuelve al
   de antes. Todo en un paso de deshacer.
5. Exportar (HTML, ePub, Word, LaTeX) toma los cambios como aceptados,
   igual que el texto: lo quitado no sale.
6. Un JSON ilegible se lee como sin cambio; un `before` ilegible, al
   rechazar, deja el bloque de ahora sin marca.

## Consecuencias

- Aceptar todos da la otra versión entera y rechazar todos, la de antes
  entera, también en ecuaciones, figuras y diagramas.
- Una versión anterior a la 46 perdería la marca al guardar (avisa
  `newerSchema`).
- No hay control de cambios *al editar* un diagrama o una ecuación: solo
  al comparar. Escribir con el control activo sigue marcando el texto.
- Verificado: `compare.spec.ts` (ecuación cambiada, imagen agregada y
  código quitado: marcas, Final y Original, rechazar todos, deshacer,
  aceptar todos; uno por uno con Cambio siguiente y Rechazar),
  `project.spec.ts` («esquema 46»), `track-changes.spec.ts` sigue
  pasando. Revisión visual.
