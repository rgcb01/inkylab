# ADR-0036: Exportar e importar Mis figuras

## Estado

Aceptada (2026-12-27). Hecha.

## Contexto

Mis figuras (ADR-0034) vive en el almacenamiento local de la app. Ahí
estaba su límite principal:
- no se podían pasar a otra computadora;
- no se podían compartir con un colega o con los alumnos de un curso;
- borrar los datos de la app las perdía.

draw.io lo resuelve con bibliotecas en archivos.

## Decisión

1. **Archivo.** JSON con `{ "format": "scientific-ink/figures",
   "version": 1, "figures": [...] }`.
   - Cada figura lleva nombre, formas, ancho, alto y miniatura SVG, sin
     su id: al importarla recibe otro.
   - Es texto legible y documentado, como el formato del documento.
   - Nombre sugerido: «Mis figuras.json».
2. **Exportar.** Guarda todas las figuras, con el diálogo del sistema en
   escritorio o como descarga en la web (`saveBytes`, el mismo de
   Exportar imagen y Word).
3. **Importar.** Abre el diálogo del sistema o el selector de archivos
   del navegador. Agrega las figuras al final:
   - Una igual a una ya guardada (mismo nombre y mismo dibujo) no se
     repite.
   - Si el nombre ya lo usa otro dibujo, recibe número («Viga 2»).
   - Una figura dañada se descarta sola; las demás entran.
   - Pasado el máximo (200), las que sobran no entran.
   - Es todo o nada frente al almacenamiento: si no cabe, no cambia
     nada.
   - Un aviso dice cuántas se agregaron, cuántas ya estaban, cuántas no
     cupieron y cuántas estaban dañadas.
   - Un archivo que no es de figuras (otro formato o versión, JSON
     inválido, más de 50 MB) no cambia nada y lo avisa.
4. **Validación más estricta.** Una figura puede venir de otra persona,
   así que `validFigure` ahora revisa cada forma (`validShape`):
   - rectángulos con coordenadas y tamaño numéricos y finitos (tamaño
     positivo);
   - líneas con extremos numéricos;
   - conectores con sus dos extremos;
   - textos que sean texto;
   - miniatura de hasta 2 MB.

   La miniatura se sigue mostrando solo como `<img>`, así que un SVG
   ajeno no ejecuta scripts ni carga nada de la red. Los textos se
   dibujan como nodos de texto, nunca como HTML. La misma validación vale
   al leer el almacenamiento local.
5. **Dónde.**
   - Botones Importar… y Exportar… en el diálogo Administrar (panel
     Mis figuras). Exportar está deshabilitado si no hay figuras.
   - Comandos «Exportar Mis figuras…» e «Importar a Mis figuras…» en la
     paleta de comandos.
   - No van en la cinta: son tareas de vez en cuando y el panel ya tiene
     Buscar, Guardar y Administrar.

## Consecuencias

- Mis figuras se puede respaldar, llevar a otra computadora y compartir.
- No cambia el formato del documento ni el del almacenamiento local.
- No hay Rust ni red.

## Límites

- Se exporta todo, no una selección de figuras.
- No hay «biblioteca abierta» que se actualice sola desde un archivo
  compartido: importar copia las figuras.
- La miniatura importada conserva los colores del tema en que se guardó.

## Pruebas

`tests/e2e/diagram-library.spec.ts`, «exportar e importar Mis figuras»:

- el archivo exportado (formato, versión, nombres, sin ids);
- reimportar no repite;
- un nombre ocupado por otro dibujo recibe número;
- una figura dañada se descarta;
- un archivo ajeno no cambia nada;
- en una biblioteca vacía, importar trae la figura y se inserta en el
  diagrama;
- axe sin violaciones en el diálogo y sin errores en la página.

Al probar se encontró y corrigió un error: una figura importada con el
diálogo abierto rompía el campo de su nombre (`props_invalid_value`).

Pasan las suites de diagramas, paleta, comandos y cinta (234).
