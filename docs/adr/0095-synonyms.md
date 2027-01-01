# ADR-0095: Sinónimos sin red

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Word tiene un diccionario de sinónimos (Mayús+F7). El producto funciona sin
red y no hace llamadas que nadie pidió, así que el diccionario tiene que
venir con la app. La licencia tiene que permitir distribuirlo.

## Decisión

1. **Datos**: el diccionario de sinónimos en español que usa LibreOffice.
   - Proyecto OpenThesaurus-es, de Marcelo Garrone.
   - Licencia **LGPL-2.1**.
   - Formato MyThes v2.
   - Se tomó de `th_es_ES_v2.dat` del paquete de Ubuntu `mythes-es`
     1:24.2.1-1. Su archivo de copyright da autor y licencia.
   - Se pasó de ISO-8859-1 a UTF-8, sin cambiar el contenido.
   - Vive en `app/static/dictionaries/thesaurus-es/` con su archivo
     `license`: atribución, origen, qué se modificó y el texto completo de
     la LGPL-2.1.
   - Es un archivo de datos aparte que la app lee: puede reemplazarse por
     otra versión del mismo formato.
   - Tamaño: 22 664 entradas, 2.9 MB.
2. **Carga**: se descarga de la propia app la primera vez que se piden
   sinónimos y queda en memoria, indexado por palabra. Si falla, se dice y
   se reintenta la siguiente vez.
3. **Búsqueda** (`thesaurus.ts`):
   - primero la palabra tal cual;
   - luego el singular (`-es`, `-s`, y `-ones` pasa a `-ón`);
   - luego el masculino (`-a` pasa a `-o`).
   El menú dice qué palabra encontró («Sinónimos de «presión»» para
   «presiones»): los sinónimos son de esa forma.
4. **Interfaz**: Revisar › Sinónimos, o Mayús+F7, toma la palabra del
   cursor (o la seleccionada) y abre un menú debajo de ella, igual al de
   ortografía.
   - Arriba van hasta 8 sinónimos de la primera acepción.
   - Las otras acepciones (hasta 6) van en submenús «Como «…»».
   - Elegir uno reemplaza la palabra, con sus mayúsculas, y se deshace
     con Ctrl+Z.
   - Sin palabra, un aviso.
5. No hay lógica científica aquí: es texto. No toca el núcleo de Rust.

## Consecuencias

- El diccionario es general, no técnico. Para «calor» da «ardor» o
  «bochorno», no términos de termodinámica. La elección es de quien
  escribe.
- No se agrega al menú del clic derecho. El clic derecho solo se toma
  sobre una palabra mal escrita (ADR-0025); tomarlo siempre quitaría el
  menú de copiar y pegar del sistema.
- Memoria: unos MB, y solo si se usó.
- Verificado en `synonyms.spec.ts`:
  - reemplazo y deshacer;
  - una sola descarga, del propio paquete;
  - mayúsculas, plural, submenú, Escape, sin sinónimos, sin palabra;
  - axe.
  Además: ribbon, ortografía y accesibilidad (100 pasan) y revisión
  visual.
