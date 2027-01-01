# ADR-0112: Dibujar moléculas enlace por enlace

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Las piezas de química orgánica (ADR-0110) traen anillos, cadenas y
enlaces sueltos, pero una molécula de libro (un éster, un aminoácido, un
mecanismo) se dibuja enlace por enlace. Así trabajan ChemDraw y
ChemSketch: cada clic pone un enlace del largo de siempre, a 120° de los
que ya tiene el átomo, y un arrastre lo apunta de a 30°. Armarla con
líneas sueltas obligaba a cuadrar a mano cada ángulo y cada extremo.

## Decisión

1. **Botón «Molécula»** en el grupo Edición de la pestaña Diagrama, junto
   a «Conectar». Prende un modo, igual que Conectar; Escape o el mismo
   botón lo apagan, y Conectar lo apaga.

   Para que quepa sin que el grupo pierda sus nombres a 1600 px, el grupo
   se reacomoda:
   - grandes y con nombre: los dos modos (Conectar y Molécula) y Eliminar
     forma;
   - chicos, con su nombre en la descripción emergente: Girar 90°,
     Voltear y Duplicar.

   Con menos ancho el grupo se compacta como antes.
2. **Un enlace es una línea** del diagrama con `bond` (1, 2 o 3). Los
   átomos no se guardan: son los extremos de los enlaces, y dos enlaces
   que comparten un extremo comparten el átomo. Fuera del modo, un
   enlace es una línea más: se selecciona, se mueve, se agrupa, se copia y
   se exporta como siempre.
3. **Gestos**, en el modo:
   - **clic** en el lienzo o en un átomo: un enlace de 30 unidades (el
     lado de los anillos de la biblioteca). Su dirección:
     - desde un átomo sin enlaces, a 30° hacia arriba a la derecha;
     - desde un átomo con un enlace, a 120° de él, del lado más
       horizontal (la cadena sale en zigzag);
     - desde un átomo con dos o más, por el medio del hueco más grande
       (el tercer enlace de un carbono queda a 120° de los otros dos);
   - **arrastre**: hacia donde apunta el puntero, de a 30°;
   - **el final de un enlace** que cae a menos de 8 unidades de un átomo
     se une a ese átomo, así se cierran los anillos;
   - **clic en el medio de un enlace**: sencillo → doble → triple →
     sencillo;
   - **doble clic en un átomo**: escribe su símbolo (O, N, OH). Es un
     texto suelto centrado en el átomo; el enlace que puso el primer clic
     se quita, y los dos pasos se deshacen juntos. Si el símbolo queda
     vacío, no se agrega.
4. **Cómo se dibuja un enlace** (convenciones de la ACS, las mismas que
   el benceno de la biblioteca):
   - separación entre rayas: 18 % del largo;
   - doble de anillo (todos los vecinos de los dos átomos del mismo
     lado): la raya de afuera sobre el eje y la segunda por dentro,
     recortada 15 % en cada punta;
   - doble de cadena o terminal (C=O): dos rayas centradas;
   - triple: tres, la del medio sobre el eje;
   - en un átomo con símbolo, el enlace se corta 8 unidades antes, para
     no tachar la letra.
5. La geometría vive en `moleculeBonds.ts`, sin interfaz, y se prueba
   sola. Es solo dibujo: no hay valencias, fórmula ni masa molar
   (ADR-0016).
6. **Esquema 50**: `"bond"` en una línea de `data-shapes`. Una versión
   anterior lo conserva al guardar, porque las formas son un JSON opaco,
   pero dibuja una sola raya.

## Consecuencias

- Pruebas en `diagram-molecule.spec.ts`:
  - la geometría: de a 30°, 120° en la cadena, el tercero por el hueco;
  - las rayas: doble por dentro y más corto en un anillo, centrado
    suelto, triple, recorte junto a un símbolo;
  - una cadena clic a clic, con sus enlaces iguales a 120°, y deshacer;
  - un anillo de seis cerrado arrastrando;
  - el orden que cambia con clics;
  - el símbolo con doble clic, sin dejar un enlace de más;
  - Escape y Conectar;
  - axe.

  En `project.spec.ts`: «esquema 50». Revisión visual.
- Pendiente:
  - enlaces en cuña desde el modo (hoy, las piezas de la biblioteca);
  - plantillas de anillo que se pegan a un enlace;
  - cargas y pares libres;
  - mover un átomo arrastrándolo, con todos sus enlaces.
