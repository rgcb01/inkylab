# ADR-0099: Figuras de mecánica de fluidos

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Los libros de mecánica de fluidos (White, Çengel–Cimbala, Fox–McDonald)
dibujan desde el capítulo de hidrostática:
- depósitos con la superficie libre marcada con ▽;
- manómetros en U, piezómetros;
- compuertas con la distribución de presión;
- tubos de Pitot y de Venturi;
- tuberías con sus accesorios.

El sistema de dibujo (ADR-0016) no tenía ninguna de esas figuras. Solo
dibujo, como el resto.

## Decisión

1. **Biblioteca** `diagramLibraries/fluids.ts`, 11 figuras con trazo de
   libro. Las tuberías tienen doble pared y el flujo va de izquierda a
   derecha:
   - depósito abierto, con el nivel y su ▽;
   - superficie libre ▽, suelta;
   - manómetro en U, de doble pared, con los dos niveles; etiqueta `h`;
   - piezómetro sobre una tubería;
   - tubo de Pitot, con la boca contra el flujo;
   - tubo de Venturi, con tomas de presión (puntos de conexión) a la
     entrada y en la garganta;
   - compuerta sumergida, articulada, con flechas de presión que crecen
     con la profundidad, y el fondo rayado;
   - tubería, codo de 90°, te y reducción.
2. **En la galería de termodinámica**, que pasa a llamarse «Térmica y
   fluidos» (en inglés, «Thermal and fluids»). Es como los libros de
   ciencias térmicas, que enseñan las dos juntas.
   - Se probó una galería propia y no cupo. La pestaña Diagrama estaba
     justa: con una galería más (aun plegada en un botón), a 1024 px se
     plegaban Estática, Dinámica y Eléctrica, y a 1600 px los botones de
     Edición perdían su nombre (que `diagram.spec.ts` exige).
   - Una galería compartida no cambia el ancho.
3. **Buscador** (ADR-0034): además del nombre y de la galería, cada
   figura lleva su disciplina, según el prefijo de su id
   (`diagram.disciplines`). «termo» encuentra la turbina y «fluidos» el
   manómetro.

## Consecuencias

- Los nombres de grupo en las pruebas pasan de «Termodinámica» a
  «Térmica y fluidos».
- La próxima biblioteca (resistencia de materiales) sigue la misma
  regla: compartir galería con la más cercana (Estática) antes que abrir
  otra.
- Pruebas:
  - `diagram-fluids.spec.ts`:
    - la galería;
    - los puntos de conexión de cada figura;
    - el ▽ con la punta abajo;
    - la etiqueta h del manómetro;
    - las flechas de la compuerta, cada vez más largas;
    - las tomas del Venturi en su lugar;
    - axe.
  - `diagram-library.spec.ts`: la búsqueda por disciplina.

  Revisión visual de las figuras y del panel de la galería.
