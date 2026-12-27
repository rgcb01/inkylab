# ADR-0016: Un solo sistema de dibujo técnico, separado del cálculo

## Estado

Aceptada (2026-12-21). Primera porción hecha: la base del sistema
(símbolos con puntos de conexión, giro, volteo, etiquetas de libro,
flechas en líneas, estilo de tinta) y la biblioteca **Estática**.
Segunda porción hecha: biblioteca **Eléctrica** (ver abajo). Tercera
porción hecha: galerías compactas en la cinta (ver abajo). Cuarta
porción hecha: bibliotecas **Dinámica** y **Control** (ver abajo).
Quinta porción hecha: biblioteca **Termodinámica** (ver abajo); con
ella están las seis disciplinas pedidas. Sexta porción hecha:
conectores con codos a 90°, etiqueta y puntas a elección (ver
"Conectores" abajo). Séptima porción hecha: los conectores esquivan
las formas y su tramo del medio se corre a mano, y se editan varias
formas a la vez (ver "Selección múltiple" abajo). Octava porción hecha:
estilo de texto, orden de las formas y grupos permanentes (ver "Texto,
orden y grupos" abajo). Novena porción hecha: exportar un diagrama como
imagen SVG o PNG (ver "Exportar como imagen" abajo). Décima porción
hecha: pegado de una forma a otra (ver "Pegado" abajo). Undécima
porción hecha: guías de alineación al arrastrar (ver "Guías de
alineación" abajo). Duodécima porción hecha: tamaño del lienzo a medida
(ver "Tamaño del lienzo" abajo). Decimotercera porción hecha: curvas y
piezas de gráficas de libro (ver "Curvas y gráficas" abajo).
Decimocuarta porción hecha: giro libre de los símbolos (ver "Giro libre"
abajo). Decimoquinta porción hecha: zonas sombreadas bajo una curva (ver
"Zonas sombreadas" abajo).

## Contexto

Pedido del usuario (2026-12-21), con sus palabras: "necesito un solo
sistema de dibujo de diagramas de flujo, de control, estáticos,
dinámicos, eléctricos, termodinámicos, y que sean separados de los
cálculos; el objetivo principal es hacer dibujos como en los libros de
cálculo, termo y circuitos, y después ya veremos los cálculos".

Hasta ahora el bloque "Diagrama" (ADR-0011) solo tenía figuras de
diagrama de flujo (rectángulo, rombo, elipse…), y los dibujos de
ingeniería vivían en bloques con cálculo propio (Circuito, ADR-0014;
Cuerpo libre, ADR-0015). Para dibujar una viga con sus apoyos "como en
el libro" había que usar un bloque que además resuelve reacciones y
pide valores con unidad, y no había forma de dibujar una válvula, un
bloque de control o una masa con resorte.

## Decisión

1. **Un solo bloque, "Diagrama", para dibujar todo.** Las disciplinas
   son bibliotecas de símbolos, no bloques nuevos. Cada biblioteca es
   una galería propia en la pestaña contextual Diagrama de la cinta
   (nunca una paleta dentro de la hoja; ver la regla de ADR-0014
   §Novena porción). Circuito y Cuerpo libre quedan como están: son
   los bloques que **calculan**; el diagrama solo **dibuja**.
2. **Un símbolo es datos** (`app/src/lib/shell/diagramSymbols.ts`):
   - `draw(w, h)`: primitivas (línea, rectángulo, círculo, polígono,
     trayecto) en su marco natural, paramétricas en el tamaño. No se
     escala el dibujo: estirar una viga alarga la viga, no engorda su
     trazo ni deforma su rayado.
   - `ports`: puntos de conexión en fracciones del marco natural.
   - `labelAt`: dónde va la etiqueta, en fracciones del marco natural.
   - `defaultLabel` opcional ("M" para un par, "w" para una carga).
   Mover, redimensionar, girar, voltear, enganchar y conectar los
   resuelve el editor una sola vez para todos los símbolos.
3. **Modelo guardado**: un símbolo es un `RectShape` cuyo `figure` es
   el id del símbolo (`"statics.pin"`), con `rotation?` (0, 90, 180,
   270) y `flip?`. La caja guardada siempre está alineada a los ejes y
   ya tiene ancho y alto intercambiados a 90° y 270°. Los campos son
   opcionales y nuevos: un diagrama anterior se lee igual. Un `figure`
   desconocido (un archivo de una versión futura) se dibuja como
   rectángulo, nunca se pierde.
4. **Giro y volteo exactos.** Girar 90° intercambia ancho y alto sobre
   el centro; los puntos de conexión se transforman con
   intercambios de signo, sin `cos`/`sin` de coma flotante, así un
   pasador cae exacto en el extremo de la viga. Voltear refleja lo que
   se ve izquierda↔derecha: a 90° y 270° eso equivale a voltear en el
   marco natural y dar media vuelta.
5. **Enganche por puntos de conexión.** Al arrastrar un símbolo (o al
   soltarlo desde la cinta), si alguno de sus puntos de conexión cae a
   menos de 12 unidades de un punto enganchable de otra forma (esquinas,
   extremos de línea, puntos de conexión de otros símbolos), todo el
   símbolo se traslada para que coincidan; si no, va a la grilla.
6. **Conectores a puntos de conexión.** Un símbolo seleccionado muestra
   sus manijas de conexión en sus propios puntos de conexión (no
   fuera de cada lado, como una figura de flujo). Un conector guarda
   `fromPort?`/`toPort?` (índice) y sale y llega exacto a esos puntos.
7. **Líneas con flechas, punteadas y etiqueta.** `LineShape` gana
   `arrowStart?`, `arrowEnd?`, `dashed?` y `text?`. Una fuerza y una
   cota son ítems de la biblioteca que crean una línea así (no un
   símbolo de caja): pueden ir a cualquier ángulo y se editan por sus
   extremos.
8. **Etiquetas con notación de libro, sin LaTeX completo.** `F_1`,
   `F_{AB}` (subíndice), `x^2`, `e^{-t}` (superíndice), `\theta`,
   `\Delta` (griegas) y `\dot{Q}` (punto encima). Se construyen nodos de
   texto y `<sub>`/`<sup>`, nunca `innerHTML`: el texto del usuario no
   se interpreta. La etiqueta va afuera del dibujo, junto a `labelAt`,
   y nunca gira. En cursiva y con la tipografía del documento, como una
   variable en un libro.
   Ampliado en ADR-0033: lo que va entre `$…$` es LaTeX completo
   (fracciones, raíces, sumatorias), dibujado como MathML.
9. **Estilo de tinta.** Todo el diagrama (figuras, símbolos, conectores,
   puntas) se dibuja con el color de texto del documento sobre el color
   de la página. El color de acento queda solo para la selección y
   para lo que se está por conectar. Así se imprime como un libro.

### Biblioteca Estática

Viga, apoyo articulado, apoyo de rodillo, apoyo empotrado, suelo, nudo,
flecha de fuerza (línea con punta, etiqueta "F"), par (arco con punta,
"M"), carga distribuida ("w"), carga triangular ("w_0") y cota (línea
con punta en ambos extremos, "L"). Ningún símbolo calcula nada.

### Cinta

Pestaña Diagrama: grupos "Formas" (las figuras de flujo de ADR-0011),
"Estática" (galería con la muestra de cada símbolo dibujada con el
mismo `draw()` del lienzo) y "Edición" (Conectar, **Girar 90°**,
**Voltear**, Eliminar forma). Girar y Voltear están desactivados salvo
con un símbolo seleccionado. Cada nueva biblioteca agrega su galería.

### Inspector

Para un símbolo, el campo de texto se llama "Etiqueta" y muestra la
ayuda de notación. Para una línea: Etiqueta, Flecha al inicio, Flecha al
final, Línea punteada y X1–Y2.

### Biblioteca Eléctrica (segunda porción)

Convención ANSI/IEEE 315, la de los libros de circuitos más usados:
resistencia (zigzag), capacitor, inductor, batería, fuente de voltaje
(círculo con + y −), fuente de corriente (círculo con flecha), fuente de
CA, tierra, interruptor, diodo, amperímetro, voltímetro, amplificador
operacional (tres terminales: −, + y salida), nodo de unión (punto
relleno) y conductor (una línea sin puntas cuyos extremos se enganchan
a las terminales). Todos los de dos terminales van en horizontal en su
marco natural con la terminal 0 a la izquierda; girarlos 90° los pone
en vertical con la terminal 0 (la positiva de una fuente) arriba.
Etiquetas por defecto como en el libro: R, C, L, V, v_s, i_s, S, D.

Las primitivas de dibujo ganan `text` (la A y la V de los
instrumentos). Una letra se dibuja siempre derecha: se le aplica la
transformación inversa del giro y el volteo del símbolo alrededor de su
propio punto.

El ítem de línea se llama "Conductor" y no "Cable", porque "Cable" ya
es el comando de modo del bloque Circuito y la paleta de comandos
mostraría dos iguales.

Código: cada biblioteca vive en su archivo
(`app/src/lib/shell/diagramLibraries/statics.ts`, `electrical.ts`),
con los tipos y ayudantes de dibujo en `primitives.ts`;
`diagramSymbols.ts` las reúne en `LIBRARIES`, de donde salen los
comandos `diagram.symbol.*` y una galería de la cinta por biblioteca.
Agregar una biblioteca es agregar un archivo y su entrada en
`LIBRARIES`, más sus nombres en i18n.

Pruebas: `app/tests/e2e/diagram-electrical.spec.ts` (7): la galería
ofrece los 15 ítems con su muestra; una resistencia entra en horizontal
con dos terminales y la etiqueta R; el amplificador operacional tiene
tres terminales; un amperímetro girado conserva la A derecha; una
fuente girada pone la terminal positiva arriba en el punto exacto; el
extremo de un conductor se engancha exacto a una terminal; axe sin
violaciones.

### Galerías compactas (tercera porción)

Con varias bibliotecas, la pestaña Diagrama no cabe desplegada. La
cinta ya pasaba cada grupo por tres modos según el ancho (completo,
compacto, plegado; `CollapsibleRibbon.svelte`), pero en modo compacto
una galería se volvía un menú de texto: se perdía el dibujo de cada
símbolo y el arrastre al lienzo. Ahora, en modo compacto, una galería de
fichas que se arrastran (`items` con `onDragStart`) se muestra como en
Word: las primeras cuatro fichas y un botón "Más: <galería>" que abre un
panel con todas. Las fichas del panel se arrastran igual; el panel se
cierra al agregar con un clic, en cuanto empieza un arrastre (para
dejar el lienzo a la vista), con Escape (el foco vuelve al botón), con
un clic fuera o cuando el foco sale. Las galerías de notación
matemática no cambian.

Orden de compactación de la pestaña Diagrama: primero Edición
(prioridad 8; solo pierde los textos), después las bibliotecas
(prioridad 9) y al final Formas (10).

Pruebas: `app/tests/e2e/ribbon-compact-gallery.spec.ts` (6) a 700 px.

### Bibliotecas Dinámica y Control (cuarta porción)

**Dinámica** (figuras de Hibbeler, Beer–Johnston, Meriam): masa (con la
*m* adentro), resorte (*k*), amortiguador (*c*), polea (eje y cuatro
puntos de tangencia), cuerda (línea sin puntas), plano inclinado con su
arco de ángulo (*θ*), techo o soporte rayado, péndulo (*L*), velocidad
(*v*) y aceleración (*a*) como flechas, velocidad angular (*ω*, el mismo
arco que el par de Estática) y ejes coordenados *x*, *y*.

**Control** (diagramas de bloques de Ogata, Nise, Dorf): bloque G(s),
integrador 1/s, ganancia (triángulo con *K*), sumador (círculo con ×,
signo + en la entrada izquierda y − en la de abajo, la realimentación
negativa del libro; girar o voltear lo adapta), punto de bifurcación y
señal (flecha).

Cambios de base:
- `labelInside`: la etiqueta va adentro, centrada en `labelAt` (masa,
  bloques, ganancia), y se edita ahí con doble clic.
- Primitiva `text` con `italic` y `canvasOnly`.
- Las miniaturas de la cinta muestran la etiqueta por defecto de los
  símbolos con etiqueta interior y de las flechas (G(s) e 1/s, *v* y *a*
  serían iguales sin ella). El texto que se ve en una miniatura forma
  parte del nombre del botón ("Bloque G(s)", "Integrador 1/s"), como
  pide WCAG 2.5.3 (axe `label-content-name-mismatch`); las letras de
  los ejes van solo en el lienzo.

Orden de las galerías: Formas, Estática, Dinámica, Eléctrica, Control.
A 1366 px caben todas desplegadas; a 700 px todas se compactan con su
botón "Más" y siguen a la vista.

Pruebas: `app/tests/e2e/diagram-dynamics-control.spec.ts` (10).

### Biblioteca Termodinámica (quinta porción)

Figuras de Çengel–Boles y Moran–Shapiro: cilindro con pistón (la
etiqueta va adentro, en el gas), frontera del sistema (rectángulo
punteado), recipiente (esquinas redondeadas), turbina (se abre hacia la
salida, eje de trabajo a la derecha), compresor (se cierra hacia la
salida, eje a la izquierda), bomba (con su boquilla tangente),
intercambiador de calor (carcasa con tubo en zigzag; sirve de caldera,
condensador o evaporador), válvula de estrangulamiento, depósito térmico
(doble borde, T_H adentro), máquina térmica (círculo, MT adentro) y
flechas de calor Q̇, trabajo Ẇ y flujo másico ṁ.

Cambios de base:
- Estilo de primitiva `dash` (trazo punteado sin relleno).
- `hideIconLabel`: la miniatura no escribe la etiqueta cuando ese texto
  no está en el nombre del botón (T_H en "Depósito térmico"; WCAG
  2.5.3).
- `\dot{X}` usa la letra precompuesta de Unicode cuando existe (ṁ, Ẇ,
  ẋ…): letra + punto combinable queda corrida en cursiva. Q̇ no tiene
  precompuesta y sigue combinable.

Con seis galerías, la pestaña Diagrama solo cabe desplegada en un
monitor grande (1920 px). Orden de compactación: primero las bibliotecas
(prioridad 9: cada una queda con cuatro fichas y su panel "Más"),
después Formas y Edición (10), que mantiene sus botones con nombre
(pedido de la porción "primero un editor"). A 1024 px todas las galerías
están compactas; por debajo, las primeras bibliotecas pasan a menú de
texto (se agrega con clic, sin arrastre). El helper de pruebas
`clickRibbonCommand` abre el panel "Más" cuando la ficha no está a la
vista.

Pruebas: `app/tests/e2e/diagram-thermo.spec.ts` (6).

### Conectores (sexta porción)

Un diagrama de bloques o un ciclo de libro se dibuja con flechas en
ángulo recto. `ConnectorShape` gana `route` ("straight" u
"orthogonal"), `arrowStart`, `arrowEnd` (sin el campo: punta al final,
como antes), `dashed` y `text`. Los conectores nuevos son ortogonales;
uno guardado antes, sin `route`, sigue recto.

Ruteo (`orthogonalRoute`, puro): sale de la punta de origen en la
dirección del lado de la caja en que está (un punto de conexión en el
lado derecho sale a la derecha; uno que no está en un lado, como el eje
de una polea, sale hacia la otra punta), avanza un tramo corto, une con
codos a 90° (un codo si las direcciones son perpendiculares, dos con el
tramo del medio a mitad de camino si son paralelas) y entra a la otra
punta desde afuera de su lado. Se quitan puntos repetidos y alineados:
dos puertos a la misma altura quedan unidos por un solo tramo. Sin
punto de conexión, el conector sale del medio del lado que mira a la
otra forma, sobre su contorno real.

Dibujo: un trazado de dos puntos sigue siendo `<line>`; con codos,
`<polyline>` (las puntas se orientan con el primer y el último tramo).
La etiqueta va junto al medio del tramo más largo, con la misma
notación de libro, y se edita con doble clic sobre el conector o en el
Inspector, que además ofrece "Codos a 90°", "Flecha al inicio", "Flecha
al final" y "Línea punteada".

Límite conocido (resuelto en la séptima porción, ver abajo): el ruteo
solo miraba las dos puntas; un codo podía pasar por encima de una
tercera forma.

Pruebas: `app/tests/e2e/diagram-connectors.spec.ts` (6). Las pruebas
anteriores que leían `x1`/`y2` de un conector leen ahora sus puntas con
un helper que entiende `<line>` y `<polyline>`.

### Selección múltiple y conectores que esquivan (séptima porción)

Lo que más se extrañaba frente a draw.io: mover un circuito armado pieza
por pieza.

**Selección múltiple.** Un recuadro sobre el lienzo vacío selecciona las
figuras, símbolos y líneas que quedan enteros adentro; Mayús o Ctrl+clic
agrega o quita una forma. La selección de varias formas es, como la
simple, estado de interfaz por id de bloque (`groupByDiagram`), nunca un
atributo del nodo. Cada forma del grupo se marca con un recuadro
punteado un poco más grande (el contorno de la propia caja quedaba
tapado por el borde de un bloque). Con varias formas no hay manijas ni
puntos de conexión; el Inspector dice cuántas son y qué se puede hacer.

**Mover, borrar, copiar.** Arrastrar una forma del grupo mueve el grupo:
la que se agarró se ajusta a la grilla y las demás se trasladan lo
mismo, en un solo paso de deshacer (un clic sin arrastre la deja sola).
Supr borra la selección y sus conectores. Ctrl+C copia las formas y los
conectores que unen dos de ellas a un portapapeles interno de la
aplicación (el del sistema no sabe de formas), compartido entre
diagramas; Ctrl+V pega corrido una celda, deja lo pegado seleccionado y
pegar de nuevo sigue en escalera; Ctrl+D (o Duplicar en la cinta) hace
lo mismo sin tocar el portapapeles. Las flechas mueven una celda; con
Mayús, una unidad.

**Teclado.** Antes, con una figura seleccionada, Supr borraba el bloque
entero: la tecla iba al documento, que tenía el bloque como selección.
Ahora una extensión aparte (`DiagramKeys`, prioridad alta, para ver la
tecla antes que el mapa de teclas base) pasa la tecla al diagrama cuando
el bloque es la selección del documento y hay formas seleccionadas en
su lienzo; si no, la tecla sigue su camino. Un clic en el lienzo deja el
bloque seleccionado y el foco en el documento (aunque viniera de un
campo del Inspector), y los comandos del diagrama en la cinta devuelven
el foco al documento después de cerrar su menú.

**Alinear y Repartir** (grupo Organizar): alinean por el borde o el
centro de la caja que contiene a todas (como Word y draw.io); Repartir
deja las de los extremos y pone las demás a igual distancia, en el orden
de sus centros. Funciones puras (`alignedShapes`, `distributedShapes`).
Son dos menús chicos con nombre (en la octava porción, Repartir pasa
adentro de Alinear) y prioridad 9: con poco ancho se
compactan antes que Edición. Con siete grupos, la pestaña entera solo
cabe desplegada en un monitor de 2560 px; a 1920 px Estática ya muestra
cuatro fichas y su panel "Más".

**Conectores que esquivan.** El trazado de siempre (tramo del medio a
mitad de camino) se usa si no pasa por ninguna forma. Si pasa, se busca
el camino ortogonal más corto, con cada codo penalizado (40 unidades,
para preferir menos codos), sobre la grilla que forman los bordes de las
otras formas, agrandadas 12 unidades, y las dos puntas (Dijkstra con
estado nodo y dirección; módulo puro `diagramRouting.ts`). La forma de
una punta no cuenta como obstáculo si esa punta sale de adentro (un
nudo, el eje de una polea). Sin camino, queda el trazado de siempre.

**Tramo del medio a mano.** Un conector con codos seleccionado que sale
y entra por el mismo eje muestra un cuadrito en su tramo del medio;
arrastrarlo lo corre (ajustado a la grilla) y queda guardado en `mid`
(x si sale en horizontal, y si en vertical): fijado a mano, ya no
esquiva solo. Apagar y prender "Codos a 90°" lo vuelve a automático. El
doble clic sobre el cuadrito sigue editando la etiqueta.

Límites: el recuadro no selecciona conectores sueltos (siguen a sus
formas); un conector con un solo codo no tiene tramo del medio que
correr.

Pruebas: `app/tests/e2e/diagram-arrange.spec.ts` (12).

### Texto, orden y grupos (octava porción)

**Estilo de texto.** Figuras, símbolos, líneas y conectores guardan,
opcionales, `textSize` (chico 0,8×, normal, grande 1,4×, muy grande
1,9× del tamaño de siempre), `bold` e `italic`. Sin el campo, todo queda
como antes: el texto de una figura derecho y la etiqueta de un símbolo,
una línea o un conector en cursiva, como una variable de libro. La caja
de una etiqueta crece con la letra, así no la recorta. El editor de
texto en el lugar usa el mismo estilo. Se elige en el Inspector (tamaño
de letra, Negrita, Cursiva), junto a los demás datos de la forma; con
varias formas seleccionadas, cambia el de todas.

**Orden.** El orden del arreglo de formas es el orden de dibujo: lo de
más adelante tapa lo de atrás. El menú Orden (Traer al frente, Traer
adelante, Enviar atrás, Enviar al fondo; función pura `reorderedShapes`)
mueve la selección conservando el orden entre sus formas; los
conectores siempre van debajo. Se nota en las figuras con relleno
(rectángulo, elipse, rombo…): los símbolos de libro son de trazo y se
ven uno a través del otro, como en un libro. Rellenarlos no se hizo:
varios tienen trazos abiertos (resortes, zigzags) que un relleno
estropearía.

**Grupos.** Agrupar (Ctrl+G) pone un mismo `group` a la selección (si
alguna ya estaba en un grupo, el nuevo lo reemplaza); Desagrupar
(Ctrl+Mayús+G) lo quita. Un clic en una forma de un grupo selecciona el
grupo entero y arrastrarla lo mueve; el doble clic sigue escribiendo en
esa forma. Mayús+clic agrega o quita el grupo entero; un recuadro lo
toma solo si queda entero adentro. Copiar un grupo pega otro grupo,
independiente. El grupo seleccionado se marca, además, con su caja
entera. Para cambiar una sola forma de un grupo, se desagrupa.

**Cinta.** El grupo Organizar queda con tres menús chicos con nombre:
Alinear (que ahora incluye Repartir, como en Word), Orden y Grupos (el
menú no se llama "Agrupar" para no repetir el nombre de su comando).
Ocupa dos columnas, así que su prioridad baja a 8: con poco ancho es lo
primero que se recoge (a 1024 px queda en un solo menú "Organizar") y
las bibliotecas conservan su panel "Más".

Pruebas: `app/tests/e2e/diagram-text-order-group.spec.ts` (7).

**Capas** (después): el orden de dibujo es primero por capa y luego por
este orden; ver ADR-0035.

### Exportar como imagen (novena porción)

El grupo Lienzo (antes Imagen) de la pestaña Diagrama tiene el menú **Exportar imagen**
con dos comandos: Exportar como SVG (vectorial, para un informe, una
presentación o editarlo en otro programa) y Exportar como PNG (al triple
del tamaño del dibujo, nítido al imprimir, sobre blanco como la hoja).
En escritorio se guarda con el diálogo del sistema (permiso nuevo
`fs:allow-write-file`, para los bytes del PNG); en el navegador, como
descarga, sin acentos en el nombre porque Chromium descarta un nombre
con acentos. Nombre sugerido: "<título del documento> - diagrama".

La imagen es lo que se ve en la hoja (`diagramExport.ts`): el lienzo se
dibuja un instante sin selección, manijas ni modo Conectar, se copia el
SVG con los colores del estilo calculado puestos como atributos (el
archivo no lleva la hoja de estilos de la app) y se quitan la
cuadrícula, el borde y las áreas de clic. Se recorta a lo dibujado con
un margen de 12. El texto, que en el lienzo es HTML dentro de un
`foreignObject` (por el ajuste de línea y los subíndices), pasa a
`<text>` de SVG palabra por palabra, en el lugar exacto en que el
navegador lo puso; así el SVG se abre igual en cualquier programa y el
PNG se dibuja sin HTML. Las tipografías se nombran (STIX Two Text, IBM
Plex Sans, con sus respaldos), no se incrustan: un programa sin ellas usa
el respaldo. Exportar no cambia el documento.

Pruebas: `app/tests/e2e/diagram-export.spec.ts` (4).

### Pegado (décima porción)

La restricción que pide un dibujo de libro: lo que se suelta enganchado
a un punto de otra forma queda **pegado** ahí y la sigue cuando esa se
mueve (arrastre, Inspector, flechas, alinear), gira o cambia de tamaño.
El apoyo sigue al extremo de la viga, la flecha de una fuerza al
cuerpo, el resorte a la masa, el extremo de un cable al borne. Las
cadenas valen (el resorte a la masa y la masa al carro); un ciclo no se
crea nunca.

**Cuándo se pega.** Al soltar algo cuyo punto quedó, por el enganche que
ya existía (`snapByPorts`, `snapAnchor`), exactamente encima de un punto
de otra forma: una esquina de su caja, un punto de conexión de su
símbolo o un extremo de su línea. Un símbolo se pega por su punto de
conexión y se traslada entero. Una línea soltada entera se pega por el
extremo que cayó encima y se traslada (una fuerza); un extremo
arrastrado se pega solo y se estira (un cable), y puede pegarse cada
extremo a algo distinto. Una figura sin puntos de conexión (rectángulo,
rombo…) no se pega: tocar otra figura al acomodarlas no debe atarlas.
Escribir coordenadas en el Inspector no pega.

**Cuándo se despega.** Al mover la forma pegada por su cuenta, sin su
madre (arrastrarla lejos, el Inspector, las flechas), salvo que su
punto siga encima del de la madre; al borrar la madre; con **Despegar**
(menú Grupos de Organizar). Girarla o voltearla no la despega: vuelve a
quedar con el mismo punto en su lugar. Copiar la madre con la hija pega
la copia a la copia; copiar solo la hija la deja suelta.

**Cómo se ve.** Al seleccionar una forma pegada, su punto pegado se
marca con un punto de acento y el Inspector dice "Pegado a Viga" (o a lo
que sea); al arrastrar, el mismo punto muestra dónde quedaría pegada si
se suelta ahí. La imagen exportada no lleva la marca.

**Datos.** `RectShape` y `LineShape` llevan, opcional, `glue: [{ to,
at, self }]`: la forma madre, su punto (`{ corner }`, `{ port }` o `{ end
}`) y el punto propio (`{ port }` o `{ end, stretch }`). Un diagrama
anterior no tiene pegados y se ve igual. Funciones puras en
`diagramGlue.ts`: `detectGlue` (al soltar), `resolveGlue` (las hijas
siguen a sus madres) y `settleGlue` (después de cualquier cambio, qué
pegados siguen valiendo), que corre en cada cambio del diagrama, así
todo queda en un solo paso de deshacer.

No se hizo todavía: restricciones de distancia o de igual tamaño.

Pruebas: `app/tests/e2e/diagram-glue.spec.ts` (8).

### Guías de alineación (undécima porción)

Como en draw.io: al arrastrar una forma (o varias juntas), si su borde
izquierdo, su centro o su borde derecho queda a 6 unidades o menos del
de otra forma, se alinea exacto; lo mismo arriba, al medio y abajo. Una
guía punteada de acento une, de punta a punta, todas las formas que
quedaron sobre esa línea, y desaparece al soltar. El orden de
preferencia: un punto de enganche de otra forma (esquina, punto de
conexión, extremo; y el pegado que trae) gana; si no, la guía en cada
eje; en el eje sin guía, la grilla. El radio (6) es menor que media celda
de la grilla (20), así que lejos de todo se sigue soltando en la grilla.
Varias formas arrastradas se alinean como una sola caja. No se aplica
al cambiar el tamaño ni al arrastrar el extremo de una línea (ahí manda
el enganche a ángulos). Función pura `alignToOthers` en
`diagramGuides.ts`. La imagen exportada no lleva las guías.

Pruebas: `app/tests/e2e/diagram-guides.spec.ts` (3).

### Tamaño del lienzo (duodécima porción)

Cada diagrama guarda su ancho y alto (atributos `width` y `height` del
nodo, en unidades; 1 unidad = 1 px a tamaño natural). Uno anterior no
los tiene y mide 560 × 360, como siempre. Se cambian de tres maneras:

- En el Inspector, sin ninguna forma seleccionada: Ancho del lienzo y
  Alto del lienzo.
- Arrastrando las manijas del borde derecho, del de abajo o de la
  esquina, que aparecen con el bloque seleccionado y ninguna forma.
- Con **Ajustar al dibujo** (grupo Lienzo de la cinta): corre el dibujo
  para dejar dos celdas de margen arriba y a la izquierda y deja el
  lienzo justo alrededor, con otras dos abajo y a la derecha.

Siempre en la grilla (múltiplos de 20), entre 160 × 100 y 2000 × 3000, y
nunca más chico que lo dibujado: achicar no recorta ni borra nada. Cada
cambio es un paso de deshacer. El lienzo se ve a tamaño natural; si es
más ancho que la columna de texto, se achica entero para caber, con las
mismas proporciones (y la imagen exportada sale a su tamaño). Achicar
desde la izquierda o desde arriba no se ofrece: Ajustar al dibujo cubre
ese caso sin mover coordenadas a mano.

**Cinta.** Ajustar al dibujo y Exportar imagen comparten el grupo Lienzo
(prioridad 8): un grupo aparte para cada uno no cabía a 1024 px sin
recoger las bibliotecas.

Pruebas: `app/tests/e2e/diagram-canvas.spec.ts` (7).

### Curvas y gráficas (decimotercera porción)

**Curvas.** Una línea puede llevar `bend`: entonces es una curva suave
(Bézier cuadrática) de un extremo al otro, cuyo punto del medio queda
`bend` unidades a un costado de la recta (positivo a la izquierda de ir
del extremo 1 al 2). Se dobla arrastrando el punto de acento de su
medio, o escribiendo la Curvatura en el Inspector (0 es recta; con el
campo escrito, cualquier línea se vuelve curva). Conserva todo lo de una
línea: extremos con manija, puntas de flecha, punteada, etiqueta (que va
afuera de la panza), pegado de sus extremos, guías y exportar. Sin el
campo, una línea es una recta como siempre. Geometría pura en
`diagramCurves.ts` (`curvePath`, `curveMid`, `curveBounds`,
`bendToward`).

**Piezas de gráficas** (`diagramLibraries/graphs.ts`), para un diagrama
P-v o T-s de termodinámica o una función de cálculo; solo dibujo, no
grafican datos (eso es el bloque Gráfica):

- En **Formas**: Curva (sin punta), Ejes (origen abajo a la izquierda,
  con flechas; la etiqueta "P, v" nombra el eje vertical y el
  horizontal) y Punto (con su número, "1").
- En **Termodinámica**: Curva de proceso (con punta, el sentido del
  proceso) y Campana de saturación (líquido y vapor saturados, con el
  punto crítico arriba).

Para varias etiquetas en un símbolo, `SymbolDef.labelSlots`: el texto
se separa por comas y cada parte va en su punto.

**Por qué no una biblioteca "Gráficas" aparte.** Se probó: a 1024 px una
sexta galería no cabía y Estática y Dinámica se recogían en un menú.
Repartidas en Formas (lo general) y Termodinámica (lo de termo), no
ocupan ancho nuevo.

No se hizo todavía: zonas sombreadas (el área bajo una curva) y puntos
de quiebre en una curva (una curva pasa por sus dos extremos y una
panza; para formas más complejas se encadenan varias, pegadas por sus
extremos).

Pruebas: `app/tests/e2e/diagram-curves.spec.ts` (6).

### Giro libre (decimocuarta porción)

Un símbolo gira cualquier ángulo sobre su centro (un bloque sobre un
plano inclinado a 30°, una fuerza oblicua): con el campo **Ángulo (°)**
del Inspector, o arrastrando la **manija redonda** de arriba del símbolo
seleccionado (de a 15°; con Alt, de a 1°). Girar 90° y Voltear siguen:
Girar suma 90° y Voltear, como un espejo, invierte la inclinación.

Modelo: el ángulo total se reparte en el cuarto de vuelta más cercano
(`rotation`, como antes: la caja intercambia ancho y alto, exacta) y lo
que sobra entre −45° y 45° (`tilt`, nuevo y opcional). Así los diagramas
anteriores no cambian y a 0/90/180/270° todo sigue exacto sin coma
flotante. Con `tilt`, los puntos de conexión se giran y se redondean a
milésimas (el pegado sigue coincidiendo); la caja de guías, ajustar el
lienzo y seleccionar es la que encierra la forma girada; las manijas de
tamaño giran con el símbolo y, al arrastrarlas, la esquina o el lado
opuesto queda quieto. Las etiquetas siguen derechas (se leen), en su
punto girado.

Figuras básicas (rectángulo, elipse, rombo…; porción posterior): no
tienen marco natural, así que todo el ángulo es `tilt` (entre −180° y
180°) y la caja no cambia; su texto gira con ellas; Girar 90° suma 90°;
Voltear no aplica. Un conector recto se recorta contra el borde girado;
uno con codos sale del medio del lado de la caja sin girar (pendiente).

Pruebas: `app/tests/e2e/diagram-rotate.spec.ts` (5).

### Zonas sombreadas (decimoquinta porción)

Una línea o curva puede llevar `shadeTo`: se sombrea (un tono suave de
la tinta, debajo del trazo) el área entre ella y la horizontal
y = `shadeTo`, con sus bordes verticales en los extremos: el trabajo de
frontera bajo un proceso en un diagrama P-v, el calor en un T-s, la
integral bajo una función. En el Inspector, **Sombrear debajo** la
prende hasta el eje horizontal de los **Ejes** que tenga abajo (el más
cercano que cubra su punto medio; si no hay, 40 más abajo de su punto
más bajo), y **Sombra hasta y** la ajusta. En Termodinámica, **Área bajo
la curva** es una curva de proceso que ya llega sombreada.

`shadeTo` es una y absoluta (el eje no se mueve si se edita un extremo);
mover la línea entera (arrastrar, flechas, el pegado) la corre con ella.
La caja de la línea (guías, ajustar el lienzo, exportar) incluye la
sombra.

No se hizo todavía: el área encerrada por un ciclo (varias curvas que
cierran una figura) y rayado en vez de tono.

Pruebas: en `app/tests/e2e/diagram-curves.spec.ts` (2 más, 8 en total).

### Trazo y relleno (decimosexta porción)

En el Inspector, **Grosor de línea** (Fino, Normal, Grueso) para
figuras, símbolos, líneas, curvas y conectores, y **Relleno** para las
figuras: Blanco (la hoja, como siempre), Sin relleno (se ve lo de
atrás; se sigue tomando con el ratón) y cinco tonos claros (gris, azul,
verde, amarillo, rojo) mezclados con el color de la hoja, para que
sigan suaves en el tema oscuro. Con varias formas seleccionadas, el
grosor va a todas y el relleno solo a las figuras. Se guardan como
`stroke` y `fill` (sin el campo: normal y la hoja); el archivo exportado
los lleva como atributos.

Pruebas: `app/tests/e2e/diagram-style.spec.ts` (4) y una más en
`diagram-export.spec.ts` (relleno, grosor y sombra en el SVG).

### Área de un ciclo (decimoséptima porción)

Para un ciclo (Carnot, Otto, Rankine en P-v o T-s): se seleccionan las
líneas y curvas que lo forman y **Grupos > Sombrear ciclo** sombrea lo
que encierran. El comando solo se habilita si encadenadas por sus
extremos (a 3 unidades o menos) cierran una figura; el contorno
(`cyclePath` en `diagramCurves.ts`) recorre cada tramo en el sentido que
haga falta, curvas incluidas. La primera línea guarda a las demás en
`cycle`; la sombra se recalcula en cada dibujo, así que sigue a las
curvas cuando se mueven o se doblan, desaparece si el ciclo se abre y
vuelve al cerrarlo. Se quita destildando **Área del ciclo sombreada** en
el Inspector de esa línea.

Pruebas: en `app/tests/e2e/diagram-curves.spec.ts` (2 más, 10 en total).

### Plantillas (decimoctava porción)

Menú **Plantilla** del grupo Lienzo: dibujos de libro ya armados con las
piezas de siempre (`diagramTemplates.ts`), para empezar de ahí: Diagrama
P-v (expansión 1→2 con W_b sombreado), Diagrama T-s con campana, Viga
simplemente apoyada (apoyos A y B, carga F y cota L), Bloque en plano
inclinado (30°, con su peso mg) y Circuito RC en serie (fuente,
resistencia y capacitor unidos por conectores entre terminales). Al
insertarla: ids nuevos, debajo de lo que ya haya (si hay algo), las
piezas que se tocan quedan pegadas (`detectGlue`), el lienzo crece si
hace falta y la plantilla queda seleccionada; todo en un paso de
deshacer. Son solo dibujo, sin cálculos.

Cinta: el menú suma ancho al grupo Lienzo; a 1600 px las galerías ya se
compactan (con botón "Más") para que Edición conserve los nombres de sus
botones; a 1920 px todo se ve entero.

Pruebas: `app/tests/e2e/diagram-templates.spec.ts` (4).

## Consecuencias

- Agregar una biblioteca es agregar datos y una galería, no tocar la
  interacción.
- El bloque Cuerpo libre y el símbolo "Viga" se parecen pero no se
  conectan: dibujar no da reacciones. Si más adelante se quiere
  calcular desde un dibujo, será una decisión aparte.
- No hay Rust: esto es geometría de dibujo, no lógica científica
  (mismo criterio que ADR-0011).

## Pruebas

`app/tests/e2e/diagram-statics.spec.ts` (11 pruebas): la galería ofrece
los 11 símbolos con su muestra; un clic agrega el símbolo seleccionado
con su tamaño y nombre y en tinta, con 8 manijas en sus puntos de
conexión; un apoyo soltado cerca de la viga se engancha por su pasador
a la esquina exacta; Girar y Voltear conservan el centro y deshacer
los revierte; Girar y Voltear no se ofrecen para una figura de flujo;
fuerza y cota llevan sus puntas; las etiquetas muestran subíndices y
griegas y nunca interpretan HTML; un conector desde el extremo de la
viga sale exacto de ese punto; axe sin violaciones.
