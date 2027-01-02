# ADR-0114: Cadenas, cargas, pares y flechas de mecanismo

## Estado

Aceptada (2027-01-02). Hecha.

## Contexto

Con la pestaña Química (ADR-0113), una molécula sale rápido. Lo que
seguía siendo lento era lo de todos los días en un libro de orgánica:
- una cadena larga salía a un clic por enlace;
- las cargas y los pares se ponían con texto suelto, acomodado a mano;
- las flechas de un mecanismo eran curvas sueltas que se quedaban
  atrás al mover la molécula.

## Decisión

1. **Cadena** (Química › Enlaces). Un arrastre desde un átomo o desde el
   lienzo hace una cadena en zigzag que crece hasta el puntero:
   - va de a 30°;
   - cada enlace se desvía ±30°, así que avanza L·cos 30° por enlace;
   - el primer zig va del lado contrario a los enlaces que ya tiene el
     átomo.

   Mientras se arrastra se ve cuántos enlaces lleva. Ese número es de la
   interfaz y no se exporta. El último átomo se une a uno que ya esté, y
   toda la cadena es un paso de deshacer. Un clic pone un enlace.
2. **Cargas y pares** (Química › Electrones, o con el puntero sobre el
   átomo):
   - **+** (o =) y **−** ponen la carga, la cambian de signo o la
     quitan;
   - **.** agrega un par (hasta cuatro).

   Cada uno es un texto suelto con `"mark": "charge" | "pair"`:
   - la carga va en la esquina más libre, arriba a la derecha si se
     puede;
   - el par va en el lado más libre (arriba, abajo, izquierda o
     derecha), lejos de los enlaces, del símbolo y de las otras marcas.

   El par se dibuja como dos puntos; su texto («··» o «∶») queda para
   una versión anterior. Borrar el átomo borra sus marcas. Una marca no
   cuenta como el símbolo del átomo.
3. **Flecha de mecanismo** (Química › Electrones). Se arrastra desde un
   par, un enlace o un átomo hasta un átomo o un enlace. Queda una curva
   con punta, con `"mech": { from, to }`; cada extremo es:
   - `{ bond }`: la mitad de un enlace;
   - `{ bond, end }`: un átomo;
   - `{ mark }`: un par.

   Sus puntos se rehacen de los extremos al dibujar y al guardar, así que
   la flecha sigue a la molécula, también mientras se arrastra. La curva:
   - sale hacia afuera de la molécula;
   - su punta queda un poco antes del átomo;
   - se puede doblar como cualquier curva (`bend`), y ese doblez se
     conserva.

   Si su enlace o su par ya no está, la flecha se queda donde estaba.
4. **Insertar › Molécula**. Inserta un diagrama vacío en el modo Molécula
   y abre la pestaña Química. Las pestañas contextuales nunca se abren
   solas; esta es la excepción, porque el comando pide justo eso
   (`ribbonRequest`).

Sigue sin química calculada (ADR-0016): ni valencias ni cargas formales
calculadas.

## Esquema

Versión 52: `"mark"` en un texto suelto y `"mech"` en una línea. Una
versión anterior los conserva (las formas son JSON opaco):
- muestra la carga y el par como texto;
- muestra la flecha como una curva fija.

Probado en `project.spec.ts` («esquema 52»).

## Consecuencias

- Geometría en `moleculeBonds.ts`, sin DOM: `chainAtoms`, `markSpot`,
  `marksOf`, `mechPoint` y `mechGeometry`.
- Pendiente:
  - la flecha de anzuelo (un electrón) enganchada;
  - plantillas de aminoácidos y azúcares.
