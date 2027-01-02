# Changelog

Formato libre por ahora (el proyecto todavía no tiene releases). Cuando se
publique una v1.0 se adoptará [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased] — M00–M09 cerrados; fase Word (Buscar/Reemplazar) nueva
- Química, segunda parte (ADR-0114): cadena en zigzag de un arrastre (muestra cuántos enlaces lleva); cargas + y − y pares de electrones en el lado libre del átomo (herramientas o teclas +, −, punto); flechas de mecanismo que van de un par, un enlace o un átomo a otro y siguen a la molécula; Insertar › Molécula abre un diagrama listo con la pestaña Química. Esquema 52.
- Pestaña Química (ADR-0113): herramientas de enlace (sencillo, doble, triple, cuña, cuña punteada), anillos de un clic (sueltos, en un átomo o fusionados a un enlace; benceno de Kekulé) y átomos (C, H, N, O, S, P, F, Cl, Br, I). Vista previa de lo que hará el clic y resaltado de lo que está bajo el puntero; teclas sobre el átomo o el enlace de abajo (letra del elemento, 1/2/3, w, h, Suprimir). El símbolo queda con su primera letra sobre el átomo y los enlaces se recortan en la letra. Corregido: en el modo Molécula una letra ya no reemplaza el diagrama. Esquema 51.
- Molécula (ADR-0112): dibujar moléculas enlace por enlace, como ChemDraw. Clic: un enlace a 120° de los del átomo (cadena en zigzag); arrastre: de a 30°; el final se une a un átomo cercano (anillos); clic en un enlace: doble, triple, sencillo; doble clic en un átomo: su símbolo. Esquema 50.
- Panel «Más» de las galerías de símbolos con encabezados por disciplina (ADR-0111): Térmica y fluidos muestra Termodinámica, Fluidos, Transferencia de calor, Procesos químicos y Química orgánica, cada una bajo su nombre.
- Química orgánica (ADR-0110), en la galería Térmica y fluidos: anillos (benceno de Kekulé y aromático, ciclohexano, ciclopentano, naftaleno, silla), cadena en zigzag, enlaces doble, triple y en cuña, carbonilo, proyecciones de Fischer y de Newman, y flechas de reacción, equilibrio, retrosíntesis y mecanismo.
- Procesos químicos (ADR-0109), en la galería Térmica y fluidos: columna de destilación con condensador, reflujo y rehervidor; columnas de platos y empacada; reactores agitado, con chaqueta y tubular; tambor separador; intercambiador de tubos y coraza; ciclón, e instrumentos de ISA-5.1 en campo y en tablero.
- Dibujo técnico (ADR-0108), en la galería Dinámica: vistas ortogonales que se corresponden, corte rayado, plano de corte, cotas con tolerancia y de diámetro, línea de centro (raya y punto, nueva), círculo con ejes, acabado superficial y soldadura de filete.
- Transferencia de calor (ADR-0107), en la galería Térmica y fluidos: pared compuesta con su perfil de temperatura, red de resistencias térmicas, aleta con su perfil, tubo aislado, capa límite de convección y radiación de una superficie.
- Señales y respuesta (ADR-0106), en la galería Control: escalón, impulso, rampa, senoide, ondas cuadrada y triangular, decaimiento exponencial, respuesta al escalón y diagrama de Bode, trazadas con su fórmula.
- Armaduras y marcos (ADR-0105), en la galería Estática: Pratt, Howe, Warren y de techo con sus apoyos y la letra de cada nudo, marco en A y cable con cargas.
- Fasores y potencia (ADR-0104), en la galería Eléctrica: diagrama fasorial, triángulos de potencias y de impedancias, fasores trifásicos y conexiones en estrella y en delta. Los rótulos de los dibujos aceptan `\varphi`, `\varepsilon` y `\vartheta`.
- Vectores en el espacio (ADR-0103), en la galería Estática: ejes x, y, z, vector con sus componentes, ángulos directores, vectores unitarios i, j, k, fuerza en la diagonal de una caja y producto cruz.
- Máquinas y mecanismos en el dibujo (ADR-0102), en la galería Dinámica: biela-manivela, cuatro barras, engranes, disco que rueda, bloque con fricción, transmisión por banda, leva y seguidor.
- Índice de ejemplos (ADR-0101, esquema 49): en Referencias › Índices, junto a los de figuras y tablas; lista cada ejemplo resuelto con su título y su hoja, y sale en Word y en LaTeX (`\listofexamples`).
- Figuras de resistencia de materiales (ADR-0100), en la galería Estática: secciones rectangular, I, T, canal y circular hueca con su centroide y ejes centroidales, elemento de esfuerzos, círculo de Mohr y viga deformada.
- Figuras de mecánica de fluidos (ADR-0099): depósito abierto con su ▽, manómetro en U, piezómetro, tubo de Pitot, tubo de Venturi, compuerta sumergida con la presión hidrostática, tubería, codo, te y reducción. La galería «Termodinámica» pasa a llamarse «Térmica y fluidos».
- Más bloques de control (ADR-0098): función de transferencia escrita como fracción, controlador PID, controlador, planta, sensor, derivador, retardo, saturación, zona muerta, muestreador, retenedor de orden cero y sumador (+ +). Una fracción `\dfrac` en una etiqueta sale a tamaño completo.
- Más símbolos de circuitos (ADR-0097): fuentes dependientes, potenciómetro, capacitor electrolítico, fusible, lámpara, LED, Zener, transformador, motor, transistores NPN/PNP y MOSFET N/P, compuertas lógicas y flip-flop D, en la galería Eléctrica del diagrama.
- Fórmulas en tablas (ADR-0096, esquema 48): Herramientas de tabla › Datos › Fórmula pone en la celda un campo como el de Word (`=SUMA(ARRIBA)`, `=A2*B2`, `=PROMEDIO(B2:B5)`), calculado en el núcleo y actualizado solo en la app de escritorio; el Inspector cambia la fórmula y los decimales; sale a Word como campo que F9 actualiza.
- Sinónimos (ADR-0095): Revisar › Sinónimos o Mayús+F7 muestra los sinónimos de la palabra del cursor, de un diccionario en español incluido en la app (sin red); elegir uno la reemplaza.
- Control de cambios en ecuaciones, diagramas, figuras y código (ADR-0094): editarlos los marca «Cambió», borrarlos los deja tachados e insertarlos los marca agregados; se aceptan o rechazan como el texto.
- Historial de versiones (ADR-0093): al guardar queda una copia fechada en el equipo (50 por documento). Archivo › Información las lista: «Abrir copia» la abre aparte y «Comparar» marca lo que cambió desde entonces; rechazar todo vuelve a esa versión.
- Corregido: aceptar o rechazar cambios justo después de comparar se deshacía junto con la comparación (y lo pegado antes).
- Responder comentarios (ADR-0092, esquema 47): Revisar › Responder escribe en el Inspector una respuesta con tu nombre y la fecha; la lista dice cuántas respuestas hay. Salen y vuelven de Word como hilo.
- Comparar versiones también marca ecuaciones, figuras (y su pie), diagramas y código (ADR-0091, esquema 46): agregado, quitado o cambiado, con filete y rótulo; se recorren, aceptan y rechazan en Revisar como el texto, y rechazar devuelve el de antes.
- Exportar a ePub lleva portada: la de la portada del documento, como imagen, con la tipografía del libro.
- Repaginar es más rápido en un libro grande: en 277 páginas, Enter se asienta en 0.6 s (antes 0.9), abrir tarda 2.2 s (antes 2.8) y cada tecla ~33 ms (antes ~53). Viudas y huérfanas se corrigen en todo el libro (antes, después de 50 quedaban sin corregir).
- Corregido: en la paleta de comandos (Ctrl+K), con el puntero quieto sobre la lista, Enter a veces no hacía nada después de filtrar.
- Escribir en un libro grande es más ágil: en 277 páginas, de ~89 a ~53 ms por tecla. Ya no se recalculan con cada tecla la numeración, las citas, las respuestas, el conteo de palabras, el esquema ni la cinta.
- Corregido: tras un Enter en un libro grande la paginación tardaba en asentarse (7 pasadas, ahora 3; 276 páginas: 1.8 s → 1.1 s). Un párrafo partido entre hojas con citas, referencias a ecuaciones o llamadas de nota ya se mide con ellas; el resto del párrafo en la hoja siguiente no deja renglones de más; una fila de tabla que empieza hoja conserva su relleno.
- Rendimiento con un libro grande (ADR-0087): banco nuevo (`tests/perf`). En un libro de 276 páginas, escribir al principio pasó de 8.4 s a ~95 ms por tecla y abrir de 8.2 s a 3.1 s: la paginación guarda los renglones de cada párrafo, repagina en la pausa de escritura, el libro ya no se serializa con cada tecla la ortografía revisa solo lo nuevo y al abrir los párrafos se miden en lote. Corregir viudas y huérfanas retoma el reparto desde la hoja que cambia en vez de repetirlo entero.
- Edición del alumno y del profesor (ADR-0088, esquema 45): Referencias › Solución escribe la solución completa de un problema en la hoja; Revisar › Edición del profesor la muestra (hoja, impresión, Word, LaTeX, HTML, ePub) y apagada no sale. Revisar › Crear solucionario abre un documento con cada problema, su respuesta y su solución, por capítulo.
- Revisar antes de publicar (ADR-0089): Revisar › Publicar lista referencias cruzadas y citas rotas, figuras y tablas sin título o sin citar, referencias sin cita, títulos y notas vacíos, cambios y comentarios pendientes; «Ir» lleva a cada uno.
- Termodinámica (ADR-0090): tobera, difusor, cámara de mezcla, cámara de combustión, cámara de evaporación instantánea y ventilador en la galería, con sus puntos de conexión.
- Exportar a ePub (ADR-0086): Archivo › Exportar a ePub, libro electrónico EPUB 3 con un archivo por capítulo, índice, ecuaciones en MathML y figuras; pasa EPUBCheck sin errores.
- Bibliografía autor-año de LaTeX en español (ADR-0086): `plainnat-es.bst` va en el paquete exportado.
- Bibliografía de LaTeX en español (ADR-0082): con BibTeX numérico, `babelbib` escribe «edición», «En», «páginas».
- Igualar tamaño al redimensionar formas (ADR-0083): el borde se pega al ancho o alto de otra forma, o a sus bordes y centro, con cotas; Alt, libre.
- Exportar a HTML (ADR-0084): Archivo › Exportar a HTML, un solo archivo que se abre sin internet: índice, ecuaciones en MathML, diagramas en SVG, referencias y citas como vínculos, notas al final.
- Comparar dos versiones (ADR-0085): Revisar › Comparar con otro `.engnb`; las diferencias, palabra por palabra, quedan como cambios marcados. Aceptar o rechazar un párrafo entero ya no deja un renglón vacío.
- Espaciado igual en diagramas (ADR-0078): al arrastrar una forma, el hueco con su vecina se iguala al de otras de la misma fila, o se centra entre dos; una cota debajo de cada hueco igual lo muestra. Alt al arrastrar mueve libre (sin guías ni grilla).
- Mover capítulos enteros (ADR-0079): en Navegación › Capítulos se arrastra un capítulo con todo lo suyo; Alt+Mayús+↑/↓ sobre él, y «Subir / Bajar capítulo» en la paleta de comandos. La bibliografía y los índices del final se quedan al final.
- Claves BibTeX hasta LaTeX (ADR-0080, esquema 44): la referencia importada guarda su entrada del `.bib`. En LaTeX, `\cite{clave}` y `references.bib`; si todas vienen de BibTeX, la bibliografía la arma BibTeX (`unsrt` en el orden de la hoja, o natbib en autor-año).
- Figura en página aparte (ADR-0081, esquema 44): «Texto alrededor» › «En página aparte». Sola y centrada en la hoja que sigue a su ancla; el texto sigue sin cortarse; igual al imprimir. LaTeX `figure[p]`; Word, sola entre dos saltos.
- Figura arriba o abajo de la página (ADR-0074, esquema 43): «Texto alrededor» › «Arriba de la página» / «Abajo de la página», para imágenes y diagramas. La paginación le reserva el principio o el final del área de texto de la hoja de su ancla, a todo el ancho; igual al imprimir. Word: tabla flotante anclada al margen; LaTeX: `figure[t]` / `[b]`.
- Reordenar secciones (ADR-0075): en Navegación › Esquema, arrastrar un título mueve su sección con sus subsecciones; Alt+Mayús+↑/↓ la cambia con su hermana (también en la hoja y en la paleta de comandos). Un paso de deshacer.
- Importar BibTeX (ADR-0076): Referencias › Citas › «Importar BibTeX…» agrega las entradas de un `.bib` a la bibliografía, con formato de autor, cursivas, acentos de LaTeX y DOI; no repite las que ya están. Autor-año con «et al.».
- Vista de dos páginas (ADR-0077): Vista › Vistas › «Dos páginas» muestra el pliego (par a la izquierda, impar a la derecha, la 1 sola) a la medida de la ventana; ←/→ cambian de pliego, clic en una página o Esc regresa a la hoja.
- Símbolos en el texto (ADR-0070): Insertar › Símbolos › Símbolo, un panel con °, ±, ×, µ, Ω, relaciones, flechas y letras griegas, que se insertan como texto con el formato del cursor. LaTeX: cada uno con su comando.
- Autocorrección (ADR-0070): `->` →, `<=>` ⇔, `+-` ±, `<=` ≤, `!=` ≠, `(c)` ©, `...` … y otras al escribir; Ctrl+Z justo después regresa lo escrito; no actúa en código; se apaga en Revisar.
- Corregido: las flechas, relaciones y letras griegas del texto se veían con otra fuente, más chicas. La fuente del documento cae en STIX Two Math.
- Vínculos a un lugar del documento (ADR-0071, esquema 42): el diálogo de Hipervínculo puede vincular a un título, una figura, una tabla o una ecuación. Ctrl+clic lleva ahí; si el destino desaparece, el vínculo se marca roto. Word: vínculo a marcador; LaTeX: `\hyperref`.
- Estilos de libro en diagramas (ADR-0072, esquema 42): Tinta, Fuerza (flecha gruesa), Cota (flecha en los dos extremos) y Material (relleno rayado a 45°, también en el Inspector). El rayado sale en las imágenes exportadas, en Word y en LaTeX.
- Corregido: un documento con un diagrama cuyas formas tenían texto no abría.
- Corregido: Ctrl+Alt+M justo después de seleccionar con Mayús+Fin comentaba solo una palabra.
- Mover figuras flotantes y cuadros de texto (ADR-0073): una manija de cuatro flechas en su esquina se arrastra a otro lugar del texto; también Alt+Mayús+↑/↓ y «Subir/Bajar un bloque» en la cinta. Un paso de deshacer.
- Referencia a página (ADR-0066, esquema 41): en el diálogo de Referencia cruzada, «Insertar: el número de página» escribe «ver la página 12», que sigue al destino si se mueve. También a títulos. Word: campo `PAGEREF`; LaTeX: `\pageref`.
- Salto de columna (ADR-0067, esquema 41): Disposición › Columnas › «Salto de columna» o Ctrl+Mayús+Enter, dentro de dos columnas. Lo que sigue empieza arriba en la columna derecha. Word: salto de columna; LaTeX: `\columnbreak`.
- Corregido: los tramos a dos columnas llegaban a Word en una columna. Ahora son secciones continuas a dos columnas.
- Ordenar tabla (ADR-0068): Herramientas de tabla › Datos › Ordenar, ascendente o descendente, por la columna del cursor. Números (con coma decimal, −, exponente) o texto; el título se queda arriba; las vacías al final. Un paso de deshacer.
- Cuadro de texto (ADR-0069, esquema 41): Insertar › Texto › Cuadro de texto. Un recuadro que flota a un lado, con el texto alrededor, de 30, 40 o 50 % del ancho. Word: tabla flotante con borde; LaTeX: `wrapfigure` con `\fbox`.
- Índice y referencias de Word con campos (ADR-0062): el índice general es una tabla de contenido de Word («Actualizar tabla» funciona), con vínculo y número de hoja en cada renglón; los índices de figuras y tablas y las referencias cruzadas son vínculos a marcadores. Las hojas ya vienen escritas al abrir.
- Estilos de numeración (ADR-0063, esquema 40): Inicio › Párrafo › Numeración: 1., 1), a), i), A., I. Las listas anidadas siguen 1. › a. › i., como Word. Word y LaTeX (`enumitem`).
- «Tabla 3.1 (continuación)» (ADR-0064): una tabla numerada que cruza de hoja lo dice arriba de los títulos repetidos. LaTeX: `longtable`.
- Alinear al punto decimal (ADR-0065, esquema 40): Herramientas de tabla › «Alinear al punto decimal», por columna. Word: tabulador decimal; LaTeX: `\phantom`.
- Corregido (prueba): `textbook-boxes.spec` escribía antes de que el foco volviera al editor tras el menú «Caja» y perdía letras.
- Corregido: en LaTeX las listas anidadas salían con «a)» en cursiva y «1)» en el tercer nivel.
- Un número por renglón (ADR-0058, esquema 39): Herramientas de ecuación › Renglones › «Un número por renglón» (también en el Inspector). Cada renglón de una ecuación alineada lleva su número a su altura y se cita aparte. Word: un párrafo por renglón con tabuladores; LaTeX: `align` con una etiqueta por renglón.
- Títulos numerados en Word con la numeración de Word (ADR-0059): una lista multinivel ligada a los estilos Título 1–3, así Word renumera si se mueve o se agrega una sección. Los apéndices van con letra (A.1).
- Subfiguras (ADR-0060, esquema 39): Insertar › Imágenes › Subfiguras › «Agrupar en subfiguras» / «Separar subfiguras». Dos a cuatro figuras lado a lado bajo un solo número, cada una con su «(a) pie», citables como «Figura 3.2b». El pie del conjunto se edita en el Inspector. Word: tabla sin bordes; LaTeX: `subcaption`.
- Encabezado y pie de la hoja horizontal (ADR-0061): en Word cada sección con otro ancho lleva su encabezado y su pie a su medida (antes, el número quedaba a media hoja).
- Corregido: en LaTeX la hoja horizontal tenía el área de texto de una vertical y el pie quedaba fuera del papel (`\newgeometry` medía con el papel del preámbulo).
- Títulos numerados (ADR-0054, esquema 38): Referencias › «Títulos numerados» numera Título 1, 2 y 3 por capítulo (3.1, 3.1.2) o seguidos sin capítulos (1, 1.1). Se citan con una referencia cruzada («Sección 3.2») que sigue el número, y salen en el índice general. Word: el número delante del título; LaTeX: `secnumdepth` y `\label`.
- Tablas de libro (ADR-0055): Herramientas de tabla › Estilo: Con renglones (el de siempre), Cuadrícula o De libro (línea arriba, bajo los títulos y abajo). Sombreado de celda en cuatro tonos claros. El ancho de columna que se arrastra en la hoja llega a Word (twips, tabla fija) y a LaTeX (`p{…}`); LaTeX usa `booktabs` y `colortbl`. Una tabla «Con renglones» sale a LaTeX con reglas de libro, como se ve en la hoja, ya no como cuadrícula.
- Corregido: las líneas de las tablas tenían huecos en cada unión de columnas.
- Ecuaciones alineadas (ADR-0056): Matemáticas › «Ecuación alineada», y Herramientas de ecuación › «Renglón nuevo» / «Un solo renglón». Varios renglones alineados en el «=» (`aligned`), con un solo número. Ctrl+; agrega un renglón dentro de la ecuación. Word: arreglo de ecuaciones (`m:eqArr`); LaTeX: `aligned` dentro de `equation`.
- Corregido: una ecuación con espacio (`501.6\ kJ`) llegaba a Word como texto de error (MathLive escribe `&nbsp;`, que el analizador de XML no conoce).
- Espacio de párrafo y conservar con el siguiente (ADR-0057): Inicio › Formato de párrafo › Espacio antes / Espacio después (0–24 pt), e Inicio › Párrafo › «Conservar con el siguiente»: la paginación no deja ese párrafo al pie de una hoja separado del siguiente. Word: `w:spacing` y `w:keepNext`; LaTeX: `\vspace` y `\nopagebreak`.
- Copiar formato (ADR-0049): Inicio › Portapapeles › «Copiar formato» o Ctrl+Mayús+C. La brocha de Word: toma el formato del texto y del párrafo, y lo pone en lo siguiente que selecciones con el ratón (o en la palabra del clic). Doble clic: se queda hasta Esc. No toca vínculos, comentarios ni cambios registrados.
- Marca de agua (ADR-0050, esquema 37): Disposición › Marca de agua (BORRADOR, CONFIDENCIAL, MUESTRA o propia en el Inspector). En la diagonal de cada hoja, detrás del texto; sale al imprimir. Word: la marca de agua de Word; LaTeX: gancho `shipout/background`.
- Números de renglón (ADR-0051, esquema 37): Disposición › Números de renglón (reiniciar en cada página o continuos). Se miden los renglones reales del texto. Word: `w:lnNumType`; LaTeX: `lineno`.
- Letra capitular (ADR-0052, esquema 37): Insertar › Libro › Letra capitular, en 2 o 3 renglones (no en Texto, para que Ecuación conserve su tecla «E»). Word: la letra capital de Word; LaTeX: `lettrine`.
- Hojas con formato propio en Word y LaTeX (ADR-0053): una «Página nueva» horizontal o con otro tamaño o márgenes ya no se vuelve un simple salto de página. En Word es su propia sección; en LaTeX cambia el papel y `geometry`. Corregido de paso: un documento entero en horizontal llegaba a Word con medidas de hoja vertical.
- Corregido: Mayús+Fin (o cualquier selección con el teclado) a veces se perdía. La paginación mide con un clon del párrafo dentro del editor, y ProseMirror veía ese alta y baja como cambios del documento: al leerlos junto con la selección nueva, redibujaba y la tiraba. Ahora el clon se mide con el observador de ProseMirror en pausa. Además, las transacciones de fondo (paginación, ortografía) leen antes la selección pendiente del navegador (`quietDispatch.ts`). Prueba: `selection-race.spec.ts`, que fallaba 3 de 3 antes del arreglo.
- Teclas de acceso: con más de 36 elementos en una pestaña, los comandos conservan su letra y solo los últimos (los grupos) llevan dos. Antes todas pasaban a dos letras.
- Inicio › Portapapeles se compacta en botones chicos antes de plegar la galería de Estilos.
- Corregido (prueba): `diagram-library.spec` buscaba un aviso sin `exact` y fallaba si el aviso anterior seguía a la vista.
- Ejercicios de fin de capítulo (ADR-0045, esquema 36): los problemas siguen numerándose por todo el capítulo (3.1 … 3.13), aunque estén en varias cajas o listas separadas por subtítulos. Cada problema puede llevar dificultad (★, ★★, ★★★) desde el Inspector. Word y LaTeX salen con el mismo número.
- Cantidades con unidad (ADR-0046, esquema 36): Matemáticas › «Cantidad con unidad» escribe «9.81 m/s²» con espacio fino que no se parte, exponentes volados, «·» en el producto y 1.2 × 10⁻³. Con «9.81 m/s^2» seleccionado, lo convierte. Nunca convierte ni redondea. Word y LaTeX (`\ensuremath`, sin paquetes).
- Código con colores (ADR-0047, sin cambio de esquema): Insertar › Texto › «Código». El lenguaje (Python, MATLAB, Julia, C, C++, Fortran, Java, JavaScript, R, Bash, JSON o sin colores) se elige en el Inspector; Tab sangra. Word: monoespaciada con colores; LaTeX: `Verbatim` con colores.
- Separación con guion (ADR-0048, esquema 35): Disposición › Guiones › «Guiones automáticos» parte las palabras largas al final del renglón; los títulos no. La paginación cuenta los renglones partidos. Word: `autoHyphenation`; LaTeX sin guiones prohíbe partir.
- Notas al margen (ADR-0044, esquema 34): Referencias › «Nota al margen». La nota sale en el margen exterior a la altura de su renglón (a doble cara, a la izquierda en las pares) y el texto se escribe en el Inspector. Word: marco en el margen; LaTeX: `\marginpar`.
- Empezar la numeración de páginas en otro número (ADR-0043, esquema 33): Insertar › Número de página › «Empezar la numeración en…», o «Empezar en» en el Inspector. Con el principio en romanos, el primer capítulo empieza en ese número. `{páginas}` es el número de la última hoja y los índices lo siguen. Sale igual en Word y en LaTeX.
- Cajas Nota, Advertencia, Objetivos y Resumen (ADR-0042, esquema 32), en Insertar › Caja. No se numeran y cada una tiene título opcional. La Nota es discreta; la Advertencia va en ámbar con ⚠; Objetivos y Resumen traen una lista de viñetas. Salen en Word y en LaTeX.
- Recorte de imagen (ADR-0041, esquema 31): Insertar › Imágenes › Recortar pone barras en los lados de la imagen; se arrastran (o se mueven con las flechas) sin cambiar la escala. El Inspector da los cuatro lados en %, y Quitar recorte vuelve a la imagen entera. Los datos originales no cambian. A Word y a LaTeX va solo la parte visible.
- Figura con el texto alrededor (ADR-0040, esquema 30): una imagen o un diagrama flota a la izquierda o a la derecha y el texto corre a su lado. Está en Insertar › Imágenes › Texto alrededor y en el Inspector. Si la figura no cabe en la hoja, pasa a la siguiente junto con su texto. Sale igual en el PDF, en Word (tabla flotante con la imagen y su pie) y en LaTeX (`wrapfigure`).
- Libro a doble cara (ADR-0039, esquema 29), en Disposición › Imprenta:
  - páginas pares e impares, con márgenes espejo y medianil de 5, 10 o 15 mm;
  - el número de página siempre afuera;
  - capítulos en página impar, con hoja en blanco antes si hace falta;
  - el campo `{capítulo}` («Capítulo 3 · Primera ley») y «Encabezado con el capítulo»;
  - encabezado y pie propios de las páginas pares.

  Sale igual en el PDF, en Word (márgenes simétricos, secciones en página impar, campo STYLEREF) y en LaTeX (`twoside`, `openright`).
- Corregido: al imprimir, el encabezado y el pie subían medio píxel por página (más de 100 pt en un libro de 300 páginas).
- Polilíneas, curvas libres y arcos (ADR-0038): en Formas, Curva libre, Polilínea y Arco; en Estática, Cota angular. Los vértices se arrastran, se agregan desde el punto del medio de cada tramo y se quitan con doble clic. El Inspector cambia el trazo de cualquier línea: recta, curva, arco, polilínea o curva libre.
- Corregido: Ctrl+Y no rehacía con el foco fuera de la página (por ejemplo, en la cinta después de usar un menú); solo Ctrl+Mayús+Z. Era la causa de la falla intermitente de `diagram-layers.spec`.
- Interfaz en español sin voseo: «Selecciona», «Arrastra», «puedes».
- Estilos de figura (ADR-0037): Diagrama › Organizar › Estilos aplica de una vez trazo, relleno y letra (Normal, Cuerpo, Resaltado, Destacado, Auxiliar, Título y los propios). Copiar y pegar estilo con Ctrl+Mayús+C / Ctrl+Mayús+V. Guardar estilo y Administrar estilos.
- Corregido: Ctrl+A en un diagrama seleccionaba también las formas de capas ocultas o bloqueadas.
- Exportar e importar Mis figuras (ADR-0036): un archivo JSON para respaldarlas, llevarlas a otra computadora o compartirlas. Importar no repite las que ya están, renombra si el nombre está ocupado y descarta las dañadas. En Administrar y en la paleta de comandos.
- Capas en el lienzo de los diagramas (ADR-0035, sin cambio de esquema): ocultar (no se ve, no se imprime ni se exporta), bloquear (se ve pero no se mueve), renombrar, subir, bajar, eliminar y mover lo seleccionado a otra capa. En el Inspector («Capas del lienzo») y en Diagrama › Organizar › Capas.
- Mis figuras y Buscar figura (ADR-0034, sin cambio de esquema).
  - Diagrama › Lienzo › Mis figuras: guarda lo seleccionado de un diagrama (con nombre y miniatura) para usarlo en cualquier documento; se agrega con clic o arrastrándolo al lienzo. Se renombran y eliminan en Administrar. Viven en el equipo, sin red.
  - Buscar figura: encuentra cualquier forma, símbolo o figura propia por su nombre, en español o inglés y sin acentos («resistor», «termo»).
- Fórmulas LaTeX en las etiquetas de los diagramas (ADR-0033, sin cambio de esquema).
  - Lo que va entre `$…$` se dibuja como fórmula (fracciones, raíces, sumatorias, `\dot{Q}_{\text{sal}}`), junto a la notación simple, en la hoja y en la imagen exportada (y por eso en Word y LaTeX).
  - Las imágenes de diagramas llevan sus tipografías incrustadas: ya no salen con la letra del sistema.
  - Arreglado: en las etiquetas se perdía el espacio después de un subíndice y el subíndice no bajaba.
- Control de cambios: formato y vistas (ADR-0032, esquema 28).
  - Poner o quitar negrita, cursiva, color, etc. con el control activo queda marcado (subrayado punteado). Rechazarlo devuelve el formato de antes. Sale a Word como cambio de formato.
  - Revisar › Mostrar: Con marcas, Final u Original; solo cambia la vista.
- Control de cambios (ADR-0031, esquema 27).
  - Revisar › Control de cambios (Ctrl+Mayús+E): lo escrito queda insertado y lo borrado, tachado, con autor y fecha.
  - Aceptar y Rechazar (pasan al siguiente), Aceptar todos, Rechazar todos, Cambio anterior y Cambio siguiente.
  - Sale y entra en Word como su control de cambios. A LaTeX sale como si se aceptara.
- Exportar a LaTeX (ADR-0030).
  - Archivo › Exportar a LaTeX da un `.zip` con `main.tex` y las figuras, para pdfLaTeX u Overleaf.
  - Los capítulos, secciones, ecuaciones numeradas, referencias, citas, notas, tablas, cajas, índices, página y pie salen como sus comandos de LaTeX, así que LaTeX los numera solo.
  - Arreglado: «Exportar imagen» de un diagrama seleccionado ya no incluye las manijas del lienzo ni agranda el recorte.
- Importar de Word trae los comentarios (ADR-0029): sobre su texto (aunque crucen párrafos), con autor, fecha y si están resueltos; las respuestas se suman al comentario que responden. El aviso dice cuántos llegaron.
- Word (ADR-0028, sin cambio de esquema).
  - Archivo › Exportar a Word arma un `.docx` en el equipo: títulos, formato, listas, tablas con pie numerado, notas al pie, comentarios de Revisar, página, y encabezado y pie con número de página como campo de Word. Las ecuaciones salen como ecuaciones de Word editables, con su número y acentos (Q̇). Los diagramas, circuitos, cuerpos libres y gráficas salen como imagen PNG; los capítulos, en hoja nueva; las cajas, como recuadro con su encabezado. El aviso dice lo que Word no tiene igual.
  - Archivo › Importar de Word (también en Inicio) abre un `.docx` como documento nuevo, con títulos, formato, listas, tablas, notas, imágenes y ecuaciones (pasadas de OMML a LaTeX).
  - Funciona en escritorio y en el navegador. Las librerías (`docx`, Mammoth, `fflate`) se cargan solo al usarlas.
  - 8 pruebas E2E nuevas.
- Comentarios (ADR-0027, esquema 26). Revisar › Comentarios: Nuevo comentario (Ctrl+Alt+M) comenta lo seleccionado o la palabra del cursor, que queda resaltada en amarillo. El comentario se escribe en el Inspector, con autor y fecha, y se puede marcar como resuelto o eliminar (el texto queda). La lista está en el panel de navegación. Anterior y Siguiente recorren los comentarios. La firma se pone en Configuración › Comentarios. No se imprimen. 8 pruebas E2E nuevas y 1 de esquema.
- Cajas de Definición y Teorema (ADR-0026, esquema 25). Insertar › Libro › Caja (menú con Ejemplo, Problemas, Definición y Teorema). Se numeran por capítulo, cada una con su contador (Definición 3.1, Teorema 3.1), con título opcional entre paréntesis, y se citan con Referencia cruzada. El enunciado del Teorema va en cursiva. 1 prueba E2E nueva y 1 de esquema.
- Viudas, huérfanas y revisión ortográfica (ADR-0025, sin cambio de esquema).
  - Un párrafo partido deja al menos dos líneas en cada hoja y un título ya no se queda solo al pie: pasa a la hoja de su texto.
  - Nueva pestaña Revisar (tecla S) con Ortografía y Siguiente error (F7). Diccionario de español de México incluido, sin red, más vocabulario técnico (adiabático, exergía, fasor, kPa…).
  - Las palabras mal escritas se subrayan en ondulado rojo (no se imprime). Clic derecho o F7 muestra sugerencias, «Omitir todo» y «Agregar al diccionario»; lo agregado se recuerda en el equipo.
  - Arreglado: después de un párrafo partido, la paginación de las hojas siguientes no se estabilizaba.
  - 13 pruebas E2E nuevas.
- Portada, apéndices y respuestas a problemas seleccionados (ADR-0024, esquema 24). Portada (Disposición) sola en su hoja y sin encabezado ni pie, escrita en la hoja: título, subtítulo, autor y pie. Apéndice nuevo (Disposición) o casilla del Inspector: se nombra con letra y su contenido se numera con ella (Figura A.1, problema A.1, «Apéndice A» en el índice). Respuesta (Referencias) se escribe en el problema y sale en «Respuestas a problemas seleccionados», por capítulo; en pantalla, una etiqueta en el margen, que no se imprime. 4 pruebas E2E nuevas y 1 de esquema.
- Índice alfabético, nomenclatura, glosario y bibliografía ordenada (ADR-0023, esquema 23). «Marcar entrada» (Referencias) pone lo seleccionado en el índice alfabético, con término y subentrada editables en el Inspector; el índice agrupa por letra con las hojas de cada término. Nomenclatura (símbolo en su columna) y Glosario se escriben en la hoja y se ordenan con un botón (latinas antes que griegas). La bibliografía se ordena por apellidos y año. Arreglado: los menús junto al borde derecho se salían de la ventana; una ecuación en un párrafo con sangría se corría fuera de la vista. 6 pruebas E2E nuevas y 1 de esquema.
- Notas al final del capítulo, citas autor-año y principio del libro en romanos (ADR-0022, esquema 22). «Notas al final» (Referencias) junta las notas al pie de su capítulo bajo «Notas», numeradas desde 1; una lista larga sigue en la hoja siguiente y un clic en una nota la edita. La bibliografía puede citar como (Çengel y Boles, 2015) o Çengel y Boles (2015), con et al., 2015a/2015b y s. f. leídos de lo escrito. «Principio en romanos» (Número de página) numera i, ii, iii… las hojas antes del primer capítulo y empieza el capítulo 1 en 1, también en el índice. 4 pruebas E2E nuevas y 1 de esquema.
- Índices y dos columnas que siguen en la hoja siguiente, notas al pie con formato (ADR-0021, esquema 21). Un índice más largo que una hoja se parte entre dos entradas. Un tramo a dos columnas que no cabe sigue en la hoja siguiente, con dos columnas parejas en cada hoja (también al imprimir). El texto de una nota al pie lleva negrita, cursiva, subíndice, superíndice y ecuaciones, y se edita en el Inspector con botones y atajos propios. Arreglado: Ctrl+B en la nota ya no pone negrita en el documento. 3 pruebas E2E nuevas y 1 prueba de esquema.
- Notas al pie, bibliografía con citas y dos columnas (ADR-0020, esquema 20). Nueva pestaña Referencias (tecla R) con Índices, Nota al pie, Cita, Bibliografía y Referencia cruzada (Índices y Referencia cruzada salen de Insertar). Las notas se numeran solas, su texto se escribe en el Inspector y sale al pie de la hoja donde cae el número (también al imprimir); la paginación les reserva el alto. La bibliografía numera sus referencias [1], [2]… y una cita muestra el número vigente o "[?]" si la referencia se borró. Disposición > Dos columnas reparte lo seleccionado en dos columnas parejas; "Volver a una columna" en el Inspector. 6 pruebas E2E nuevas.
- Índices automáticos (ADR-0019, esquema 19): Insertar > Libro > Índices pone Contenido (capítulos y títulos), Índice de figuras o Índice de tablas, con puntos guía y la hoja de cada entrada; se rehacen solos y cada entrada lleva a su lugar. Arreglado: la raya de un capítulo ya no queda sola al pie de la hoja anterior. 5 pruebas E2E nuevas.
- Cajas de Ejemplo y Problemas (ADR-0018, esquema 18): Insertar > Libro. Ejemplo trae enunciado y Solución, se numera por capítulo ("Ejemplo 3.1  Título", título en el Inspector) y se puede citar; Problemas numera cada problema con su capítulo (3.1, 3.2…). Una caja larga sigue en la hoja siguiente. Quitar la caja (Inspector) deja lo escrito. 8 pruebas E2E nuevas.
- Numeración y referencias cruzadas (ADR-0017, esquema 17): con pie (Inspector > Numeración), un diagrama, gráfica, circuito, cuerpo libre o imagen se numera solo por capítulo ("Figura 3.2. …"), una tabla con título también ("Tabla 3.1"), y una ecuación en bloque lleva "(3.5)" a la derecha con Numerar ecuación. Insertar > Referencia cruzada pone en el texto "Figura 3.2" que se renumera sola y avisa "¿referencia?" si lo citado desaparece. Arreglado: cada diálogo tiene su propio nombre accesible. 6 pruebas E2E nuevas.
- Diagramas, plantillas (ADR-0016, decimoctava porción): menú Plantilla con Diagrama P-v, T-s con campana, viga simplemente apoyada, bloque en plano inclinado y circuito RC. 4 pruebas E2E nuevas (`diagram-templates.spec.ts`).
- Diagramas, área de un ciclo (ADR-0016, decimoséptima porción): Grupos > Sombrear ciclo sombrea lo que encierran las líneas y curvas seleccionadas, y la sombra las sigue al moverlas. 2 pruebas E2E más.
- Diagramas, trazo y relleno (ADR-0016, decimosexta porción): Grosor de línea (fino, normal, grueso) y Relleno (siete opciones) en el Inspector, también para varias formas a la vez; salen en la imagen exportada. 5 pruebas E2E nuevas.
- Diagramas: las figuras básicas (rectángulo, elipse, rombo…) también giran cualquier ángulo, con su texto (ADR-0016 §Giro libre).
- Diagramas, zonas sombreadas (ADR-0016, decimoquinta porción): Sombrear debajo (Inspector) llena el área entre una línea o curva y el eje de abajo; Área bajo la curva en Termodinámica. 2 pruebas E2E más en `diagram-curves.spec.ts`.
- Diagramas, giro libre (ADR-0016, decimocuarta porción): un símbolo gira cualquier ángulo con Ángulo (Inspector) o arrastrando su manija redonda (de a 15°, con Alt de a 1°); Girar 90°, Voltear, cambiar de tamaño y el pegado lo respetan. 5 pruebas E2E nuevas (`diagram-rotate.spec.ts`).
- Diagramas, curvas y gráficas (ADR-0016, decimotercera porción): una línea se vuelve curva con Curvatura (Inspector) o arrastrando el punto de su medio; en Formas, Curva, Ejes (con nombre de cada eje, "P, v") y Punto numerado; en Termodinámica, Curva de proceso y Campana de saturación, para diagramas P-v y T-s. 6 pruebas E2E nuevas (`diagram-curves.spec.ts`).
- Diagramas, tamaño del lienzo a medida (ADR-0016, duodécima porción): cada diagrama guarda su ancho y alto; se cambian en el Inspector (sin forma seleccionada), arrastrando el borde derecho, el de abajo o la esquina del lienzo, o con Ajustar al dibujo (grupo Lienzo de la cinta, junto a Exportar imagen). En la grilla y nunca más chico que lo dibujado; un diagrama anterior mide 560 × 360 como antes. 7 pruebas E2E nuevas (`diagram-canvas.spec.ts`).
- Diagramas, guías de alineación (ADR-0016, undécima porción): al arrastrar una o varias formas, sus bordes y su centro se alinean con los de otras formas cercanas y una guía punteada lo muestra, como en draw.io; lejos de todo, la grilla como antes. 3 pruebas E2E nuevas (`diagram-guides.spec.ts`).
- Diagramas, pegado (ADR-0016, décima porción): un símbolo o una línea que se suelta enganchado al punto de otra forma queda pegado y la sigue al moverla, girarla o cambiarle el tamaño (el apoyo a la viga, el extremo de un cable al borne); un extremo de línea pegado se estira. Arrastrarlo lejos o Despegar (menú Grupos) lo suelta; el Inspector avisa "Pegado a …". 8 pruebas E2E nuevas (`diagram-glue.spec.ts`).
- Diagramas, exportar como imagen (ADR-0016, novena porción): menú Exportar imagen en la pestaña Diagrama, con SVG (vectorial, texto como texto) y PNG (al triple, sobre blanco); solo el dibujo, sin cuadrícula ni selección, recortado. En escritorio, diálogo de guardar; en el navegador, descarga. 4 pruebas E2E nuevas (`diagram-export.spec.ts`).
- Diagramas, texto, orden y grupos (ADR-0016, octava porción): tamaño de letra (chico a muy grande), negrita y cursiva para el texto de figuras, etiquetas y conectores, en el Inspector (también para varias formas a la vez); menú Orden en la cinta (Traer al frente, Traer adelante, Enviar atrás, Enviar al fondo); grupos permanentes con Agrupar/Desagrupar (menú Grupos, Ctrl+G y Ctrl+Mayús+G): un clic selecciona el grupo entero y se mueve, copia y borra junto. Repartir pasa adentro del menú Alinear. 7 pruebas E2E nuevas (`diagram-text-order-group.spec.ts`).
- Diagramas, editar varias formas a la vez (ADR-0016, séptima porción): selección por recuadro y Mayús/Ctrl+clic, mover en grupo (un paso de deshacer), Supr borra solo las formas seleccionadas (antes borraba el diagrama entero), flechas para mover, Ctrl+C/X/V/D para copiar, cortar, pegar y duplicar (con los conectores entre las copiadas), botón Duplicar y nuevo grupo Organizar con los menús Alinear y Repartir. Los conectores con codos esquivan las otras formas, y su tramo del medio se corre arrastrando un cuadrito. 12 pruebas E2E nuevas (`diagram-arrange.spec.ts`).
- Conectores con codos a 90° (ADR-0016, sexta porción): los conectores nuevos salen perpendiculares al lado o al punto de conexión y llegan con codos en ángulo recto, como en los diagramas de bloques y de ciclos; si las puntas están alineadas, un solo tramo recto. Los guardados antes siguen rectos. Etiqueta en el conector (doble clic o Inspector, con notación de libro) y, en el Inspector, "Codos a 90°", flecha al inicio, flecha al final y línea punteada. 6 pruebas E2E nuevas (`diagram-connectors.spec.ts`); las pruebas que leían las puntas de un conector usan un helper que entiende líneas y polilíneas.
- Sistema único de dibujo (ADR-0016), quinta porción: biblioteca Termodinámica (cilindro con pistón, frontera del sistema punteada, recipiente, turbina, compresor, bomba, intercambiador de calor, válvula de estrangulamiento, depósito térmico T_H, máquina térmica, flechas de calor Q̇, trabajo Ẇ y flujo ṁ). Solo dibujo. Nuevo trazo punteado en símbolos; `\dot{}` usa letras precompuestas (ṁ, Ẇ) que no se corren en cursiva. Con seis galerías, las bibliotecas se compactan primero (panel "Más") y Edición conserva sus nombres; el helper de pruebas abre el panel "Más" cuando hace falta. 6 pruebas E2E nuevas (`diagram-thermo.spec.ts`).
- Sistema único de dibujo (ADR-0016), cuarta porción: bibliotecas Dinámica (masa, resorte, amortiguador, polea, cuerda, plano inclinado con ángulo, techo, péndulo, velocidad, aceleración, velocidad angular, ejes coordenados) y Control (bloque G(s), integrador 1/s, ganancia, sumador con signos + y −, punto de bifurcación, señal). Solo dibujo. Los símbolos pueden llevar la etiqueta adentro (la *m* de la masa, la G(s) del bloque), editable con doble clic. Las miniaturas de la cinta muestran la etiqueta por defecto para distinguir formas iguales, y ese texto está en el nombre del botón (WCAG 2.5.3). 10 pruebas E2E nuevas (`diagram-dynamics-control.spec.ts`).
- Galerías de símbolos compactas en la cinta (ADR-0016, tercera porción): cuando falta ancho, una galería cuyas fichas se arrastran al lienzo muestra las cuatro primeras y un botón "Más" que abre un panel con todas (como las galerías de Word), en vez de volverse un menú de texto sin dibujos ni arrastre. Desde el panel se agrega con clic o se arrastra; se cierra con Escape (foco de vuelta al botón), clic fuera, al salir el foco o al empezar a arrastrar. En la pestaña Diagrama se compacta primero Edición, luego las bibliotecas y al final Formas. 6 pruebas E2E nuevas (`ribbon-compact-gallery.spec.ts`).
- Sistema único de dibujo (ADR-0016), segunda porción: biblioteca Eléctrica. Galería "Eléctrica" en la pestaña Diagrama con símbolos de libro de circuitos (ANSI/IEEE 315): resistencia, capacitor, inductor, batería, fuente de voltaje, de corriente y de CA, tierra, interruptor, diodo, amperímetro, voltímetro, amplificador operacional (−, + y salida), nodo de unión y conductor. Solo dibujo; el bloque Circuito sigue siendo el que calcula. Los de dos terminales giran a vertical con la terminal positiva arriba; las letras de los instrumentos quedan derechas al girar. Cada biblioteca vive en su archivo (`diagramLibraries/`) y la cinta y los comandos salen de una lista única `LIBRARIES`. 7 pruebas E2E nuevas (`diagram-electrical.spec.ts`).
- Un solo sistema de dibujo técnico, separado del cálculo (ADR-0016), primera porción: base y biblioteca Estática. Los símbolos son datos (`diagramSymbols.ts`: dibujo paramétrico en su marco natural, puntos de conexión y lugar de la etiqueta) dentro del mismo bloque Diagrama; se giran de a 90° y se voltean con dos comandos nuevos de la cinta ("Girar 90°", "Voltear"), exactos y sobre su centro. Un símbolo arrastrado o soltado desde la cinta se engancha por sus puntos de conexión (el pasador del apoyo al extremo de la viga), y sus manijas de conexión están en esos puntos; los conectores guardan `fromPort`/`toPort`. Las líneas ganan flecha al inicio y al final, trazo punteado y etiqueta. Etiquetas con notación de libro (`F_1`, `x^2`, `\theta`, `\dot{Q}`), afuera del dibujo, en cursiva, construidas como nodos de texto, nunca HTML. Todo el diagrama se dibuja en tinta del documento sobre papel; el acento queda para la selección. Galería "Estática" en la cinta con 11 ítems: viga, apoyos articulado, de rodillo y empotrado, suelo, nudo, fuerza, par, carga distribuida, carga triangular y cota. El grupo de figuras de flujo de la pestaña Diagrama se llama ahora "Formas". 11 pruebas E2E nuevas (`diagram-statics.spec.ts`).
- Diagramas como draw.io (M12, octava porción): galería "Formas" en la pestaña Diagrama de la cinta (rectángulo, redondeado, elipse, rombo, paralelogramo, texto y línea), cuyas figuras se arrastran desde la cinta y se sueltan en el lienzo donde se quieren, con vista previa; clic o Enter las agrega en un hueco libre. Reemplaza a "Agregar rectángulo" y "Agregar línea". Los conectores llevan flecha y se recortan en el contorno real de cada figura. Una forma seleccionada muestra cuatro puntos de conexión: arrastrar desde uno hasta otra forma la conecta. Los comandos ganan `dragStart` para arrastrar desde la galería. 8 pruebas E2E nuevas; Playwright 553/559 (las 6 restantes son las capturas de `gallery.spec.ts` sin referencia de Linux) (ADR-0011 §Octava porción).
- Diagramas usables (M12, séptima porción; prioridad "primero un editor"): doble clic en un rectángulo para escribir en él (Enter confirma, Mayús+Enter salta de línea, Escape cancela, un solo paso de deshacer); el texto se dibuja centrado y con ajuste de línea. Los valores de la forma seleccionada (Texto, X, Y, Ancho, Alto o X1–Y2) pasan al Inspector, como en circuito y cuerpo libre, y la franja propia del bloque se retira. Las formas nuevas aparecen en el primer hueco libre en vez de encimadas sobre la anterior. Los botones de las pestañas Diagrama y Circuito muestran su nombre. `TextInput` gana un modo multilínea (`rows`). 6 pruebas E2E nuevas; la prueba de hover de terminal de circuito lee las dos terminales en una sola evaluación y sondea, porque un redibujado entre lecturas la hacía fallar. Playwright 545/551; las 6 restantes son las capturas de `gallery.spec.ts` sin referencia de Linux (ADR-0011 §Séptima porción).
- M14 (segunda porción): cargas distribuidas y diagramas de cortante y momento. Una distribuida tiene intensidad inicial y final (uniforme si la final está vacía), inicio, fin y ángulo; su resultante y su momento se calculan exactos en `engineering_core::statics`. `BeamDiagram` calcula V(x) y M(x) por tramos de forma analítica (V de grado ≤ 2, M ≤ 3), con saltos en cargas puntuales y pares, y extremos exactos (se agregan los puntos con V = 0 y q = 0). Diagnóstico nuevo para un tramo vacío o invertido; `units::format_line_load` muestra "kN/m". En la UI: botón "Distribuida", campos en el Inspector, dibujo con flechas proporcionales, diagramas V y M alineados con la barra y extremos en texto y en la región en vivo. 9 pruebas de estática nuevas contra resultados analíticos (wL²/8, wL²/(9√3) en L/√3, −PL, salto por un par, cierre en cero), 2 del despachador y 2 E2E. Playwright 539/545; las 6 restantes son las capturas de `gallery.spec.ts` sin referencia de Linux. Validación nativa pendiente (ADR-0015 §Segunda porción).
- M14 (primera porción): bloque "Cuerpo libre". Una barra rígida con fuerzas a cualquier ángulo, pares y apoyos (articulación, rodillo, empotramiento); largo, posiciones y magnitudes son expresiones con unidad del documento. `engineering_core::statics::solve_rigid_bar` arma y resuelve el sistema de equilibrio 3×3 con un solver denso nuevo (`linalg.rs`, pivoteo parcial y control de residuo); mecanismo, hiperestático y apoyos impropios son diagnósticos, nunca números. Comando Tauri `solve_free_bodies`. `units::format_moment` muestra N·m ("kN·m") en vez de J, y el lexer acepta `·` como multiplicación. En la UI: pestaña contextual "Herramientas de cuerpo libre", sección del Inspector, nombres automáticos (F1, M1, A, B…), reacciones dibujadas en el acento y listadas en texto, residuo ΣF/ΣM y región en vivo. 14 pruebas de estática, 4 de `linalg`, 5 del despachador, 5 E2E (`freebody.spec.ts`). Playwright 537/543; las 6 restantes son las capturas de `gallery.spec.ts` sin referencia de Linux. Validación nativa en Windows pendiente (ADR-0015).
- M13 (décima-quinta porción): análisis nodal general para ramas en paralelo y varias fuentes, en DC y AC. Era la única pieza pendiente de M13; se adelantó desde M15 a pedido del usuario, con un solver lineal mínimo y privado (`crates/engineering-core/src/circuit/nodal.rs`) que M15 podrá reemplazar sin cambiar `solve_nodal`. Usa análisis nodal modificado (MNA) con eliminación gaussiana con pivoteo parcial y equilibrado de filas. Un pivote nulo o un residuo relativo mayor que 1e-9 dan el diagnóstico nuevo "circuito indeterminado" (fuentes en paralelo, nodo aislado por capacitores en DC), nunca un número. Otros dos diagnósticos nuevos: fuentes DC y AC juntas, y fuentes AC con frecuencias distintas. `solve_circuits` (Tauri) sigue llamando primero al solver serie; solo si responde "rama en paralelo", "más de una fuente" o "más de un capacitor" reintenta con el nodal, y conserva el diagnóstico de capacitores cuando el nodal da indeterminado. En la UI, con un resultado nodal cada fuente muestra la corriente que entrega y cada pasivo "V = … · I = …"; la región en vivo lo anuncia por componente. `nodal.rs` 21/21, con resultados analíticos conocidos y verificaciones cruzadas de KCL/KVL y contra `solve_series`. `cargo test --workspace` 228/228, `svelte-check` 0 errores. Una prueba E2E nueva, que falla sin el cambio de frontend. Playwright: 532/538 en la corrida completa; las 6 restantes son las capturas de `gallery.spec.ts`, que solo tienen referencia de Windows en el repositorio. Validación nativa en Windows pendiente (ADR-0014 §Décima-quinta porción).
- M13 (décima-cuarta porción): resolución de estado estable DC con capacitor/inductor presente (sin ninguna fuente AC) — última pieza de "Pendiente" de M13 alcanzable sin la infraestructura de M15 (análisis nodal general queda como la única pieza abierta, diferida explícitamente). `solve_series_dc_steady_state()` nueva, completamente separada de `solve_series` (que queda intacta, su diagnóstico "no soportado" sigue siendo el comportamiento de quien la llame directo) y de `solve_series_ac` (fuente AC presente sigue yendo ahí). Modelo físico de estado estable (t→∞): el inductor se comporta como un cable ideal (0 Ω, corriente plena, caída 0 V exacto, nunca `I·L`; `L=0` sigue siendo válido). El capacitor bloquea DC por completo: si hay uno en el lazo, la corriente es 0 exacto en TODO el lazo, cada resistor/inductor cae 0 V, y por KVL toda la tensión de la fuente cae en el capacitor, sin que su capacitancia entre en la cuenta — nunca cortocircuito aunque el resto del lazo tenga resistencia total nula. Acotado deliberadamente a 0 o 1 capacitor (`CircuitError::MultipleCapacitors` con 2+): con dos o más en serie la tensión se repartiría según cada capacitancia (misma física que la impedancia de `solve_series_ac`), más cálculo del que pide el único caso de referencia del producto (PRODUCT_VISION.md, Ejemplo A: circuito RC con un solo capacitor). `solve_circuits` (Tauri) gana `is_reactive_dc`; como `solve_series` y la función nueva comparten tipo de retorno, el resto de la construcción del DTO se reusa sin duplicar, eligiendo la función vía un puntero. Dos pruebas preexistentes que asumían el diagnóstico "no soportado" para capacitor/inductor se actualizaron a la resolución real. Sin ningún cambio de frontend: `renderValueLabel`/`formatQuantity` ya eran genéricos. `circuit.rs` 40/40 (11 pruebas nuevas), `cargo test --workspace` 203/203, suite Playwright completa 537/537 (sin cambios — las pruebas de capacitor/inductor mockean `solve_circuits` en el límite de IPC, nunca ejercitan el core real) (ADR-0014 §Décima-cuarta porción).
- M13 (décima-tercera porción): guía visual al enganchar un cable a un terminal — la única pieza de "Pendiente" que ADR-0014 compartía textualmente con el Pendiente de M12 (ADR-0011), resuelta aquí solo para circuitos (diagramas mantiene su propio pendiente, sin tocar `DiagramExtension.ts`). `snapComponentPosition` (tercera porción) ya enganchaba en silencio la terminal de un componente arrastrado a la de otro dentro de `SNAP_RADIUS`, sin ningún indicio visual antes de soltar el mouse; gana ahora un campo aditivo `snappedAt?: {x, y}` con el punto exacto al que enganchó (nunca cambia qué `{x, y}` devuelve), propagado por `draggedShape` sin una segunda llamada a la función. Mientras dura el arrastre y cae dentro del radio, un anillo decorativo (`.circuit-snap-guide`, `aria-hidden`, `pointer-events: none`) se dibuja exacto ahí, y desaparece al soltar el mouse o al salir del radio — nunca cambia qué pasa al confirmar, solo lo hace visible antes. Además, una sola regla CSS `:hover` nueva (`.circuit-terminal:hover`, sin estado en TypeScript) resalta con opacidad reducida la terminal bajo el cursor en modo "Cable", distinta del relleno opaco de `.circuit-terminal-pending` (el origen ya elegido). `svelte-check` 0 errores, `circuit.spec.ts` 68/68 (2 pruebas nuevas), suite Playwright completa 537/537; verificado también en el navegador real (`getComputedStyle`/`matches(':hover')`) (ADR-0014 §Décima-tercera porción).
- M13 (décima-segunda porción): resolución real de capacitor/inductor/fuente AC en un lazo — análisis fasorial, reemplazando el diagnóstico "No soportado todavía" de la sexta a octava porción para el caso en que la única fuente del lazo es AC. `solve_series_ac()` nuevo en `circuit.rs`, completamente separado de `solve_series` (el camino DC queda intacto, incluido su diagnóstico "No soportado" cuando hay capacitor/inductor sin ninguna fuente AC); número complejo propio (`Complex { re, im }`, sin dependencia nueva de Cargo, mismo criterio que el `UnionFind` ya existente) para impedancia por tipo (Z_R = R, Z_L = jωL, Z_C = -j/ωC, ω = 2πf) y su suma en serie; la fuente AC es la referencia de fase en 0°, corriente = V/Z_total. La fuente AC gana un campo propio "Frecuencia" (Hz), evaluado como una segunda definición independiente del documento (`circuitFrequencyId`), nunca mezclada con ni inferida de la amplitud. Guardas explícitas, nunca una división silenciosa: frecuencia ≤0, capacitancia ≤0 e inductancia <0 son diagnósticos propios (`NonPositiveFrequency`/`NonPositiveCapacitance`/`NegativeInductance`); inductancia = 0 es un cable ideal válido. Resultado mostrado como magnitud ∠ fase (notación estándar de ingeniería eléctrica) en el Inspector y en el rótulo del esquemático. Hallazgo real de esta porción: `renderValueLabel()` solo mostraba el rótulo "I = …" para `shape.kind === "source"`, nunca para `"acSource"` — residuo de cuando la fuente AC nunca era resoluble; la fase sí llegaba correctamente a la región `aria-live` combinada, lo que expuso la asimetría al escribir la prueba de punta a punta. `circuit.rs` 29/29 (175/175 `cargo test --workspace`), `svelte-check` 0 errores, `circuit.spec.ts` 66/66, suite Playwright completa 535/535 (ADR-0014 §Décima-segunda porción).
- M13 (décima-primera porción): rotulado automático de componentes e integración con el Inspector global de propiedades — las dos piezas pendientes de ADR-0014 §Pendiente desde la primera porción. Rotulado: `nextComponentName()` asigna una letra fija por tipo (SPICE: R/C/L/V, donde fuente DC y fuente AC comparten el contador "V" al ser ambas fuentes de tensión distinguidas por su `kind` real, nunca por nombre) buscando el mayor número ya usado para esa letra entre los componentes existentes del circuito y devolviendo el siguiente — así que renombrar a mano "R1"→"R5" nunca hace que el próximo agregado repita un número salteado; la tierra nunca recibe nombre (ya establecido en la porción anterior). Colisión evitada solo dentro de la misma instancia de circuito, nunca entre circuitos distintos del documento — mismo riesgo preexistente y aceptado que cualquier variable repetida a mano en otro ámbito de cálculo. Inspector: se retira la franja de campos propia del circuito (`renderFields()`, `.circuit-fields` y todo su CSS) y Nombre/Valor/X/Y de la forma seleccionada se editan ahora en `PropertiesInspector.svelte`, el panel global, mismo criterio que tabla/imagen/cálculo — vía una nueva sección del bridge `circuitContext.svelte.ts` (`CircuitSelection`, `selected`/`setSelectedField` en `CircuitHandle`), reutilizable para que diagrama (M12) resuelva su mismo pendiente en una porción futura. Corregido en el camino: `mousedown`/`focusin` al seleccionar una forma llamaban directo a `renderFields(); renderShapes();` en vez de `render()`, así que una selección hecha solo con mouse/teclado (sin editar datos) no disparaba `activeEditorState.bumpVersion()` y el Inspector no reaccionaba — ahora ambos pasan por `render()`. Hallazgo real de esta porción: `isOutsideCircuitUi()` no conocía `.inspector` como UI legítima del circuito (solo `.circuit-block`/`.ribbon`), así que clickear/enfocar el propio Inspector desactivaba el circuito actual al instante, rompiendo el Inspector que acababa de mostrarse — corregido agregando la misma excepción que ya protegía a `.ribbon`. `circuit.spec.ts` 62/62, `cargo test --workspace` 163/163, `svelte-check` 0 errores, suite Playwright completa 531/531 (ADR-0014 §Décima-primera porción).
- M13 (décima porción): tierra/referencia — última pieza pendiente para el Ejemplo A completo (circuito RC) de PRODUCT_VISION.md. Única pieza del esquemático con una sola terminal real (no dos como todo lo demás) y sin nombre ni valor propio (no es una cantidad física); `terminalCount(kind)` es el único punto donde el modo "Cable" distingue esto de los demás componentes. Excluida de `solve_circuits` sin ningún cambio en Rust: `documentSheet.ts` ya armaba la lista de componentes del solver a partir de una lista blanca de `kind`s, y "ground" deliberadamente nunca se agregó — un test nuevo en `circuit.rs` pin-ea que un cable a un componente ausente de esa lista nunca cambia la solución. Símbolo IEEE 315/ANSI Y32.2. Hallazgo real de esta porción (no del producto, preexistente desde piezas anteriores): el helper de prueba compartido `clickTerminal()` consultaba `boundingBox()` una sola vez, pudiendo competir contra el re-render asíncrono *debounced* del solver bajo carga de varios workers — corregido con reintento, beneficia a toda prueba que ya usaba el helper. `circuit.spec.ts` 63/63, `circuit.rs` 17/17, `cargo test --workspace` 163/163, suite Playwright completa 529/529 (ADR-0014 §Décima porción).
- M13 (novena porción): los comandos `circuit.*`/`diagram.*` salieron de su propia barra de botones inline — una segunda superficie de comandos fuera de la cinta, inconsistente con Tabla/Ecuación y con la regla de que un comando de la cinta nunca roba el foco al pulsarlo con mouse — a dos pestañas contextuales nuevas, "Circuito" y "Diagrama" (`circuitContext.svelte.ts`/`diagramContext.svelte.ts`, mismo patrón que `mathContext.svelte.ts`; RIBBON_SPEC.md §3–§4). Revisión final (8 ángulos en paralelo) encontró y corrigió cuatro hallazgos Important: los comandos, al registrarse en el `commandRegistry` por primera vez, aparecían siempre en la paleta de comandos y no-opeaban en silencio sin un circuito/diagrama actual (faltaba `isAvailable`); el 4° componente agregado por botón se recortaba contra el borde del `viewBox` (`VIEW_H` subido de 240 a 360); un Tab de teclado genuino fuera del circuito/diagrama nunca ocultaba su pestaña contextual (solo `mousedown` desactivaba, a propósito, para no confundirse con el refoco programático de Tiptap al contenteditable principal — corregido distinguiendo por `target` exacto); `.circuit-canvas` no tenía su propio anillo de `:focus-visible` pese a ser blanco de foco real al borrar el último componente. `circuit.spec.ts` 57/57, `diagram.spec.ts` 48/48.
- M13 (sexta a octava porción): capacitor, inductor y fuente AC — mismo modelo de dos terminales fijas que resistencia/fuente DC, símbolo propio por tipo (ANSI/IEEE 315 / IEC). Deliberadamente sin resolución en `solve_series`: un lazo con cualquiera de los tres es un diagnóstico explícito ("No soportado todavía: …"), nunca un número en Ohm calculado a partir de un valor en faradios/henrios/voltios AC.
- M13 (quinta porción): puntos de unión en el esquemático — dos o más cables que comparten una terminal (rama en paralelo, ya mecánicamente posible desde la segunda porción) dibujan un punto relleno ahí (IEEE 315 / ANSI Y32.2), puramente derivado del render (cuenta referencias `{componentId, terminal}`, sin guardar nada nuevo en el modelo); decorativo, nunca seleccionable.
- M13 (cuarta porción): accesibilidad por teclado del esquemático de circuitos — cada forma (componente o cable) es recorrible con Tab/Mayús+Tab, Enter/Espacio sobre un terminal enfocado crea o cierra un cable (mismo gesto que un clic), foco por teclado y selección por mouse comparten el mismo estado; `aria-label` distingue formas sin nombre propio (índice ordinal) y cables de un mismo lazo cerrado (terminal de cada extremo) (ADR-0014 §Cuarta porción). 6 pruebas nuevas, 510/510 suite completa. Verificado nativamente (WebView2 real): navegación y cableado 100% por teclado. Revisión final (contexto fresco, Opus) encontró y corrigió un hallazgo Crítico (un clic de mouse después de usar el teclado no cambiaba la selección de verdad — el foco viejo se restauraba tras el render porque el navegador mueve el foco al elemento clicado DESPUÉS del manejador de `mousedown`) y tres Important (el mismo render restauraba un foco ajeno a este circuito tras copiar/pegar un bloque completo; borrar con Enter el componente enfocado dejaba el foco en `<body>`; dos formas sin nombre o dos cables del mismo lazo compartían el mismo `aria-label`).
- M13 (tercera porción): snapping entre componentes del esquemático — al arrastrar un componente, si alguna de sus terminales cae a menos de 12 unidades de la terminal de otro componente ya colocado, se engancha exacto ahí, ganando sobre la grilla (mismo criterio que M12). `snapComponentPosition()` en `CircuitExtension.ts`. Revisión final (contexto fresco, Opus) encontró y corrigió dos hallazgos Important: un residuo de coma flotante al enganchar por la terminal "b" con una posición de arranque fraccionaria (la fórmula original sumaba y restaba sobre un número ya fraccionario; ahora se calcula directo desde la terminal ajena), y dos terminales enganchadas exactas que quedaban imposibles de clickear para cablearlas (la manija dibujada después tapaba del todo a la primera). Ambos confirmados en rojo antes del fix y verificados también nativamente contra la app real. 28/28 `circuit.spec.ts`, 497/497 suite completa.
- M13 (segunda porción): resolución de circuito serie — ley de Ohm. Cuando el esquemático forma una única malla serie cerrada (cada terminal conectado por exactamente un cable, una fuente, uno o más resistores) se calcula la corriente real del lazo y la caída de cada resistencia con el motor de unidades ya existente; nuevo módulo puro `engineering_core::circuit::solve_series` (union-find de terminales en "nodos eléctricos") y comando Tauri `solve_circuits` (mismo patrón que `evaluate_plots`). Cualquier otra topología (abierta, corto, más de una fuente, sin fuente, rama paralela, unidad incompatible) es un diagnóstico explícito, nunca un número silenciosamente incorrecto; un circuito sin cables nunca se manda a resolver. 498/498 suite completa tras el pase de correcciones. Revisión final (contexto fresco, Opus) encontró y corrigió cuatro hallazgos Important reales: diagnósticos que mostraban el UUID interno del componente y una dimensión en unidades base en vez del nombre y la unidad esperada; ningún resultado llegaba a un lector de pantalla (ambos eran texto dentro de un SVG `role="img"`, cuyos hijos son presentacionales); una resistencia negativa se calculaba sin aviso; y 3 de los 5 puntos de "Review Focus" del plan no tenían prueba de punta a punta (ya la tienen). Verificado nativamente contra el núcleo real: I = 5V/1kΩ = 5 mA, V = 5 V.
- M13 (primera porción): "esquemático primero" — nuevo nodo `circuit` independiente de los diagramas de M12 (terminales fijos, no formas libres); resistencia y fuente con símbolo ANSI, cable que nunca guarda sus propias coordenadas (resuelve sus extremos en vivo, como los conectores de M12), rotación exacta en pasos de 90° (ADR-0014). El valor de cada componente es una variable real del documento, evaluada por el mismo `evaluate_sheet` que un cálculo ordinario — cero código Rust nuevo, cero cambio de esquema. 18 pruebas nuevas, 487/487 suite completa. Revisión final (dos pasadas independientes convergentes) encontró y corrigió un bug Critical (cada tecla en un campo reconstruía el DOM y perdía el foco) y dos Important (la polaridad de la fuente no se invertía al rotar 180°/270°; crear un cable dejaba un origen pendiente colgante si el componente se borraba a mitad de la conexión) — verificado nativamente tras la corrección (WebView2 real: valores del motor real, rotación de las 4 orientaciones y escritura tecla por tecla sin perder foco).
- M12 (sexta porción): redimensionar un rectángulo arrastrando — 8 manijas (4 esquinas + 4 puntos medios de borde), mismo patrón visual que las manijas de línea de la quinta porción (ADR-0011 §Sexta porción). Una esquina normaliza con min/max de las dos esquinas (arrastrar más allá de la opuesta voltea el rectángulo en vez de ir a tamaño negativo); `MIN_RECT_SIZE = 1` evita colapsar a invisible; una esquina reusa el snapping a grilla/otras formas ya existente, un borde solo a grilla. Un rectángulo con un conector enganchado lo sigue sin cambios extra. Sin módulo de Rust (geometría de interacción, no álgebra de negocio). 19 pruebas nuevas, 469/469 suite completa. Revisión final de la rama: sin hallazgo Crítico; dos Important, los dos sobre pruebas que no fijaban valores exactos o no llegaban de verdad al guard de tamaño mínimo — corregidas con un helper de arrastre de delta exacto y pruebas paramétricas para las 8 direcciones.
- Fase Word: Buscar/Reemplazar — barra flotante no modal (Ctrl+F/Ctrl+H), coincidencias calculadas por bloque de texto (cruzan negrita/cursiva dentro del mismo párrafo, nunca dos párrafos distintos), Reemplazar/Reemplazar todo (una sola transacción), ecuaciones/cálculos/gráficas/diagramas excluidos de la búsqueda por estructura (ADR-0013). Cierra RIBBON_SPEC.md §9. 17 pruebas (find-replace.spec.ts), 390/390 suite completa. Tres bugs reales encontrados y corregidos durante la implementación (selección sin colapsar al cerrar con Escape que dejaba la siguiente tecla borrar la coincidencia en silencio; foco diferido a `requestAnimationFrame` que perdía las primeras pulsaciones; Escape que no cerraba la barra con el foco en un botón recién deshabilitado — solo detectado verificando en la app nativa, Playwright no reproducía la pérdida de foco exacta). Revisión final de la rama encontró y corrigió seis hallazgos Important más: una coincidencia que cruzaba una ecuación en línea o un salto de línea borraba el nodo al reemplazarla (sin centinela en la cadena aplanada); "Reemplazar" se quedaba en la misma coincidencia para siempre si el reemplazo seguía coincidiendo con la búsqueda (p. ej. corregir mayúsculas); moverse a una coincidencia lejana nunca desplazaba la vista; Escape para cerrar otro panel (paleta de comandos) cerraba también esta barra; Ctrl+F con la barra ya abierta no devolvía el foco al campo; cambiar de pestaña de documento dejaba resaltado viejo y un contador equivocado en el nuevo documento.
- M11 (quinta porción): gráfico de barras — tercer tipo de gráfica (`etiqueta, valor` por línea), reusa el mismo campo de texto de un dataset; eje Y SIEMPRE incluye 0 como línea base real, eje X categórico sin ticks numéricos (ADR-0010 §Quinta porción). `parse_bars` separa por la ÚLTIMA coma de la línea, para que una etiqueta con su propia coma siga funcionando. 15 pruebas nuevas (6 Rust, 9 Playwright), 373/373 suite completa. Durante la implementación encontré y corregí un bug real: `documentSheet.ts` colapsaba `kind: "bars"` a `"function"` antes de llegar al núcleo (la UI cambiaba, la petición real no) — ni las 26 pruebas de ese momento lo detectaban, porque su mock ignora `kind`. Revisión final encontró y corrigió cuatro hallazgos Important más: una prueba de "línea base en 0" que no podía fallar nunca (comparaba las dos barras entre sí en vez de contra el marco real), el script de verificación nativa reusaba un `app.exe` viejo en vez de uno fresco (causa real de una falsa alarma que atribuí primero, incorrectamente, a una caché de WebView2), la coma decimal española en un valor se malinterpreta en silencio (documentada y fijada con una prueba, no "corregida" con una heurística frágil), y un Ruling: el round-trip de persistencia de `kind` no tiene ninguna prueba en toda la suite (para ningún tipo de gráfica, hueco preexistente).
- M12 (quinta porción): manijas en los extremos de una línea seleccionada para arrastrar uno por separado, con el ángulo resultante fijado a un múltiplo de 45° cuando no hay una esquina de otra forma más cerca (que sigue ganando siempre) (ADR-0011 §Quinta porción). Sin módulo de Rust (misma geometría de interacción que el resto del snapping). 10 pruebas nuevas, 367/367 en la suite Playwright completa. Revisión final de la rama encontró y corrigió cuatro hallazgos Important: las manijas quedaban tapadas por una forma agregada después (pintado/hit-testing por orden), los ángulos de 90°/180°/270° dejaban un residuo real de coma flotante guardado en el archivo, un clic sin arrastrar desplazaba una posición ya ajustada de vuelta a la grilla, y el snapping podía colapsar una línea a longitud cero e invisible.
- M11 (cuarta porción): personalización de gráficos — título, etiqueta de eje X, etiqueta de eje Y y color de la curva/los puntos, los cuatro opcionales y aditivos (ADR-0010 §Cuarta porción). El viewBox del SVG crece solo del lado donde hay algo que dibujar (cero regresión visual para una gráfica sin nada personalizado); sin cambios en Rust (presentación pura). 10 pruebas nuevas, suite completa en verde. Revisión final de la rama encontró y corrigió dos hallazgos Important: el swatch de color por defecto mostraba un azul inventado en vez del color real de la curva sin personalizar, y las etiquetas de eje vacías no tenían ninguna pista visual (sin placeholder) de para qué sirven.
- M12 (cuarta porción): conectores entre formas de un diagrama — botón "Conectar" + dos clics; la línea se recorta en el borde de cada forma (no de centro a centro) y se recalcula en cada render, nunca una coordenada fija, así que sigue a la forma si se mueve o cambia de tamaño; borrar una forma borra también sus conectores, en el mismo paso de deshacer (ADR-0011 §Cuarta porción). Sin módulo de Rust (misma geometría de interacción que el snapping). 9 pruebas nuevas, 344/344 en la suite Playwright completa. Revisión final de la rama encontró y corrigió dos hallazgos Important: el resaltado de "pendiente" quedaba tapado por una selección previa, y un test de undo afirmaba probar algo que en realidad no probaba (faltaba la misma espera de `newGroupDelay` que ya usan los demás tests de esta porción).
- **M07 cerrado formalmente**: AST matemático real (ADR-0012) — traductor LaTeX → el mismo `Expr` del motor de cálculo de M08, en vez de un segundo AST paralelo; comando de Tauri `parse_math_latex`, sin integración visual todavía. 29 pruebas nuevas, 126/126 en la suite de Rust. Revisión final de la rama encontró y corrigió un bug Critical real (profundidad del índice de `\sqrt[...]` descartada, dejaba sin disparar el límite de anidamiento) más 3 hallazgos Important (espacios sin saltar en subíndice/base de `\log`, mensajes de error falsos, comando de Tauri sin prueba propia) — 131/131 + 3/3 tras corregir.
- **M05 cerrado formalmente**: reglas horizontal/vertical (referencia visual del ancho/alto/margen de la hoja del cursor, como en Word); superpuestas al margen de la hoja, nunca agrandan el lienzo ni se imprimen. 335/335 pruebas e2e.
- M05: una tabla partida entre hojas repite su fila de encabezado al empezar hoja nueva (clon visual, no contenido real; sigue al encabezado si cambia). 332/332 pruebas e2e.
- **M04 cerrado formalmente**: portapapeles real (Copiar/Cortar/Pegar en el ribbon, plugin nativo de Tauri para leer el portapapeles del sistema). Por decisión del usuario.
- **M06 cerrado formalmente** por decisión del usuario.
- M12 (tercera porcion): snapping a esquinas/extremos de otras formas al arrastrar (gana sobre la grilla dentro de su radio); se queda en TypeScript, mismo criterio que la grilla (ADR-0011).
- M12 (segunda porcion): snapping a grilla durante el arrastre de una forma (grilla visible de fondo); se queda en TypeScript, no en Rust, pese a lo que ADR-0011 anticipaba originalmente (enmienda documentada: es aritmetica de interaccion, no algebra de negocio).
- M12 (primera porcion): diagrama vectorial con rectangulo y linea seleccionables, arrastre con vista previa (un solo paso de deshacer) y entrada numerica exacta, SVG propio (ADR-0011); sin modulo de Rust todavia (geometria pura, sin algebra real). Corregido de paso un defecto real del ribbon (CollapsibleRibbon no descontaba su propio padding al decidir si un grupo entraba completo).
- M11 (tercera porcion): grafica de dataset de puntos propios (x, y escritos a mano), con marcadores y union opcional entre ellos (ADR-0010); nuevo parse_points en el nucleo, evaluate_plots gana kind/points.
- M11 (segunda porcion): grafica que referencia una variable de otro calculo del documento (y = R * x), con la misma regla de alcance que un calculo (ADR-0010); evaluate_plots reemplaza a evaluate_plot, por lotes como evaluate_sheet.
- M11 (primera porcion): grafica de funcion y = f(x), SVG propio sin libreria de graficos, muestreada con el mismo nucleo del calculo vivo (ADR-0010).
- M10: formulas y referencias reales al motor de calculo dentro de celdas de tabla (hallazgo, no construccion); corregido un defecto de paginacion con zoom distinto de 100% encontrado al verificarlo.
- M05: los párrafos largos se parten por líneas entre hojas (como ya pasaba con tablas y listas); uno de exactamente 2 líneas nunca se parte, a propósito, para no dejar una huérfana/viuda.
- Referencia calificada explicita capitulo.nombre: nombra la publica de otro capitulo sin marcarla Global (ADR-0007 §3).
- Visibilidad de cálculo de tres niveles: privada (su página), pública por defecto (todo su capítulo) y global (ADR-0007 §3, esquema 6).

- ADR-0008: carpeta de proyecto (primera porcion). Un proyecto es una carpeta con manifest.json y una subcarpeta notebooks/ con sus .engnb; seccion Proyecto nueva en Archivo/Inicio para crear o abrir uno, crear un cuaderno (se guarda directo en notebooks/) y reabrir uno de la lista. Solo notebooks/ por ahora, sin paquete .siproj ni ultimo proyecto recordado. 294/294 pruebas con Tauri simulado de punta a punta; verificado en nativo que el plugin de filesystem real crea y lee el manifiesto y el cuaderno en una carpeta cualquiera del usuario.
- ADR-0007: referencias por id. Una formula que usa un nombre recuerda a que bloque concreto resolvio; si el definidor cambia de nombre o se traslada y el id guardado sigue siendo visible, la referencia sobrevive (nunca no definida) y el texto se reescribe solo con el nombre nuevo. Si el id ya no existe o ya no es visible, es no definida: nunca cae a otra definicion distinta que comparta el nombre por casualidad. ADR-0006: contratos minimos del Core (trait Diagnostic compartido por los dos tipos de error del motor). 59/59 pruebas del nucleo, 292/292 pruebas; verificado en nativo con el nucleo real.
- ADR-0007: estados pendiente/obsoleto visibles. Mientras se escribe en un bloque, hasta que llega el resultado nuevo del nucleo, ese bloque se ve pendiente y sus dependientes conocidos obsoleto (color/subrayado, nunca cambia el texto mostrado: nada que un lector de pantalla anuncie de mas por cada tecla); se limpia entero al llegar la evaluacion nueva. Token nuevo --document-outdated-text (fijo, no cambia con el tema oscuro). 290/290 pruebas; verificado en nativo con el nucleo real (sin simular nada), capturando la ventana real antes de que venza el debounce del plugin.
- M05 paginacion: una tabla que no cabe entera en una hoja se parte por filas (antes pasaba completa a la siguiente hoja). Corrige que una fila de tabla ignora su propio padding (CSS2): el relleno de corte se aplica a sus celdas. 288/288 pruebas; verificado en nativo con PDF real (export_pdf).
- Capitulos (ADR-0008) y alcances por capitulo (ADR-0007): "Capitulo nuevo" empieza hoja nueva con titulo editable; Navegacion lista los capitulos. Una variable definida dentro de un capitulo es privada por defecto (dos capitulos pueden repetir R/I/V con resultados independientes, la prueba de aceptacion exacta del documento maestro); marcarla Global la hace visible desde cualquier capitulo. Esquema de archivo 5. 51/51 pruebas del nucleo y 284/284 pruebas; verificado en nativo.
- ADR-0007 unidades: escribe unidades pegadas a un numero (4.7 kOhm, 9.81 m/s^2), 7 dimensiones base SI, 28 unidades con nombre y 20 prefijos, sin libreria externa. El resultado se muestra en una unidad legible (N, J, mW...); sumar dimensiones distintas es diagnostico. Corrige que una dimension con mas de un factor en el denominador se leyera mal en el inspector (sin parentesis). 44/44 pruebas del nucleo, 279/279 pruebas; verificado en nativo.
- ADR-0007 primera porcion: variables en un documento. En un calculo, `R := 4.7` define una variable que cualquier calculo usa (`V := I * R`), en cualquier orden; potencias, notacion cientifica, pi, e y funciones (sqrt, sin, cos, tan, exp, ln, log10, abs). Diagnosticos por bloque (no definida, duplicada, circular con el ciclo real, depende de un error...) en el idioma de la interfaz. Inspector con valor completo, que define, que usa y quien la usa. Todo en el nucleo de Rust. Esquema de archivo 4. 278/278 pruebas y 37 del nucleo; verificado en nativo.
- Nuevo documento abre por defecto un documento de demostracion (prueba de carga): titulos, formato, listas, cita, 15 ecuaciones con fracciones, potencias, integrales, matrices y casos, calculos (uno con error), tablas, salto de pagina, texto largo y una pagina horizontal; encabezado y pie. Configuracion > Documentos nuevos permite volver a en blanco; Documento en blanco siempre empieza vacio. 274/274 pruebas; verificado en nativo.
- ADR-0008 primera porcion: orientacion del documento y Pagina nueva, que empieza hoja nueva con tamano, margenes y orientacion propios (Inspector > Esta pagina) o como el documento. Hojas de distinto tamano en un mismo documento; impresion y PDF con el papel de cada pagina, sin encoger. Esquema de archivo 3 (los archivos 1 y 2 abren sin cambios). Corrige la escala del zoom (desfase de ~1 px por hoja) y la medicion de la cinta en ventanas estrechas. 270/270 pruebas; verificado en nativo con PDF de WebView2.
- Recuperacion: un borrador que no se puede leer al arrancar ya no se borra; se aparta a recovery/unreadable/ (con fecha, sin reemplazar otro) y un aviso da la ruta. Si no se puede mover, se deja y se avisa. 264/264 pruebas; verificado en nativo.
- Interfaz en ingles (ADR-0009): Configuracion > Idioma de la interfaz (Espanol / English), al instante y recordado. Diccionario propio tipado (una clave que falte no compila); cinta, comandos, paleta, vista Archivo, inspector, avisos, plantillas, nombres accesibles, menus de MathLive y errores del nucleo Rust. Campos de encabezado/pie en ambos idiomas. Prueba de fugas que recorre las pantallas en ingles. La captura de ventana nativa usa PrintWindow (antes podia capturar otra aplicacion que tapara la ventana). 263/263 pruebas; verificado en nativo con el arbol de UI Automation.
- Accesibilidad: alto contraste de Windows (estados por ARIA con colores del sistema), nombre hablado de las ecuaciones sin marcas SSML (fallo de MathLive), nombres para el panel de la cinta, las asas de paneles y la barra de estado; el asa del inspector iba al reves. Verificado con el arbol de UI Automation de la app nativa. 259/259 pruebas.
- M05 impresion y PDF: Imprimir (Ctrl+P) con el dialogo del sistema y Exportar a PDF vectorial al tamano exacto del papel (PrintToPdf de WebView2); solo se imprimen las hojas del documento con su encabezado y pie. Corrige que la hoja 2 saliera desplazada ~22 mm al imprimir y que la paginacion midiera con estilos de impresion. 245/245 pruebas; verificado en nativo con vista previa y PDF reales.
- M05 encabezados, pies y numeracion: celdas izquierda/centro/derecha con campos {pagina}, {paginas} y {titulo} en el margen de cada hoja, primera pagina diferente, Insertar > Encabezado y pie (numero de pagina en 4 posiciones). Esquema de archivo 2 con migracion desde el 1 y aviso al abrir un archivo de un esquema mas nuevo. 237/237 pruebas; verificado en nativo con borradores reales.
- Documento maestro v1.0 adoptado como linea base (ADR-0006) con auditoria del repositorio (docs/MASTER_DESIGN_AUDIT.md); ADR-0007 (calculo vivo) y ADR-0008 (proyecto, cuaderno y paginas) propuestos; roadmap con InkNote inicial y backlog. Corrige lang="en" del documento HTML (interfaz en espanol).
- Cinta refinada (R01-R06): pestanas de indice sobre papel, cuerpo de 104 px, chicos en dos filas; Inicio de escritura (Tachado, Borrar formato, galeria de Estilos con muestras reales, Seleccionar todo); nuevas pestanas Disposicion (tamano y margenes) y Matematicas (21 estructuras con notacion real que insertan plantillas editables, 32 simbolos); contextual Ecuacion (en linea / en bloque); presentaciones clasica, simplificada y contraida (Ctrl+F1, recordada); los clics de la cinta no roban el foco. Configuracion declarativa sin reconstruir la cinta en cada tecla. Corrige Ctrl+Mayus+S que ademas tachaba el texto. 228/228 pruebas; verificado en nativo.
- Cinta: teclas de acceso con Alt como Office (A Archivo, I Inicio, N Insertar, V Vista, T Tabla, 1-3 acceso rapido; letras de comandos asignadas por datos prefiriendo la tecla del atajo, p. ej. Negrita B). Alt+letra directo, Escape retrocede, el foco no se mueve, AltGr y dialogos excluidos. 200/200 pruebas; verificado en nativo con pulsaciones reales de Windows.
- Cinta: pestana Insertar propia (Ecuaciones, Tablas, Calculo, Paginas), pestana contextual Tabla solo con el cursor en una tabla (insertar/eliminar filas y columnas, eliminar tabla, combinar/dividir; no roba la pestana actual y vuelve a Inicio al salir) y cinta contraida que se muestra superpuesta al pulsar una pestana (se cierra con un comando, Escape, clic o foco fuera). 187/187 pruebas; verificado en nativo.
- M05 paginacion de vista: el contenido se reparte en hojas reales A4/Carta sin cortar bloques ni elementos de lista (relleno por decoracion, sin tocar documento ni archivo), barra de estado "Pagina X de N", salto de pagina manual (Ctrl+Enter, Insertar, paleta; divide el parrafo, deshabilitado en listas/tablas/citas, guardado como div[data-page-break]); corregido que un comando ejecutado justo tras una flecha usara la posicion anterior del cursor. 179/179 pruebas; verificado en nativo (30 hojas en ~145 ms, 0 tareas largas al escribir).
- M05 zoom de vista: zoom por pestana 25-400 % (barra de estado, cinta Vista, paleta, Ctrl+Mas/Menos/0, Ctrl+rueda) y Ajustar al ancho; nunca cambia el formato de pagina ni se guarda en el archivo. Corrige que no se pudiera escribir con el teclado en ninguna ecuacion (MathLive quedaba de solo lectura por el contenteditable=false de ProseMirror); insertar una ecuacion deja el cursor dentro sin perder las primeras teclas.
- D05 escalado y teclado: paneles que se pliegan solos por ancho (inspector <1200 px, navegacion <960 px), ventana minima 800x480 y maximizada si no cabe en el monitor, F6/Mayus+F6 entre zonas, cursor en la pagina al crear o abrir un documento, flechas de la cinta mueven el foco, ecuacion vacia visible (antes invisible), sin tira de pestanas vacia en Inicio. Pruebas de 10 tamanos efectivos con escala 1-2, recorrido de teclado y comprobacion nativa al 100/125/150/200 % (app/scripts/native-dpi-check.mjs). Docs UX_ARCHITECTURE, RIBBON_SPEC, INTERACTION_SPEC, ACCESSIBILITY, PUBLICATION_PROFILES.
- D04 inicio y vista Archivo: pantalla de inicio y vista Archivo (mismo componente, todo por el registro de comandos) con Inicio, Nuevo, Abrir, Recientes, Informacion, Guardar, Guardar como, Cerrar, Recuperacion, Configuracion y Acerca de. Plantillas reales (en blanco, cuaderno de ingenieria, reporte de laboratorio, reporte tecnico; IEEE y tesis planeadas y ocultas). Recientes con carpeta, fecha, fijar, quitar y estado No encontrado; abrir un reciente faltante ya no lo quita de la lista. Lista de documentos recuperados. Titulo de ventana con el documento activo, barra de acceso rapido, barras de desplazamiento finas del tema. Grupo Archivo del ribbon renombrado Guardado. Medicion nueva de editor listo (app/scripts/measure-ready.mjs).
- D03 workspace de produccion: jerarquia de superficies (nivel chrome), ribbon tipo Office, pestanas con desborde (sin scrollbar, menu Todos los documentos), inspector contextual con secciones plegables y editores numericos compactos (derivados de solo lectura), esquema real del documento en navegacion, palabras en la barra de estado, tablas booktabs, ecuaciones sin cromo en lectura y alineadas a la base. Corrige seleccion de celda y tirador de columna que en tema oscuro se pintaban oscuros sobre la pagina blanca. Scripts de medicion nativa (tools/perf) y de capturas nativas (app/scripts).
- Iconos de interfaz migrados de Lucide a Phosphor detras de una abstraccion central (app/src/lib/icons): registro semantico, iconos decorativos aria-hidden por defecto, ribbon con iconos grandes 32 px Light y chicos 20 px Regular.
- Scientific Ink (marca y UX, fases A-C): paleta autoritativa Paper & Ink / Graphite & Ink, tokens semanticos y cientificos, tokens de documento independientes del tema, fuentes locales IBM Plex Sans/Mono y STIX Two Text, assets de marca (pluma aprobada, imagotipos, iconos nativos), nombre visible "Scientific Ink", seccion de marca en la galeria. Corrige el campo de calculo que en tema oscuro se pintaba oscuro dentro de la pagina blanca.

### Added

- Definición de producto, principios no negociables y roadmap M00–M26
  (`docs/PRODUCT_VISION.md`, `docs/ROADMAP.md`).
- Decisiones de arquitectura iniciales (`docs/adr/0001-tech-stack.md`,
  `docs/adr/0002-file-format-baseline.md`).
- Presupuesto de rendimiento inicial (`docs/PERFORMANCE_BUDGET.md`).
- Dirección de sistema de diseño (`docs/DESIGN_SYSTEM.md`).
- Skills de dominio del proyecto en `.claude/skills/`.
- M01: workspace de Cargo (`crates/engineering-core` + `app/src-tauri`),
  frontend SvelteKit + TypeScript + Vite en `app/`, shell de Tauri integrado
  de verdad (comando `file_schema_version` consumido por la UI vía IPC,
  verificado con `npm run tauri dev`). `cargo fmt/clippy/test` y
  `npm run check`/`npm run build` pasan limpios. CI inicial en
  `.github/workflows/ci.yml` (sin ejecutar aún: no hay remoto).
- M00/M01 commiteados localmente (`6de22de`).
- **M02 (sistema de diseño profesional)**: tokens semánticos con tema
  claro/oscuro (`app/src/lib/styles/tokens.css`); 23 primitivas de UI
  accesibles en `app/src/lib/ui/` (Button, IconButton, ToggleButton,
  SplitButton, Checkbox, RadioButton, TextInput, NumericInput, Select,
  ComboBox, DropdownMenu, ContextMenu, Tooltip, Tabs, TreeView, Separator,
  Dialog, ScrollArea, ResizeHandle, ColorPicker, Slider, CommandPalette,
  PropertyField); sistema de ribbon en `app/src/lib/ribbon/` (RibbonTab,
  RibbonGroup, RibbonButton, RibbonToggle, RibbonDropdown, RibbonSeparator,
  ContextualRibbonTab, CollapsibleRibbon); galería interna de desarrollo en
  `/gallery`. ESLint + Prettier configurados para el frontend. Playwright
  (`@playwright/test`) configurado con 13 pruebas funcionales/visuales y 2
  pruebas de accesibilidad automatizada (`@axe-core/playwright`, WCAG 2
  A/AA) — las 15 pasan, 0 violaciones de accesibilidad detectadas. Se
  corrigió un bug real de contraste de color encontrado por axe (token
  `--accent-solid-bg` separado de `--accent-default` para botones sólidos en
  tema oscuro) y un bug real de estructura ARIA (botón de contraer ribbon
  dentro de un `role="tablist"`). Línea base de performance medida: arranque
  en frío 375ms, binario release 4.2MB, bundle frontend ~51KB gzip, CPU en
  reposo ~0%; memoria en reposo ~325MB (no cumple el objetivo de &lt;200MB,
  ver docs/PERFORMANCE_BUDGET.md).
- **M02B (hardening)**: overflow real del ribbon por prioridad
  (full/compact/collapsed, sin perder comandos, con submenús anidados
  reales para comandos dropdown dentro de grupos colapsados — ver
  `app/src/lib/ribbon/{ribbonTypes.ts,RibbonGroupRenderer.svelte}` y
  `CollapsibleRibbon.svelte`); infraestructura de menú unificada
  (`app/src/lib/ui/menu/`) compartida por DropdownMenu/ContextMenu/
  SplitButton/ribbon colapsado; contrato de comandos documentado y diferido
  a M03 (`app/src/lib/commands/commandTypes.ts`); 4 bugs reales
  encontrados y corregidos (doble cierre de menú por propagación de
  ArrowLeft, pérdida de foco al cerrar un submenú, ResizeHandle colapsado a
  height:0, outline:none sin reemplazo en CommandPalette); corrección
  crítica de medición (el "release" de M02 no cargaba el frontend real —
  medía una página de error) y nueva línea base de memoria con desglose
  real por tipo de proceso de WebView2 (~375MB totales, ~93% overhead de
  plataforma); verificación visual nativa real (capturas de la ventana de
  Tauri vía GDI, claro/oscuro) y JS heap real vía Playwright conectado por
  CDP al WebView2 de la app empaquetada. 11 pruebas nuevas de regresión
  (`app/tests/e2e/ribbon-overflow.spec.ts`); 26/26 pruebas de Playwright y
  `cargo fmt/clippy/test` pasan limpios.
- **M02 cerrado formalmente** por decisión del usuario.
- **M03 (workspace de la aplicación)**: reemplaza el placeholder de M01 en
  `/` por un shell real en `app/src/lib/shell/` — registro de comandos real
  (primera implementación de `commandTypes.ts`: `doc.new`, `doc.close`,
  `view.toggleNavPane`, `view.toggleInspector`, `view.toggleTheme`,
  conectados a ribbon/paleta/atajos sin duplicar lógica), pestañas de
  documento + navegación + inspector + barra de estado reales y
  sincronizados entre sí, paneles colapsables/redimensionables. Lienzo
  central honesto (dice que el motor real llega en M04, no lo simula).
  9 pruebas nuevas (`app/tests/e2e/app-shell.spec.ts`) + 6 de accesibilidad
  nuevas; 6 bugs reales encontrados y corregidos (atajos Ctrl+N/Ctrl+W
  reservados por el navegador, pestañas incompatibles con el patrón ARIA
  tablist/tab, inputs sin nombre accesible en el inspector y en la galería,
  dos bugs de contraste por `--text-disabled` mal usado, y una repetición
  del error de build de M02 — ahora con una advertencia más fuerte en
  CONTRIBUTING.md). `cargo fmt/clippy/test`, `npm run check`, ESLint y
  Prettier siguen limpios.
- **M04 (motor de documentos, primera porción)**: edición real de texto
  enriquecido con Tiptap v3 + StarterKit (ADR-0003), reemplazando el
  lienzo placeholder de M03 (`app/src/lib/shell/DocumentEditor.svelte`).
  5 comandos nuevos de formato/edición (`format.bold/italic/underline`,
  `edit.undo/redo`) conectados al registro de comandos de M03, visibles en
  nuevos grupos "Edición" y "Fuente" del ribbon. 10 pruebas nuevas
  (`app/tests/e2e/editor.spec.ts`). 3 bugs reales corregidos: el flag
  `dirty` nunca se activaba (comparación después de ya igualar los
  valores — se usa `transaction.docChanged` en su lugar), el indicador de
  "sin guardar" se colaba en el nombre accesible del botón de pestaña, y
  el `contenteditable` de ProseMirror no tenía nombre accesible. Todavía
  no hay modelo de bloques científicos (eso es M07+) ni paginación (M05)
  ni persistencia (M06) — ver limitaciones en `docs/DOCUMENT_MODEL.md`.
- **M04 (continuación)**: expuesto el grupo "Párrafo" del ribbon
  (Párrafo, Título 1/2/3, listas con viñetas/numerada, cita — ya incluidos
  en StarterKit, solo faltaba conectarlos). Resuelta la limitación de M04:
  cada documento ahora tiene su propia instancia de Tiptap que vive
  mientras el documento está abierto (`EditorInstance.svelte`), no
  mientras está visible — el historial de deshacer ya no se reinicia al
  cambiar de pestaña y volver, verificado con una prueba dedicada. 8
  pruebas nuevas/actualizadas en `editor.spec.ts` (50 en total), Rust y
  frontend limpios.
- **M05 (layout de página, primera porción)**: tamaño de página real (A4/
  Carta) y márgenes reales (Estrecho/Normal/Ancho) por documento, renderizados
  en CSS con medidas físicas reales (`app/src/lib/shell/pageFormat.ts`),
  configurables desde el inspector de propiedades y persistidos en el
  archivo `.engnb` (`FILE_SCHEMA_VERSION` subió de 0 a 1, con migración real
  para archivos de la versión anterior). 4 pruebas nuevas
  (`page-format.spec.ts`). 2 bugs reales corregidos: el centrado por
  flexbox (`align-items/justify-content: center`) dejaba inalcanzable la
  parte superior de una página más alta que el viewport incluso con scroll
  (trampa conocida de flexbox+overflow, corregido con `safe center`); y la
  página se encogía para caber en el contenedor en vez de mantener su
  tamaño físico real (faltaba `flex-shrink: 0`), por lo que A4 y Carta se
  veían idénticos en pantalla. Verificado con build de release real:
  guardado/reapertura con formato no-default, y apertura exitosa de un
  archivo real de la versión 0 (sin estos campos) con migración a los
  valores por defecto.
- **M06 (persistencia local, primera porción, adelantada sobre M05)**:
  guardar/guardar como/abrir un archivo `.engnb` real en disco, con
  escritura atómica (temp + rename) vía `tauri-plugin-fs`/`plugin-dialog`
  (`app/src/lib/shell/persistence.ts`), permisos explícitos acotados en
  `capabilities/default.json`. 3 comandos nuevos (`file.save`,
  `file.saveAs`, `file.open`) con `disabledReason` visible fuera de Tauri. 3
  pruebas nuevas (`persistence.spec.ts`) para el comportamiento de
  fallback. Prioridades de overflow del ribbon reajustadas (Edición/Fuente/
  Párrafo priorizados sobre Archivo) tras el nuevo grupo "Archivo". **Dos
  bugs reales encontrados exclusivamente por verificación nativa contra el
  binario de release real** (ninguna prueba en navegador los detectó):
  `isPersistenceAvailable()` llamaba a `window.isTauri` como función cuando
  en Tauri 2 real es un booleano leído por la función `isTauri()` del SDK
  (lanzaba excepción dentro de la app empaquetada); y `saveDocumentAs`
  persistía el título viejo del documento en vez del nombre de archivo real
  (reabrir mostraba un título distinto al de su propio archivo). Ambos
  corregidos y re-verificados con un segundo round-trip real de
  guardar→cerrar→reabrir contra el binario nativo (build + CDP +
  automatización real de los diálogos de Windows). 53/53 pruebas de
  Playwright, `cargo fmt/clippy/test`, ESLint y Prettier limpios tras el
  fix. Ver `docs/FILE_FORMAT.md` para el detalle y la limitación conocida
  (el diálogo nativo del SO no es automatizable por Playwright/CDP).
- **M06 (continuación): autoguardado real** (`app/src/lib/shell/autosave.ts`):
  reguarda cada 15s, sin intervención del usuario, los documentos que ya se
  guardaron al menos una vez y tienen cambios sin guardar — nunca inventa
  una ruta para uno que nunca se guardó a mano. 1 prueba nueva con el reloj
  simulado de Playwright (`autosave.spec.ts`). Verificado contra el binario
  nativo real: se editó un documento ya guardado sin volver a guardarlo a
  mano, y tras 17s reales el archivo en disco cambió solo, con la UI
  reflejando "Sin cambios" correctamente.
- **M06 (continuación): archivos recientes** (`recentFiles.ts`, panel de
  navegación): lista real en `localStorage` (hasta 10, por fecha), con
  `persistence.ts` refactorizado para compartir el parseo/migración entre
  "Abrir" por diálogo y "Abrir reciente" por ruta conocida. Entradas cuyo
  archivo ya no existe se quitan solas en vez de fallar. Deshabilitado con
  motivo visible fuera de Tauri, nunca oculto. 4 pruebas nuevas
  (`recent-files.spec.ts`) + 1 de accesibilidad dedicada. Verificado contra
  el binario nativo real: guardar → cerrar → reabrir desde "Recientes" sin
  diálogo (contenido restaurado), y borrar el archivo en disco y hacer clic
  en su entrada reciente no rompe nada y la quita de la lista.
- **M06 (continuación): recuperación ante cierre inesperado**
  (`crashRecovery.ts`): un documento nunca guardado a mano ya no se pierde
  si la app se cierra inesperadamente — el autoguardado le escribe un
  borrador en `$APPLOCALDATA/recovery/<id>.engnb`, que se relee al
  arrancar y se borra al guardar de verdad o al cerrar explícitamente.
  Permisos nuevos (`fs:allow-mkdir/read-dir/remove` + `$APPLOCALDATA/**`)
  verificados contra la documentación real de Tauri antes de usarlos. 2
  pruebas nuevas (`crash-recovery.spec.ts`). **Bug crítico real,
  preexistente desde el commit de M04 que introdujo `EditorInstance.svelte`
  (varios commits atrás en esta sesión), encontrado por estas pruebas al
  revisar errores de página no capturados**: crear cualquier documento
  nuevo lanzaba `effect_update_depth_exceeded` de Svelte (un bucle de
  efectos reactivos) — aislado por bisección real de commits hasta
  `activeEditorState.setEditor`, que subía su contador de versión
  incondicionalmente en cada llamada en vez de solo cuando el editor
  realmente cambiaba, retroalimentando un `$effect` de `EditorInstance`
  sin parar. Corregido haciéndolo idempotente. Verificado contra el binario
  nativo real: se escribió un documento nunca guardado, se esperó el
  autoguardado real, se **mató el proceso** (simulando un cierre
  inesperado de verdad, no uno limpio), y al relanzar el documento
  reapareció con su contenido exacto; también se verificó que cerrarlo o
  guardarlo de verdad borra el borrador. 65/65 Playwright,
  `cargo fmt/clippy/test`, ESLint y Prettier limpios tras el fix.
- **M07 (autoría matemática, primera porción)**: ecuaciones en línea con
  entrada visual real vía MathLive (`mathlive@0.111.4`), integrado como
  nodo `mathInline` de Tiptap sobre el web component real `<math-field>`
  (ver ADR-0004). Comando "Ecuación" en el ribbon; LaTeX persistido como
  `data-latex` en el HTML, sin cambio de esquema. Fuentes matemáticas
  (KaTeX) vendorizadas localmente (`app/static/mathlive-fonts/`) — nunca
  una CDN, cumpliendo el principio local-first. 4 pruebas nuevas
  (`math-equation.spec.ts`) + 1 de accesibilidad dedicada. Se hizo
  `editor.spec.ts` resiliente al overflow real del ribbon en vez de seguir
  ajustando prioridades que cada comando nuevo volvería a romper.
  Verificado contra el binario nativo real: fórmula cuadrática real
  guardada, confirmada en el JSON del archivo, y restaurada correctamente
  al reabrir. 71/71 Playwright, `cargo fmt/clippy/test`, ESLint y Prettier
  limpios.
- **M07 (continuación): ecuaciones en bloque**: nodo `mathBlock`
  (`MathBlockExtension.ts`) para ecuaciones "display" centradas y con
  tipografía más grande, además de las inline — comando "Ecuación en
  bloque" en el mismo grupo "Insertar" del ribbon. La lógica de
  sincronización LaTeX↔nodo se extrajo a una fábrica compartida
  (`mathNodeView.ts`) reutilizada por ambos nodos en vez de duplicarse.
  Hallazgo real sobre `NodeView` de ProseMirror documentado en ADR-0004:
  su `dom` reemplaza por completo el HTML que `renderHTML` generaría
  mientras se edita. 3 pruebas nuevas (`math-equation.spec.ts`) + 2 de
  accesibilidad dedicadas. Verificado contra el binario nativo real: un
  documento con ambas ecuaciones (inline y en bloque) guardado, confirmado
  en el JSON del archivo, cerrado, y reabierto — ambas restauraron su
  LaTeX exacto. 76/76 Playwright, `cargo fmt/clippy/test`, ESLint y
  Prettier limpios.
- **M04 (continuación): tablas reales** (`@tiptap/extension-table`/
  `TableKit`): comando "Tabla" en el ribbon inserta una tabla 3×3 real con
  encabezado; edición, navegación con Tab y redimensionado de columnas
  provistos por `prosemirror-tables`. CSS propio agregado (la extensión no
  trae estilos) verificando los nombres de clase reales
  (`.selectedCell`, `.column-resize-handle`) en su código fuente antes de
  usarlos. 3 pruebas nuevas (`table.spec.ts`) + 1 de accesibilidad
  dedicada. Verificado contra el binario nativo real: tabla real llenada
  con datos, guardada, confirmada en el JSON del archivo, cerrada, y
  reabierta con los datos intactos. 81/81 Playwright,
  `cargo fmt/clippy/test`, ESLint y Prettier limpios.
- **M08 (motor de expresiones científicas, primera porción)**: evaluador
  aritmético real en Rust (`crates/engineering-core/src/expression.rs`,
  parser recursivo-descendente propio, ver ADR-0005), expuesto vía el
  comando real de Tauri `evaluate_expression` — nunca reimplementado en
  TypeScript. Nuevo nodo `calculation` de Tiptap (comando "Cálculo",
  grupo "Insertar" del ribbon): un campo de expresión + el resultado
  evaluado en vivo contra el core de Rust. Deshabilitado con motivo fuera
  de la app de escritorio, mismo patrón que `persistence.ts`. 14 pruebas
  nuevas en `engineering-core` (precedencia, paréntesis, signos,
  diagnósticos de error reales en español) + 7 de Playwright
  (`calculation.spec.ts`) + 1 de accesibilidad dedicada. **Bug real
  crítico encontrado y corregido con alcance más amplio de lo esperado**:
  insertar un nodo atómico de bloque dejaba la selección de ProseMirror
  como un `NodeSelection`, haciendo que un segundo nodo insertado justo
  después (sin interactuar con el primero) reemplazara al primero en vez
  de agregarse — confirmado que ya afectaba también a
  `MathBlockExtension` desde M07, sin detectar hasta ahora. Corregido con
  una función compartida (`insertBlockAtom.ts`) que mueve la selección
  explícitamente a justo después del nodo insertado; dos pruebas de
  regresión nuevas. Verificado contra el binario nativo real: dos cálculos
  reales insertados seguidos (confirmando el fix), evaluados en vivo
  (`(10 - 2 * 3) / 2` → `2`, `1 / 0` → `División por cero`), guardados,
  confirmados en el JSON del archivo, cerrados, y reabiertos — ambas
  expresiones y resultados (recalculados contra el core de Rust, no
  cacheados) se restauraron exactamente. 90/90 Playwright,
  `cargo fmt/clippy/test`, ESLint y Prettier limpios.
- **M04 (continuación): combinar/dividir celdas** (`table.mergeCells`/
  `table.splitCell`, nuevo grupo "Celdas" del ribbon): expone los
  comandos de `prosemirror-tables` que ya existían sin UI, habilitados
  solo con una selección real de celdas. 4 pruebas nuevas
  (`table-merge.spec.ts`, seleccionando celdas con un arrastre de mouse
  real) + 1 de accesibilidad dedicada. Se extrajo a
  `tests/e2e/ribbonTestUtils.ts` el helper de clic resiliente a overflow
  del ribbon, antes duplicado con variaciones en cuatro archivos de
  pruebas. **Bug real en las pruebas (no en la app)**: nombrar el grupo
  nuevo "Tabla" colisionaba con el comando "Tabla" ya existente,
  haciendo el selector ambiguo — renombrado a "Celdas"; de paso, el
  nuevo grupo volvió a tensionar el ancho del ribbon y rompió pruebas
  preexistentes que no usaban el helper resiliente, migradas también.
  Verificado contra el binario nativo real: dos celdas combinadas con
  contenido real, guardadas, confirmadas en el JSON del archivo,
  cerradas, reabiertas, y divididas de nuevo sobre el documento
  reabierto. 96/96 Playwright, `cargo fmt/clippy/test`, ESLint y
  Prettier limpios.
- **M06 (continuación): quitar/limpiar recientes**: botón "Limpiar"
  junto al encabezado "Recientes" y un botón "×" por entrada
  (`clearRecentFiles`/`removeRecentFile` en `recentFiles.ts`, expuestos
  ahora en `NavigationPane.svelte` vía el `IconButton` compartido) —
  nunca deshabilitados fuera de Tauri, ya que es edición pura de
  `localStorage`. 2 pruebas nuevas (`recent-files.spec.ts`). Verificado
  contra el binario nativo real (WebView2 empaquetado): sembrar dos
  recientes, quitar uno sin afectar al otro, y limpiar la lista completa.
  98/98 Playwright, `cargo fmt/clippy/test`, ESLint y Prettier limpios.
- M02B (continuación): correccion de densidad real del ribbon (ver
  docs/PROJECT_STATUS.md) tras auditar visualmente la app contra la skill
  professional-desktop-ui — los botones pequenos mostraban icono+texto
  completo en vez de solo icono, forzando a la mayoria de los grupos del
  Home a colapsar siempre a un menu plano incluso con la ventana ancha.
  RibbonButton/RibbonToggle ahora renderizan solo icono en tamano pequeno
  (nombre accesible intacto via aria-label/title); la ventana por defecto
  de Tauri subio de 800x600 a 1280x800 (con minWidth/minHeight). Se
  corrigio tambien un bug real en ribbonTestUtils.ts: isVisible() no
  reintenta (a diferencia de expect().toBeVisible()), lo que causaba
  falsos negativos justo despues de page.goto() antes de que el ribbon
  terminara su primera medicion de ancho; reemplazado por waitFor().
  98/98 Playwright, svelte-check, ESLint y Prettier limpios; verificado en
  el binario nativo reconstruido por CDP real.

### Fixed

- **Auditoría — 4 defectos críticos de pérdida de datos/estabilidad**:
  1. El evaluador de expresiones (`engineering-core`) desbordaba la pila
     con ~10 000 paréntesis o signos unarios anidados y abortaba la app
     entera (y, vía un borrador de recuperación, en cada arranque). Ahora
     limita la profundidad a `MAX_NESTING_DEPTH` (256) y devuelve el
     diagnóstico `NestingTooDeep`.
  2. Cerrar un documento con cambios sin guardar (Ctrl+W, ribbon o la ×
     de la pestaña) lo descartaba sin preguntar y borraba su borrador de
     recuperación. Ahora pide confirmación (Guardar / No guardar /
     Cancelar). Al cerrar la ventana, todo cambio pendiente se vacía a
     disco antes de salir (antes se perdían hasta 15 s).
  3. Los fallos de guardado/apertura eran silenciosos (promesas sin
     `catch`); "Guardar como" fallido renombraba igualmente el documento.
     Ahora se muestran en una banda de avisos (`role="alert"`) y el
     documento no cambia de título ni aparenta estar guardado.
  4. Editar mientras se escribía el archivo dejaba el documento marcado
     como guardado sin estarlo, y dos guardados simultáneos competían por
     el mismo `.tmp`. Ahora cada documento tiene una revisión y una cola de
     escrituras.
