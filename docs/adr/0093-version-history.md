# ADR-0093: Historial de versiones en el equipo

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Word guarda versiones anteriores de un documento (en OneDrive) y deja
verlas, restaurarlas o compararlas. Aquí el autoguardado sobrescribe el
archivo cada 15 s: un párrafo borrado por error y guardado se perdía. El
producto es local, sin cuenta ni nube, así que el historial tiene que
vivir en el equipo.

## Decisión

1. Cada guardado de un documento con archivo deja una copia en
   `$APPLOCALDATA/history/<clave>/<fecha>.engnb` (FILE_FORMAT.md).
   Ctrl+S deja copia si la última tiene más de un minuto; el
   autoguardado, si tiene más de diez. Quedan las 50 más nuevas.
2. La clave sale de la ruta del archivo, no del `id` del documento, que
   cambia en cada sesión. «Guardar como» empieza otro historial, como en
   Word.
3. Archivo › Información › **Historial de versiones** lista las copias,
   la más nueva primero:
   - **Abrir copia**: documento nuevo sin guardar, titulado
     «<título> (versión del <fecha>)».
   - **Comparar**: marca en el documento lo que cambió desde esa versión
     (ADR-0085, con la dirección al revés que Revisar › Comparar).
     Aceptar todo deja el documento como está; **rechazar todo vuelve a
     esa versión** (así se restaura, con deshacer).
4. Un documento que nunca se guardó no tiene historial (lo cubre la
   recuperación). Un fallo al dejar la copia no es un fallo al guardar.
5. Revisar › Comparar y el historial comparten `compareRun.ts`.

## Consecuencias

- Espacio: hasta 50 copias del archivo por documento. Un libro con
  imágenes pesadas ocupa 50 veces su tamaño en la carpeta de la app.
- Si el archivo se mueve o renombra fuera de la app, su historial queda
  apartado (no se pierde, pero no se ve).
- Corregido de paso: un documento nuevo devuelto por `newDocument` no es
  el objeto reactivo; cambiarle el título ahí no se veía en la pestaña.
- Verificado: `project.spec.ts` (copia al guardar, sin copia antes del
  minuto, lista, comparar, rechazar todo restaura, deshacer, abrir
  copia), `close-and-save.spec.ts` (la copia se escribe; las escrituras
  del archivo no cambian). Revisión visual.
