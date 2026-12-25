# ADR-0032: Cambios de formato y vistas del control de cambios

## Estado

Aceptada (2026-12-25). Hecha.

## Contexto

El control de cambios (ADR-0031) seguía lo escrito y lo borrado, pero
tenía dos límites:

- Si un revisor ponía o quitaba negritas, cursivas o colores, el cambio
  se hacía sin marca y no se podía rechazar.
- No había forma de leer el texto limpio (cómo quedaría, o cómo estaba)
  sin aceptar ni rechazar nada.

## Decisión

1. **Cambios de formato.** Con el control activo, poner o quitar un
   formato del texto marca el texto con `formatChange`. Cuenta todo
   formato salvo enlaces, comentarios y entradas de índice: negrita,
   cursiva, subrayado, tachado, sub/superíndice, código, fuente, tamaño,
   color y resaltado.
   - La marca lleva autor, fecha y **el formato de antes** (las marcas de
     ProseMirror en JSON). Se ve con un subrayado punteado morado y su
     autor al pasar el ratón.
   - **Aceptar** quita la marca y deja el formato nuevo. **Rechazar**
     devuelve el formato de antes.
   - Si el formato vuelve a ser el de antes (negrita y otra vez negrita),
     la marca se quita sola.
   - Un texto que ya es un cambio no se marca de nuevo:
     - lo insertado ya es inserción;
     - un segundo cambio de formato conserva el formato original del
       primero.
2. **Mostrar** (Revisar › Control de cambios), un menú con tres opciones:
   - **Con marcas:** como hasta ahora.
   - **Final:** sin lo eliminado y sin colores ni subrayados.
   - **Original:** sin lo insertado y sin tachado.

   Solo cambia la vista (una clase del editor y CSS): el documento, el
   guardado y la exportación no cambian. Al cambiar de vista, las hojas
   se vuelven a paginar.
3. **Word.** Un cambio de formato sale como `w:rPrChange`, con el formato
   de antes, su autor y su fecha. LaTeX saca el formato nuevo, como si se
   aceptara, y lo avisa.
4. **Esquema 27 → 28.** `<span class="change-fmt" data-change-id
   data-change-author data-change-date data-change-before="[…]">`.

## Consecuencias

- `track-changes.spec.ts`:
  - marcar, deshacer el formato, rechazar y aceptar;
  - lo insertado no se marca dos veces;
  - las tres vistas.
- `word.spec.ts`: `w:rPrChange` con el formato de antes.
- `project.spec.ts`: el «esquema 28».
- Inspección visual del menú Mostrar y de la vista Final a 1366 px.
- Límites:
  - En la vista Original, un cambio de formato se ve con el formato
    nuevo, sin la marca.
  - Al importar de Word no se traen los cambios de formato (Mammoth no
    los lee), solo las inserciones y eliminaciones.
  - Los cambios de párrafo (título ↔ párrafo, alineación, sangría)
    siguen sin marcarse.
