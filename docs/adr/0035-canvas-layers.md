# ADR-0035: Capas en el lienzo de un diagrama

## Estado

Aceptada (2026-12-27). Hecha.

## Contexto

Una figura de libro suele tener partes que se quieren ver por separado:
- el cuerpo;
- las fuerzas;
- las cotas;
- un sistema de referencia;
- una solución que el alumno no debe ver en el enunciado.

draw.io lo resuelve con capas: se ocultan, se bloquean para no moverlas
sin querer y se ordenan. Aquí solo había el orden de las formas (Orden,
ADR-0016 §Texto, orden y grupos), y para trabajar en una parte sin tocar
otra había que desagrupar y reagrupar.

## Decisión

1. **Modelo.**
   - El nodo `diagram` gana el atributo `layers`: JSON con
     `[{ id, name, hidden?, locked? }]`, de abajo hacia arriba.
   - Cada forma gana el campo opcional `layer`.
   - Un diagrama sin el atributo es una sola capa, la base (`"base"`),
     y una forma sin el campo es de la capa de más abajo.
   - Mientras solo haya esa capa, el atributo queda vacío y no se
     escribe `layer`: un diagrama sin capas se guarda igual que antes.
   - Sin cambio de esquema, mismo criterio que el tamaño del lienzo
     (ADR-0016 §Tamaño del lienzo): atributos opcionales con un valor
     por defecto que reproduce lo de antes.
   - Funciones puras en `diagramLayers.ts`.
2. **Dibujo.** Se dibuja de la capa de abajo a la de arriba; dentro de
   cada capa, en el orden de siempre (Orden). Una capa oculta no se
   dibuja, y por eso tampoco sale al exportar SVG o PNG, a Word, a LaTeX
   ni al imprimir: todos parten del mismo dibujo. Un conector con un
   extremo en una capa oculta tampoco se dibuja.
3. **Bloqueo** (Ctrl+A tampoco las toma desde ADR-0037). Una capa bloqueada se ve, pero el puntero la atraviesa
   (`pointer-events: none` en sus formas). Sus formas no se seleccionan
   con un clic ni con un recuadro, y no entran por estar en un grupo con
   otra seleccionada. Al ocultar o bloquear una capa, lo seleccionado de
   ella deja de estarlo.
4. **Capa actual.** Lo nuevo va a la capa marcada: figuras, plantillas,
   Mis figuras, pegar, duplicar y conectores. La regla está en un solo
   lugar (`placeNew`, que usan `commit` y `commitCanvas`), así que no
   hay un camino que se la salte.
   - Al abrir el documento, la capa marcada es la de más arriba que se
     puede editar. Cuál está marcada es de la sesión, como en draw.io; no
     se guarda.
   - Si la capa marcada se oculta o bloquea, pasa a la de más arriba que
     se pueda editar.
   - Si no queda ninguna, agregar no hace nada y avisa cuál capa hay que
     mostrar o desbloquear.
5. **Operaciones.** Cada una es un paso de deshacer:
   - Nueva capa: va encima de las demás y queda marcada. La primera capa
     recibe entonces su nombre, «Capa 1».
   - Renombrar.
   - Ocultar y bloquear.
   - Subir y bajar.
   - Eliminar: borra la capa con lo que tiene, incluidos los conectores
     que tocan esas formas. Nunca se borra la única capa.
   - Mover lo seleccionado a otra capa.

   Antes de reordenar o borrar, cada forma recibe escrita su capa
   (`stampLayers`), para que una forma sin el campo no cambie de capa
   cuando cambia cuál es la de más abajo.
6. **Dónde se maneja.**
   - **Inspector, sección «Capas del lienzo».** Siempre que haya un
     diagrama actual. Lista la capa de arriba primero, como draw.io.
     Cada fila tiene un radio «Dibujar en…», el nombre (se guarda al
     salir del campo, con Enter; Escape lo deshace), la cuenta de
     formas y botones con `aria-pressed` para ocultar y bloquear, más
     subir, bajar y eliminar. Al pie, Nueva capa y, con algo
     seleccionado de otra capa, «Pasar lo seleccionado aquí».
   - **Cinta, menú chico «Capas»** en el lugar libre de la cuadrícula
     del grupo Organizar. Tiene Nueva capa, «Mover a «…»» (uno por capa,
     marcado el de la capa de lo seleccionado, y solo con dos o más
     capas), Mostrar todas las capas y Administrar capas, que abre y
     enfoca la sección del Inspector. «Mover a» usa comandos fijos por
     lugar de la lista (`diagram.layer.to.0`…`19`) cuyo nombre lee la
     capa de ese lugar.
   - Hasta 20 capas por diagrama y nombres de hasta 60 caracteres.

## Alternativas descartadas

- **Guardar la capa marcada.** Es un estado de trabajo, no del
  documento: guardarlo marcaría el documento como cambiado con solo
  hacer clic en un radio.
- **Panel de capas flotante sobre el lienzo.** Las herramientas no van
  dentro de la hoja; el Inspector ya es el panel de propiedades.
- **Ocultar sin borrar del archivo impreso por separado** (capas «solo
  pantalla»). Por ahora, oculto es oculto en todas partes. Así es
  predecible y alcanza para hacer la versión del enunciado y la de la
  solución.

## Consecuencias

- No hay Rust: es dibujo, no lógica científica.
- Documentos anteriores: sin cambio visible ni de archivo hasta que se
  agrega una capa.

## Límites

- Los conectores se siguen dibujando debajo de todas las figuras
  (ADR-0011 §Cuarta porción), aunque estén en una capa de arriba.
- No hay capas en Mis figuras: una figura guardada entra entera en la
  capa marcada.
- No se arrastran filas para reordenar; se usan Subir y Bajar.
- La lista de capas de la cinta se ve en el menú y en la sección del
  Inspector, no como una galería.

## Pruebas

`tests/e2e/diagram-layers.spec.ts` (4 pruebas):

- lo nuevo va a la capa marcada;
- ocultar saca de la pantalla y del SVG exportado (con la contraprueba
  de que, sin ocultar, el rombo y el rectángulo sí salen);
- Mostrar todas; deshacer y rehacer;
- una capa bloqueada no se selecciona ni con clic ni con recuadro;
- sin capa editable, avisa;
- mover a otra capa y deshacer;
- subir y bajar cambian lo que tapa;
- renombrar; eliminar con su contenido y deshacer;
- se conserva al guardar como plantilla y abrir tras recargar;
- axe sin violaciones en el Inspector.

Pasan además las suites de diagramas, cinta, atajos de teclado, paleta e
Inspector (245). Capturas de la cinta a 1024, 1366, 1600 y 1920 px: el
menú Capas cabe en Organizar sin quitarle ancho a nada.
