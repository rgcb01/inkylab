# Estado del proyecto

> Este archivo es la fuente de verdad sobre "dónde estamos". Cualquier sesión
> de Claude Code debe poder reanudar el trabajo leyendo solo este archivo y
> el resto de `docs/`, sin reconstruir contexto desde el historial de chat.

## Milestone actual

**Porción en curso (2027-01-01): dibujo de ingeniería, uno por uno**
(«Dale uno por uno», tras «Ahora q sigue en ingeniería»): circuitos y
electrónica, control, fluidos y resistencia de materiales. Solo dibujo.

- **ADR-0097, circuitos y electrónica**: 21 símbolos nuevos en la
  galería Eléctrica:
  - fuentes dependientes;
  - potenciómetro, electrolítico, fusible, lámpara, LED, Zener, motor;
  - transformador;
  - transistores NPN, PNP y MOSFET N y P;
  - compuertas AND, OR, NOT, NAND, NOR, XOR y flip-flop D.

  Pruebas en `diagram-electrical.spec.ts` (11, con axe); revisión visual.
- **ADR-0098, control**: 12 piezas nuevas en la galería Control:
  - función de transferencia como fracción y PID;
  - controlador, planta, sensor, derivador y retardo;
  - saturación y zona muerta;
  - muestreador y retenedor de orden cero;
  - sumador (+ +).

  De paso, `\dfrac` en una etiqueta ahora sale a tamaño completo.
  Pruebas en `diagram-dynamics-control.spec.ts` (14, con axe); revisión
  visual.
- **ADR-0099, fluidos**: 11 figuras de libro:
  - depósito abierto y superficie libre ▽;
  - manómetro en U, piezómetro, Pitot y Venturi (con sus tomas);
  - compuerta sumergida con la distribución de presión;
  - tubería, codo, te y reducción.

  Van en la galería de termodinámica, que ahora se llama «Térmica y
  fluidos». La pestaña Diagrama no tenía ancho para otra galería: con
  una más, a 1024 y a 1600 px se plegaban las de siempre. El buscador
  encuentra por disciplina («termo», «fluidos»). Pruebas en
  `diagram-fluids.spec.ts` (6, con axe); revisión visual.
- **ADR-0100, resistencia de materiales**: 8 figuras al final de la
  galería Estática:
  - secciones rectangular, I, T, canal y circular hueca, con ejes
    centroidales punteados y el centroide donde de verdad cae (la T
    arriba, la canal hacia el alma);
  - elemento de esfuerzos con σx, σy y τxy;
  - círculo de Mohr con C, X y Y;
  - viga deformada con la elástica y δmáx.

  Pruebas en `diagram-materials.spec.ts` (6, con axe; el centroide de
  la T se compara con el cálculo a mano). Suites de diagrama, cinta,
  figuras y accesibilidad: 302/302. Revisión visual.
- **ADR-0101, Índice de ejemplos** (esquema 49). Los ejemplos resueltos
  ya existían (ADR-0018: caja numerada con Solución, citable). Faltaba
  su índice, junto a los de figuras y tablas:
  - lista cada Ejemplo con su número, su título y su hoja; lleva a él
    con un clic;
  - Word: lista con referencia a la hoja;
  - LaTeX: `\listofexamples`, con el núcleo de LaTeX (archivo `.loe`).
    Se compiló con pdfLaTeX.

  Pruebas en `document-index.spec.ts`; Rust 249/249; proyecto, Word y
  LaTeX 118/118.
- **ADR-0102, máquinas y mecanismos**: 7 figuras al final de la galería
  Dinámica:
  - biela-manivela y mecanismo de cuatro barras;
  - engranes y transmisión por banda;
  - disco que rueda, bloque con fricción, y leva con seguidor.

  La geometría es la de un mecanismo real: la biela mide siempre lo
  mismo, el cuatro barras cierra, la banda es tangente y los engranes se
  tocan en sus círculos primitivos. Las pruebas lo comprueban
  (`diagram-mechanisms.spec.ts`, 7 con axe). Suites de diagrama, cinta,
  figuras y accesibilidad: 308/308. Revisión visual, también de los
  engranes ampliados.
- **ADR-0103, vectores en el espacio**: 6 figuras al final de la galería
  Estática, todas en la misma proyección oblicua de los libros (z arriba,
  y a la derecha, x hacia el lector):
  - ejes x, y, z;
  - vector con sus componentes punteadas;
  - ángulos directores, como arcos 3D proyectados;
  - i, j, k en negrita;
  - fuerza en la diagonal de una caja;
  - producto cruz.

  Pruebas en `diagram-vectors3d.spec.ts` (6, con axe): las componentes
  caen en los planos y cada arco sale de su eje. Suites: 314/314.
  Revisión visual.
- **ADR-0104, fasores y potencia**: 6 figuras al final de la galería
  Eléctrica:
  - diagrama fasorial (I atrasada φ);
  - triángulos de potencias y de impedancias (rectos);
  - fasores trifásicos (iguales y a 120°);
  - conexiones en estrella y en delta.

  Los rótulos aceptan `\varphi`, `\varepsilon` y `\vartheta`. Pruebas
  en `diagram-phasors.spec.ts` (6, con axe), que miden los ángulos.
  Suites: 320/320. Revisión visual.
- **ADR-0105, armaduras y marcos**: 6 figuras al final de la galería
  Estática:
  - armaduras Pratt, Howe, Warren y de techo, con sus apoyos;
  - marco en A;
  - cable con cargas.

  Cada armadura es simple y determinada (m = 2j − 3). Cada nudo lleva su
  letra y es un punto de conexión. Los rótulos por punto pueden fijar su
  lado (arriba, abajo, izquierda, derecha), que gira con la figura.
  Pruebas en `diagram-trusses.spec.ts` (7, con axe). Suites: 327/327.
  Revisión visual.
- **ADR-0106, señales y respuesta**: 9 gráficas a mano, cada una con
  sus ejes, al final de la galería Control:
  - escalón, impulso y rampa;
  - senoide con su periodo T, ondas cuadrada y triangular;
  - decaimiento exponencial con τ y 0.368;
  - respuesta al escalón subamortiguada con M_p, t_p, t_s y la banda
    del 2 %;
  - Bode de un polo, con sus asíntotas.

  Las curvas salen de su fórmula y las pruebas lo miden: el sobrepaso de
  ζ = 0.3, 1/e en τ con su tangente, −3 dB en ω_c y −20 dB/década
  (`diagram-signals.spec.ts`, 7 con axe). Suites: 334/334. Revisión
  visual.
- **ADR-0107, transferencia de calor**: 6 figuras al final de la galería
  Térmica y fluidos:
  - pared compuesta con su perfil de temperatura;
  - red de resistencias térmicas;
  - aleta con su perfil θ/θ_b;
  - tubo aislado en corte;
  - capa límite de convección;
  - radiación de una superficie.

  El trazo sale de la física: el mismo k·dT/dx en cada capa,
  cosh m(L − x)/cosh mL y el perfil cúbico. Los rótulos entienden
  `\infty`. Pruebas en `diagram-heat.spec.ts` (8, con axe); se ajustaron 3
  pruebas que contaban la galería o buscaban «Resistencia». Suites:
  342/342. Revisión visual.
- **ADR-0108, dibujo técnico**:
  - estilo de trazo nuevo `center` (raya y punto, ISO 128), en el lienzo
    y en el SVG exportado;
  - rayado de corte compartido (`hatch45`);
  - 9 figuras al final de la galería Dinámica: vistas ortogonales en
    tercer ángulo que se corresponden, corte A–A, plano de corte, cota con
    tolerancia (`\pm`), cota de diámetro, línea de centro, círculo con
    ejes, acabado superficial (ISO 1302) y soldadura de filete (AWS).

  Pruebas en `diagram-techdraw.spec.ts` (9, con axe). Suites: 351/351;
  Word, LaTeX, HTML, ePub e impresión: 54/54. Revisión visual.

- **ADR-0109, procesos químicos**: 11 equipos al final de la galería
  Térmica y fluidos:
  - columna de destilación completa: condensador, tanque de reflujo,
    rehervidor, y las corrientes F, D y B;
  - columnas de platos (bajante alternado) y empacada (relleno con rayado
    cruzado);
  - reactores agitado, con chaqueta y tubular (con ΔV);
  - tambor separador, intercambiador de tubos y coraza, ciclón;
  - instrumentos de ISA-5.1, en campo y en tablero, con letras y número
    dentro.

  Recipientes con cabezas elípticas 2:1. Pruebas en
  `diagram-process.spec.ts` (7, con axe). Suites: 358/358. Revisión
  visual.

- **ADR-0110, química orgánica**: 19 figuras al final de la galería
  Térmica y fluidos, con las convenciones de la ACS:
  - anillos: benceno (Kekulé y aromático), ciclohexano, ciclopentano,
    naftaleno y la silla del ciclohexano (proyección de la geometría 3D);
  - cadena en zigzag a 120°;
  - enlaces doble, triple, en cuña y en cuña punteada, que se giran a
    cualquier ángulo;
  - grupo carbonilo y proyecciones de Fischer y de Newman (escalonada);
  - flechas de reacción (reactivo y condiciones), de equilibrio
    (arpones), retrosintética, curva de par de electrones y de anzuelo.

  Cada átomo de un anillo o una cadena es un punto de conexión. Pruebas
  en `diagram-organic.spec.ts` (11, con axe): anillos regulares, Kekulé
  válido, 120°, la silla con lados opuestos paralelos, Newman a 60°.
  Suites: 369/369. Revisión visual.

- **ADR-0111, encabezados en el panel «Más»**: una galería de símbolos
  que junta varias disciplinas muestra cada una bajo su nombre (la
  disciplina sale del prefijo del símbolo): Térmica y fluidos en cinco
  secciones, Estática en cuatro, Dinámica, Eléctrica y Control en dos o
  tres. Ocho fichas por fila y desplazamiento si no cabe. Cada sección es
  un grupo con nombre. Pruebas en `ribbon-gallery-sections.spec.ts` (4,
  con axe). Suites: 373/373. Revisión visual a 1366 × 900.

- **ADR-0112, Molécula**: botón en el grupo Edición de la pestaña
  Diagrama que prende un modo de dibujo enlace por enlace, como ChemDraw:
  - clic: un enlace de 30 unidades a 120° de los del átomo (la cadena en
    zigzag, el tercer enlace por el hueco);
  - arrastre: de a 30°;
  - el final se une a un átomo cercano (cierra anillos);
  - clic en un enlace: doble, triple, sencillo. El doble de anillo lleva
    su raya por dentro; el de cadena, centrado;
  - doble clic en un átomo: su símbolo (O, OH), y el enlace se recorta
    para no tacharlo;
  - Escape termina; cada enlace es un paso de deshacer.

  Geometría en `moleculeBonds.ts`, probada sola. **Esquema 50** (`"bond"`
  en la línea). Pruebas en `diagram-molecule.spec.ts` (8, con axe) y
  «esquema 50» en `project.spec.ts`. Suites: 490/490 (diagramas, cinta,
  proyecto, exportaciones). Revisión visual: benceno de Kekulé
  dibujado a mano, cadena con C=O y OH, triple enlace.

- **ADR-0113, pestaña Química** («Tiene que ser dinámico y fácil y
  rápido hacer química orgánica»): pestaña contextual junto a Diagrama
  con herramientas de enlace (sencillo, doble, triple, cuña, cuña
  punteada), anillos de un clic (sueltos, en un átomo o fusionados a un
  enlace; benceno de Kekulé; naftaleno en dos clics) y átomos (C, H, N,
  O, S, P, F, Cl, Br, I). Vista previa tenue de lo que hará el clic y
  resaltado de lo que está bajo el puntero. Teclas sobre el átomo o el
  enlace de abajo (inicial del elemento, l = Cl, b = Br; 1/2/3, w, h;
  Suprimir). El símbolo queda con su primera letra sobre el átomo, y los
  enlaces se recortan en la letra. Corregido: en el modo, una letra con
  nada debajo reemplazaba el diagrama por texto. **Esquema 51**
  (`"stereo"`). Pruebas: `diagram-chemistry.spec.ts` (6, con axe),
  «esquema 51» en `project.spec.ts` y `diagram-molecule.spec.ts`
  ajustada al recorte nuevo. Suites: 497/497 (diagramas, cinta,
  proyecto, exportaciones); Rust 249. Revisión visual a 1600 px:
  pestaña, naftaleno con cuña y cuña punteada, ciclopentano, ciclobutano
  y la O con el enlace recortado.

- **ADR-0114, cadenas, cargas, pares y flechas de mecanismo** («Dale»
  a las 4 de química):
  - Cadena: un arrastre hace una cadena en zigzag que crece hasta el
    puntero y muestra cuántos enlaces lleva.
  - Cargas + y − y pares de electrones: herramientas en Química ›
    Electrones, o teclas +, − y punto sobre el átomo. Van en el lado
    libre del átomo; el par se dibuja como dos puntos.
  - Flecha de mecanismo: va de un par, un enlace o un átomo a otro, y
    sigue a la molécula al moverla.
  - Insertar › Molécula: abre un diagrama vacío en el modo, con la
    pestaña Química.

  **Esquema 52** (`"mark"`, `"mech"`). Pruebas: `diagram-chemistry.spec.ts`
  (10) y «esquema 52» en `project.spec.ts`. Suites: 502/502 (diagramas,
  cinta, proyecto, exportaciones). Una prueba de Word falló una vez
  porque LibreOffice no arrancó; sola, pasa. Rust: 249. Revisión visual
  a 1600 px: cadena en arrastre con su cuenta, carboxilato con O⁻ y
  pares, carbocatión, flecha curva.

**Próxima tarea sugerida**:
- flecha de anzuelo (un electrón) enganchada; plantillas de aminoácidos
  y azúcares;
- el estilo raya y punto en las líneas que dibuja el usuario.

**Porción anterior (2027-01-01): las cinco de Word** («Haz las 5 de
Word», tras «Que le falta de Word y de ingeniería»): responder
comentarios, historial de versiones, control de cambios al editar
ecuaciones y diagramas, sinónimos y fórmulas en tablas.

- **ADR-0092, responder comentarios** (esquema 47): hilo de respuestas
  en el Inspector (Revisar › Responder, Ctrl+Enter), conteo en la lista,
  hilo de Word de ida y vuelta. Corregido de paso: Ctrl+Enter en el
  cuadro insertaba un salto de página en el documento. Pruebas en
  `comments.spec.ts` y `word.spec.ts`; revisión visual.
- **Corregido: deshacer tras comparar** (ADR-0085): pegar, comparar y
  aceptar o rechazar en menos de medio segundo quedaban en un solo paso
  de deshacer, y Ctrl+Z borraba todo (la prueba de ADR-0091 fallaba 2 de
  10). Comparar y resolver cambios cierran su paso (`closeHistory`):
  15 de 15.
- **ADR-0093, historial de versiones**: copia fechada en la carpeta de
  la app al guardar (Ctrl+S cada minuto, autoguardado cada diez, 50 por
  documento); Archivo › Información la lista con «Abrir copia» y
  «Comparar» (rechazar todo restaura). Pruebas en `project.spec.ts` y
  `close-and-save.spec.ts`; revisión visual.
- **ADR-0094, control de cambios en bloques**: con el control activo,
  editar una ecuación, diagrama, figura o bloque de código lo marca
  «Cambió» (rechazar vuelve al de antes). Borrarlo lo deja tachado;
  insertarlo lo marca agregado. Arreglado de paso: borrar texto de un
  bloque de código con el control activo. Pruebas en `track-changes.spec.ts`.
- **ADR-0095, sinónimos**: Revisar › Sinónimos (Mayús+F7) con el
  diccionario de sinónimos en español de LibreOffice (OpenThesaurus-es,
  LGPL-2.1, 22 664 entradas), incluido en la app y cargado solo al
  usarlo. Elegir uno reemplaza la palabra con sus mayúsculas. Pruebas en
  `synonyms.spec.ts` (con axe); revisión visual.
- **ADR-0096, fórmulas en tablas** (esquema 48): Herramientas de tabla ›
  Datos › Fórmula pone un campo como el `=` de Word (`=SUMA(ARRIBA)`,
  `=A2*B2`, `=PROMEDIO(B2:B5)`).
  - Lo evalúa el núcleo (`table_formula.rs`).
  - Se actualiza solo en la app de escritorio.
  - Se edita en el Inspector, con decimales.
  - Sale a Word como campo.
  - Pruebas: 12 de Rust, 1 del comando y `table-field-formula.spec.ts`
    (núcleo simulado); revisión visual.
  - Pendiente: no hay WASM, así que en el navegador solo se ve el último
    resultado; no se importan fórmulas de Word.
  - Sigue el error previo de clippy en `units.rs:53` (`needless_range_loop`).

**Porción anterior (2026-12-30): rendimiento con un libro grande,
edición del profesor, revisar antes de publicar y equipos de
termodinámica (ADR-0087 a ADR-0090).**

Cuatro propuestas aprobadas («Dale», tras «Q le hace falta y q lo haría
mejor q Word»).

- **ADR-0087, libro grande**: banco `tests/perf/large-book.spec.ts`
  (`playwright.perf.config.ts`, fuera de la suite). En 276 páginas la
  tecla al principio pasó de 8.4 s a ~95 ms y abrir de 8.2 s a 3.1 s.
  Se logró con:
  - renglones guardados por nodo;
  - repaginar en la pausa de escritura si medir es caro;
  - el contenido HTML solo al guardar (`currentContent`);
  - altos de notas al pie entre pasadas;
  - ortografía incremental;
  - medir en lote al abrir, con un solo `Range`;
  - reparto que se retoma desde la hoja corregida (viudas y huérfanas),
    verificado contra el reparto completo.

  Después, la paginación se estabiliza tras un Enter: 3 pasadas en vez
  de 7 (1.1 s en vez de 1.8 s en la pausa). El clon de un párrafo partido
  cuenta el ancho de citas, referencias y llamadas de nota; el resto del
  párrafo en otra hoja ya no forma renglones de más; el relleno de corte
  de una fila de tabla se suma al de la celda.
  Luego, cada tecla dejó de recorrer el libro entero (traslado de
  decoraciones de paginación, numeración, citas y respuestas; conteo de
  palabras y esquema por bloque; la cinta ya no se rehace; la ortografía
  no despacha si nada cambia): 277 páginas, 89 → 53 ms por tecla.
  Pendiente: cada pasada de paginación mide el libro entero; ProseMirror
  recorre las decoraciones por bloque; falta medir en la máquina de 4 GB.
  Corregida de paso: tras elegir un símbolo, el foco vuelve al texto en
  el momento (con la máquina cargada se perdía la letra siguiente).
- **ADR-0091, comparar también ecuaciones, figuras y código**
  (2026-12-31, esquema 46): al comparar, la ecuación en bloque, la
  imagen (con su pie), el diagrama, el circuito, el cuerpo libre, la
  gráfica, el cálculo y el código llevan un cambio de bloque (agregado,
  quitado o cambiado, con el de antes guardado). Filete y rótulo en la
  hoja; Revisar los lista, Cambio siguiente los selecciona y Aceptar o
  Rechazar los resuelven (rechazar devuelve el de antes). Al exportar
  cuentan como aceptados. Pruebas en `compare.spec.ts` (4 nuevas) y
  `project.spec.ts` («esquema 46»).
- **Portada del ePub** (ADR-0086, 2026-12-31): imagen de 1600×2400
  hecha de la portada del documento (título, subtítulo, autor, pie y su
  imagen), en la tipografía del libro; `portada.xhtml` al inicio, con
  `cover-image` y puntos de referencia. EPUBCheck 5.1.0: 0 errores, 0
  advertencias (el punto «índice» a `nav.xhtml` daba error RSC-011 y
  ahora es «inicio» del texto).
- **Suite completa** (2026-12-31, antes de la portada y ADR-0091): 953
  pasaron; fallaron las 6 capturas de `gallery.spec.ts` (sin capturas
  de Linux guardadas, como siempre), `section-move` y un Word con
  LibreOffice, que pasan al repetirlos. Después, las afectadas (90 + 15
  pruebas) pasan.
- **ADR-0087 §14, cada pasada de paginación lineal** (2026-12-31):
  `blockLookup` en vez de `nodeAt`/`nodeDOM` por bloque, y viudas y
  huérfanas corregidas en el momento (retoma desde su hoja). Mismos
  cortes que antes con el mismo tope (comparados en 277 páginas); el
  tope sube. 277 páginas: tecla 33/36/28 ms, abrir 2.2 s, Enter 0.6 s
  (0.4 s son la pausa de escritura). `figure-place.spec.ts` espera
  también la posición final de la figura (la hoja no cambiaba y la
  prueba leía antes de que la paginación la moviera).
- **Paleta de comandos: Enter ejecuta lo que se ve** (2026-12-31). Con el
  puntero quieto sobre la lista, la fila que pasaba debajo al redibujar
  quedaba activa; al filtrar desaparecía y Enter no hacía nada (por eso
  fallaba «Subir capítulo en la paleta»). Ahora cada letra activa la
  primera coincidencia y solo mover el puntero cambia la fila. Prueba en
  `app-shell.spec.ts`, que falla sin el arreglo. La de BibTeX («el Enter
  parte otra entrada») era la prueba: tecleaba antes del `selectionchange`
  del clic; ahora espera a que la selección del editor sea la de la
  página. Siguen inestables con 8 procesos, igual que antes: en
  `references.spec.ts`, notas que reservan su alto y dos columnas.
- **ADR-0088, edición del alumno y del profesor**: bloque «Solución»
  dentro de un problema (esquema 45), oculto en la edición del alumno (en
  pantalla y al exportar), y un solucionario como documento nuevo.
- **ADR-0089, revisar antes de publicar**: diálogo con referencias rotas,
  figuras sin pie o sin citar, títulos y notas vacías, cambios y
  comentarios pendientes, con «Ir».
- **ADR-0090**: tobera, difusor, cámara de mezcla, de combustión, de
  vaporización súbita y ventilador.

Verificado:
- Las suites de la porción: 83 de 83.
- `cargo test`: 237.
- `svelte-check`: 0 errores.
- Revisión visual de los diálogos, del solucionario y de los equipos.
- Banco de rendimiento con 3 y 12 capítulos.

**Porción anterior (2026-12-30): exportar a ePub y bibliografía autor-año
en español (ADR-0086).**

Dos de los pendientes de la porción anterior («Sigue»).

- **ePub**: `shell/html/epubExport.ts` sobre `buildBook` (separado de
  `documentToHtml`); comando `file.exportEpub`.
- **Autor-año en español**: `plainnat-es.bst` (generado por
  `scripts/make_plainnat_es.py`) en el zip de LaTeX.

Verificado:
- `html-export.spec.ts` (2), `bibtex.spec.ts` (3, con una espera nueva
  en la parte de la entrada escrita a mano, que fallaba a veces),
  `home-file.spec.ts` (20);
- el `.epub` con EPUBCheck 5.1.0: 0 errores, 0 advertencias; un
  capítulo abierto en el navegador como XHTML; `.tex` autor-año
  compilado con BibTeX en español;
- `svelte-check` sin errores.

Pendiente: nada de esta porción (portada del ePub y comparar
ecuaciones y figuras, hechos el 2026-12-31).

**Porción anterior (2026-12-30): bibliografía LaTeX en español, igualar
tamaño al redimensionar, exportar a HTML y comparar dos versiones
(ADR-0082 a ADR-0085; sin cambio de esquema).**

Las cuatro que el usuario aceptó («Dale»).

- **BibTeX en español** (ADR-0082): `babelbib` + `babunsrt` en
  `latexExport.ts`; autor-año sigue en inglés (no hay estilo natbib).
- **Igualar tamaño** (ADR-0083): `snapEdge` / `equalSizes` en
  `diagramGuides.ts`; `resizedShape` en `DiagramExtension.ts` los usa;
  Alt libre, girada solo grilla.
- **HTML** (ADR-0084): `shell/html/htmlExport.ts` (`DOMSerializer` con
  nodos propios; rótulos de `::before`/`::after`; MathML; SVG); comando
  `file.exportHtml` en Archivo.
- **Comparar** (ADR-0085): `compareDocs.ts` (Myers en bloques y
  palabras), `compareFiles.ts` (elegir y leer el `.engnb`), comando
  `review.compare`; `resolveChanges` quita párrafos enteros
  (`wholeBlocks`).

Verificado:
- `bibtex.spec.ts` (3), `diagram-spacing.spec.ts` (6),
  `html-export.spec.ts` (1), `compare.spec.ts` (3), `diagram.spec.ts`,
  `diagram-guides.spec.ts` y `track-changes.spec.ts` siguen pasando;
- revisión visual: cotas de tamaño, el HTML abierto en el navegador, las
  marcas de la comparación; `.tex` compilado con BibTeX en español;
- `svelte-check` y ESLint sin errores;
- suite completa: 945 de 952; las 6 capturas de `gallery.spec` (solo hay
  referencias de Windows) y `home-file.spec` que comprobaba que no
  existiera «Exportar a HTML»: actualizada, 20 de 20.

Pendiente: autor-año en español; HTML por capítulos y ePub; marcar
ecuaciones y figuras cambiadas en la comparación.

**Porción anterior (2026-12-30): espaciado igual en diagramas, mover
capítulos, claves BibTeX hasta LaTeX y figura en página aparte (ADR-0078
a ADR-0081; esquema 44).**

Las cuatro que el usuario aceptó («Haz esas 4»). Al proponerlas dije que
las guías de alineación no existían; sí existían (ADR-0016), así que la
porción fue solo el espaciado igual y Alt para mover libre.

- **Espaciado igual** (ADR-0078): `spaceEvenly` / `equalGaps` en
  `diagramGuides.ts`; `snapToOthers` en `DiagramExtension.ts` elige el
  corrimiento más chico entre alinear y espaciar; cotas `.diagram-gap`
  debajo de la fila; `freeDrag` con Alt.
- **Mover capítulos** (ADR-0079): `chapterSpan`, `moveChapterTr`,
  `chapterStepTarget`, `stepChapterTr` en `sectionMove.ts`; arrastre y
  teclas en la lista Capítulos de `NavigationPane.svelte`; comandos
  `chapter.moveUp/Down`.
- **Claves BibTeX** (ADR-0080): atributo `bibtex` de `bibEntry`
  (`keepOnSplit: false`); `serializeBibtex`, `bibtexKey` en `bibtex.ts`;
  `bibtexOf` en `latexExport.ts` (`references.bib`, `\cite{clave}`,
  `unsrt` + `\nocite{*}` o natbib).
- **Página aparte** (ADR-0081): `place: "page"` en `pagination.ts`
  (`pendingPage`, `flushPage`); `figurePages` / `trailingFigurePages`
  dan los saltos de papel (`page-blank-sheet`).

Verificado:
- `diagram-spacing.spec.ts` (3), `chapter-move.spec.ts` (2),
  `bibtex.spec.ts` (3), `figure-place.spec.ts` (5), «esquema 44»;
- revisión visual: cotas de espaciado; PDF impreso con la figura sola en
  la página 2; `.tex` compilado con pdfLaTeX + BibTeX (numérico y
  autor-año);
- `cargo test`, `svelte-check` y ESLint sin errores;
- suite completa: 938 de 944; las 6 que fallan son las capturas de
  `gallery.spec` (en el repositorio solo hay referencias de Windows).

Pendiente: espaciado igual al cambiar el tamaño; estilo BibTeX en
español; figura de arriba que pase a la hoja siguiente si su ancla queda
al final; editar en la vista de dos páginas.

**Porción anterior (2026-12-30): figura arriba o abajo de la página,
reordenar secciones, importar BibTeX y vista de dos páginas (ADR-0074 a
ADR-0077; esquema 43).**

Las cuatro que el usuario aceptó («Dale las 4»).

- **Figura arriba / abajo de la página** (ADR-0074): `data-ink-wrap`
  `top`/`bottom` (`figureWrap.ts`). En `pagination.ts` la figura es una
  unidad fuera del flujo (`place`): reserva el principio o el final del
  área de texto de su hoja (`topReserve`/`bottomReserve`); una de arriba
  que llega con la hoja empezada se asigna y se reparte otra vez
  (`topAssign`). El corte lleva `place {top, print}` y la decoración
  pone `--page-place-top` / `--page-place-print-top`; la figura es
  `position: absolute`. Word: tabla flotante anclada al margen; LaTeX:
  `figure[t]`/`[b]`.
- **Reordenar secciones** (ADR-0075): `sectionMove.ts`; arrastrar en el
  Esquema (`NavigationPane.svelte`) y Alt+Mayús+↑/↓.
- **Importar BibTeX** (ADR-0076): `bibtex.ts` (lector y formato),
  `bibFile.ts` (abrir el archivo); autor-año con «et al.» en
  `references.ts`.
- **Vista de dos páginas** (ADR-0077): `spreadView.svelte.ts`,
  `SpreadView.svelte` (copias inertes de la hoja, con las ecuaciones de
  MathLive copiadas desde su shadow DOM).

Verificado:
- `figure-place.spec.ts` (3), `section-move.spec.ts` (2),
  `bibtex.spec.ts` (1), `two-pages.spec.ts` (2), «esquema 43» en
  `project.spec.ts`;
- revisión visual: hoja, PDF impreso, `.docx` en LibreOffice y `.tex`
  compilado con la figura arriba y abajo; pliego 2–3 con ecuaciones y
  sin regla; Esquema con la línea de arrastre;
- `cargo test`, `svelte-check` y ESLint sin errores;
- suite completa: 928 de 934; las 6 que fallan son las capturas de
  `gallery.spec` (en el repositorio solo hay referencias de Windows).

Pendiente: figura «en página aparte» (`[p]`); mover capítulos enteros
desde el Esquema; exportar la clave BibTeX a LaTeX; editar en la vista
de dos páginas.

**Porción anterior (2026-12-30): símbolos y autocorrección, vínculos
internos, estilos de libro en diagramas y mover figuras flotantes
(ADR-0070 a ADR-0073; esquema 42).**

Las cuatro que el usuario aceptó («Dale los 4»).

- **Símbolos y autocorrección** (ADR-0070): `textSymbols.ts`, panel en
  Insertar › Símbolos; `autocorrect.svelte.ts`, reglas de entrada con
  Ctrl+Z que regresa lo escrito; se apaga en Revisar. La fuente del
  documento cae en STIX Two Math para flechas y griegas.
- **Vínculos internos** (ADR-0071): `internalLinks.ts`; `href="#id"`;
  Ctrl+clic; vínculo roto marcado. Word: `w:hyperlink w:anchor`; LaTeX:
  `\hyperref`.
- **Estilos de libro** (ADR-0072): `FigureStyle.arrows`, relleno
  `hatch` con patrón SVG; Tinta, Fuerza, Cota y Material.
- **Mover figuras flotantes** (ADR-0073): `floatMove.ts`, manija que se
  arrastra con línea guía; Alt+Mayús+↑/↓.
- **Corregido**: un documento con un diagrama cuyas formas tenían texto
  no abría (`editingTextId` se leía antes de declararse, desde el
  21 de diciembre). Prueba de regresión en `project.spec.ts`.

Verificado:
- `text-symbols.spec.ts` (4), `internal-link.spec.ts` (2),
  `diagram-styles.spec.ts` (4), `float-move.spec.ts` (2), «esquema 42»
  y la regresión de `project.spec.ts`;
- capturas de la hoja y del panel de símbolos; el `.tex` compilado con
  pdfLaTeX; el `.docx` abierto en LibreOffice (rayado, flechas de
  fuerza y cota, vínculo, cuadro de texto);
- `cargo test` (265), `svelte-check` y ESLint sin errores;
- suite completa: 919 de 925; las 6 que fallan son las capturas de
  `gallery.spec` (en el repositorio solo hay referencias de Windows).
  La primera corrida encontró tres fallas, ya corregidas:
  - los nombres de los símbolos no estaban traducidos al inglés;
  - las 48 fichas del panel Símbolo se llevaban las teclas de acceso de
    la pestaña Insertar; ahora solo el panel lleva tecla;
  - Ctrl+Alt+M justo después de Mayús+Fin comentaba solo la palabra
    (14 de 20 veces), porque el atajo llegaba antes de que el editor
    leyera la selección nueva. Ahora la lee primero, como ya hacía el
    salto de página (30 de 30).

Pendiente: fijar una figura en un punto de la hoja (no ligada a un
párrafo).

**Porción anterior (2026-12-30): referencia a página, salto de columna,
ordenar tabla y cuadro de texto (ADR-0066 a ADR-0069; esquema 41).**

Las cuatro que el usuario aceptó («Dale esas 4»).

- **Referencia a página** (ADR-0066), en `pageRef.ts` y `pageRefIds.ts`:
  - el diálogo de Referencia cruzada elige «el número» o «el número de
    página»; `data-xref-page`;
  - el plugin mide la hoja del destino con `documentIndex.pageOf` y la
    vuelve a medir cuando cambia la paginación;
  - Word: `PAGEREF`; LaTeX: `\pageref`.
- **Salto de columna** (ADR-0067), en `columnBreak.ts`:
  - `layoutColumns.balance` corta en el salto;
  - Word: el tramo a dos columnas es ahora una sección continua (antes
    iba en una columna, con aviso) y el salto va al principio del
    párrafo siguiente; LaTeX: `\columnbreak`.
- **Ordenar tabla** (ADR-0068), en `tableSort.ts`: números (coma, −,
  exponente) o texto con `Intl.Collator`; título arriba, vacías al
  final; no cambia el archivo.
- **Cuadro de texto** (ADR-0069), en `textBox.ts`:
  - `<aside data-text-box>` que flota como figura (ADR-0040);
  - Word: tabla flotante con borde; LaTeX: `wrapfigure` con `\fbox`.

Verificado:
- `page-ref.spec.ts` (2), `column-break.spec.ts` (3, repetidas 5 veces),
  `table-sort.spec.ts` (4), `text-box.spec.ts` (3) y «esquema 41» de
  `project.spec.ts`;
- capturas de la hoja; el `.tex` compilado con pdfLaTeX; el `.docx`
  abierto en LibreOffice (cuadro a la derecha con el texto alrededor,
  «ver la página 2», columnas con el salto);
- `cargo test` (265), `svelte-check` y ESLint sin errores;
- suite completa: 908 de 914. Las 6 que faltan son las capturas de
  `gallery.spec`: el repositorio solo tiene las de Windows, y en Linux no
  hay contra qué comparar.

Pendiente: el cuadro de texto no se puede arrastrar a otra altura (va
donde está en el texto, como las figuras flotantes).

**Porción anterior (2026-12-30): índice de Word con campos, estilos de
numeración, «Tabla 3.1 (continuación)» y alinear al punto decimal
(ADR-0062 a ADR-0065; esquema 40).**

- **Índice y referencias de Word con campos** (ADR-0062), en
  `docxExport.ts`:
  - marcadores `_ink…` en cada destino numerado;
  - referencias como vínculos internos;
  - el índice general es un campo TOC con su contenido ya escrito, y los
    de figuras y tablas usan el estilo «table of figures»;
  - `PAGEREF` con la hoja de la app (`documentIndex.sheetLabels` →
    opción `pageNumbers` de docx).
- **Estilos de numeración** (ADR-0063), en `listStyle.ts`:
  - `data-list-style` en `<ol>`; las anidadas 1. › a. › i. con CSS;
  - Word: una numeración por estilo; LaTeX: `enumitem` y `\setlist`.
- **«Tabla 3.1 (continuación)»** (ADR-0064), en `pagination.ts`:
  - el clon del renglón de títulos lleva el rótulo, y su alto
    (`TABLE_CONTINUED_PX`) entra en la paginación;
  - LaTeX: `longtable`;
  - Word no tiene un equivalente nativo.
- **Alinear al punto decimal** (ADR-0065), en `decimalAlign.ts`:
  - el relleno de cada celda se mide y va en una decoración;
  - Word: tabulador decimal sin carácter de tabulación; LaTeX: `\phantom`.

Verificado:
- `list-style.spec.ts` (4), `table-continued.spec.ts` (3),
  `decimal-align.spec.ts` (3), la prueba nueva de `word.spec.ts` y
  «esquema 40» de `project.spec.ts`;
- capturas de la hoja;
- el `.tex` compilado con pdfLaTeX;
- el `.docx` abierto en LibreOffice: índice con hojas, decimales
  alineados y listas 1. › a. › i.;
- `cargo test` (265), `svelte-check` y ESLint sin errores;
- suite completa: 900 de 901. La que falló, `textbook-boxes.spec`
  («sin número…»), ya fallaba antes de estos cambios: 2 de 3 en el commit
  anterior. Escribía antes de que el foco volviera de un menú. Ahora la
  prueba espera el cursor en la caja: 36 de 36.

Pendiente: en Word, el rótulo «(continuación)» (no hay manera nativa).

**Porción anterior (2026-12-30): número por renglón, títulos con
numeración de Word, subfiguras y encabezado de la hoja horizontal
(ADR-0058 a ADR-0061; esquema 39).**

- Número por renglón en ecuaciones alineadas:
  - Word: un párrafo por renglón;
  - LaTeX: `align`.
- Títulos numerados en Word con una lista multinivel ligada a los
  estilos de título.
- Subfiguras «(a)»: `figureGroup.ts`.
  - Word: tabla sin bordes; LaTeX: `subcaption`.
- Encabezado y pie a la medida de la hoja horizontal en Word.
- Corregido: en LaTeX el área de texto de la hoja horizontal era la de
  una vertical.
- Suite completa de esa porción: 882 pasan. Fallan las 6 capturas de
  `gallery.spec` y la prueba «esquema 39», que buscaba
  `data-number-rows="true"`; el atributo se guarda vacío. La prueba se
  corrigió en esta porción.

**Porción anterior (2026-12-29): títulos numerados, tablas de libro,
ecuaciones alineadas y espacio de párrafo (ADR-0054 a ADR-0057; esquema
38).**

Las cuatro que el usuario aceptó de la lista «qué le falta de Word y de
libro de ingeniería».

- **Títulos numerados** (ADR-0054): campo `sectionNumbers`.
  - `numbering.ts` cuenta los títulos 1 a 3 por capítulo.
  - En pantalla, `::before`; las referencias cruzadas dicen «Sección 3.2»;
    el índice general muestra el número.
  - Word: número y tabulador. LaTeX: `secnumdepth` y `\label{sec:…}`.
- **Tablas de libro** (ADR-0055): `tableStyle.ts`.
  - Estilo con renglones, cuadrícula o de libro; sombreado de celda.
  - El ancho de columna llega a Word (twips) y a LaTeX (`p{}`); LaTeX con
    `booktabs` y `colortbl`.
  - Corregido: las reglas de la tabla tenían huecos en las uniones.
- **Ecuaciones alineadas** (ADR-0056): `alignedMath.ts`.
  - Entorno `aligned` en el mismo `mathBlock`, un número por bloque.
  - Word: `m:eqArr` propio (XmlComponent).
  - Corregido: `&nbsp;` de MathLive rompía la ecuación en Word.
- **Espacio de párrafo y conservar con el siguiente** (ADR-0057):
  - en `ParagraphFormatExtension`, más la regla `keepNext` de la
    paginación;
  - Word: `w:spacing` y `w:keepNext`; LaTeX: `\vspace` y `\nopagebreak`.

Verificado:
- `section-numbers.spec.ts` (2, también 4 de 4 repetidas),
  `table-style.spec.ts` (3), `aligned-equation.spec.ts` (2) y
  `paragraph-spacing.spec.ts` (2);
- Word y LaTeX: pruebas nuevas, y el `.tex` compilado con pdfLaTeX sin
  errores;
- renders en LibreOffice;
- esquema 38;
- capturas de la app;
- `cargo test` (265), `svelte-check` y ESLint sin errores;
- suite completa: 872 pasan; fallan solo las 6 capturas de
  `gallery.spec`, ya conocidas (no hay imágenes de referencia de Linux).

Pendiente:
- un número por renglón en ecuaciones alineadas (`align`);
- la numeración de títulos de Word como lista multinivel;
- LibreOffice muestra el «&» del arreglo de ecuaciones como símbolo
  (Word no; no se probó en Word real).

**Porción anterior (2026-12-29): copiar formato, marca de agua, números de
renglón, letra capitular, hojas con formato propio al exportar y el error
de Mayús+Fin (ADR-0049 a ADR-0053; esquema 37).**

Lo que pidió el usuario de Word.

- **Copiar formato** (`formatPainter.svelte.ts`): la brocha de Word.
  - Copia el formato de texto (sin vínculos, comentarios ni cambios) y el
    de párrafo.
  - Se pone al soltar el ratón, o en la palabra del clic.
  - Doble clic la deja fija hasta Esc. Ctrl+Mayús+C la toma.
- **Marca de agua**: campo `watermark` del documento.
  - En pantalla, en la diagonal de cada hoja, detrás del texto.
  - Word: `TextWatermark` de `docx/watermarks`.
  - LaTeX: gancho `shipout/background`.
- **Números de renglón**: campo `lineNumbers`.
  - La paginación mide los renglones reales con los rectángulos del
    texto (`placeLineNumbers`).
  - Word: `w:lnNumType`. LaTeX: `lineno`.
- **Letra capitular**: `data-drop-cap` en el párrafo.
  - En pantalla, CSS `initial-letter`.
  - Word: marco con `w:dropCap`; LibreOffice la dibuja en 3 renglones.
  - LaTeX: `lettrine`.

Verificado:
- `format-painter.spec.ts` (3), `watermark.spec.ts` (3) y
  `drop-cap.spec.ts` (2);
- Word: XML y LibreOffice;
- LaTeX: los dos compilados;
- esquema 37;
- captura de la app;
- `cargo test`, `svelte-check` y ESLint sin errores.

Además, `diagram-library.spec` fallaba porque buscaba el aviso sin
`exact`; ya busca el texto exacto.

- **Hojas con formato propio** (ADR-0053):
  - Word: una sección por hoja con formato propio;
  - LaTeX: `\inkpageformat` (papel + `\newgeometry`).
  - Verificado: LibreOffice y `pdfinfo` dan vertical, horizontal y
    vertical, sin hojas en blanco.
  - Corregido de paso: el tamaño de un documento horizontal en Word.
- **Mayús+Fin**: la selección del teclado se perdía.
  - Causa: la paginación mide con un clon del párrafo dentro del editor.
    ProseMirror tomaba su alta y baja por un cambio del documento,
    redibujaba y tiraba la selección nueva.
  - Arreglo: el observador de ProseMirror se pausa mientras se mide, y las
    transacciones de fondo leen antes la selección pendiente
    (`quietDispatch.ts`).
  - `selection-race.spec.ts` fallaba 3 de 3 antes del arreglo; después
    pasa 5 de 5. `comments.spec` «Ctrl+Alt+M», que fallaba a veces por
    esto, pasa 6 de 6.
- **Cinta**:
  - Portapapeles se compacta antes que Estilos;
  - Letra capitular va en Libro (para que Ecuación conserve la «E»);
  - con más de 36 elementos, solo los últimos llevan teclas de dos
    letras.

Siguiente:
- encabezado y pie propios para una hoja horizontal;
- lo que falte para Word y para libro de ingeniería.

**Porción anterior (2026-12-29): ejercicios de fin de capítulo, cantidades
con unidad y código con colores (ADR-0045, ADR-0046, ADR-0047; esquema
36).**

Con esto quedan las cinco que pidió el usuario (las otras dos: notas al
margen y separación con guion).

- **Problemas** (ADR-0045): `problems.ts` es la única fuente del número.
  Sigue por todo el capítulo, entre listas y cajas. Cada problema tiene
  dificultad de 0 a 3, que se dibuja con estrellas bajo el número y se
  cambia en el Inspector. Respuestas, Word y LaTeX usan el mismo número.
- **Cantidades** (ADR-0046): `quantity.ts`, un átomo con valor y unidad
  tal como se escribieron.
  - Espacio fino que no se parte; exponentes volados, «·» y 1.2 × 10⁻³.
  - Se crea en Matemáticas › «Cantidad con unidad» y se edita en el
    Inspector.
  - No calcula nada: las unidades de cálculo siguen en el núcleo de Rust.
  - Word: superíndices. LaTeX: `\ensuremath`; siunitx no está instalado
    en el equipo de prueba.
- **Código** (ADR-0047): CodeBlockLowlight con once lenguajes y sin
  adivinar el lenguaje. Insertar › Texto › «Código», con el lenguaje en
  el Inspector. Word: colores por tramo. LaTeX: `Verbatim` de fancyvrb.

Verificado:
- `problems.spec.ts` (4), `quantities.spec.ts` (4) y `code-blocks.spec.ts`
  (3);
- Word: XML y LibreOffice;
- LaTeX: los tres compilados con pdfLaTeX;
- esquema 36;
- capturas de la app;
- suites relacionadas: 85 pasan;
- `cargo test` (237), `svelte-check` y ESLint sin errores;
- suite completa con el código con colores: 824 pasan; fallan solo las 6
  capturas de `gallery.spec`, ya conocidas.

Siguiente: lo de Word que quedó en la lista:
- secciones con distinta orientación;
- copiar formato;
- marca de agua;
- numeración de líneas;
- letra capitular.

Además, el error de Mayús+Fin, que pierde la selección cuando llega una
transacción de fondo.

**Porción anterior (2026-12-29): separación con guion (ADR-0048,
esquema 35).**

Segunda de las cinco. Disposición › Guiones › «Guiones automáticos»:
`hyphens: auto` en el idioma de la aplicación; los títulos no se parten.
La paginación mide igual porque su copia oculta hereda la opción. Word:
`autoHyphenation`; LaTeX: sin guiones, `\hyphenpenalty=10000`.

Verificado: `hyphenation.spec.ts` (3), Word, LaTeX (compilado), esquema
35; suites de archivos, plantillas, recuperación y exportación: 94
pasan.

Pendiente (en el ADR): idioma propio del documento; comprobar en
WebView2 y WebKitGTK.

**Porción anterior (2026-12-29): notas al margen (ADR-0044, esquema 34).**

Primera de cinco que pidió el usuario: notas al margen, ejercicios de
fin de capítulo, unidades bien escritas, código con colores y
separación con guion.

Referencias › «Nota al margen»: un ancla en el texto y el texto en el
Inspector. La hoja la dibuja en su margen exterior, a la altura del
renglón; a doble cara, a la izquierda en las pares. Dos notas cercanas
no se enciman. Word: marco en el margen. LaTeX: `\marginpar`.

Verificado:
- `margin-notes.spec.ts` (4 pruebas);
- Word (XML y LibreOffice), LaTeX (pdfLaTeX) y esquema 34;
- captura;
- `cargo test`, `svelte-check` y ESLint sin errores;
- suites relacionadas: 95 pasan.

Pendiente (en el ADR): nota que no cabe al final de la hoja; Word a doble
cara; importar de Word.

**Porción anterior (2026-12-29): empezar la numeración de páginas en
otro número (ADR-0043, esquema 33).**

Insertar › Número de página › «Empezar la numeración en…» abre el
Inspector en «Empezar en» (1–9999). Con el principio en romanos, el
primer capítulo empieza en ese número. `{páginas}` es el número de la
última hoja y los índices siguen el nuevo número. Word:
`w:pgNumType w:start`; LaTeX: `\setcounter{page}`.

Verificado:
- `header-footer.spec.ts`: 201 con «Página X de N» y vuelta a 1;
  romanos y capítulo en 57 con el índice;
- Word y LaTeX: una prueba cada uno; el `.tex` compilado dice 201;
- esquema 33 en `project.spec.ts`;
- captura del campo en el Inspector;
- `cargo test` (237), `svelte-check` y ESLint sin errores;
- suite completa: 805 pasan; fallan las 6 de `gallery.spec` y la de
  Shift+End de `comments.spec` (ya existía).

Pendiente (en el ADR): a doble cara con inicio par, y en Word romanos
más otro inicio a la vez.

**Porción anterior (2026-12-29): cajas Nota, Advertencia, Objetivos y
Resumen (ADR-0042, esquema 32).**

En Insertar › Caja, después de las numeradas. No se numeran (un Ejemplo
después sigue siendo el 1.1) y cada una tiene título opcional:
- Nota: discreta, raya fina y encabezado gris;
- Advertencia: ámbar, con ⚠;
- Objetivos y Resumen: traen una lista de viñetas.

En Word van como las demás cajas (la Advertencia, en ámbar). En LaTeX
van en `quote` con el encabezado en negrita.

Verificado:
- `textbook-boxes.spec.ts`: encabezados, título, color ámbar, listas,
  sin número y no dentro de otra caja;
- una prueba en `word.spec.ts` y otra en `latex.spec.ts`; el `.tex`
  compilado con pdfLaTeX;
- captura de las cinco cajas y del menú;
- `cargo test` (237), `svelte-check` y ESLint sin errores;
- suite completa: 800 pasan. Fallan las 6 de `gallery.spec` (de
  siempre) y una de `comments.spec`.

Falla intermitente que ya existía. `comments.spec` «con selección
comenta lo seleccionado; Ctrl+Alt+M…» falla 2 de cada 8 veces también
con el código del ADR-0039. Shift+End selecciona solo «Primera». Falta
ver si es la prueba o un fallo real de Shift+End.

Corregido: la prueba del esquema 31 fallaba de vez en cuando. El clic
podía caer en la imagen mientras cambiaba de alto. Ahora repite el clic
hasta que el cursor queda en el texto.

**Porción anterior (2026-12-29): recorte de imagen (ADR-0041, esquema 31).**

Insertar › Imágenes › Recortar pone barras en los lados de la imagen:
se arrastran, o se mueven con las flechas, sin cambiar la escala. Enter
o Esc termina. El Inspector da los cuatro lados en %, y Quitar recorte
vuelve a la imagen entera. La imagen original queda en el archivo. A
Word y a LaTeX va solo la parte visible, como PNG.

Corregido de paso: el portapapeles rehacía el `img` al pegar y habría
perdido el recorte; ahora lo conserva, validado.

Verificado:
- `image-crop.spec.ts` (3):
  - arrastre comprobado por color de la captura y por geometría;
  - flechas, Inspector, Quitar recorte y deshacer;
  - comandos apagados sin imagen;
  - tamaño en píxeles del PNG en Word y en LaTeX;
- esquema 31 en `project.spec.ts`;
- capturas del modo Recortar, del menú y del Inspector;
- `cargo test` (237), `svelte-check` y ESLint sin errores;
- suite completa: 798 pasan; fallan solo las 6 de `gallery.spec` (de
  siempre).

**Porción anterior (2026-12-28): figura con el texto alrededor (ADR-0040,
esquema 30).**

Una imagen o un diagrama flota a la izquierda o a la derecha y el texto
corre a su lado. Está en Insertar › Imágenes › Texto alrededor y en el
Inspector (imagen y lienzo del diagrama). Si la figura no cabe en la
hoja, un espaciador antes de ella la pasa a la siguiente junto con su
texto. Sale igual en el PDF, en Word (tabla flotante con imagen y pie) y
en LaTeX (`wrapfigure`).

Verificado:
- `figure-wrap.spec.ts` (6): cinta, Inspector, diagrama, paginación con
  conteo de páginas del PDF, Word y LaTeX;
- esquema 30 en `project.spec.ts`, con imagen y diagrama;
- el `.docx` abierto en LibreOffice: el texto rodea la tabla flotante;
- el `.tex` compilado con pdfLaTeX y `wrapfig` (instalado solo en el
  contenedor de prueba);
- capturas de la cinta, el Inspector y las hojas;
- `cargo test` (237), `svelte-check` y ESLint sin errores;
- suite completa: 790 pasan. Fallaron las 6 de `gallery.spec` (de
  siempre), una intermitente de `comments.spec` (pasa sola) y tres de
  la pestaña Diagrama: el menú «Texto alrededor» le quitaba ancho. Se
  quitó de esa pestaña y las tres pasan. `diagram-library.spec` falló
  una vez por dos avisos a la vez y pasa 10 de 10 sola.

**Porción anterior (2026-12-28): libro a doble cara (ADR-0039, esquema 29).**

Disposición › Configurar página › Imprenta, y en el Inspector:
- páginas pares e impares: márgenes espejo, medianil de 0, 5, 10 o
  15 mm y el número de página afuera;
- capítulos en página impar, con hoja en blanco antes si hace falta;
- campo `{capítulo}` («Capítulo 3 · Primera ley») y «Encabezado con el
  capítulo»;
- encabezado y pie propios de las páginas pares.

Sale igual en el PDF, en Word y en LaTeX.

Corregido de paso: al imprimir, el encabezado y el pie subían 0.75 pt
cada dos páginas (más de 100 pt en 300 páginas). Chromium corta el papel
en px enteros; ahora las hojas impresas también.

Verificado:
- `print-two-sided.spec.ts` (5), con conteo de páginas del PDF real;
- Word y LaTeX: una prueba cada una;
- esquema 29 y 28 en `project.spec.ts`;
- suites de capítulos, encabezado y pie, impresión, paginación, formato
  de página, secciones, persistencia, cinta, atajos, Word, LaTeX, notas,
  Inspector y paleta: 166;
- PDF medido con `pdftotext -bbox`:
  - impares con el texto a 100.5 pt y pares a 72 pt;
  - hojas en blanco vacías;
  - el pie en el mismo lugar en las 8 páginas;
- LaTeX compilado con pdfLaTeX: 5 páginas, las mismas que la app;
- `cargo test`, `svelte-check` y ESLint sin errores;
- capturas de la cinta, el Inspector y las hojas a 100 % y 50 %;
- suite completa: 786 pasan; fallan solo las 6 de `gallery.spec` (de
  siempre).

**Siguiente sugerido:**
- figuras flotantes con texto alrededor y recorte de imágenes;
- cajas Nota, Advertencia, Objetivos y Resumen, y notas al margen;
- inicio de la numeración en otro número.

**Última porción (2026-12-28): polilíneas, curvas libres y arcos (ADR-0038), y la interfaz sin voseo.**

- Una línea puede ser recta, curva, arco de círculo, polilínea o curva
  libre (campo «Trazo» del Inspector).
- Los vértices se arrastran, se agregan y se quitan con el ratón.
- Formas suma Curva libre, Polilínea y Arco; Estática, la Cota angular.
- 25 cadenas en voseo pasaron a tú.

Verificado:
- `diagram-polylines.spec.ts` (3);
- suites de diagramas, cinta, atajos, paleta e Inspector (253; la prueba
  de la galería Estática ahora acepta la galería compacta);
- `svelte-check` y ESLint sin errores;
- capturas a 1024, 1366, 1600 y 1920 px y del lienzo;
- suite completa: 776 pasan; fallan las 6 de `gallery.spec` (de siempre)
  y `diagram-layers.spec` «lo nuevo va a la capa marcada».

Esa última no era inestabilidad de la prueba: Ctrl+Y solo rehacía con el
foco en la página. Cuando el foco se quedaba en la cinta, Ctrl+Z
deshacía pero Ctrl+Y no hacía nada. Corregido: Rehacer acepta también
Ctrl+Y a nivel de la aplicación. Prueba nueva en
`keyboard-walkthrough.spec.ts`. Pasan los 27 archivos que usan
deshacer o rehacer (347 pruebas).

**Siguiente sugerido:**
- figuras flotantes con texto alrededor;
- más símbolos (transistores, amplificadores operacionales, engranes,
  cojinetes, accesorios de tubería);
- cuadrícula isométrica.

**Última porción (2026-12-28): estilos de figura (ADR-0037).**

- Estilos de fábrica y propios (en `localStorage`).
- Copiar y pegar estilo con Ctrl+Mayús+C/V.
- Desplegable con panel Estilos en Organizar.
- Corregido: Ctrl+A tomaba formas de capas bloqueadas.

Costo en la cinta: Organizar ocupa 3 columnas. A 1920 px Termodinámica
queda compacta y a 1366 Organizar se pliega en un menú.

Verificado:
- `diagram-styles.spec.ts` (3);
- suites de diagramas, cinta, atajos de teclado y paleta (250; la prueba
  de Termodinámica ajustada a la galería compacta);
- `svelte-check` y ESLint sin errores;
- capturas a 1024, 1366, 1600 y 1920 px;
- suite completa: 773 pasan. Fallan las 6 de `gallery.spec` (de
  siempre) y una vez `diagram-layers.spec` «lo nuevo va a la capa
  marcada», que sola pasó 48 de 48 repeticiones: inestable con carga,
  sin corregir.

**Siguiente sugerido:**
- figuras flotantes en el documento;
- exportar los estilos propios;
- conectores dentro del orden por capas.

**Última porción (2026-12-27): exportar e importar Mis figuras (ADR-0036).**

- Archivo JSON `scientific-ink/figures` v1.
- Importar sin repetir, con nombre libre y descartando las dañadas.
- Validación de formas más estricta, porque una figura puede venir de
  otra persona.
- Botones en Administrar y comandos en la paleta.

Verificado:
- `diagram-library.spec.ts` (5);
- suites de diagramas, paleta, comandos y cinta (234, todas pasan);
- suite E2E completa: 770 pasan. Fallan las 6 capturas de `gallery.spec`
  (esperado) y una vez `comments.spec` «con selección comenta lo
  seleccionado»: con la máquina cargada, comentó solo «Primera». No toca
  nada de esta porción; sola pasa 24 de 24. Queda anotada como prueba
  inestable por revisar;
- `svelte-check` y ESLint sin errores;
- captura del diálogo.

**Siguiente sugerido:**
- estilos de figura propios;
- figuras flotantes;
- conectores dentro del orden por capas.

**Última porción (2026-12-27): capas en el lienzo (ADR-0035, sin cambio
de esquema).**

- Atributo `layers` del diagrama y campo `layer` de cada forma.
- Capa marcada para lo nuevo; ocultar, bloquear, ordenar, renombrar,
  eliminar y mover entre capas.
- Sección «Capas del lienzo» en el Inspector y menú Capas en Organizar.

Verificado:
- `diagram-layers.spec.ts` (4);
- suites de diagramas, cinta, atajos de teclado, paleta e Inspector
  (245, todas pasan);
- suite E2E completa: 769 pasan. Fallan las 6 capturas de `gallery.spec`
  (esperado) y una vez la de plantilla en `diagram-layers`: la prueba
  recargaba sin esperar a que la plantilla quedara guardada. Ya espera;
  pasa 24 de 24 con 4 en paralelo;
- `svelte-check` y ESLint sin errores;
- capturas a 1024, 1366, 1600 y 1920 px.

**Siguiente sugerido:**
- exportar e importar Mis figuras;
- estilos de figura propios;
- figuras flotantes.

**Última porción (2026-12-27): Mis figuras y Buscar figura (ADR-0034,
sin cambio de esquema).**

Qué hay:
- se guarda lo seleccionado de un diagrama en una biblioteca del equipo
  (`localStorage`), con miniatura SVG;
- el desplegable con panel «Mis figuras» en el grupo Lienzo: fichas que
  se arrastran, más Buscar, Guardar y Administrar. Es un modo `panel`
  nuevo de `RibbonGallery`;
- buscador en todas las bibliotecas, en los dos idiomas.

Verificado:
- `diagram-library.spec.ts` (4);
- las suites de diagramas, cinta, atajos de teclado, paleta,
  matemáticas y estilos (322, todas pasan);
- suite E2E completa: 766 pasan; fallan solo las 6 capturas de
  `gallery.spec` (esperado: sus referencias son de otra plataforma);
- `svelte-check` y ESLint sin errores;
- capturas de la cinta a 1024, 1366, 1600 y 1920 px: no le quita ancho a
  las galerías ni los nombres a Edición. Un grupo propio sí lo hacía y
  se descartó.

**Siguiente sugerido:**
- capas en el lienzo;
- exportar e importar Mis figuras.

**Última porción (2026-12-26): fórmulas LaTeX en las etiquetas de los
diagramas (ADR-0033, sin cambio de esquema).**

Qué hay:
- `$…$` en una etiqueta o en una caja se dibuja con MathLive → MathML
  filtrado, en STIX Two Math;
- la exportación SVG y PNG saca la fórmula como `<text>` más trazos;
- el PNG lleva las tipografías incrustadas;
- arreglo del espacio y del subíndice en las etiquetas.

Verificado:
- `diagram-math.spec.ts` (3);
- las specs de diagramas, circuitos, Word y LaTeX (254, todas pasan);
- `svelte-check` y ESLint sin errores;
- inspección visual de la hoja y del PNG exportado.

**Siguiente sugerido:**
- bibliotecas propias de figuras, con buscador;
- capas en el lienzo.

**Última porción (2026-12-25): cambios de formato y vistas del control
de cambios (ADR-0032, esquema 28).**
Verificado:
- `track-changes.spec.ts` (8), `word.spec.ts` (`w:rPrChange`) y
  `project.spec.ts` («esquema 28»);
- cargo test;
- `svelte-check` 0 errores;
- capturas del menú Mostrar y de la vista Final a 1366 px.

**Suite completa: 759 pasan, 6 fallan**: las 6 de `gallery.spec.ts`, que
aquí siempre fallan por no tener capturas de referencia de Linux.
**Siguiente sugerido:**
- marcar también los cambios de párrafo (título, alineación);
- importar de Word los cambios de formato;
- que la vista Original muestre el formato de antes.

**Última tanda (2026-12-25): importar comentarios de Word (ADR-0029),
Exportar a LaTeX (ADR-0030) y control de cambios (ADR-0031, esquema 27).**
Verificado:
- `track-changes.spec.ts` (6), `word.spec.ts` (10), `latex.spec.ts` (3)
  y `project.spec.ts` («esquema 27»);
- cargo test;
- `svelte-check` 0 errores;
- el `main.tex` exportado se compiló con pdfLaTeX sin errores ni avisos y
  se revisó el PDF;
- capturas de Revisar a 1600 y 1366 px (todos los botones con nombre).

Arreglado de paso: las manijas del lienzo de un diagrama seleccionado
salían en «Exportar imagen» y en Word, y agrandaban el recorte.
**Suite completa: 755 pasan, 6 fallan**: las 6 de `gallery.spec.ts`, que
aquí siempre fallan por no tener capturas de referencia de Linux.
**Siguiente sugerido:**
- vista «final» u «original» del control de cambios;
- seguir también los cambios de formato;
- importar de LaTeX, o exportar los dibujos como TikZ.

**Última porción (2026-12-25): importar y exportar Word `.docx`
(ADR-0028).** Sin cambio de esquema (sigue en 26). Verificado:
`word.spec.ts` 8/8 (estable en 2 corridas), specs relacionadas (87),
`svelte-check` 0 errores, build de producción (las librerías de Word se
cargan al usarlas), y el `.docx` exportado abierto en LibreOffice con
LibreOffice Math (ecuaciones, caja, tabla, figura, nota al pie).
**Suite completa de la tanda (cajas, comentarios y Word): 742 pasan, 6
fallan**: las 6 de `gallery.spec.ts`, que siempre fallan aquí por no
tener capturas de referencia de Linux.
**Pendiente conocido:** a 1366 px, Insertar › Encabezado y pie se ve
solo con iconos; esto ya pasaba antes de esta tanda.
**Siguiente sugerido:**
- control de cambios en Revisar;
- importar comentarios de Word;
- exportar a LaTeX.

**Última porción (2026-12-25): comentarios (ADR-0027).** Esquema 25 →
26. Verificado: `comments.spec.ts` 8/8 (estable en 3 corridas),
`project.spec.ts` 21/21 con esquema 26, specs de cinta, teclas de
acceso, ortografía, cajas, referencias y portapapeles (81 en total),
`svelte-check` 0 errores, `cargo test` del core, inspección visual de
Revisar, el resaltado, el Inspector y la lista a 1280 px. Suite completa:
pendiente para el final de esta tanda (falta `.docx`).
**Siguiente:** importar y exportar `.docx`.

**Última porción (2026-12-25): cajas de Definición y Teorema
(ADR-0026).** Esquema 24 → 25. Verificado: `textbook-boxes.spec.ts` 8/8
(estable en 2 corridas), `project.spec.ts` 20/20 con esquema 25, specs de
cinta, teclas de acceso, numeración y referencias, `svelte-check` 0
errores, `cargo test` del core, inspección visual de las cajas y de
Insertar a 1280, 1366 y 1500 px. Suite completa: pendiente para el final
de esta tanda (comentarios y `.docx` van después).
**Siguiente:** comentarios en la pestaña Revisar; importar y exportar
`.docx`.

**Última porción (2026-12-25): viudas, huérfanas y revisión ortográfica
(ADR-0025).** Sin cambio de esquema (sigue en 24). Verificado:
`widows.spec.ts` 4/4 (incluye los 40 párrafos iguales de 4 líneas que
hicieron revertir el intento anterior), `spelling.spec.ts` 9/9 (estable
en 3 corridas), specs de paginación, cinta y teclas de acceso,
`svelte-check` 0 errores, eslint limpio, inspección visual de la pestaña
Revisar y del menú de sugerencias a 1366 px. Arreglado de paso: la causa
de aquella reversión. Después de un párrafo partido, el relleno de sus
tramos no se descontaba y los cortes no se estabilizaban (seis pasadas).
Suite completa 723/729: solo fallan las 6 de galería (sin capturas de referencia Linux, como siempre); la cuarta prueba de viudas se agregó después y pasa 3/3.
**Siguiente sugerido:** importar y exportar `.docx`, comentarios (pestaña
Revisar), cajas de Definición y Teorema.

**Última porción (2026-12-25): portada, apéndices y respuestas a
problemas seleccionados (ADR-0024).** Esquema 23 → 24. Verificado:
`book-structure.spec.ts` 4/4 (estable en 3 corridas), `project.spec.ts`
con esquema 24, `svelte-check` 0 errores, eslint limpio, `cargo test` del
core, inspección visual en pantalla, en PDF y de la cinta a 1280–1500 px
(Insertar ya no cabía con nombres: lo nuevo va en Disposición y
Referencias). Suite completa 711/717: solo fallan las 6 de galería (sin capturas de referencia Linux, como siempre).
**Siguiente sugerido:** viudas y huérfanas, revisión ortográfica,
importar y exportar `.docx`.

**Última porción (2026-12-24): índice alfabético, nomenclatura, glosario
y bibliografía ordenada (ADR-0023).** Esquema 22 → 23. Verificado:
`back-matter.spec.ts` 6/6, `project.spec.ts` con esquema 23,
`svelte-check` 0 errores, eslint limpio, `cargo test` del core,
inspección visual en pantalla y en PDF. Arreglados dos defectos vistos al
revisar: menús que se salían de la ventana y ecuaciones invisibles en
párrafos con sangría. Suite completa 705/712: fallan las 6 de galería (sin capturas de referencia Linux, como siempre) y «dos columnas largas» por tiempo (escribe 40 párrafos; pasa 2/2 sola, ahora con 60 s de límite).
**Siguiente sugerido:** «véase también» en el índice alfabético, atajo de
teclado para la ecuación en línea, portada del libro.

**Última porción (2026-12-24): notas al final del capítulo, citas
autor-año y principio del libro en romanos (ADR-0022).** Esquema 21 → 22.
Verificado: `references.spec.ts` (4 pruebas nuevas), `project.spec.ts`
con esquema 22, `svelte-check` 0 errores, eslint limpio, `cargo test` del
core, inspección visual en pantalla y en PDF (prólogo con «i», capítulo
con «1», índice con los mismos números, lista «Notas», citas autor-año).
Suite completa 699/705: solo fallan las 6 de galería (sin capturas de referencia Linux, como siempre).
**Siguiente sugerido:** glosario y nomenclatura de símbolos, índice
alfabético al final del libro, ordenar la bibliografía alfabéticamente.

**Última porción (2026-12-24): índices y dos columnas que siguen en la
hoja siguiente, notas al pie con formato (ADR-0021).** Esquema 20 → 21.
Verificado: `references.spec.ts` 7/7, `document-index.spec.ts` 5/5,
`project.spec.ts` con esquema 21, pruebas de paginación, impresión,
tablas, cajas, numeración y teclas, `svelte-check` 0 errores, `cargo
test` del core, inspección visual (columnas en dos hojas en pantalla y en
PDF, nota con negrita, subíndice y ecuación, Inspector). Suite completa 693/700: fallan las 6 de galería (sin capturas de referencia Linux, como siempre) y 1 de circuitos que pasa 3/3 sola (carrera, sin relación).
**Siguiente sugerido:** notas al final del capítulo, citas autor-año,
números de página romanos para el frente del libro.

**Última porción (2026-12-24): notas al pie, bibliografía con citas y
dos columnas (ADR-0020).** Pestaña nueva Referencias (Índices, Nota al
pie, Cita, Bibliografía, Referencia cruzada); Dos columnas en
Disposición. Las notas salen al pie de la hoja de su número y la
paginación les reserva el alto. Esquema 19 → 20. Verificado:
`references.spec.ts` 5/5, `project.spec.ts` con la prueba nueva de
esquema 20, pruebas de cinta, teclas, numeración, cajas, índices,
paginación e impresión (138), `svelte-check` 0 errores, `cargo test` del
core, inspección visual (hoja con nota al pie, dos columnas, bibliografía
y cita; Inspector; diálogo). Suite completa: 688/696. Las 6 de
`gallery.spec.ts` fallan porque no hay capturas de referencia de Linux
(no se suben). Las otras 2 eran carreras de las pruebas, corregidas y
verdes en corridas repetidas: una lectura de `::before` sin sondeo en
`textbook-boxes.spec.ts` y teclas antes del foco en `references.spec.ts`. **Siguiente
sugerido:** texto de nota con formato, partir un tramo a dos columnas
entre hojas, un índice más largo que una hoja.

**Última porción (2026-12-24): índices automáticos (ADR-0019).**
Insertar > Libro > Índices: Contenido, Índice de figuras, Índice de
tablas, con la hoja de cada entrada, que se rehacen solos y llevan a su
lugar. Esquema 18 → 19. Arreglados de paso: la raya del capítulo que
quedaba sola al pie de la hoja anterior, y los números de hoja viejos al
abrir un archivo. Verificado: `document-index.spec.ts` 4/4,
`project.spec.ts` con la prueba nueva de esquema 19, `svelte-check` 0
errores, `cargo test` del core, inspección visual. Suite completa
689/690: la que falló es la intermitente conocida de `circuit.spec.ts`
("enganchados"), que pasó 3 de 3 veces sola. Las capturas de
`gallery.spec.ts` pasaron contra referencias de Linux generadas en local
por la corrida anterior, que no se suben. **Siguiente sugerido:**
bibliografía y citas, notas al pie, dos columnas; un índice más largo que
una hoja todavía no se parte.

**Última porción (2026-12-24): cajas de Ejemplo y Problemas
(ADR-0018).** Insertar > Libro. Ejemplo numerado por capítulo y citable,
Problemas con 3.1, 3.2…, cajas largas que siguen en la hoja siguiente.
Esquema 17 → 18. Verificado: `textbook-boxes.spec.ts` 7/7,
`project.spec.ts` con la prueba nueva de esquema 18, `svelte-check` 0
errores, `cargo test` del core e inspección visual (página con capítulo,
ejemplo y problemas; caja partida entre dos hojas; cinta a 1024, 1366 y
1600). Suite completa de Playwright 678/685: las 6 capturas de
`gallery.spec.ts` sin referencia de Linux, como antes, y una de
`keytips.spec.ts` que mostró que "Ejemplo" le quitaba la "E" a Ecuación.
Se arregló moviendo el grupo Libro después de Contenido científico, y se
volvieron a correr las 74 pruebas de teclas, cinta y cajas: todas
pasaron. **Siguiente sugerido:**
índice general automático y lista de figuras, bibliografía, notas al
pie, dos columnas.

**Última porción (2026-12-23): numeración y referencias cruzadas
(ADR-0017).** Después de los diagramas, lo primero que pidió el usuario
para que esto sea un editor de libros de ingeniería: "Figura 3.2", "Tabla
3.1" y "(3.5)" por capítulo, y "ver Figura 3.2" que se actualiza sola.
Esquema de archivo 16 → 17 (todo aditivo). Verificado:
`numbering.spec.ts` 5/5, `project.spec.ts` (con la prueba nueva de
esquema 17), `svelte-check` 0 errores, `cargo test` del core (237), suite
completa de Playwright 671/677 (las 6 que faltan son las capturas de
`gallery.spec.ts` sin referencia de Linux, como antes) y, tras el último
ajuste de la cinta, las 136 pruebas de cinta, accesibilidad y proyecto, más
inspección visual de una página con capítulo, ecuación numerada, figura
con pie y dos referencias. **Siguiente sugerido:** cajas de Ejemplo y
Problemas, índice general automático, lista de figuras, bibliografía,
notas al pie, dos columnas.

**Prioridad vigente (pedido del usuario, 2026-12-21): primero un editor,
después una calculadora.** Antes de seguir con más cálculo, hacer que
escribir y dibujar sea fácil y se entienda. Primera porción hecha
(ADR-0011 §Séptima porción): texto dentro de rectángulos con doble
clic, valores del diagrama en el Inspector, formas nuevas sin encimarse
y botones de la cinta con nombre visible. Verificado:
`diagram.spec.ts` 54/54, `svelte-check` 0 errores, `eslint` limpio,
Playwright completo 545/551 (las 6 restantes son las capturas de
`gallery.spec.ts` sin referencia de Linux) e inspección visual de
capturas. La prueba de hover de terminal de circuito, que fallaba en
corridas completas por leer un nodo ya redibujado, ahora lee las dos
terminales a la vez y sondea.

Segunda porción hecha (ADR-0011 §Octava porción), tras aclarar el
usuario que la referencia es draw.io/Lucidchart: galería "Formas" en la
cinta (no en la hoja) cuyas figuras se arrastran al lienzo (rectángulo, redondeado, elipse, rombo,
paralelogramo, texto, línea), conectores con flecha recortados en el
contorno real y conectar arrastrando desde los puntos de conexión.
Playwright completo 553/559 (solo fallan las 6 capturas de galería).

Tercera porción hecha (ADR-0016), tras pedir el usuario **un solo
sistema de dibujo** para flujo, control, estática, dinámica, eléctrica
y termodinámica, "como en los libros", separado del cálculo: base del
sistema (símbolos como datos con puntos de conexión, Girar 90°,
Voltear, enganche por puntos de conexión, líneas con flechas, punteadas
y etiqueta, etiquetas con subíndices y griegas, estilo de tinta) y la
biblioteca **Estática** (viga, apoyos articulado/rodillo/empotrado,
suelo, nudo, fuerza, par, carga distribuida y triangular, cota) como
galería de la cinta. Verificado: `diagram-statics.spec.ts` 11/11,
`diagram.spec.ts` 62/62, `svelte-check` 0 errores, `eslint` limpio e
inspección visual de una viga simplemente apoyada con carga, fuerza,
par y cota.

Cuarta porción hecha (ADR-0016 §Biblioteca Eléctrica): galería
"Eléctrica" con 15 ítems de libro de circuitos (resistencia, capacitor,
inductor, batería, fuentes de voltaje, de corriente y de CA, tierra,
interruptor, diodo, amperímetro, voltímetro, amplificador operacional,
nodo y conductor), solo dibujo; cada biblioteca en su archivo
(`diagramLibraries/`). Verificado: `diagram-electrical.spec.ts` 7/7,
`diagram-statics.spec.ts` 11/11, Playwright completo 571/577 (solo
fallan las 6 capturas de `gallery.spec.ts` sin referencia de Linux),
`svelte-check` 0 errores, `eslint` limpio, inspección visual de todos los símbolos y de la cinta a 1280 y
1024 px.

Quinta porción hecha (ADR-0016 §Galerías compactas): con poco ancho,
una galería de símbolos muestra cuatro fichas y un botón "Más" que abre
un panel con todas, desde el que también se arrastra al lienzo.
Verificado: `ribbon-compact-gallery.spec.ts` 6/6, Playwright completo
577/583 (solo las 6 capturas de `gallery.spec.ts`) e inspección visual a
1024, 900 y 700 px.

Sexta porción hecha (ADR-0016 §Bibliotecas Dinámica y Control): masa,
resorte, amortiguador, polea, cuerda, plano inclinado, techo, péndulo,
velocidad, aceleración, velocidad angular y ejes; bloque G(s),
integrador 1/s, ganancia, sumador con signos, punto de bifurcación y
señal. Etiquetas adentro de masas y bloques. Verificado:
`diagram-dynamics-control.spec.ts` 10/10, Playwright completo 587/593
(solo las 6 capturas de `gallery.spec.ts`) e inspección visual del
lienzo y de la cinta a 1920, 1366 y 700 px.

Séptima porción hecha (ADR-0016 §Biblioteca Termodinámica): cilindro con
pistón, frontera del sistema, recipiente, turbina, compresor, bomba,
intercambiador de calor, válvula, depósito térmico, máquina térmica y
flechas Q̇, Ẇ, ṁ. Con ella están las seis disciplinas pedidas (flujo,
estática, dinámica, eléctrica, control, termodinámica). Verificado:
`diagram-thermo.spec.ts` 6/6, Playwright completo 593/599 (solo las 6
capturas de `gallery.spec.ts`) e inspección visual de un ciclo Rankine y
un diagrama de Carnot, y de la cinta a 1600, 1024 y 700 px.

Octava porción hecha (ADR-0016 §Conectores): conectores con codos a
90° (los nuevos; los guardados antes siguen rectos), etiqueta con doble
clic o desde el Inspector, y puntas al inicio y al final y punteado a
elección. Verificado: `diagram-connectors.spec.ts` 6/6, Playwright completo 599/605 (solo las 6
capturas de `gallery.spec.ts`) e inspección
visual de un lazo de control realimentado armado arrastrando.

Novena porción hecha (ADR-0016 §Selección múltiple): selección por
recuadro y Mayús/Ctrl+clic, mover en grupo, Supr (antes borraba el
bloque entero), flechas, Ctrl+C/X/V/D, Duplicar y grupo Organizar
(Alinear, Repartir) en la cinta; conectores que esquivan las formas y
tramo del medio que se corre arrastrando. Verificado:
`diagram-arrange.spec.ts` 12/12, Playwright completo 611/617 (solo las 6
capturas de `gallery.spec.ts`) e
inspección visual (conector rodeando un bloque, grupo seleccionado,
manija del tramo, cinta a 1920, 1600 y 1024 px).

Décima porción hecha (ADR-0016 §Texto, orden y grupos): tamaño de
letra, negrita y cursiva en figuras, etiquetas y conectores (Inspector);
menú Orden (al frente, adelante, atrás, al fondo) y grupos permanentes
(Agrupar/Desagrupar, Ctrl+G); Repartir pasa adentro de Alinear.
Verificado: `diagram-text-order-group.spec.ts` 7/7, Playwright completo
618/624 sin contar las 6 capturas de `gallery.spec.ts` (sin referencia
en Linux) e inspección visual
(texto grande y en negrita, grupo seleccionado, menú Orden).

Undécima porción hecha (ADR-0016 §Exportar como imagen): menú Exportar
imagen (SVG y PNG al triple) en la pestaña Diagrama; solo el dibujo,
recortado, con el texto como `<text>` en su lugar. Verificado:
`diagram-export.spec.ts` 4/4, Playwright completo 622/628 sin contar las
6 capturas de `gallery.spec.ts` (sin referencia en Linux) e inspección
visual del PNG y de la cinta a 1920/1366/1024. Guardar con el diálogo
nativo de Tauri no se probó aquí (sin escritorio en este entorno).

Duodécima porción hecha (ADR-0016 §Pegado): lo que se suelta enganchado
al punto de otra forma queda pegado y la sigue (apoyo a la viga, extremo
de un cable al borne), con Despegar en el menú Grupos y el aviso "Pegado
a …" en el Inspector. Verificado: `diagram-glue.spec.ts` 8/8, todas las
pruebas de diagramas (139), Playwright completo 630/636 sin contar las 6
capturas de `gallery.spec.ts` (sin referencia en Linux) e inspección
visual del apoyo pegado.

Decimotercera porción hecha (ADR-0016 §Guías de alineación): al
arrastrar, bordes y centros se alinean con los de otras formas y una
guía punteada lo muestra. Verificado: `diagram-guides.spec.ts` 3/3,
todas las pruebas de diagramas (142), Playwright completo 633/639 sin
contar las 6 capturas de `gallery.spec.ts` (sin referencia en Linux) e
inspección visual de la guía.

Decimocuarta porción hecha (ADR-0016 §Tamaño del lienzo): cada
diagrama tiene su ancho y alto, que se cambian en el Inspector,
arrastrando el borde del lienzo o con Ajustar al dibujo; nunca recorta
lo dibujado. Verificado: `diagram-canvas.spec.ts` 7/7, pruebas de
diagramas y de la cinta, Playwright completo 640/646 sin contar las 6
capturas de `gallery.spec.ts` (sin referencia en Linux) e inspección
visual.

Decimoquinta porción hecha (ADR-0016 §Curvas y gráficas): curvas que se
doblan arrastrando su punto del medio; Ejes con nombre, Punto y Curva en
Formas; Curva de proceso y Campana de saturación en Termodinámica.
Verificado: `diagram-curves.spec.ts` 6/6, pruebas de diagramas y de la
cinta (203), Playwright completo 646/652 sin contar las 6 capturas de
`gallery.spec.ts` (sin referencia en Linux) e inspección visual de un
diagrama T-s armado con ellas.

Decimosexta porción hecha (ADR-0016 §Giro libre): los símbolos giran
cualquier ángulo (Ángulo en el Inspector o la manija redonda, de a 15°).
Verificado: `diagram-rotate.spec.ts` 5/5, Playwright completo 651/657
sin contar las 6 capturas de `gallery.spec.ts` (sin referencia en Linux)
e inspección visual de un bloque a −30° sobre un plano inclinado.

Decimoséptima porción hecha (ADR-0016 §Zonas sombreadas): Sombrear
debajo de una línea o curva hasta el eje, y Área bajo la curva en
Termodinámica. Verificado: `diagram-curves.spec.ts` 8/8, Playwright
completo 653/659 sin contar las 6 capturas de `gallery.spec.ts` (sin
referencia en Linux) e inspección visual de un P-v con W_b sombreado.

Porciones 18–21 hechas (ADR-0016): giro libre de las figuras básicas,
grosor de línea y relleno, área de un ciclo y plantillas de libro.
Verificado: pruebas de diagramas, cinta y circuitos (291), Playwright
completo 671/671 (las 6 capturas de `gallery.spec.ts` pasaron contra
referencias Linux generadas en esta misma máquina por una corrida
anterior, así que no cuentan como verificación visual) e inspección
visual de cada plantilla, los rellenos y un ciclo sombreado.

**Siguiente tarea concreta**: a elección del usuario.

**M14 — Mecánica de ingeniería: dos porciones implementadas**
(2026-12-21). Bloque "Cuerpo libre": una barra rígida con fuerzas a
cualquier ángulo, pares, cargas distribuidas (uniformes, triangulares o
trapezoidales) y apoyos (articulación, rodillo, empotramiento), con
diagramas de cortante y momento y sus extremos exactos. Rust (`engineering_core::statics`) resuelve ΣFx = 0,
ΣFy = 0, ΣM = 0 y da diagnóstico, nunca un número, ante mecanismos,
estructuras hiperestáticas o apoyos impropios. Pestaña contextual,
Inspector y teclado como en circuitos. Verificado en esta sesión:
`cargo test --workspace` (237 del núcleo + 28 de src-tauri) en verde,
clippy sin avisos nuevos, `svelte-check` 0 errores, `eslint` limpio,
Playwright 539/545 (las 6 restantes son las capturas de
`gallery.spec.ts` sin referencia de Linux) e inspección visual de
capturas con resultados reales del núcleo. **Falta**: validación
nativa en Windows y las siguientes porciones de M14 (puntos fuera del
eje, reacciones y extremos como variables del documento, diagrama
axial). Detalle en ADR-0015.

**Tercera porción de M14 (en pausa por la prioridad de arriba)**: candidatas: reacciones y Mmáx como variables del documento
(para dimensionar en un cálculo) o cuerpos 2D con puntos fuera del eje.

M13 sigue con su cierre formal pendiente de validación nativa (abajo).

**M13 — Ingeniería eléctrica: implementación completa, cierre formal
pendiente de validación nativa** (2026-12-19). Quince porciones: el
esquemático semántico (R, C, L, fuentes DC/AC, tierra, cables por
referencia, puntos de unión, snapping, teclado, Inspector, pestaña
contextual "Circuito") y la resolución en Rust de circuitos serie
DC/AC/estado estable. La décima-quinta porción agrega el análisis nodal
general, para ramas en paralelo y varias fuentes. Verificado en esta
sesión: `cargo test --workspace` 228/228, `svelte-check` 0 errores,
`eslint` limpio. En Playwright (Chromium para Linux) pasaron 532 de
538 pruebas; las 6 de `gallery.spec.ts` fallaron porque el repositorio
solo tiene capturas de referencia de Windows. Comparadas contra
referencias de Linux generadas en esa corrida, pasaron en una corrida
aparte; las referencias se borraron después. **Falta** validar la décima-quinta porción en la
app nativa (WebView2), que solo puede hacerse en Windows. Detalle en
"M13: ingeniería eléctrica" más abajo y en ADR-0014.

El estado de M10.5d que estaba aquí antes (2026-11-30) se conserva en el
historial de hitos y en "Cómo reanudar".

### Historial de hitos (estados al momento de su implementación)

**M10.3c.3 — activación de datasets (rama en revisión)**: esquema 15,
configuración guardada tras validar, marcas de columna y lectura en
inspector. Datos literales como única fuente. PR #18–#20 fusionados
tras CI aprobado. Esta rama añade prueba de migración/reapertura con
IPC y disco simulados; CI pendiente. Configuración de solo lectura,
reparación de estructura, corte/movimiento y validación nativa pendientes.


**M10.3a — núcleo de datasets tipados (rama dependiente de M10.2b)**:
columnas por id único, etiqueta, tipo texto/número, separador decimal
explícito y unidades simples del motor SI existente. Conversión
derivada sin modificar texto fuente; vacíos distintos de cero;
diagnósticos por fila/columna y rechazo de valores no finitos y
desbordamientos. Seis pruebas Rust añadidas; CI pendiente. Sin UI,
IPC ni cambio de esquema. Unidades compuestas, incertidumbre y
temperaturas afines pendientes. M10.1 y M10.2a fusionados;
M10.2b en CI. El siguiente paso conecta este contrato al editor.


**M10.2b — copiar rangos TSV (rama dependiente de M10.2a)**: la selección
rectangular de celdas conserva HTML nativo de ProseMirror y añade
representación de texto delimitada por tabulaciones y saltos de fila.
En texto plano, las fórmulas son expresiones fuente, no valores
potencialmente obsoletos. Las celdas combinadas ocupan una posición
y las demás quedan vacías; saltos internos se aplanan a espacios.
Sin cambio de esquema. Dos pruebas E2E para portapapeles real en
Chromium y selección de texto normal. CI pendiente. Aún no se
garantiza round-trip de referencias científicas copiadas ni TSV citado.


**M10.2a — pegar rangos TSV (rama dependiente de M10.1)**: desde texto
tabulado rectangular dentro de una tabla, distribuye las entradas
literalmente por celdas existentes. Conserva coma/punto decimal y
estructura, no ejecuta fórmulas; una sola operación de deshacer.
Rechaza rangos irregulares, fuera de límites, celdas combinadas o
destinos con bloques científicos, sin modificaciones parciales.
HTML enriquecido sigue usando ProseMirror. Límite 1000 celdas y
100000 caracteres. Tres pruebas E2E nuevas. Sin cambio de esquema.
CI pendiente; copiar rangos, crecimiento automático, TSV citado,
importación CSV y referencias/datasets siguen pendientes.


**M10.1 — navegación de cálculos en tablas (en revisión)**. Se retoma
M10 desde el cierre de la etapa B. Tab/Mayús+Tab desde el input de un
cálculo navega por celdas vecinas con TableMap, enfoca texto o cálculo
y no modifica el documento. Tab nativo fuera de tabla y en sus límites.
Tres pruebas E2E nuevas (incluida paginación de 36 filas con cálculos);
se aplicó el parche exacto de Prettier del primer CI. CI pendiente. Sin nuevo esquema ni cambios al
motor Rust. Próximos pasos: pruebas de paginación de cálculos, copiar y
pegar rangos, datasets científicos con unidades y vínculo a gráficas.

**Cierre B**: PR #3–#12 fusionados en main (6af0551), CI posterior a
la fusión 46376709415 aprobado: 421 Playwright, 143 Rust, 0 errores y
0 avisos de Svelte. Esquema 14. Ningún PR abierto antes de M10.1.
Validación nativa de Windows, impresión, accesibilidad y benchmarks
pendientes; no se equiparan las pruebas con IPC simulado a prueba
real de WebView2. Los párrafos históricos de abajo describen estados
de ramas anteriores, no pendientes vigentes de integración.


**B05.4 — plantillas personales**: Archivo → Información permite
guardar una copia de formato con nombre, con contenido opcional; Inicio/Nuevo muestra la
biblioteca local. IndexedDB guarda el payload del esquema 14 en una
transacción, sin copiar ruta ni identidad original. Crear desde una
plantilla restaura contenido, estilos, papel, márgenes, orientación,
encabezados y pies con un nuevo identificador. Borrar requiere
confirmación; no afecta documentos existentes. Errores de almacenamiento
visibles. Por defecto solo se copia el formato; incluir contenido copia datos e
imágenes y requiere marcar una opción explícita. Sin nuevo esquema .engnb. Prueba E2E de creación,
persistencia tras recarga, independencia y eliminación. CI pendiente.
Biblioteca local sin sincronización ni exportación de plantillas;
validación nativa pendiente. PR #8–#10 fusionados; galería en PR #11.


**B05.3 — galería dinámica (rama preparatoria)**: la galería existente
de Inicio usa el perfil y los overrides del documento activo para
mostrar fuente, tamaño relativo, peso, color y alineación. Valores
base compartidos con la página; fichas de tamaño fijo, sin alterar
el documento ni el sistema de overflow/keytips. Sin nuevo esquema.
Prueba E2E para perfil, personalización y reset; todavía sin ejecutar.
No se abre PR hasta estabilizar #8–#10. El menú compacto conserva
las etiquetas de los comandos, no muestras tipográficas. Plantillas
de usuario son el siguiente bloque.


**B05.2 — editor de estilos semánticos (rama dependiente de B05.1)**:
ajustes por texto normal y títulos 1–3, aplicados a todos los bloques
de ese rol. Fuente, tamaño, peso, color semántico, alineación,
interlineado y espaciado anterior/posterior, con herencia y reset por
rol. Esquema 14, validación de valores cerrados y guardado/recuperación.
Una nueva prueba E2E y extensión de la prueba de round-trip de perfil.
No modifica el HTML ni el formato directo. Los ajustes se mantienen
al cambiar de perfil. No son aún estilos de nombre libre, ni tienen
historial de deshacer independiente; faltan galería, plantillas de
usuario y comprobación nativa/impresión. CI pendiente.
B04.2b fusionado (22efd4b), B04.3 aún en validación, B05.1 recibió
el parche exacto de Prettier.


**B05.1 — perfiles de estilo (rama dependiente de B04.3)**: clásico
(con apariencia anterior), editorial y técnico, seleccionables en el
inspector. Tipografía base, jerarquía de títulos y espaciado de
párrafos se aplican al documento entero; el formato directo prevalece.
Esquema 13, persistencia y recuperación compartidas. Plantillas de
laboratorio y reporte técnico eligen perfil técnico/editorial al crear
un documento. Dos pruebas E2E nuevas: cambio global sin perder marcas
y migración/guardado/reapertura. CI pendiente. Estilos individuales
editables, galería con previews del perfil, plantillas de usuario e
impresión nativa siguen pendientes. B04.2b CI aprobado; B04.3 recibió
parche exacto de Prettier, CI posterior pendiente; no se fusionaron.


**B04.3 — hipervínculos (rama dependiente de B04.2b)**: diálogo para crear
en selección o cursor, editar y quitar enlace, conservando marcas de
texto. Solo HTTP/HTTPS/mailto; la navegación del editor no se activa
con clic y abrir enlace es una acción explícita. Se reutiliza la marca
link de StarterKit (sin nuevo esquema); autolink y link-on-paste
automáticos desactivados, HTML válido del portapapeles se conserva.
Ctrl+K sigue siendo la paleta. Tres pruebas E2E nuevas, CI pendiente.
B04.2b recibió parche de Prettier, todavía en revisión. No se declara
B04 cerrado hasta validar CI, impresión y aplicación nativa.


**B04.2b — redimensionamiento de figuras (rama en revisión)**: cuatro
manijas, vista previa durante el arrastre, ancho entero 10–100 %, alto
proporcional limitado a 100 mm, una transacción de historial por gesto
y ajuste con flechas desde una manija enfocada. Esquema 12 aditivo;
inspector conserva presets y muestra el ancho personalizado actual.
Controles no serializados ni impresos. Se añaden pruebas de arrastre,
deshacer y reapertura de ancho personalizado y pie. CI pendiente.
PR #4–#6 fusionados en main (99403f1), árbol idéntico al CI aprobado
con 411 Playwright y 143 Rust. CI de main y verificación nativa
e impresión pendientes. Hipervínculos son el siguiente bloque.


**Corrección B04 (CI #29)**: 409/410 Playwright aprobadas; la única
regresión reproducible eliminaba la imagen al teclear tras insertarla.
Se sustituye la inserción de figuras por una transacción que localiza
el nodo real tras el ajuste de ProseMirror, garantiza un bloque de
texto siguiente y selecciona su interior. No se cambia el helper de
inserción de ecuaciones/cálculos. Se refuerza la prueba original y se
añade inserción consecutiva con texto anterior y posterior. CI del
arreglo pendiente. Las pruebas de archivos, inspector y portapapeles
pasaron en la ejecución anterior.


**B04.2a — inspector de figuras (PR #6)**: edición del texto alternativo,
pie de figura de texto plano y ancho por presets en el inspector
contextual. La figura se serializa en esquema 11 (todavía no publicado);
lee también la imagen suelta de B04.1. Una nueva prueba E2E verifica la
edición; todavía no se ejecutó. Manijas de arrastre, enlaces editables,
round-trip del pie, impresión y revisión visual siguen pendientes.
B01 fusionado tras 400 Playwright y 143 Rust aprobadas. Los PR #4–#6
recibieron los parches exactos de Prettier de sus respectivos CI;
validación posterior pendiente.


**B04.1 — imágenes portables (rama dependiente de B03)**: importación
local PNG/JPEG/WebP con límites por archivo, nodo atómico embebido en
`.engnb`, texto alternativo inicial (nombre de archivo), ancho por
presets, copia de imágenes propias de Inky. Esquema 11 aditivo.
Pruebas E2E de selector local, rechazo de URL remota y reapertura
simulada añadidas, CI pendiente. Manijas de redimensionamiento, edición
de texto alternativo/pies, enlaces editables, límites agregados e
impresión real siguen pendientes. B01 CI verde (400 Playwright y 143
Rust); B02 tuvo siete regresiones de cinta/keytips, se compactó el grupo
avanzado; B03 recibió el parche exacto de Prettier e incorporó esa
corrección. Ambos CI pendientes de nueva validación.


**B03 — portapapeles enriquecido (rama dependiente de B02)**: Ctrl+V
normaliza estilos compatibles de HTML externo a las marcas B01/B02
mediante un template inerte y el esquema del editor. Pegar en la cinta
intenta leer HTML vía Clipboard API y cae a texto nativo si no está
disponible; comando Pegar solo texto en la paleta. Si cambia el documento
o la selección durante una lectura, se cancela. Sin nuevo esquema ni
permisos Tauri. Tres pruebas nuevas; CI pendiente. Fuentes/colores
desconocidos y formatos complejos no se reproducen exactamente; imágenes
se sustituyen por texto alternativo hasta B04. WebView2 y Word reales
pendientes de verificación; no se declara seguridad exhaustiva ni
compatibilidad completa con HTML.


**B02 — formato de párrafo (rama apilada sobre B01)**: atributos
acotados para alineación, interlineado y sangrías izquierda/primera
línea. Aplicación a párrafos/títulos seleccionados en una sola
transacción; no altera átomos científicos. Comandos en Inicio, opción
de restaurar valores y Borrar formato. Esquema 10 con migración aditiva;
tres pruebas E2E nuevas, una de persistencia. CI y verificación visual
pendientes; depende de la aceptación de B01.


**B01 — primera porción (rama de revisión)**: fuentes locales, tamaños
en puntos, colores de texto y resaltado con paleta fija y super/subíndice
de texto. Marcas independientes, valores acotados, comandos del registro
y grupo Tipografía en Inicio; esquema 9 (migración aditiva de 8).
Pruebas de edición y reapertura preparadas, CI pendiente. Aún no incluye
fuentes del sistema, color arbitrario, formato de párrafo ni portapapeles
enriquecido. PR #2 fusionado con 397 Playwright y 143 Rust aprobadas;
validación nativa y rendimiento de la fase A siguen pendientes.


**Estabilización posterior a la fusión del PR #1 (2026-11-29)**: `main`
(`b6179ae`) incluye MathLive reactivo y Buscar/Reemplazar. CI de la rama:
395 Playwright + 143 Rust; CI posterior a la fusión: 394 Playwright
directas, una intermitente recuperada al reintentar (Carta, altura
desactualizada), 143 Rust; conclusión exitosa. Se prepara una corrección
de la prueba para esperar ambas dimensiones físicas de la hoja, y dos
regresiones de migración/round-trip de ecuaciones con IPC y disco
simulados. CI de esta nueva rama pendiente; la verificación con
WebView2 y disco reales, benchmarks y empaquetado siguen pendientes.


**Integración con Buscar/Reemplazar (2026-11-29)**: se combinan los dos
trabajos sin descartar ninguno. Se corrigen los límites Unicode de búsqueda,
el borrado exacto al reemplazar por vacío, el índice al reaparecer coincidencias
y se reutilizan decoraciones cuando el documento y búsqueda no cambiaron.
Cuatro pruebas de regresión añadidas; CI combinado pendiente. El benchmark de
documentos grandes y la validación nativa siguen pendientes. El CI previo de
la rama matemática (ec013f9) confirmó 374 Playwright y 143 Rust aprobadas.

**Integración M07–M09 (rama de revisión, 2026-11-29)**: implementación
propuesta de ecuaciones en bloque optativas como cálculos vivos. La entrada
LaTeX entra al mismo grafo de Rust (`SheetBlock::with_latex`), sin traducción
a texto ni evaluador de TypeScript. Una expresión devuelve su valor; una
igualdad con nombre simple a la izquierda define ese nombre al activar el
modo. El resto de ecuaciones (incluidas las inline) permanece notación.
Comparte unidades, dependencias, ciclos y alcance público del capítulo con
los cálculos existentes. El recolector común también envía las definiciones
a las gráficas. Las referencias desde LaTeX resuelven por nombre, sin
reescritura automática; visibilidad privada/global de ecuaciones, solvers y
resaltado de variables quedan fuera de esta porción. Esquema 8, migración
aditiva de 7; pruebas Rust y Playwright añadidas, todavía no ejecutadas.
Primera CI del PR #1: lint correcto; Prettier reportó 215 archivos y
rustfmt señaló cuatro diferencias previas en plot.rs. Se normaliza LF
mediante .gitattributes y se aplica el diff de rustfmt sin cambiar lógica.
CI de Rust: fmt, Clippy y 143 pruebas del workspace correctos. Prettier
redujo los avisos a 18 archivos tras normalizar LF. Se aplica el diff
exacto generado por Prettier en el runner de GitHub (sin relajar CI).
Pendiente: confirmar nueva CI, build nativo, inspección visual, round-trip real de archivos
7 y 8, y nueva medición de MathLive. No se declara la integración cerrada.

**M00 — Definición del proyecto**: completo. Commiteado (`6de22de`).
**M01 — Fundación del repositorio**: completo y commiteado junto con M00.
**M02 — Sistema de diseño profesional**: **cerrado formalmente** (M02 +
M02B, commits `57f3908` y `419252c`). Ningún defecto crítico de
interacción, accesibilidad o visual conocido queda abierto; los pendientes
documentados en "Pendiente / fuera de alcance" son deferrals deliberados,
no huecos sin decidir. El usuario autorizó explícitamente el cierre y el
avance a M03.
**Fase Word** (posterior a M04–M07, fuera de la numeración de milestones):
Buscar/Reemplazar implementado (ADR-0013, ver sección propia abajo) —
cierra el pendiente de Buscar/Reemplazar que M04 dejó fuera de su cierre.
**M03 — Workspace de la aplicación**: completo.
**M04 — Motor de documentos**: **cerrado formalmente** (2026-11-27). Rich
text real (Tiptap/ProseMirror), tablas reales (combinar/dividir celdas,
partición entre hojas), capítulos y páginas conceptuales con formato
propio (ADR-0008), portapapeles real (Copiar/Cortar/Pegar en el ribbon,
ver sección propia abajo) — ver también sección abajo. Pendiente,
deliberadamente fuera de este cierre: Buscar/Reemplazar (no existe la
función, ver RIBBON_SPEC.md), Pegar con formato (el plugin de Tauri solo
expone texto plano del portapapeles del sistema, no HTML). El usuario
autorizó explícitamente el cierre (2026-11-27: "terminemos de 4 a 7
formalmente").
**M05 — Layout de página profesional**: **cerrado formalmente**
(2026-11-28, commits `59f6bc4`…`db549c3`). Tamaño y márgenes reales,
orientación y formato por página (incluidas páginas conceptuales con su
propio formato, ADR-0008), encabezados/pies/numeración, zoom y ajustar al
ancho, reglas horizontal/vertical, paginación real de vista (partición de
tablas largas entre hojas con repetición de su encabezado, partición de
párrafos largos por líneas) e impresión/PDF vectorial con el papel real
de cada sección — ver las secciones propias arriba para el detalle y la
evidencia de cada pieza. Pendiente, deliberadamente fuera de este cierre:
el resto de huérfanas/viudas (un párrafo de 3+ líneas puede dejar 1 sola
línea de un lado — intento revertido y documentado con el diagnóstico
real que falta, no un hueco sin decidir); arrastrar las reglas para mover
márgenes; una pestaña Vista para ocultar las reglas o activar cuadrícula/
modo concentración (no existe, RIBBON_SPEC.md §10). El usuario autorizó
explícitamente el cierre (2026-11-27: "terminemos de 4 a 7 formalmente",
alcance máximo en los tres gaps de M05: huérfanas/viudas, encabezado de
tabla repetido y reglas — dos resueltos, uno revertido con diagnóstico
real pendiente en vez de silenciado).
**M06 — Persistencia local**: **cerrado formalmente** (2026-11-27,
commits `0e53c49`…`dd5adfe`). Guardar/guardar como/abrir `.engnb` real en
disco con escritura atómica (temp + rename, nunca sobrescribe in-situ);
autoguardado real cada 15s de documentos ya guardados; archivos recientes
(listar, quitar uno, vaciar, el más reciente primero); recuperación ante
cierre inesperado (borrador real en `AppLocalData`, reabierto solo; un
borrador ilegible se aparta, nunca se borra); seis migraciones de esquema
reales, cada una probada abriendo un archivo real de la versión anterior;
carpeta de proyecto (`manifest.json` + `notebooks/`) con varios cuadernos
reales. Pendiente, deliberadamente fuera de este cierre: indicador visual
de "guardando…", distinguir un documento recuperado de uno nuevo,
paquete `.siproj`, recordar el último proyecto abierto, renombrar un
proyecto tras crearlo — ninguno es un hueco de lo que M06 promete
(persistencia real, sin pérdida de datos), son mejoras de UX futuras. El
usuario autorizó explícitamente el cierre (2026-11-27: "terminemos de 4 a
7 formalmente").
**M07 — Autoría matemática**: **cerrado formalmente** (2026-11-28,
commits `499bddc`…`8306304`). Ecuaciones en línea y en bloque con
entrada visual real vía MathLive (ADR-0004); AST matemático real que
traduce ese LaTeX al mismo `Expr` del motor de cálculo de M08, en vez de
un segundo árbol paralelo (ADR-0012); comando de Tauri `parse_math_latex`
probado de punta a punta (134 pruebas de Rust en total, incluida una
revisión final de toda la rama que encontró y corrigió un bug real
Critical — ver secciones propias arriba para el detalle y la evidencia
de cada pieza). Pendiente, deliberadamente fuera de este cierre: `\pm`/
`\mp`, ecuaciones con más de un `=`, unidades dentro de una ecuación
LaTeX, bases de logaritmo distintas de 10 (todos `LatexError::
Unsupported` explícito, nunca un árbol adivinado); toda integración
visual del AST (resaltar variables, validar la ecuación en la UI,
enlazar una ecuación al grafo reactivo de M09 — el comando existe y está
probado, pero nada en el frontend lo llama todavía, a propósito: ver
ADR-0012 "Por qué"); estilo TeX real `\displaystyle`/`\inlinestyle` y
numeración de ecuaciones; el modelo de bloques científicos de
`DOCUMENT_MODEL.md` (identidad estable, referenciable); impacto del
bundle de MathLive en arranque/memoria sin medir contra
`PERFORMANCE_BUDGET.md`. El usuario autorizó explícitamente el cierre
(2026-11-28: "cerrar M07 formalmente").
**M08 — Motor de expresiones científicas**: **cerrado formalmente**
(2026-11-21, commits `e9fad06`…`5e71f79`; ADR-0005 y ADR-0007). Evaluador
aritmético real en Rust: variables con id estable, visibilidad de tres
niveles (privada por página, pública por capítulo, global), referencia
calificada explícita `capítulo.nombre`, referencias por id que sobreviven
a un renombrado, unidades con las 7 dimensiones base SI, y diagnósticos
en los dos idiomas de la interfaz. Pendiente, deliberadamente fuera de
este cierre (ver ADR-0007): subcapítulos reales, mutabilidad
`constante | variable`, sistemas simultáneos — deferrals documentados,
no huecos sin decidir.
**M09 — Documentos reactivos**: **cerrado formalmente** (2026-11-21,
mismos commits que M08 — comparten el grafo de `sheet.rs`). Grafo de
dependencias dirigido y acíclico; recómputo determinista (lo que no
depende de un cambio nunca cambia, probado); ciclos como diagnóstico con
el ciclo real mostrado; estados pendiente/obsoleto visibles mientras se
espera el resultado nuevo (ADR-0007 §5). Pendiente: caché explícita y
cancelación de cálculos caros (sin necesidad todavía — evaluar el
documento completo es rápido a la escala actual).

**M10 — Tablas profesionales**: primera porción implementada
(2026-11-21) — tablas con fórmulas y referencias reales al motor de
cálculo. Ver sección propia abajo.
**M11 — Graficación científica**: primera a quinta porción implementadas
(2026-11-21/28) — gráfica de función `y = f(x)`, SVG propio sin
librería de gráficos (ADR-0010); la gráfica puede referenciar una
variable de otro cálculo del documento (`y = R * x`) con la misma regla
de alcance que un cálculo; el mismo bloque alterna a un dataset de
puntos propios (`x, y` escritos a mano), dibujado como marcadores con
unión opcional; título, etiquetas de eje y color de la curva/los puntos
personalizables, con el viewBox del SVG creciendo solo del lado donde
hay algo que dibujar; y un tercer tipo, barras (`etiqueta, valor` por
línea, reusando el mismo campo de texto de un dataset), con el eje Y
siempre incluyendo 0 como línea base real. Ver sección propia abajo.
Pendiente: referencia calificada por capítulo y por id desde una
gráfica, referenciar un cálculo desde un dataset o un gráfico de barras,
dispersión con regresión lineal, número de muestras configurable, ticks
intermedios reales.

**M12 — Motor de diagramas vectoriales**: arquitectura decidida, cinco
porciones implementadas (2026-11-22/28, ADR-0011) — rectángulo y línea
seleccionables, arrastre con vista previa (un solo paso de deshacer) y
entrada numérica exacta; el arrastre ajusta la forma a una grilla visible
o, si hay una más cerca, a la esquina/extremo de otra forma del diagrama;
conectores entre formas (botón "Conectar" + dos clics) que dibujan una
línea recortada en el borde de cada forma (nunca de centro a centro),
recalculada en cada render — nunca una coordenada fija, así que sigue a
la forma si se mueve o cambia de tamaño; borrar una forma borra también
sus conectores, en el mismo paso de deshacer; y manijas en los extremos
de una línea seleccionada que permiten arrastrar un extremo por separado,
con el ángulo resultante fijado a un múltiplo de 45° cuando no hay una
esquina de otra forma más cerca (que sigue ganando siempre). SVG propio,
sin módulo de Rust todavía (toda esta geometría es aritmética de
interacción, no álgebra de negocio — ver ADR-0011 §Enmienda y §Cuarta/
§Quinta porción). Ver secciones propias abajo. Pendiente: redimensionar
un rectángulo con manijas, guía visual al enganchar, un modo para
desactivar el snapping, arrastrar desde el borde de una forma para crear
un conector (hoy solo el botón + dos clics), restricciones, cotas con
unidad real, más formas, integración con el inspector de propiedades.

**M13 — Ingeniería eléctrica**: primera porción implementada (2026-12-01,
ADR-0014) — "esquemático primero" (decisión del usuario): nuevo tipo de
nodo `circuit` (`CircuitExtension.ts`), deliberadamente separado del
`circuit` de M12 porque un componente de circuito tiene terminales FIJOS
(offsets según tipo+rotación) en vez de formas libres conectadas centro a
centro. Conjunto mínimo: resistencia y fuente (símbolo ANSI zigzag/placas)
más cable; un cable nunca guarda sus propias coordenadas, siempre resuelve
sus extremos en vivo desde la geometría actual del componente referenciado
(mismo principio de "nunca una referencia obsoleta" que los conectores de
M12). Rotación exacta en pasos de 90° con `terminalsOf()`, que explota la
simetría de 180° de un segmento de dos terminales reutilizando el mismo
par de puntos para {0°,180°} y {90°,270°} pero intercambiando cuál punto
es "a"/"b" en los flipeados, para que la polaridad de la fuente
efectivamente se invierta al rotar. El valor de cada componente
(`"1 kΩ"`, `"5 V"`) es una variable real del documento: `documentSheet.ts`
inyecta cada componente nombrado como un `SheetBlock` (`circuitComponentId`)
evaluado por el mismo comando Rust `evaluate_sheet` que un cálculo
ordinario, heredando gratis las reglas de alcance por capítulo/página de
ADR-0007 — cero código Rust nuevo, cero cambio de esquema de archivo.
Ribbon (pestaña Insertar → grupo "Contenido científico"), i18n ES/EN.
18 pruebas E2E nuevas (`circuit.spec.ts`), suite completa 487/487.
Revisión final con dos pasadas independientes de contexto fresco
(convergentes): corrigió un bug Critical real (cada pulsación de teclado
en un campo reconstruía todo el DOM de campos y perdía el foco — patrón
"update→render→renderFields siempre `replaceChildren()`", invisible para
Playwright porque `.fill()` no tipea carácter por carácter) y dos
Important (la polaridad no se invertía al rotar 180°/270° porque
`terminalsOf()` daba el mismo punto para 0°/180°; crear un cable dejaba
un origen pendiente colgante si el componente de origen se borraba antes
de completar la conexión). Verificado nativamente (WebView2 real, no
mock): valores evaluados por el motor real ("R1 = 1 kΩ", "V1 = 5 V"),
cable+rotación del M4, y — tras la corrección — rotación de la fuente en
las 4 orientaciones (0°/90° comparten punto, como se espera; 180°/270°
difieren, confirmando el fix de polaridad) y escritura real tecla por
tecla sin perder foco (`"R1xyz"` completo). Ver
`docs/screenshots/circuit-native-*.png`. Diferido deliberadamente: ruta
de teclado completa para el esquemático (hoy solo mouse — mitigado
parcialmente con botones deshabilitados cuando no aplican), hit-area del
cable delgada en pruebas (solo afecta Playwright, no la app real), mensaje
de error genérico para nombre inválido, sin límites de lienzo. Ver
ADR-0014 §Verificado / §Pendiente.

**M13 — segunda porción** (2026-12-01, ADR-0014 §Segunda porción):
resolución de circuito serie — ley de Ohm, elegida por el usuario frente
a adelantar accesibilidad por teclado. Cuando un bloque `circuit` forma
una única malla serie cerrada (cada terminal conectado por exactamente un
cable, una fuente, uno o más resistores) se calcula la corriente real del
lazo y la caída de cada resistencia con el motor de unidades ya existente
(`Quantity`/`Dim`); nuevo módulo puro `engineering_core::circuit::solve_series`
(union-find de terminales en "nodos eléctricos": grado 2 en todo nodo más
conectividad total identifica una única malla serie) y comando Tauri
`solve_circuits` (mismo patrón que `evaluate_plots`). Cualquier otra
topología (abierta, corto, más de una fuente, sin fuente, rama paralela,
unidad incompatible) es un diagnóstico explícito, nunca un número
incorrecto en silencio. Un circuito sin cables nunca se manda a resolver
(decisión del cliente, no del núcleo — nada de avisos prematuros).
`circuitSolvePlugin` (mismo patrón que `plotPlugin`) + `circuitSolutions.svelte.ts`
(mismo patrón que `plotResults.svelte.ts`); se pinta "I = ..." bajo la
fuente y "V = ..." bajo cada resistencia con caída. 18 pruebas nuevas
(10 en `circuit.rs`, 2 en `lib.rs`, 7 E2E — luego 13/5/25 tras el pase de
correcciones), suite completa 498/498. Verificado nativamente contra el
núcleo real: I = 5V/1kΩ = 5 mA, V = 5 V, exactamente la ley de Ohm
calculada a mano (`circuit-native-solved.png`). Revisión final (agente de
contexto fresco, Opus) encontró y se corrigieron cuatro hallazgos
Important reales: diagnósticos que mostraban el UUID interno del
componente y una dimensión en unidades base en vez del nombre y la unidad
esperada (Ω/V); ningún resultado/diagnóstico llegaba a un lector de
pantalla (ambos eran `<text>` dentro de un `<svg role="img">`, cuyos hijos
son presentacionales — nueva región viva fuera del SVG); una resistencia
negativa se calculaba sin aviso (nuevo diagnóstico `NegativeResistance`);
y 3 de los 5 puntos de "Review Focus" del plan no tenían prueba de punta a
punta (dos circuitos independientes; cambiar a un valor inválido en un
lazo ya resuelto; borrar el cable que cierra el lazo) — las tres ya la
tienen. Diferido deliberadamente: mensajes de diagnóstico poco
específicos en un par de casos borde, `terminal`/`kind` inválidos en un
JSON corrupto se interpretan en vez de rechazarse, resultado obsoleto
visible unos ~150ms+IPC tras editar un valor, y un hallazgo nuevo (no del
agente, encontrado al escribir las pruebas): en la posición por defecto
(componentes en fila horizontal), el cable que cierra un lazo de dos
vuelve colineal con el cuerpo de ambos componentes — un clic para
reseleccionar uno después de cerrar el lazo puede resolver al cable en
vez de al componente (mismo tipo de hueco que "cable difícil de clickear"
de la primera porción). Ver ADR-0014 §Verificado (segunda porción).

**M13 — tercera porción** (2026-12-04, ADR-0014 §Tercera porción):
snapping entre componentes — decisión del usuario tras cerrar la
segunda porción ("seguir sumando piezas al esquemático", empezando por
la más barata de tres: snapping, más piezas pasivas, análisis nodal
general). Al arrastrar un componente, si alguna de sus dos terminales
cae a menos de `SNAP_RADIUS` (12, mismo valor que M12) de una terminal
de OTRO componente, se engancha exacto ahí — gana sobre la grilla.
`snapComponentPosition()` en `CircuitExtension.ts`, función pura que
reusa `terminalsOf()`; mismo criterio que `snapAnchor()` en
`DiagramExtension.ts` (M12 §Tercera porción). 1 prueba E2E nueva
inicial, suite completa 495/495. Revisión final (agente de contexto
fresco, Opus) encontró y se corrigieron dos hallazgos Important
reales: residuo de coma flotante al enganchar por la terminal "b" para
una posición con decimales (la fórmula original sumaba y restaba sobre
un número ya fraccionario; ahora se calcula directo desde la terminal
ajena); y dos terminales enganchadas exactas quedaban imposibles de
clickear para cablearlas (la manija dibujada después tapaba del todo a
la primera — un primer intento de separarlas 4 unidades resultó
insuficiente, el radio pintado real de una manija es ~5.75 por su
`stroke-width`, corregido separándolas 10). Ambos confirmados en rojo
antes del fix y verificados también nativamente (WebView2 real):
`componentSnap: {x:"77",y:"83"}` y, tras el fix pass,
`wireAfterSnap: 1`. 2 pruebas E2E nuevas de regresión (28/28
`circuit.spec.ts`, 497/497 suite completa). Ver ADR-0014 §Verificado
(tercera porción).

**M13 — cuarta porción** (2026-12-05, ADR-0014 §Cuarta porción):
accesibilidad por teclado del esquemático — decisión del usuario,
consistente con la prioridad permanente de este proyecto de favorecer
el trabajo visual/de editor sobre profundizar el cálculo, cerrando el
hueco heredado desde la primera porción (alcance solo M13; el hueco
análogo de M12 queda fuera a propósito). Cada forma (componente o
cable) es un elemento con `tabindex`, recorrible con Tab/Mayús+Tab;
Enter/Espacio sobre un terminal enfocado crea o cierra un cable, mismo
gesto que un clic; foco por teclado y selección por mouse comparten el
mismo estado. `aria-label` distingue formas sin nombre propio (índice
ordinal) y cables de un mismo lazo cerrado (terminal de cada extremo).
6 pruebas E2E nuevas (32/32 `circuit.spec.ts`, 510/510 suite completa).
Verificado nativamente (WebView2 real): navegación y cableado 100% por
teclado — `keyboardSelectedName: "R1"`, `wireByKeyboard: 1`
(`circuit-native-keyboard.png`). Revisión final (agente de contexto
fresco, Opus) encontró y se corrigieron un hallazgo Crítico y tres
Important reales: un clic de mouse después de usar el teclado no
cambiaba la selección de verdad (el foco viejo se restauraba tras
`renderShapes()` porque el navegador mueve el foco al elemento clicado
DESPUÉS del manejador de `mousedown` — corregido con un `blur()`
explícito); el mismo `renderShapes()` también restauraba un foco que
ya no pertenecía a este circuito (copiar/pegar un bloque `circuit`
completo puede duplicar ids de forma, ya que `uniqueIdPlugin` solo
regenera el id del bloque, no el JSON interno — corregido sin
infraestructura de prueba nueva, ver Ruling en ADR-0014); borrar con
Enter el componente enfocado dejaba el foco en `<body>` (el botón
"Eliminar" se deshabilita sin selección, y un elemento deshabilitado no
retiene el foco — corregido moviendo el foco a la siguiente forma o al
primer botón de la barra); y dos formas del mismo tipo sin nombre, o
dos cables de un mismo lazo cerrado, compartían el mismo `aria-label`
(corregido con índice ordinal y terminal de cada extremo). Ver
ADR-0014 §Verificado (cuarta porción).

**Próximo rumbo**: con M08–M10 hechos, cinco porciones de M11, seis de
M12 y cuatro de M13 listas (incluida ya la accesibilidad por teclado
del esquemático eléctrico), sigue profundizar M13 (análisis nodal
general, más piezas — capacitor/inductor/fuente AC/tierra) y/o cerrar
el mismo hueco de teclado en M12 y/o M11/M12 — a definir con el
usuario. Ver ROADMAP.md §Backlog ordenado.

### M02B — hardening (esta sesión)

Motivado por huecos reales señalados explícitamente: overflow del ribbon
simplificado, menús duplicados, memoria sobre presupuesto sin investigar,
sin verificación visual nativa. Resultado:

- **Overflow del ribbon real** (no scroll): grupos con prioridad, medidos
  en sus 3 modos reales (`full`/`compact`/`collapsed`) vía `bind:clientWidth`
  en una capa oculta — nunca con anchos adivinados. Verificado en vivo en
  el navegador de desarrollo (arrastrando el control de ancho de la
  galería) y con 7 pruebas automatizadas en
  `app/tests/e2e/ribbon-overflow.spec.ts`.
- **Infraestructura de menú unificada**
  (`app/src/lib/ui/menu/{MenuList,menuPosition,menuTypes}`): usada por
  `DropdownMenu`, `ContextMenu`, `SplitButton` y `RibbonDropdown`/grupos de
  ribbon colapsados. Submenús anidados reales (un comando `dropdown`
  dentro de un grupo colapsado se vuelve un submenú, no se pierde).
  `ComboBox`/`CommandPalette` quedan fuera a propósito (documentado en
  `docs/DESIGN_SYSTEM.md`).
- **Contrato de comandos** (`app/src/lib/commands/commandTypes.ts`):
  solo tipos, sin implementación — se evaluó y se decidió explícitamente
  diferir la implementación a M03, cuando existan comandos reales que
  conectar (ribbon, menús, paleta, atajos).
- **Cuatro bugs reales encontrados y corregidos**, los primeros dos por los
  propios tests automatizados, no por inspección manual:
  1. `ArrowLeft` sobre un submenú cerraba el submenú **y** el menú padre en
     el mismo evento (faltaba `event.stopPropagation()` en
     `MenuList.onKeydown`).
  2. Al cerrar un submenú, el foco se perdía (el navegador lo mandaba a
     `<body>` en vez de devolverlo al menú padre) — `MenuList` ahora se
     re-enfoca a sí mismo explícitamente en `closeSubmenu()`.
  3. El `ResizeHandle` del demo de ribbon en la galería colapsaba a
     `height: 0` por no estar dentro de un contenedor flex con
     `align-items: stretch` — encontrado inspeccionando el DOM en vivo,
     corregido en el markup y documentado como requisito del componente.
  4. `CommandPalette` tenía `outline: none` sin reemplazo en su input de
     búsqueda, rompiendo el foco visible por teclado — quitado para que
     aplique el `:focus-visible` global.
- **Hallazgo crítico de medición**: el "build de release" medido en M02 original
  (`cargo build --release` directo) no cargaba el frontend embebido — mostraba
  una página de error de Chromium (`localhost:1420` rechazó la conexión) en
  vez de la app real, porque Tauri decide devUrl-vs-frontendDist según el
  contexto de `tauri build`, no solo el perfil de Cargo. Las cifras de
  memoria/arranque de M02 eran inválidas. Corregido usando
  `npm run tauri build` (ver `CONTRIBUTING.md`) y re-medido con evidencia
  real — ver `docs/PERFORMANCE_BUDGET.md` para el desglose completo
  (~375 MB totales, ~93% overhead de procesos de WebView2 no atribuible al
  código de la app).
- **Verificación visual nativa real** (no solo navegador): capturas de la
  ventana nativa de Tauri vía GDI (`GetWindowRect` + `CopyFromScreen`) en
  claro y oscuro, con chrome de ventana incluido — confirma tipografía,
  renderizado y temas correctos en la ventana real. JS heap y contenido
  verificados conectando Playwright por CDP (`connectOverCDP`) al WebView2
  real (`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=N`),
  no a una pestaña de navegador aparte. Redimensionado nativo de ventana vía
  Win32 (`SetWindowPos`) no se probó — queda como límite documentado, no
  oculto.
- Se corrigió además el título de la ventana nativa (`tauri.conf.json`
  tenía el `"app"` genérico del scaffold).

### M03 — workspace de la aplicación (esta sesión)

Reemplaza el placeholder de M01 en `/` por un shell real (no una demo):
`app/src/lib/shell/`. Resumen — ver `docs/DESIGN_SYSTEM.md` para el
detalle técnico y las decisiones de ARIA:

- **Registro de comandos real** (primera implementación de
  `commandTypes.ts`, diferida desde M02B): `doc.new` (Ctrl+N), `doc.close`
  (Ctrl+W, deshabilitado sin documento activo), `view.toggleNavPane`,
  `view.toggleInspector`, `view.toggleTheme`. El mismo comando alimenta el
  ribbon, la paleta de comandos y los atajos de teclado sin duplicar
  lógica (`commandAdapters.ts`).
- **Pestañas de documento, navegación, inspector y barra de estado**
  reales y conectados entre sí: crear/cerrar/renombrar un documento se
  refleja de inmediato en los cuatro lugares (probado en vivo en el
  navegador de desarrollo, no solo leído en el código).
- **Paneles colapsables y redimensionables** de verdad (`ResizeHandle` +
  comandos de vista), no solo visualmente — con estado persistente mientras
  dura la sesión de la app.
- Lienzo central honesto: dice explícitamente "el motor de edición real
  llega en M04", no simula edición de documentos que no existe.
- **9 pruebas nuevas** (`app/tests/e2e/app-shell.spec.ts`) + **6 pruebas de
  accesibilidad nuevas** (`app/tests/e2e/accessibility.spec.ts`, shell en
  ambos estados/temas + pestaña "Propiedades" de la galería, que antes no
  se escaneaba por no estar montada por defecto).
- **Seis bugs reales encontrados y corregidos** por estas pruebas:
  1. `Ctrl+N`/`Ctrl+W` son atajos reservados por el navegador (nueva
     ventana / cerrar pestaña) — nunca llegan al JS de la página ni en
     Playwright ni en Chrome real. Solo funcionarán dentro del WebView de
     Tauri empaquetado (sin ese chrome). Las pruebas usan los botones
     reales y, para el despachador en sí, un `KeyboardEvent` disparado
     programáticamente.
  2. Un `role="tablist"` con una pestaña por botón de cerrar es
     estructuralmente incompatible con ARIA (`aria-required-children`:
     solo admite `tab` como hijo; `nested-interactive`: un `tab` no puede
     contener un control enfocable, ni con `tabindex="-1"`). Se rediseñó
     `DocumentTabs` sin el patrón tablist/tab — ver
     `docs/DESIGN_SYSTEM.md`.
  3. `TextInput` dentro de `PropertiesInspector` no tenía nombre accesible
     (solo el texto visual de `PropertyField` al lado, sin asociación
     real) — se agregó soporte de `ariaLabel` a `TextInput`, `NumericInput`
     y `ColorPicker`, y se corrigió también el mismo bug preexistente en
     la galería (pestaña "Propiedades").
  4. Texto informativo (no deshabilitado) usando `--text-disabled` en vez
     de `--text-secondary` en `DocumentTabs` y `PropertiesInspector` —
     mismo patrón de bug que M02B, contraste insuficiente.
  5. **Se repitió el error de medición de M02** (`cargo build --release`
     directo en vez de `npm run tauri build`) al verificar la ventana
     nativa de M03 — a pesar de estar ya documentado. Corregido, y
     `CONTRIBUTING.md` se reforzó explícitamente para que no vuelva a
     pasar ("nunca confiar en la memoria, usar siempre el comando de esta
     línea").
- Build de release correcto (`npm run tauri build -- --no-bundle`)
  verificado cargando contenido real, con captura nativa del shell (ver
  evidencia enviada al usuario).
- `cargo fmt/clippy/test`, `npm run check`, ESLint y Prettier siguen
  limpios.

### M04 — motor de documentos, primera porción real

Reemplaza el lienzo placeholder de M03 por edición real de texto
enriquecido. Ver ADR-0003 y `docs/DOCUMENT_MODEL.md` para el detalle
técnico (modelo de bloques científicos todavía no existe, eso es Tiptap +
nodos propios en M07+).

### M04 — continuación (esta sesión): encabezados/listas + editor persistente

- **Grupo "Párrafo" real en el ribbon**: Párrafo, Título 1/2/3, Lista con
  viñetas, Lista numerada, Cita — todos ya venían en `StarterKit`, solo
  faltaba exponerlos como comandos (`format.heading1/2/3`,
  `format.bulletList`, `format.orderedList`, `format.blockquote`).
  Verificado con una prueba nueva que crea un título 1 real y una lista con
  viñetas real, no solo que el botón existe.
- **Resuelta la limitación documentada de M04**: cada documento abierto
  ahora tiene su propia instancia de `Editor` que vive mientras el
  documento esté abierto (`EditorInstance.svelte`), no mientras esté
  visible — todas montadas a la vez, solo la activa mostrada por CSS. El
  historial de deshacer de cada documento ya **no** se reinicia al cambiar
  de pestaña y volver. Probado explícitamente: escribir en el documento 1,
  escribir en el documento 2, volver al 1 y confirmar que "Deshacer" sigue
  deshaciendo el texto del documento 1.
- 8 pruebas de `editor.spec.ts` (ahora 50 en total con el resto de la
  suite) y `cargo fmt/clippy/test` siguen limpios.

- **Tiptap v3 + StarterKit** (`@tiptap/core`, `@tiptap/starter-kit`,
  `@tiptap/pm`, todos `3.34.0`) integrado en
  `app/src/lib/shell/DocumentEditor.svelte`: edición real, no un
  placeholder — párrafos, negrita, cursiva, subrayado, undo/redo.
- **5 comandos de formato/edición nuevos** (`format.bold`,
  `format.italic`, `format.underline`, `edit.undo`, `edit.redo`) en el
  registro de comandos de M03, con `checked`/`isEnabled` reales leyendo el
  editor activo (`activeEditorState.svelte.ts`) — se ven reflejados en
  vivo en el ribbon (grupos "Edición" y "Fuente" nuevos en la pestaña
  Inicio) mientras se escribe o se mueve el cursor.
- **10 pruebas nuevas** (`app/tests/e2e/editor.spec.ts`): escribir texto
  real, negrita por `Ctrl+B` y por botón del ribbon, cursiva por botón,
  deshacer/rehacer reales, aislamiento de contenido entre documentos al
  cambiar de pestaña, comandos deshabilitados sin documento abierto.
- **Tres bugs reales encontrados y corregidos**:
  1. El flag `dirty` nunca se activaba: el código comparaba
     `editor.getHTML()` contra `doc.content` **después** de ya haberlos
     igualado con `saveContentOf`, así que la comparación nunca podía dar
     distinto. Se cambió a usar `transaction.docChanged` (la señal real de
     ProseMirror para "esta transacción cambió el documento", distinta de
     una transacción de solo-selección).
  2. El indicador visual de "sin guardar" (`●`) se colaba en el nombre
     accesible del botón de la pestaña (p. ej. "Sin título 1 ●"),
     rompiendo cualquier referencia exacta a ese botón — se marcó
     `aria-hidden="true"` (el estado real ya es accesible por texto en el
     inspector).
  3. El `<div contenteditable>` de ProseMirror no tenía nombre accesible
     (`aria-input-field-name`, detectado por axe) — se le pasó
     `editorProps.attributes['aria-label']` con el título del documento.
- **Hallazgo de herramienta, no de la app**: el navegador de desarrollo
  integrado de esta sesión de Claude Code no logra enfocar el
  `contenteditable` de ProseMirror con sus clics sintéticos (el foco
  programático sí funciona, confirmado con `element.focus()` vía
  consola). Playwright, usando entrada confiable real vía CDP, edita el
  documento sin problemas — las 10 pruebas de `editor.spec.ts` lo
  demuestran. Se documenta como limitación de la herramienta de
  inspección manual, no como bug de la aplicación.
- Conflicto evitado deliberadamente: `Ctrl+B/I/U/Z` los maneja el propio
  keymap de ProseMirror mientras el editor tiene el foco; el despachador
  global de atajos de M03 se desactiva en ese caso para no ejecutar el
  mismo comando dos veces por el mismo evento (ver `AppShell.svelte`).
- `cargo fmt/clippy/test`, `npm run check`, ESLint y Prettier limpios.
  Verificado con build de release correcto
  (`npm run tauri build -- --no-bundle`) y evidencia nativa.

### M05 — layout de página profesional, primera porción real (esta sesión)

Reemplaza el "lienzo" de ancho arbitrario (720px, igual para todos los
documentos) por un formato de página real, configurable por documento, y
persistido — ver `app/src/lib/shell/pageFormat.ts`.

- **Tamaño de página real**: A4 (210×297mm) o Carta/Letter (215.9×279.4mm),
  renderizado en CSS con las medidas físicas reales (`210mm`, no un px
  adivinado) — una página A4 ocupa en pantalla el ancho real de una A4 a 96
  CSS-px/pulgada, igual que al imprimir.
- **Márgenes reales**: Estrecho (12.7mm) / Normal (25.4mm) / Ancho (38.1mm),
  aplicados como padding real del área de escritura.
- **Por documento, no global**: cada documento abierto conserva su propio
  formato independientemente de los demás (probado explícitamente).
- **Controles reales en el inspector de propiedades** (`PropertiesInspector`,
  sección "Página"): dos `Select` que cambian el formato en vivo.
- **Persistido de verdad**: `pageSize`/`margins` viajan en el archivo
  `.engnb` (ver `docs/FILE_FORMAT.md`) — subieron `FILE_SCHEMA_VERSION` de 0
  a 1 en `crates/engineering-core`, con una **migración real** (no solo
  documentada) para archivos de la versión 0 que no traen estos campos.
- **4 pruebas nuevas** (`app/tests/e2e/page-format.spec.ts`).
- **Dos bugs reales encontrados y corregidos**, ninguno por inspección
  visual sino porque las pruebas automatizadas dejaron de poder interactuar
  con el editor:
  1. El `click()` de Playwright sobre el editor empezó a fallar
     (`intercepts pointer events`) porque `.app-shell-workspace` centraba el
     contenido con `align-items/justify-content: center` — con una página
     más alta que el viewport, esto deja la parte superior de la página
     inalcanzable incluso haciendo scroll (trampa conocida de
     flexbox+overflow). Corregido con `safe center`.
  2. Comparar el tamaño de una página A4 vs. Carta mostraba el mismo ancho
     visual en pantalla: `.editor-slot.active` no tenía `flex-shrink: 0`,
     así que el flex item se encogía para caber en el contenedor en vez de
     mantener su tamaño físico real. Corregido.
- **Verificación nativa real**: build de release, archivo real con formato
  distinto al default guardado y reabierto (Carta/Ancho se restauraron
  correctamente), y un archivo de la versión 0 creado a mano (sin
  `pageSize`/`margins`) abierto con éxito mostrando los valores por defecto
  — la migración real funciona contra el binario empaquetado, no solo en
  teoría.
- 57/57 Playwright, `cargo fmt/clippy/test` (incluyendo el test de esquema
  renombrado), ESLint y Prettier limpios.

### Pendiente / fuera de alcance de M05 (esta porción)

- Paginación real (partir el contenido en páginas cuando excede una) no
  existe todavía — el contenido que no cabe simplemente crece más allá del
  alto nominal de la página, sin cortes.
- Sin control de zoom — la página se renderiza a su tamaño físico real
  (96 CSS-px/pulgada), con scroll horizontal/vertical si no cabe en el
  viewport.
- Sin reglas, encabezados/pies de página, ni numeración — eso es el resto
  de M05 según `docs/ROADMAP.md`.

### M06 — persistencia local, primera porción real (esta sesión)

**Justificación del reordenamiento original**: se implementó antes que M05
(paginación) porque "sin pérdida de datos" es un principio no negociable de
`CLAUDE.md`/`docs/PRODUCT_VISION.md` y, hasta ese punto, todo el contenido
editado solo vivía en memoria — cerrar la app perdía el documento. El
`docs/ROADMAP.md` permite reordenar milestones cuando la evidencia técnica lo
justifica, documentando el porqué; éste fue ese caso (M05 ya tiene ahora su
propia primera porción real, ver arriba).

- **Comandos reales** `file.save` (Ctrl+S), `file.saveAs` (Ctrl+Shift+S),
  `file.open` (Ctrl+O) en el registro de M03, con `disabledReason` visible
  ("Solo disponible en la aplicación de escritorio") cuando se corre fuera
  del WebView de Tauri (navegador de pruebas) o sin documento activo.
- **Escritura atómica real** (`writeDocumentAtomically` en
  `app/src/lib/shell/persistence.ts`): temp file + `rename()`, usando los
  plugins reales `tauri-plugin-fs`/`@tauri-apps/plugin-fs` y
  `tauri-plugin-dialog`/`@tauri-apps/plugin-dialog`, con permisos explícitos
  en `app/src-tauri/capabilities/default.json` (`fs:scope` limitado a
  `$HOME/**`, `$DOCUMENT/**`, `$DESKTOP/**`, `$DOWNLOAD/**` — nunca acceso
  irrestricto al filesystem).
- **3 pruebas nuevas** (`app/tests/e2e/persistence.spec.ts`) cubren el
  comportamiento de fallback fuera de Tauri (deshabilitado + motivo visible).
  El diálogo nativo real no es automatizable por Playwright/CDP (ventana de
  SO, no DOM) — ver `docs/FILE_FORMAT.md`.
- **Verificación nativa real del round-trip completo**: build de release
  correcto (`npm run tauri build -- --no-bundle`), WebView2 real conectado
  por CDP, con los diálogos nativos de guardar/abrir manejados con
  automatización real de ventanas de Windows (no simulada). Se guardó un
  documento real en disco, se confirmó su contenido JSON exacto, se cerró, y
  se reabrió desde el archivo real — contenido y título se restauraron
  correctamente.
- **Dos bugs reales encontrados exclusivamente por esta verificación
  nativa** (ninguno lo detectó `npm run check`, ESLint, ni la suite de
  Playwright en navegador plano, porque solo se manifiestan dentro del
  WebView real de Tauri) — detalle completo en `docs/FILE_FORMAT.md`:
  1. `isPersistenceAvailable()` llamaba a `window.isTauri` como función
     (`window.isTauri?.()`); en Tauri 2 real es un booleano plano leído por
     la función `isTauri()` de `@tauri-apps/api/core`. Lanzaba una excepción
     dentro de la app real cada vez que se evaluaba (constantemente, es un
     `isEnabled` reactivo). Corregido importando la función real del SDK.
  2. `saveDocumentAs` escribía el archivo con el título viejo y renombraba
     `doc.title` después — el campo `title` persistido no coincidía con el
     nombre de archivo real, así que reabrir el archivo mostraba un título
     distinto al de su propio nombre. Corregido invirtiendo el orden.
  Ambos corregidos, re-verificados con un segundo ciclo completo de
  guardar→reabrir real, y cubiertos por la re-ejecución de
  `cargo fmt/clippy/test` + `npm run check` + ESLint/Prettier + las 53
  pruebas de Playwright (todas limpias tras el fix).
- **Ribbon**: se agregó el grupo "Archivo" (Guardar/Guardar como) junto al
  grupo "Documento" (Nuevo/Abrir/Cerrar) ya existente. Esto redujo el ancho
  disponible para "Fuente"/"Párrafo" a 1280×720 y los hacía colapsar
  primero — se ajustaron las prioridades de overflow (edición/fuente/párrafo
  ahora priorizados sobre guardar/abrir, que se usan con menos frecuencia
  durante la edición activa y siempre tienen atajo de teclado) para que el
  grupo "Archivo" sea el que cede espacio primero, no "Fuente".

### M06 — continuación: autoguardado real (esta sesión)

Reguarda en su propio archivo, sin intervención del usuario, los documentos
que ya se guardaron al menos una vez y tienen cambios sin guardar — ver
`app/src/lib/shell/autosave.ts`.

- **Temporizador real** (`setInterval`, cada 15s): recorre los documentos
  abiertos y reguarda (vía la misma `saveDocument` de M06) los que están
  sucios y ya tienen `filePath`. Nunca abre un diálogo ni inventa una ruta
  nueva para un documento que nunca se guardó a mano — ese caso (recuperación
  tras cierre inesperado de un documento sin guardar) queda fuera de esta
  porción, ver "Pendiente" abajo.
- **1 prueba nueva** (`app/tests/e2e/autosave.spec.ts`) con el reloj
  simulado de Playwright (`page.clock`): adelanta el reloj mucho más que
  varios ciclos de autoguardado y confirma que un documento nunca guardado
  sigue "sin guardar" (no se inventa una ruta) y que nada se rompe.
- **Verificación nativa real**: build de release, documento guardado una
  vez a mano, editado sin volver a guardar, y tras esperar 17s reales (más
  que el intervalo de 15s) el archivo en disco cambió solo — contenido
  actualizado, y la UI (inspector + barra de estado) reflejó "Sin cambios"
  sin que el usuario tocara "Guardar".

### M06 — continuación: archivos recientes (esta sesión)

Lista real de archivos abiertos/guardados recientemente, en el panel de
navegación — ver `app/src/lib/shell/recentFiles.ts`.

- **Persistida en `localStorage`** (no en el archivo `.engnb`: es metadato
  de la aplicación, no del documento), ordenada por fecha real
  descendente, con un máximo de 10 entradas.
- **Refactor compartido**: `persistence.ts` extrae `openDocumentFromPath`
  (parseo + migración de esquema) usado tanto por `openDocumentFromDisk`
  (tras elegir con el diálogo nativo) como por `openRecentFile` (ruta
  conocida, sin diálogo) — sin duplicar la lógica de migración de M05.
- **Entradas obsoletas manejadas de verdad**: si el archivo de una entrada
  reciente ya no existe (se borró o se movió), `openDocumentFromPath`
  comprueba `exists()` primero, quita la entrada de la lista y no abre
  nada — en vez de lanzar una excepción no manejada.
- **Nunca se oculta fuera de Tauri**: los elementos de la lista se
  deshabilitan con el mismo `disabledReason` visible que el resto de
  comandos de archivo, consistente con el patrón del resto de M06.
- **4 pruebas nuevas** (`recent-files.spec.ts`, sembrando `localStorage`
  directamente ya que abrir un archivo real requiere Tauri) + 1 prueba de
  accesibilidad dedicada (axe no escanea la sección "Recientes" si no hay
  entradas sembradas).
- **Verificación nativa real**: guardar un documento real, cerrarlo, y
  reabrirlo haciendo clic en "Recientes" (sin usar el diálogo nativo) — el
  contenido se restauró correctamente. Además, se verificó el caso del
  archivo borrado: borrar el archivo en disco y hacer clic en su entrada
  reciente no abre nada, no rompe la app, y la entrada desaparece de la
  lista.

### M06 — continuación: recuperación ante cierre inesperado (esta sesión)

Cierra el hueco de datos más importante que quedaba en M06: un documento
que **nunca** se guardó a mano ya no se pierde si la app se cierra
inesperadamente (o normalmente, con cambios pendientes) — ver
`app/src/lib/shell/crashRecovery.ts`.

- **Borrador real en una carpeta privada de la app**
  (`$APPLOCALDATA/recovery/<id>.engnb`, vía `BaseDirectory.AppLocalData` de
  `@tauri-apps/plugin-fs` — nunca un archivo visible para el usuario), con
  el mismo esquema que un archivo real (`documentPayload.ts`, compartido
  con `persistence.ts` para no duplicar el parseo/migración).
- **El autoguardado (cada 15s) ahora cubre los dos casos**: documento con
  `filePath` → se reguarda en su propio archivo (ya existía); documento sin
  `filePath` → se escribe/actualiza su borrador de recuperación (nuevo).
- **Se relee al arrancar** (`recoverUnsavedDocuments`, llamado una vez en
  `AppShell.svelte`): cualquier borrador encontrado se reabre como un
  documento real, todavía sin `filePath` ni guardar — el usuario sigue
  teniendo que elegir dónde guardarlo. Un borrador corrupto/ilegible se
  descarta silenciosamente, no bloquea el arranque.
- **Limpieza real, no solo creación**: el borrador se borra cuando el
  documento se guarda de verdad por primera vez (`saveDocumentAs` llama a
  `clearRecoveryDraft`) o cuando el usuario lo cierra explícitamente sin
  guardar (`doc.close` en `appCommands.ts`) — un documento recuperado y
  luego cerrado a propósito no vuelve a aparecer en el siguiente arranque.
- **Permisos nuevos y acotados**: `fs:allow-mkdir`/`allow-read-dir`/
  `allow-remove` + `$APPLOCALDATA/**` agregados a `fs:scope` — verificados
  contra la documentación real de `tauri-apps/plugins-workspace` (Context7)
  antes de usarlos, no inventados.
- **2 pruebas nuevas** (`crash-recovery.spec.ts`): el arranque no lanza
  errores de página fuera de Tauri, y varios ciclos de autoguardado sobre
  un documento nunca guardado no rompen nada (reloj simulado de
  Playwright).
- **Un bug real crítico, preexistente desde M04 (continuación), encontrado
  por estas pruebas al revisar errores de página reales** (`page.on(
  "pageerror")`) — algo que ninguna prueba anterior en esta sesión había
  comprobado: crear **cualquier** documento nuevo lanzaba
  `effect_update_depth_exceeded` de Svelte (un bucle de efectos reactivos
  que bloqueaba brevemente la página) desde que `EditorInstance.svelte` se
  introdujo, muchos commits atrás — nunca detectado porque ninguna prueba
  escuchaba errores de página no capturados. Aislado por bisección real
  (recompilando commits anteriores uno por uno) hasta `activeEditorState
  .setEditor`: subía `version` incondicionalmente en cada llamada, incluso
  cuando el editor no había cambiado de verdad, lo que retroalimentaba un
  `$effect` de `EditorInstance` que se reevaluaba a sí mismo sin parar.
  Corregido haciendo `setEditor` idempotente (no hace nada si el editor es
  el mismo). Verificado que el síntoma desaparece creando documentos,
  escribiendo, cambiando de pestaña y usando comandos de formato, sin
  errores de página en ningún caso — las 65 pruebas de Playwright siguen
  limpias tras el fix.
- **Verificación nativa real del ciclo completo**: build de release; se
  escribió contenido en un documento nunca guardado, se esperó el
  autoguardado real (17s), se confirmó el borrador real en disco; se
  **mató el proceso** (no un cierre limpio) para simular un cierre
  inesperado de verdad; al relanzar, el documento reapareció con su
  contenido exacto, todavía marcado "Cambios sin guardar" (correcto: sigue
  sin archivo real). Se verificó también que cerrarlo a mano borra el
  borrador (no reaparece en un relanzamiento posterior), y que guardarlo
  de verdad también borra el borrador obsoleto.

### Pendiente / fuera de alcance de M06 (esta porción)

- Sin indicador visual dedicado de "autoguardando…" — se apoya en el
  indicador de "sucio"/"sin cambios" ya existente, que ya es información
  real, no decorativa.
- ~~Sin opción de "limpiar recientes" en la UI~~ — **resuelto**, ver
  sección "M06 — continuación: quitar/limpiar recientes" abajo.
- Sin UI que distinga visualmente "documento recuperado de un cierre
  inesperado" de un documento nuevo cualquiera — ambos se ven igual (un
  documento sin `filePath`, marcado sucio).
- `isPersistenceAvailable()`/los diálogos nativos no son automatizables por
  Playwright contra `vite preview` — ver limitación documentada en
  `docs/FILE_FORMAT.md`.

### M07 — autoría matemática, primera porción real (esta sesión)

Primer paso del motor de autoría matemática: ecuaciones en línea con
entrada visual real (no texto simulando LaTeX) — ver ADR-0004 y
`app/src/lib/shell/MathInlineExtension.ts`.

- **MathLive real** (`mathlive@0.111.4`): web component `<math-field>`
  envuelto en un `NodeView` de Tiptap (nodo `mathInline`, inline/atom),
  verificado vía Context7 antes de integrarlo (API real: `.value`,
  evento `input`), no inventado.
- **Comando real** `insert.equation` ("Ecuación", grupo "Insertar" del
  ribbon), habilitado solo con un editor activo.
- **Persistencia sin cambio de esquema**: el LaTeX se guarda como
  `data-latex` en el HTML serializado (`doc.content`) — sigue dentro del
  mismo `schemaVersion: 1` de M05, ninguna migración nueva necesaria.
- **Offline de verdad**: MathLive carga sus fuentes matemáticas (KaTeX)
  desde una CDN por defecto si no se configura lo contrario — se
  vendorizaron las fuentes reales en `app/static/mathlive-fonts/` y se
  configuró `fontsDirectory` para servirlas localmente. Verificado con la
  pestaña de red del navegador **y** contra el binario nativo empaquetado
  (peticiones reales a `tauri.localhost/mathlive-fonts/...`, cero
  peticiones externas) que insertar una ecuación no llama a ninguna CDN —
  cumple el principio local-first de `CLAUDE.md`.
- **4 pruebas nuevas** (`math-equation.spec.ts`) + 1 de accesibilidad
  dedicada (axe no escanea un web component de terceros si no hay uno
  insertado en el documento analizado).
- **Un bug real de overflow del ribbon, no de la app en sí**: agregar el
  nuevo grupo "Insertar" volvió a tensionar el ancho disponible a 1280×720
  (mismo patrón que M05), haciendo que "Párrafo" colapsara también. Esta
  vez, en vez de perseguir prioridades que se seguirán rompiendo con cada
  comando nuevo (M08, M09... van a agregar más), se hizo la prueba
  (`editor.spec.ts`) resiliente al overflow real del ribbon (abre el menú
  colapsado si el botón no está visible directamente) — el propio sistema
  de overflow de M02B ya garantiza que ningún comando se pierde, solo
  cambia de ubicación; depender de que quepa todo siempre a un ancho fijo
  no escala.
- **Verificación nativa real del round-trip completo**: build de release;
  se escribió la fórmula cuadrática real (`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`)
  en un campo de ecuación real, se guardó, se confirmó el LaTeX exacto en
  el JSON del archivo, se cerró, y se reabrió — el campo de ecuación
  restauró el LaTeX exacto y lo renderizó correctamente (verificado
  visualmente).
- **Nota sobre el proceso de verificación**: un primer intento de
  verificación nativa pareció mostrar el LaTeX vacío tras guardar — tras
  investigar (bisección manual del flujo de sincronización, instrumentación
  temporal con `console.log`), se confirmó que el bug estaba en el
  **script de verificación**, no en la app: usaba
  `document.querySelector('math-field')` sin escopear al documento activo,
  y como todos los documentos abiertos permanecen montados a la vez (M04),
  agarraba un campo de un documento distinto/inactivo. Corregido
  escopeando el selector al `.editor-slot.active`; el round-trip real
  descrito arriba (con el selector corregido) sí pasa limpio.

### M07 — continuación: ecuaciones en bloque (esta sesión)

Segunda porción de M07: ecuaciones "display" (en bloque, centradas, con
tipografía más grande) además de las inline — ver
`app/src/lib/shell/MathBlockExtension.ts`.

- **Refactor compartido**: la lógica de sincronización LaTeX↔nodo (idéntica
  entre inline y bloque) se extrajo a `mathNodeView.ts` —
  `createMathNodeView(cssClass, ariaLabel)` — en vez de duplicarla; ambas
  extensiones (`MathInlineExtension`, `MathBlockExtension`) la reutilizan.
- **Nodo `mathBlock` real** (grupo "block", no inline, atom), con su
  propio comando (`insert.equationBlock`, "Ecuación en bloque") en el
  mismo grupo "Insertar" del ribbon.
- **Hallazgo real sobre `NodeView` de ProseMirror**: el `dom` que devuelve
  `addNodeView()` reemplaza por completo lo que `renderHTML`
  generaría — mientras se edita, el DOM real es directamente el
  `<math-field>` en la posición del nodo (sin el `<div data-math-block>`
  que sí aparece en el HTML serializado/guardado). Esto rompió un primer
  intento de selector CSS para centrar la ecuación de bloque (apuntaba al
  div inexistente en el DOM en vivo) — corregido centrando el propio
  `<math-field>` con `margin: auto` sobre un ancho intrínseco.
- **3 pruebas nuevas** (`math-equation.spec.ts`) + 2 de accesibilidad
  dedicadas (una por tema, igual que la inline).
- **Verificación nativa real combinada**: un documento con AMBAS
  ecuaciones (inline `\gamma` y en bloque `E=mc^2`) guardado, confirmado
  en el JSON del archivo (`data-latex="\gamma"` y
  `data-latex="E=mc^2"` en sus respectivos nodos), cerrado, y reabierto —
  ambas restauraron su LaTeX exacto y se renderizaron correctamente
  (verificado visualmente: la de bloque centrada y más grande que la
  inline).
- 76/76 Playwright, `cargo fmt/clippy/test`, ESLint y Prettier limpios.

### M07 — continuación: AST matemático (esta sesión, ADR-0012)

Traductor real `parse_latex` (`crates/engineering-core/src/math_latex.rs`)
del LaTeX que guarda una ecuación de MathLive al mismo árbol `Expr` que ya
evalúa `expression.rs` (M08) — sin un segundo AST matemático paralelo, ver
ADR-0012 para la gramática completa y el porqué.

- Gramática acotada por evidencia real (navegador de desarrollo, nunca
  inventada): multiplicación implícita entre letras sueltas (`mc^2`),
  `\frac`/`\sqrt`/`\sqrt[n]{}`, funciones con `\left`/`\right`
  (`\sin`, `\cos`, `\tan`, `\ln`, `\exp`, `\log`/`\log_{10}`), subíndices
  de un carácter sin llaves vs. multi-carácter con llaves, letras griegas
  traducidas a su carácter Unicode (no al nombre ASCII del comando, para
  poder enlazar en el futuro con una variable escrita a mano en un bloque
  de cálculo), y una ecuación con un solo `=` de nivel superior.
- Tipo de error propio (`LatexError`, no se extendió el `EvalError`
  compartido) para no ensuciar los `match` exhaustivos de
  `sheet.rs`/`plot.rs` con casos que nunca pueden venir de LaTeX.
- Expuesto vía el comando de Tauri `parse_math_latex`
  (`app/src-tauri/src/lib.rs`), mismo patrón que
  `evaluate_sheet`/`evaluate_plots` (DTO en camelCase, `error:
  Option<String>` ya localizado). **Sin integración visual todavía**:
  nada en el frontend lo llama — ver ADR-0012 "Por qué" (validar contra
  un parser que a propósito no entiende `\pm` marcaría como error una
  ecuación válida).
- Revisión de diseño (builder check) antes de escribir código: encontró y
  resolvió 7 huecos reales del primer borrador del ADR (arquitectura del
  error, convención de nombre griego, un comando de Tauri de referencia
  que ya no existía, el contrato de `variables()` de una ecuación, entre
  otros) — ver ADR-0012 "Decisiones de diseño resueltas".
- 29 pruebas nuevas en `math_latex.rs` (gramática completa + los 5 casos
  de riesgo: entrada vacía, llaves/paréntesis sin cerrar, anidamiento
  profundo sin desbordar la pila, espacios entre tokens, comandos
  desconocidos). Suite completa de Rust: 126/126, `cargo fmt --check` y
  `cargo clippy --all-targets -- -D warnings` limpios.
- **Revisión final de toda la rama** (subagente en modelo más capaz,
  commits `53cc545`…`966677f`): encontró un bug real **Critical** — el
  índice de `\sqrt[...]` perdía su profundidad real al envolverse
  (reportaba 1 sin importar cuán profundo fuera), dejando que
  `MAX_TREE_DEPTH` nunca se disparara entre varios niveles de
  `\sqrt[...]` anidado; reproducido por el revisor como un abort real
  del proceso en release con ~80 KB de LaTeX. Corregido (se conserva la
  profundidad real del índice), con una prueba nueva que reproduce el
  caso de forma segura. También corregidos: espacios sin saltar dentro
  de un subíndice/base de `\log` con llaves, `\log_10` sin llaves
  inconsistente con la regla de un-solo-token, y dos mensajes de error
  falsos (`UnexpectedEndOfInput`/`UnknownCommand` cuando en realidad
  quedaba texto o el comando sí era conocido). Se agregó además la
  prueba real que faltaba del comando de Tauri (antes se afirmaba
  "probado de punta a punta" sin tenerla). 5 pruebas nuevas de Rust + 3
  del comando de Tauri; 131/131 + 3/3. Un hallazgo (un número partido
  por un espacio, p. ej. "2 3", sigue multiplicando implícito en vez de
  unirse) quedó deliberadamente sin corregir — MathLive no puede
  producir esa entrada hoy; documentado en el ledger de la revisión.

### Pendiente / fuera de alcance de M07 (AST matemático)

- `\pm`/`\mp`, ecuaciones con más de un `=`, unidades dentro de una
  ecuación LaTeX, y bases de logaritmo distintas de 10 — `LatexError::
  Unsupported` explícito, nunca un árbol adivinado (ver ADR-0012).
- Toda integración visual (resaltar variables, validar la ecuación en la
  UI, enlazar una ecuación al grafo reactivo de M09) — el comando existe
  y está probado, pero deliberadamente nada lo llama todavía.

### Pendiente / fuera de alcance de M07 (porción de ecuaciones visuales)

- El AST matemático ya es real (ADR-0012, sección propia arriba); la
  entrada LaTeX por teclado físico sigue siendo solo la que MathLive trae
  de fábrica (su propio parser y atajos), sin un teclado dedicado del
  producto.
- La diferencia inline/bloque es puramente visual/de layout (tamaño de
  fuente + centrado) — no se usa el estilo TeX real `\displaystyle` vs
  `\inlinestyle` de MathLive (que afecta el tamaño de fracciones, límites,
  etc., no solo el tamaño general). Sin numeración de ecuaciones.
- Sin el modelo de bloques científicos de `docs/DOCUMENT_MODEL.md` (una
  ecuación con identidad estable, referenciable, evaluable) — eso es M08.
- No se midió el impacto real del bundle de MathLive en arranque/memoria
  (Vite ya advierte de chunks >500KB) — pendiente contra
  `docs/PERFORMANCE_BUDGET.md`.

## Completado y verificado con evidencia real (no solo "compila")

- Repositorio git inicializado localmente (sin remoto todavía).
- Documentación completa de M00 en `docs/` (visión, roadmap, arquitectura,
  sistema de diseño, modelo de documento, validación científica, presupuesto
  de rendimiento, formato de archivo, testing, seguridad) + `CLAUDE.md`,
  `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`.
- ADR-0001 (stack técnico) y ADR-0002 (baseline de formato de archivo) en
  `docs/adr/`.
- 9 skills de dominio del proyecto en `.claude/skills/`, más skills genéricas
  (`frontend-design`, `webapp-testing`, Superpowers). MCP de Playwright en
  `.mcp.json`. Conector Context7 conectado.
- Toolchain de Rust instalado vía winget y verificado: `rustc 1.100.0`,
  `cargo 1.100.0`, target `x86_64-pc-windows-msvc`, `rust-analyzer` incluido.
  WebView2 Runtime (157.0.4341.46) y Visual Studio Build Tools 2022/2026 ya
  presentes en la máquina. Node.js v24.16.0 / npm 11.13.0 verificados.
- **Workspace de Cargo** (`Cargo.toml` raíz) con dos miembros:
  `crates/engineering-core` (primer crate del core, con `FILE_SCHEMA_VERSION`
  y `BlockId` como placeholders de M01) y `app/src-tauri`.
- **Frontend** `app/` (SvelteKit + TypeScript + Vite, template oficial de
  Tauri): `npm run build` real (genera `app/build/` vía
  `@sveltejs/adapter-static`) y `npm run check` (svelte-check) pasan con
  **0 errores, 0 warnings**.
- **Integración Tauri real, no solo estructural**: `app/src-tauri` depende
  por path de `engineering-core` y expone el comando `file_schema_version`,
  que la UI (`app/src/routes/+page.svelte`) invoca de verdad vía
  `@tauri-apps/api/core`. Se verificó con `npm run tauri dev`, lanzado en una
  terminal visible: Vite sirvió la página, el binario nativo
  `target/debug/app.exe` se ejecutó sin crashear, y el log confirma que el
  webview cargó `@tauri-apps/api/core` (la llamada IPC ocurrió). El watcher
  de archivos de Tauri recompiló y relanzó la app automáticamente al editar
  `Cargo.toml` (0.70s).
  - Actualización M02B: sí se confirmó visualmente el contenido pintado en
    la ventana nativa real (capturas vía GDI, ver sección M02B arriba) — la
    limitación original quedó resuelta, no hacía falta una herramienta
    dedicada de Claude Code, bastó PowerShell + .NET (`user32.dll`
    P/Invoke) más Playwright conectado por CDP a WebView2.
- `cargo fmt --all -- --check`, `cargo clippy --workspace -- -D warnings` y
  `cargo test --workspace` (2 tests en `engineering-core`) pasan limpios para
  todo el workspace, incluyendo `app/src-tauri`.
- `.gitignore` raíz y `.github/workflows/ci.yml` (Rust: fmt/clippy/test;
  frontend: check/build) escritos — el workflow no se ha ejecutado porque no
  hay remoto en GitHub todavía.

## M02 — lo que se implementó y se verificó con evidencia real

- **Tokens de diseño** (`app/src/lib/styles/tokens.css`): superficies,
  bordes, texto, estados, acento (incl. `--accent-solid-bg` separado para
  contraste correcto en botones sólidos), warning/error, tipografía,
  espaciado, alturas de control, iconos, radios, capas. Tema claro/oscuro
  vía `data-theme`, persistido en `localStorage`, sin flash (script inline
  en `app.html`). `--surface-document-page` fijo en ambos temas.
- **23 primitivas de UI** en `app/src/lib/ui/` (lista completa en
  `docs/DESIGN_SYSTEM.md`), con interacción real por teclado y semántica
  ARIA, usando `@lucide/svelte` para iconos (nunca emoji).
- **Sistema de ribbon** en `app/src/lib/ribbon/` (8 componentes), con
  navegación por teclado entre tabs, `disabledReason` en comandos
  deshabilitados, y un tab contextual de ejemplo.
- **Galería interna** en `/gallery`, no es la UI por defecto de la app
  (`/` sigue siendo el placeholder de M01).
- **ESLint + Prettier** configurados y limpios (`npm run lint`,
  `npm run format:check`) — 0 problemas.
- **Playwright** (`@playwright/test`) contra `vite preview` (frontend en
  navegador, no la ventana nativa de Tauri — ver limitación abajo): 13
  pruebas funcionales/de interacción/visuales (capturas en 1280×720,
  1366×768, 1920×1080, claro y oscuro) + 2 pruebas de accesibilidad
  automatizada con `@axe-core/playwright` (WCAG 2 A/AA). **Las 15 pasan, 0
  violaciones.**
- **Dos defectos reales encontrados y corregidos** gracias a estas pruebas
  (no hipotéticos): (1) axe detectó contraste insuficiente (2.72:1, se
  requiere 4.5:1) en el botón primario en tema oscuro — se separó el token
  `--accent-solid-bg` de `--accent-default` con un azul más oscuro
  (contraste ≈4.7:1); (2) axe detectó un `<button>` como hijo directo de un
  `role="tablist"` (estructura ARIA inválida) en `CollapsibleRibbon` — se
  movió el botón de contraer/expandir fuera del tablist.
- **Línea base de performance** (bundle frontend ~51KB gzip ✅; binario
  release 4.2MB vs. 13MB en debug ✅). Las cifras de arranque/memoria de
  esta medición original **quedaron invalidadas** — ver "M02B" arriba: el
  build usado no cargaba el frontend real. Cifras corregidas en
  `docs/PERFORMANCE_BUDGET.md`.
- `cargo fmt/clippy/test` siguen limpios tras todos estos cambios.

## Pendiente / fuera de alcance (tras M02B)

Ninguno de estos es un defecto crítico de interacción, accesibilidad o
visual — son deferrals documentados a propósito:

- `ComboBox`/`CommandPalette` siguen sin compartir la infraestructura de
  menú unificada (decisión deliberada, ver `docs/DESIGN_SYSTEM.md`).
- El registro de comandos solo tiene 5 comandos de shell; comandos de
  dominio científico/documento llegan junto con las features que los
  necesiten (M04 en adelante).
- ~~Redimensionado de la ventana nativa~~ — **probado** esta sesión (M04
  continuación): `SetWindowPos` a 1280×860 sobre la ventana real de
  release, con el overflow del ribbon reaccionando correctamente al
  ancho nuevo (de colapsado en 800×600 a mostrar todos los grupos). Sigue
  sin probarse sistemáticamente en más tamaños nativos (se verificó ese
  responsivo en navegador a 1024×600/1280×720/1366×768/1920×1080).
- Medición de memoria hecha en la máquina de desarrollo, no en la "máquina
  base" de gama baja (4GB/dual-core) de `docs/PERFORMANCE_BUDGET.md`.
- El presupuesto de &lt;200MB en reposo quedó revisado (no cumplido, con el
  porqué documentado) en vez de perseguido a cualquier costo — ver
  `docs/PERFORMANCE_BUDGET.md`.
- No se creó remoto en GitHub todavía, así que `.github/workflows/ci.yml`
  no se ha ejecutado de verdad (requiere autorización explícita del usuario).
- Las capturas nativas (`docs/evidence-native-window-*.png`) y las de
  Playwright son evidencia puntual de esta sesión, no un mecanismo de
  regresión automática sobre la ventana nativa — para eso seguiría
  haciendo falta `tauri-driver`/WebDriver o repetir el proceso manual.

## Bloqueos conocidos

- Ninguno bloqueante. `rustup`/`cargo` se instalaron en esta sesión vía
  `winget`; el PATH de usuario ya los incluye, pero esta sesión de shell
  sigue usando `export PATH="$HOME/.cargo/bin:$PATH"` explícito en cada
  comando porque no se modificó `~/.bashrc` (bloqueado por la política de la
  sesión al intentarlo). Una terminal nueva del usuario debería heredar el
  PATH actualizado sin necesidad de ese export.

## Decisiones pendientes de validar con evidencia

- ~~Librería de edición de documento: ProseMirror vs. Tiptap~~ — **resuelto**,
  ver ADR-0003 (Tiptap v3 + StarterKit).
- ~~Librería de entrada matemática visual: viabilidad real de MathLive en
  este stack~~ — **resuelto** esta sesión, ver ADR-0004 (MathLive real,
  integrado vía NodeView de Tiptap, verificado contra el binario nativo).
- ~~Pool de editores vivos por documento~~ — **resuelto** esta sesión:
  cada documento mantiene su propio `Editor` vivo mientras está abierto
  (ver `docs/DOCUMENT_MODEL.md`). Pendiente real: medir el costo de
  memoria de N editores vivos simultáneos contra
  `docs/PERFORMANCE_BUDGET.md` cuando haya muchos documentos abiertos a la
  vez.
- ~~Evaluador de expresiones: crate externo vs. parser propio~~ —
  **resuelto** esta sesión, ver ADR-0005 (parser recursivo-descendente
  propio, sin dependencias externas, pensado para extenderse con
  variables/unidades en vez de reemplazarse).

### M04 — continuación: tablas reales (esta sesión)

Tercera porción de M04: tablas enriquecidas reales (`@tiptap/extension-table`,
vía su bundle `TableKit`) — no `StarterKit`, que no las incluye por defecto.

- **Comando real** `insert.table` ("Tabla", grupo "Insertar" del ribbon):
  inserta una tabla real de 3×3 con fila de encabezado.
- **Edición real**: escribir en celdas, navegar con Tab/Shift+Tab entre
  ellas, redimensionar columnas (`resizable: true`) — todo provisto por
  `prosemirror-tables` (la base real de la extensión), no simulado.
- **CSS propio necesario**: la extensión solo aporta modelo/comportamiento,
  sin estilos — se agregaron bordes, sombreado del encabezado, y estilos
  para la celda seleccionada (`.selectedCell`) y el handle de
  redimensionado (`.column-resize-handle`), verificando esos nombres de
  clase reales en el código fuente de `prosemirror-tables` antes de
  usarlos (no inventados).
- **3 pruebas nuevas** (`table.spec.ts`) + 1 de accesibilidad dedicada
  (semántica `th`/`td` real de una tabla).
- **Verificación nativa real**: build de release; se creó una tabla real,
  se llenó con datos reales ("masa", "2.5", "kg") navegando con Tab, se
  guardó, se confirmó el HTML de la tabla completo en el JSON del archivo,
  se cerró, y se reabrió — la tabla y sus datos se restauraron
  correctamente (verificado visualmente).
- 81/81 Playwright, `cargo fmt/clippy/test`, ESLint y Prettier limpios.

### Pendiente / fuera de alcance de M04 (esta porción)

- El modelo de bloques científicos (variables, ecuaciones, diagramas como
  objetos tipados con identidad estable — ver `docs/DOCUMENT_MODEL.md`)
  todavía no existe; esta porción de M04 cubrió solo edición de texto
  enriquecido real (encabezados, listas, tablas). Esos bloques se
  construyen como nodos/extensiones de Tiptap a partir de M08 en adelante.
- Las tablas son enriquecidas de texto (como en un procesador de texto),
  no las "tablas profesionales" con datasets científicos/fórmulas/
  referencias de M10 — esas vienen después, construidas sobre esta base.
- ~~Sin fusionar/dividir celdas expuesto en el ribbon~~ — **resuelto**,
  ver sección "M04 — continuación: combinar/dividir celdas" abajo.
- Imágenes, citas con estilo avanzado y otros nodos de `StarterKit` no
  incluidos quedan fuera de esta porción.

### M08 — motor de expresiones científicas, primera porción real (esta sesión)

Primer paso real del motor de expresiones científicas: un evaluador
aritmético real en el core de Rust, expuesto a la UI como un bloque de
cálculo — ver ADR-0005 y `crates/engineering-core/src/expression.rs`.

- **Evaluador real en Rust** (`engineering_core::expression::evaluate`):
  parser recursivo-descendente propio (no un crate externo de evaluación
  de strings, ver ADR-0005) para `+ - * /`, paréntesis anidados y menos
  unario sobre números decimales. **14 pruebas** cubren precedencia,
  paréntesis, signos, espacios, y diagnósticos de error reales (expresión
  vacía, carácter inesperado, expresión incompleta, paréntesis sin cerrar,
  texto sobrante, división por cero) con mensajes en español pensados para
  mostrarse al usuario, no solo para debug.
- **Comando real de Tauri** `evaluate_expression` — la UI invoca el core de
  Rust de verdad, nunca reimplementa la evaluación en TypeScript (
  `CLAUDE.md`).
- **Bloque de cálculo real** (`insert.calculation`, "Cálculo", grupo
  "Insertar" del ribbon): un `<input>` de expresión + el resultado
  evaluado en vivo (debounce de 300ms), dentro de un nodo `calculation` de
  Tiptap (atom, bloque). Sin variables ni unidades: cada bloque es
  independiente, no referencia a otros (eso es M09, documentos reactivos).
- **Deshabilitado con motivo fuera de la app de escritorio** (mismo patrón
  que `persistence.ts`): sin un comando IPC real al que llamar, el
  resultado muestra "Evaluación solo disponible en la aplicación de
  escritorio" en vez de simular la evaluación en JS o fallar en silencio.
- **7 pruebas nuevas** (`calculation.spec.ts`) + 1 de accesibilidad
  dedicada.
- **Bug real crítico encontrado y corregido, con alcance más amplio de lo
  esperado**: insertar un nodo de bloque atómico (`atom`+`selectable`,
  grupo "block") vía `commands.insertContent(...)` deja la selección de
  ProseMirror como un `NodeSelection` sobre el nodo recién insertado — a
  diferencia de un nodo *inline*, donde ProseMirror sí coloca el cursor
  como texto justo después. Con esa `NodeSelection` activa, insertar un
  segundo nodo justo después (sin interactuar con el primero) **reemplaza**
  el primero en vez de agregarse. Reproducido primero con dos bloques de
  cálculo seguidos; al investigar si era exclusivo de esta porción, se
  confirmó que **ya afectaba a `MathBlockExtension` desde M07** (dos
  ecuaciones en bloque seguidas también se reemplazaban) — nunca detectado
  porque ninguna prueba insertaba dos nodos de bloque consecutivos sin
  interactuar con el primero (la verificación nativa de M07 insertaba
  primero una ecuación *inline*, que no sufre el bug, y luego una de
  bloque). Corregido con una función compartida
  (`insertBlockAtom.ts`) que inserta el nodo y mueve la selección
  explícitamente a justo después vía `tr.insert` +
  `tr.setSelection(TextSelection.near(...))`, usada ahora por
  `MathBlockExtension` y `CalculationExtension`. Dos pruebas de regresión
  nuevas (una por extensión) cubren el caso "insertar dos seguidos sin
  tocar nada en el medio".
- **Verificación nativa real del round-trip completo**: build de release;
  se insertaron dos cálculos reales seguidos sin interactuar con el primero
  (confirmando que el fix realmente agrega, no reemplaza), con las
  expresiones `(10 - 2 * 3) / 2` (resultado real `2`) y `1 / 0`
  (diagnóstico real "División por cero") evaluadas en vivo vía el comando
  IPC real; se guardó el archivo, se confirmó el HTML exacto de ambos
  bloques en el JSON, se cerró el documento, y se reabrió desde
  "Recientes" — ambas expresiones y sus resultados (recalculados en vivo
  contra el core de Rust, no cacheados) se restauraron exactamente.
- **Nota sobre el proceso de verificación, no de la app**: automatizar el
  diálogo nativo "Guardar como" con `SendKeys` resultó frágil en esta
  sesión (reveló un path largo con guiones se corrompía al escribirse
  carácter por carácter, y el foco volvía a la lista de archivos — no al
  campo de nombre — después de cerrar un diálogo de error previo). Se
  resolvió confirmando visualmente el estado real del diálogo con capturas
  GDI reales en cada paso, usando el truco de Win32 de pulsar Alt antes de
  `SetForegroundWindow` (la ventana no estaba realmente en primer plano
  pese a que la llamada no fallaba), enfocando el campo explícitamente con
  el acelerador `Alt+N`, y pegando el nombre vía portapapeles (`Ctrl+V`) en
  vez de tipearlo carácter por carácter. Ninguno de estos es un hallazgo
  sobre la aplicación en sí.
- 90/90 Playwright, `cargo fmt/clippy/test` (14 nuevas en
  `engineering-core`), ESLint y Prettier limpios.

### Pendiente / fuera de alcance de M08 (esta porción)

- Sin variables (`x = 5`, luego usar `x` en otra expresión) ni resolución
  de identificadores — cada bloque de cálculo es una expresión aislada.
- Sin unidades ni análisis dimensional.
- Sin exponente (`^`) ni funciones (`sin`, `sqrt`, `log`, ...).
- Sin grafo de dependencias entre bloques ni recómputo reactivo — eso es
  M09.
- Sin UI dedicada para el mensaje de error más allá del propio texto del
  diagnóstico (sin ícono de advertencia, por ejemplo).

### M04 — continuación: combinar/dividir celdas (esta sesión)

Cuarta porción de M04: expone en el ribbon los comandos de fusión/división
de celdas que `prosemirror-tables` ya traía desde la porción anterior de
tablas, sin UI todavía.

- **Comandos reales** `table.mergeCells` ("Combinar celdas") y
  `table.splitCell` ("Dividir celda"), nuevo grupo "Celdas" en el ribbon
  (distinto de "Insertar" — nombrarlo "Tabla" habría colisionado con el
  comando `insert.table`, ya existente con esa misma etiqueta, haciendo
  que `getByRole("button", { name: "Tabla" })` fuera ambiguo; ver el bug
  de pruebas más abajo). `isEnabled` real vía
  `editor.can().mergeCells()`/`splitCell()` — solo habilitado con una
  selección real de celdas (`CellSelection` de `prosemirror-tables`).
- **4 pruebas nuevas** (`table-merge.spec.ts`): seleccionar dos celdas
  arrastrando el mouse real (`page.mouse.move/down/up`, no una API de
  selección simulada) y combinarlas, dividir una celda combinada,
  deshabilitado sin selección de celdas, deshabilitado sin documento. + 1
  de accesibilidad dedicada (semántica de tabla con `colspan` real).
- **Refactor de pruebas**: el helper "clic resiliente a overflow del
  ribbon" (abre el grupo colapsado si el botón no está visible
  directamente) estaba duplicado con variaciones sutiles en
  `editor.spec.ts`, `math-equation.spec.ts`, `table.spec.ts` y
  `calculation.spec.ts` — extraído a `tests/e2e/ribbonTestUtils.ts`
  (`clickRibbonCommand`/`ribbonCommandLocator`), usado ahora por los
  cinco archivos.
- **Bug real en las PRUEBAS, no en la app, encontrado al agregar el nuevo
  grupo de ribbon**: nombrar el nuevo grupo "Tabla" (mismo texto que el
  comando `insert.table`) hacía que `getByRole("button", { name: "Tabla",
  exact: true })` resolviera ambiguamente entre el botón real "Tabla" y el
  disparador del grupo colapsado "Tabla" — el clic de prueba abría el
  grupo equivocado y nunca insertaba una tabla. Renombrado el grupo a
  "Celdas". Además, agregar el grupo nuevo volvió a tensionar el ancho del
  ribbon a 1600×900 (mismo patrón recurrente desde M05/M07/M08),
  rompiendo pruebas preexistentes de `table.spec.ts`, `math-equation.spec.ts`
  y `calculation.spec.ts` que todavía usaban clics directos sin el helper
  resiliente — corregido migrándolas al helper compartido.
- **Verificación nativa real del round-trip completo**: build de release;
  se seleccionaron dos celdas reales arrastrando el mouse en la ventana
  nativa, se combinaron, se escribió contenido real ("masa+volumen") en la
  celda combinada, se guardó, se confirmó `colspan="2"` y el contenido
  exacto en el JSON del archivo, se cerró, y se reabrió — la celda
  combinada y su contenido se restauraron correctamente; dividirla de
  nuevo sobre el documento reabierto devolvió las 6 celdas originales sin
  `colspan`.
- 96/96 Playwright, `cargo fmt/clippy/test`, ESLint y Prettier limpios.

### M06 — continuación: quitar/limpiar recientes (esta sesión)

Cierra el pendiente documentado de M06: la UI de "Recientes" ahora deja
quitar una entrada individual o limpiar la lista completa a mano, en vez
de depender solo de la limpieza automática al detectar un archivo
borrado — ver `NavigationPane.svelte` y `recentFiles.ts`.

- **`clearRecentFiles()` nueva** en `recentFiles.ts` (borra la clave de
  `localStorage` directamente) junto a la ya existente `removeRecentFile`,
  ahora expuesta en la UI.
- **Botón "Limpiar"** (ícono `trash-2`) junto al encabezado "Recientes", y
  un botón "×" por entrada — ambos usando el `IconButton` compartido del
  sistema de diseño, nunca deshabilitados fuera de Tauri (a diferencia de
  abrir un archivo, quitarlo de la lista es pura edición de
  `localStorage`, no necesita el filesystem real).
- **2 pruebas nuevas** (`recent-files.spec.ts`): quitar una entrada
  individual sin afectar las demás, limpiar toda la lista oculta la
  sección por completo. La prueba de accesibilidad existente para el
  panel con "Recientes" visible sigue pasando con los botones nuevos.
- **Verificación nativa real**: build de release; se sembraron dos
  recientes reales vía `localStorage` en el WebView2 empaquetado, se quitó
  uno (el otro permaneció intacto), y se limpió la lista completa (la
  sección desapareció) — idéntico al comportamiento verificado en
  navegador, ya que esta porción es lógica de `localStorage` pura, sin
  diferencia entre entornos (a diferencia de abrir/guardar, que sí son
  exclusivos de Tauri).
- 98/98 Playwright, `cargo fmt/clippy/test`, ESLint y Prettier limpios.

## M02B — continuación: corrección de densidad del ribbon (esta sesión)

Auditoría visual real de la app levantada en el navegador y en el binario
nativo (no solo lectura de código) contra la skill `professional-desktop-ui`
encontró una violación concreta: a cualquier ancho de ventana normal de
escritorio (1024–1600px), 4 de los 7 grupos del ribbon "Inicio" colapsaban
permanentemente a un menú desplegable plano, porque los botones "pequeños"
mostraban icono + texto completo en fila (p. ej. "Cerrar documento" ocupaba
~140px) en vez de solo el icono — la convención real de Word/Excel para
comandos de un solo paso con icono reconocible. El resultado se veía como
una barra de menú plana con un par de botones grandes sueltos, no como un
ribbon.

- **`RibbonButton.svelte` / `RibbonToggle.svelte`**: el tamaño "small" ahora
  renderiza solo el icono en un cuadro fijo (`--control-height-md`, 28px),
  sin el `<span>` de texto — el nombre accesible completo sigue intacto vía
  `aria-label`/`title` (sin cambios ahí), así que ningún test que ubica
  botones por `getByRole("button", {name})` necesitó tocarse por esto. El
  tamaño "large" (los 1-2 comandos más importantes por grupo, p. ej. "Nuevo
  documento") no cambió: sigue icono arriba + texto abajo.
- Efecto medido: con esto, los 7 grupos del Home caben en modo completo
  (con su etiqueta visible debajo, como pide la skill) desde ~1024px de
  ancho de ribbon, sin colapsar ninguno — antes hacía falta más de 1600px
  para que solo 3 de 7 se mantuvieran completos.
- **`tauri.conf.json`**: la ventana por defecto era 800×600 (`app.windows[0]`)
  — ese tamaño por sí solo fuerza el colapso incluso con el fix anterior.
  Subido a 1280×800 con `minWidth`/`minHeight` de 960×600 (ningún editor de
  escritorio profesional arranca a 800×600; Word/Excel/Fusion arrancan
  mucho más anchos o maximizados).
- **Efecto secundario en pruebas, encontrado y corregido**:
  - `tests/e2e/ribbon-overflow.spec.ts` fuerza overflow angostando un
    ribbon de demostración en `/gallery`; con botones más angostos, los
    anchos objetivo viejos (380px/320px mínimo del handle) ya no alcanzaban
    a forzar el colapso que las pruebas esperaban. Se bajó el `min` del
    `ResizeHandle` de la demo (160 en vez de 320, ver comentario en
    `src/routes/gallery/+page.svelte`) y el ancho objetivo de arrastre a
    280px (antes 380px) — verificado empíricamente con un script temporal
    que imprimía el modo real de cada grupo a distintos anchos, no a ojo.
  - **Bug real encontrado en `ribbonTestUtils.ts`** (no solo un ajuste de
    número): `clickRibbonCommand`/`ribbonCommandLocator` usaban
    `locator.isVisible({timeout})` como sondeo booleano — ese método es
    una *foto instantánea*, no reintenta (a diferencia de
    `expect(...).toBeVisible()`). Justo después de `page.goto("/")` el
    ribbon aún no terminó su primera medición de ancho real
    (`containerWidth` arranca en 0 hasta que el `ResizeObserver` reporta),
    así que una comprobación inmediata podía caer en ese instante
    transitorio y dar un falso "no visible" para un comando que en
    realidad iba a terminar en modo completo — exactamente las 5 pruebas
    "sin documento abierto, el comando X está deshabilitado" que fallaban
    de forma consistente (no intermitente) tras el cambio de densidad.
    Corregido reemplazando el sondeo por `locator.waitFor({state:
    "visible", timeout})`, que sí reintenta activamente. Esto es una
    corrección de fondo (afecta a toda prueba que use este helper, no solo
    a las que fallaban hoy), no solo un parche para que pasaran estas 5.
- Verificación: 98/98 Playwright (incluye accesibilidad), `svelte-check`,
  ESLint y Prettier limpios. Build nativo de release reconstruido con la
  nueva ventana por defecto y verificado por CDP real (no solo en el
  navegador de desarrollo).

## Auditoría — corrección de 4 defectos críticos (esta sesión)

Una auditoría completa (fmt/clippy/tests, lint/check/build, `npm audit`,
98/98 Playwright, revisión de código y sondeos reales contra el crate)
encontró 4 defectos críticos que la suite en verde no cubría. Corregidos,
cada uno con pruebas de regresión que **fallan sobre el código anterior**
(comprobado con `git stash` de `app/src`: 8 de 9 fallaban) y pasan ahora:

1. **Desbordamiento de pila en el evaluador** (`expression.rs`): ~10 000
   `(` o `-` anidados abortaban el proceso completo (en debug bastaban
   ~1 000). Ahora `MAX_NESTING_DEPTH = 256` y `EvalError::NestingTooDeep`.
   3 pruebas nuevas (17 en total en `engineering-core`).
2. **Cerrar documento sin confirmar** (`closeFlow.svelte.ts`,
   `ConfirmCloseDialog.svelte`): Ctrl+W, el ribbon y la × de la pestaña
   pasan por `requestCloseDocument` — con cambios pendientes, pide
   Guardar / No guardar / Cancelar (Escape = Cancelar). El borrador de
   recuperación solo se borra al elegir "No guardar". Al cerrar la
   ventana nativa (`onCloseRequested`, permiso nuevo
   `core:window:allow-destroy`), `flushAllBeforeExit` guarda los
   documentos con archivo y escribe borradores de los demás; si algo
   falla, el primer cierre se detiene con aviso y el segundo sale igual.
3. **Errores de persistencia silenciosos** (`notices.svelte.ts`,
   `NoticeBar.svelte`): guardar/abrir ya no lanzan; los fallos se
   muestran en una banda `role="alert"`. "Guardar como" fallido ya no
   renombra el documento. `migratePayloadFields` rechaza JSON que no es un
   documento.
4. **Carrera guardado/edición** (`persistence.ts`): `OpenDocument.revision`
   + cola de escrituras por documento. Solo se marca limpio si la revisión
   no cambió durante la escritura. Efecto colateral deseado: `getHTML()` ya
   solo se ejecuta en transacciones que cambian el documento (antes, en
   cada movimiento del cursor), y cambiar tamaño de página/márgenes ahora
   marca el documento como modificado (antes no se autoguardaba).

- **Pruebas**: `close-and-save.spec.ts` (9, con un `__TAURI_INTERNALS__`
  simulado que permite fallar o retener escrituras, ejecutando el código
  real de la app) + 2 de axe (diálogo, ambos temas) — **109/109
  Playwright**, `cargo fmt/clippy --all-targets/test`, svelte-check,
  ESLint y Prettier limpios.
- **Verificación nativa real** (`npm run tauri build -- --no-bundle`, CDP
  al WebView2): un cálculo con 10 000 paréntesis muestra "La expresión
  anida demasiados niveles (máximo 256)" y el proceso sigue vivo; cerrar
  la ventana con `WM_CLOSE` 2.3 s después de arrancar (antes del primer
  tick de autoguardado) escribió el borrador con el texto; al relanzar, el
  documento se recuperó (incluido ese cálculo, que antes habría tumbado la
  app en cada arranque) y cerrarlo con "No guardar" en el diálogo nativo
  borró el borrador.
- **No verificado de forma nativa**: el aviso de error de guardado y la
  carrera de escritura (cubiertos solo con el IPC simulado).
- **Hallazgos de la auditoría que siguen abiertos** (no críticos): `inf`/
  `NaN` se muestran como "null"; mensajes de diagnóstico con formato
  `Debug`; borradores no atómicos ~~y descartados en silencio si están
  corruptos~~ (ahora se apartan, ver "Borradores ilegibles"); sin chequeo de `schemaVersion` futuro; nodos desconocidos
  descartados (contra ADR-0002); migración en TS en vez de Rust; `csp:
  null` y `fs:scope` con `$HOME/**`+`allow-remove`; CI escucha `main` pero
  la rama es `master`; `CONTRIBUTING.md` cita `npm run test` (no existe).

## Scientific Ink — consolidación de marca y UX, fase A–C (esta sesión)

Milestone de refinamiento de diseño pedido por el usuario (especificación
"Scientific Ink — Master Design Specification" + tablero de marca). Se hace
incrementalmente sobre la app existente, sin reconstruir nada.

**Auditoría (fase A)**: tokens en `tokens.css` (paleta gris/azul genérica,
`system-ui`, sin fuente de documento), iconos Lucide en 14 archivos, sin
assets de marca, nombre "Engineering Notebook (dev)", página del documento
con colores fijos sueltos (`#1a1a1a`, `#5c5c60`) y un bug real: el campo
del bloque de cálculo usaba tokens temáticos y en tema oscuro se pintaba
gris oscuro dentro de la página blanca.

**Hecho y verificado**:
- **Marca (fase B)**: geometría aprobada de la pluma como fuente única en
  `tools/brand/generate_brand_assets.py`; 12 SVG en `app/static/brand/`
  (imagotipos horizontal/vertical/mono/invertido, logotipo en contornos
  de STIX Two Text con kerning GPOS, símbolo en 4 variantes, iconos de app
  claro/petróleo/oscuro) + `favicon.svg`. Iconos nativos ICO/ICNS/PNG
  regenerados con `tauri icon`. Título de ventana/`<title>`/filtro de
  diálogo → "Scientific Ink". Identificador, `.engnb` y `productName` se
  conservan a propósito (ver docs/BRAND_GUIDELINES.md §Nombre).
- **Fundamentos (fase C)**: paletas autoritativas "Paper & Ink" y
  "Graphite & Ink", tokens semánticos success/warning/error/info y
  científicos `--sci-*`, tokens `--document-*` independientes del tema,
  IBM Plex Sans/Mono + STIX Two Text locales (Fontsource, OFL, ≈155 KB
  woff2), `prefers-reduced-motion`. Documento en STIX Two Text 16px/1.5.
- Galería dev: nueva sección "Marca" (logos, iconos a 16–64 px, paleta,
  tipografías).
- Verificación: 109/109 Playwright (incl. axe en claro y oscuro),
  svelte-check, ESLint, Prettier. Referencias visuales de la galería (6)
  regeneradas **tras revisar** las imágenes nuevas (cambio intencional de
  tipografía/paleta). Inspección visual del shell en claro y oscuro: página
  blanca en ambos.
- Nativo: build de release reconstruido (2m07s; `app.exe` 5.70 → 6.02 MB
  por las fuentes embebidas), lanzado con CDP: título de ventana
  "Scientific Ink", `document.fonts.check` true para Plex Sans y STIX Two
  Text, captura revisada. El icono en la barra de tareas no se inspeccionó.
- Observado, no corregido: con muchos documentos abiertos la tira de
  pestañas usa scroll horizontal — va a la fase D (overflow de pestañas).

- **Iconos Phosphor (fase C, segunda parte)**: API de `phosphor-svelte`
  3.1.1 verificada (README del paquete + Context7). Abstracción central
  `app/src/lib/icons/` (registro semántico + `Icon.svelte`); los 14
  archivos que usaban Lucide migrados y `@lucide/svelte` desinstalado.
  Hallazgo real: Phosphor pone `role="img"` sin nombre en cada `<svg>` —
  `Icon.svelte` los vuelve decorativos por defecto (0 `svg[role=img]` sin
  nombre en el shell, verificado en DOM). Ribbon con iconos grandes de
  32 px: los 7 grupos siguen completos a 1280 px y los botones grandes
  caben (4–79 px dentro de 96 px). Bundle: +85 KB JS (+13.6 KB gzip).
  109/109 Playwright (axe incluido), svelte-check, ESLint, Prettier.
  Nativo: release reconstruido y revisado por CDP (7 grupos completos, 23
  iconos en el ribbon, 0 `svg[role=img]` sin nombre, captura revisada).

**Pendiente de este milestone (no hecho aún)**:
- Fase D: marca en la barra de título/ribbon, pestaña Archivo/pantalla de
  inicio estilo Office (solo con funciones reales), refinamiento de
  navegación, inspector (selects), barra de estado con zoom (depende de
  M05).
- Fase E: docs `UX_ARCHITECTURE`, `RIBBON_SPEC`, `DOCUMENT_DESIGN`,
  `SCIENTIFIC_VISUAL_LANGUAGE`, `INTERACTION_SPEC`, `PUBLICATION_PROFILES`,
  `ACCESSIBILITY`; actualizar la skill `professional-desktop-ui`.
- Fase F: medición de rendimiento comparada (arranque, memoria) y prueba
  de escalado DPI 125/150/200 %.

## Scientific Ink — D03: refinamiento del workspace de producción (esta sesión)

**Numeración de fases de diseño** (no existía en el repo; se fija aquí):
D01 marca/paleta/tipografía (`d13e55e`), D02 iconos Phosphor (`4f4acb8`),
**D03 workspace de producción** (esta entrega), **D04 pantalla de inicio
y espacio Archivo estilo Office**, **D05 validación transversal**
(escalado DPI 125/150/200 %, 1024×600, ergonomía de teclado completa,
docs de diseño restantes). La marca, la paleta, la tipografía y la
iconografía quedan **aceptadas y congeladas** por el usuario; D03 no las
cambia.

**Hecho en D03 (todo sobre la app real, no la galería)**:
- **Jerarquía de superficies**: nuevo nivel `--surface-chrome` (fila de
  pestañas del ribbon, tira de documentos, barra de estado) → cuerpo del
  ribbon → paneles → área de trabajo → página. Cada nivel separado por
  tono **y** borde de 1 px (en oscuro el tono solo no alcanza).
- **Ribbon**: pestañas sobre cromo, cuerpo de comandos en superficie
  propia con borde; pestaña activa seminegrita + subrayado de acento.
  Corregido el icono de los desplegables del ribbon (contenedor de 16 px
  con icono de 20 px se montaba sobre la etiqueta).
- **Pestañas de documento**: sin barra de scroll; rueda del mouse
  desplaza en horizontal; la activa siempre visible; menú "Todos los
  documentos (N)" solo cuando hay desborde (verificado con 15–16
  documentos); cerrar visible en la activa/hover y siempre por teclado;
  ruta completa como tooltip.
- **Inspector contextual**: secciones plegables (patrón disclosure,
  `aria-expanded`) "Selección: …", "Documento", "Página". La sección de
  selección cambia con el cursor: tabla (filas, columnas, celda activa),
  ecuación (notación, fuente LaTeX), cálculo (expresión; unidades: "sin
  unidades", que es lo cierto hoy en M08), título (nivel), lista, cita,
  párrafo. Datos derivados del estado real de ProseMirror
  (`documentInsights.ts`); nada nuevo se guarda.
- **Editores numéricos compactos**: `NumericInput` con modo `compact`
  (24 px), cifras tabulares, sin flechas de spinner, unidad dentro del
  campo, y modo `readonly` para valores **derivados** (sin caja): así se
  distingue editable de calculado. `Select` con chevron propio (no la
  flecha nativa de WebView2) y `TextInput` compacto. `PropertyField` usa
  `<label for>` real.
- **Panel de navegación**: esquema real del documento (títulos 1–3, clic
  lleva al título; el título donde está el cursor se marca con fondo,
  línea de acento y `aria-current`), documentos abiertos y recientes en
  secciones plegables consistentes con el inspector.
- **Presentación del documento**: jerarquía de títulos de libro técnico
  (1.6/1.25/1.1 em), tablas estilo booktabs (filetes horizontales, sin
  verticales salvo al pasar el mouse), ecuaciones sin borde ni menú en
  lectura (aparecen con hover/foco), ecuación en línea alineada a la base
  sin abrir el interlineado (medido: 33 px → 21 px de alto; base a ~1 px
  del texto en el binario nativo), región de cálculo integrada al texto
  estilo Mathcad.
- **Barra de estado**: palabras (reales, del documento) y formato de
  página.
- **Bugs reales corregidos**: (1) la celda seleccionada de tabla usaba
  `--state-selected-bg` y en tema oscuro se pintaba gris oscuro sobre la
  página blanca → token `--document-selection-bg`; (2) mismo problema en
  el tirador de redimensionar columnas → `--document-accent`; (3) el
  encabezado de sección del inspector chocaba en nombre accesible con el
  botón "Cálculo" del ribbon (lo detectó `calculation.spec.ts`) →
  "Selección: Cálculo".

**Evidencia**: documento de prueba realista
`app/tests/fixtures/circuito-rc.engnb` (práctica de laboratorio RC:
ecuaciones en línea y en bloque, tabla de parámetros, cálculos, listas,
cita). Capturas **del binario nativo de release** con el workspace
completo: `docs/evidence/d03-before-{light,dark}.png` y
`docs/evidence/d03-after-{light,dark}.png`, generadas con
`app/scripts/native-workspace-screenshots.mjs` (restaura los recientes y
el tema del usuario al terminar). Nota: en las capturas "antes" las
ecuaciones muestran `au`/`racdv` por un error de escape en la primera
versión del fixture (del fixture, no de la app; corregido antes de las
capturas "después").

**Rendimiento** (`tools/perf/measure-native.ps1`, mediana de 3 arranques
en frío, mismo estado de disco): ver docs/PERFORMANCE_BUDGET.md §D03 —
sin regresión medible.

**Verificación**: 109/109 Playwright (axe en claro y oscuro incluido),
svelte-check, ESLint, Prettier. Referencias visuales de la galería
regeneradas tras revisar las imágenes (cambió el ribbon y los controles;
la marca no).

**Pendiente (no hecho; para D04/D05 o M05)**:
- D04: hecho (ver sección D04 abajo).
- Zoom y ajuste al ancho (M05): a 1280 px con ambos paneles la página A4
  no cabe y aparece scroll horizontal en el área de trabajo.
- Ribbon contextual (Herramientas de tabla/ecuación) como pestaña propia:
  hoy "Celdas" vive en Inicio.
- D05: escalado DPI y 1024×600 en nativo; recorrido de teclado completo
  documentado.

## Scientific Ink — D04: pantalla de inicio y vista Archivo (esta sesión)

D03 (`c4c1cfe`) aceptado por el usuario. Marca, tipografía, iconografía y
modelo de documento sin cambios.

**Hecho**:
- **Pantalla de inicio** (sin documentos abiertos) y **vista Archivo**
  (pestaña "Archivo" del ribbon) con un solo componente
  (`app/src/lib/shell/Backstage.svelte`, estado en
  `backstageState.svelte.ts`). Barra lateral: Inicio, Nuevo, Abrir,
  Recientes, Recuperación, Configuración, Acerca de; con documento además
  Información, Guardar, Guardar como, Cerrar y "Volver al documento".
  Todas las acciones pasan por el registro de comandos (mismo que ribbon,
  atajos y paleta; `app.fileView` y `doc.newFromTemplate.<id>` nuevos).
  Sin imprimir/exportar (no existen).
- **Plantillas** (`templates.ts`): en blanco, cuaderno de ingeniería,
  reporte de laboratorio y reporte técnico disponibles; artículo IEEE y
  tesis registradas como `planned` y **no** se muestran. Ninguna afirma
  cumplir una norma. Contrato en docs/DOCUMENT_DESIGN.md.
- **Recientes**: nombre, carpeta, fecha de última apertura, fijar,
  quitar (nunca borra el archivo), estado "No encontrado" comprobado en
  disco. **Cambio de comportamiento**: abrir un reciente que falta ya no
  lo quita de la lista; avisa y lo deja (unidad desconectada).
- **Recuperación**: lista los documentos reabiertos desde borradores con
  "Ir al documento" y "Guardar como…". No se borra ningún borrador.
- **Configuración** (tema, vaciar recientes, nota de autoguardado) y
  **Acerca de** (versión real, local, sin telemetría, licencias).
- **Ventana**: título `Documento • — Scientific Ink` (también en la barra
  nativa vía `setTitle`, permiso `core:window:allow-set-title`); barra de
  acceso rápido (Guardar, Deshacer, Rehacer); barras de desplazamiento
  finas del color del tema. Barra de título nativa intacta.
- Grupo "Archivo" de la pestaña Inicio del ribbon renombrado "Guardado"
  (chocaba con la pestaña Archivo).
- Zoom / ajustar al ancho: **especificado, no implementado**
  (docs/DOCUMENT_DESIGN.md §Zoom): zoom de vista, nunca cambia tamaño de
  página ni márgenes.

**Evidencia nativa** (`app.exe` de release, CDP): `docs/evidence/d04-
{home,recent,editor,file-info}-{light,dark}.png`, generadas con
`app/scripts/native-d04-screenshots.mjs` (restaura recientes y tema del
usuario). Como la app del usuario reabre 14 borradores al arrancar, la
pantalla de inicio "sin documentos" no aparece en nativo; se capturó la
misma vista desde Archivo → Inicio. La de inicio sin documentos se revisó
en el navegador de desarrollo (claro y oscuro) y la cubren las pruebas.
El recientes "No encontrado" se demuestra con una ruta inexistente dentro
de `$HOME`.

**Rendimiento**: docs/PERFORMANCE_BUDGET.md §D04. Nueva métrica "editor
listo" (`app/scripts/measure-ready.mjs`). Línea base re-medida el mismo
día. Editor listo ~700 ms desde el lanzamiento (+~15 ms, ruido); memoria
privada +17 MB, de los cuales ~10 MB son las barras de desplazamiento
temáticas (medido aislándolas).

**Verificación**: 129/129 Playwright (3 corridas seguidas; 19 pruebas
nuevas en `home-file.spec.ts`: inicio→editor, comandos de Archivo,
recientes con fijar/quitar/no encontrado, recuperación con borradores
simulados, cambios sin guardar, teclado, axe en claro y oscuro),
svelte-check 0/0, ESLint y Prettier limpios.

**Pendiente**:
- Inicio sin documentos en nativo: requiere un perfil de datos aparte (no
  se cerraron ni movieron los borradores del usuario).
- Recientes fuera del alcance de archivos (`$HOME`, Documentos,
  Escritorio, Descargas) no se pueden comprobar ni reabrir tras reiniciar
  (limitación de M06, no de D04).
- ~7 MB de memoria privada de D04 sin atribuir.
- D05: hecho (ver sección D05).
- M05: zoom y ajustar al ancho según la especificación.

## Scientific Ink — D05: escalado, teclado y cierre del diseño (esta sesión)

D04 (`8f124bb`) aceptado. Cierra la fase de diseño D01–D05.

**Hecho**:
- **Paneles que se pliegan solos** según el ancho en px CSS (ya dividido
  por el escalado de Windows): inspector oculto bajo 1200 px, navegación
  bajo 960 px. Abrirlos a mano se respeta en el mismo tramo
  (`shellLayoutState.svelte.ts`). La página nunca se encoge.
- **Ventana que cabe en la pantalla**: mínimo 800×480 (antes 960×600, que
  no cabía en 1920×1080 al 200 % ni en 1024×600); si 1280×800 no cabe en
  el área de trabajo del monitor, se abre maximizada (`src-tauri/src/lib.rs`,
  API verificada en el código fuente de tauri 2.12.5).
- **F6 / Mayús+F6** recorren cinta, pestañas, navegación, página e
  inspector (o las zonas de Inicio).
- **Foco en documentos nuevos**: Ctrl+N, cinta, plantilla, Recientes y
  Abrir dejan el cursor en la página, sincrónico (antes el foco quedaba en
  la nada y se perdía lo que se escribía). Los recuperados no roban foco.
- **Pestañas de la cinta**: las flechas ahora mueven el foco con la
  selección (antes cambiaba la pestaña pero el foco quedaba en la
  anterior).
- **Ecuación vacía visible**: hueco punteado de 6.6:1 (desde D03 medía
  4 px sin borde y era invisible; se detectó en un borrador real).
- Sin documentos, se oculta la tira "Sin documentos abiertos".
- Docs nuevos: UX_ARCHITECTURE, RIBBON_SPEC, INTERACTION_SPEC,
  ACCESSIBILITY, PUBLICATION_PROFILES.

**Verificación**:
- 154/154 Playwright (25 nuevas): `layout-scaling.spec.ts` (10 tamaños
  efectivos de 800×480 a 2560×1440 con escala 1–2 y el umbral de
  paneles), `keyboard-walkthrough.spec.ts` (inicio → escribir sin ratón,
  F6 en ambos sentidos, paleta, vista Archivo), ecuación vacía.
  Repetidas 5 veces sin fallos intermitentes.
- **Nativo** (`app/scripts/native-dpi-check.mjs`, WebView2 con
  `--force-device-scale-factor`, ventana 1920×1080 físicos): 100/125/150/
  200 % → 1904×1041 / 1524×834 / 1270×694 / 952×521 px CSS, sin
  desbordamiento, barra de estado visible, A4 a 795–796 px CSS en todas
  (794 + borde), paneles según la regla. Capturas
  `docs/evidence/d05-native-{100,125,150,200}.png`.
- svelte-check, ESLint, Prettier y clippy limpios.
- Rendimiento: PERFORMANCE_BUDGET.md §D05, sin regresión.

**Limitaciones**:
- El escalado nativo se emuló con `--force-device-scale-factor`; no se
  cambió el escalado real de Windows ni se probó en un monitor 1024×600
  físico. `fit_main_window_to_monitor` no se ejercitó con una pantalla
  pequeña real (el monitor de desarrollo es 2560×1440).
- Sin prueba con lector de pantalla (NVDA/Narrador) ni modo de alto
  contraste (ver ACCESSIBILITY.md).
- La cinta contraída no se despliega al pulsar una pestaña (Office sí);
  por eso no se contrae sola en ventanas bajas.

**Siguiente**: M05 — zoom y ajustar al ancho (especificado en
DOCUMENT_DESIGN.md), luego paginación real.

## M05 — continuación: zoom de vista y ajustar al ancho (esta sesión)

D05 (`dadad43`) aceptado; M05 retomado con el zoom especificado en
DOCUMENT_DESIGN.md.

**Hecho**:
- Zoom de vista por pestaña (25–400 %) con CSS `zoom` sobre la página:
  barra de estado (Alejar, deslizador, Acercar, porcentaje editable,
  Ajustar al ancho), cinta (Vista → Zoom), paleta y atajos (Ctrl+Más
  —"+" o "="—, Ctrl+Menos, Ctrl+0, Ctrl+rueda). Nunca cambia `pageSize`
  ni `margins`, no se guarda en `.engnb` y no marca cambios.
- Ajustar al ancho sin desplazamiento horizontal, recalculado al cambiar
  ventana o paneles; un zoom manual lo apaga.
- **Defecto grave corregido (desde M07)**: no se podía escribir con el
  teclado en ninguna ecuación. ProseMirror pone `contenteditable="false"`
  al `dom` de los nodos atómicos y MathLive 0.111 se vuelve de solo
  lectura con ese atributo (reproducido en una página en blanco, sin la
  app). Las pruebas de M07 solo asignaban `.value` por API y no lo
  detectaban. Solución: contenedor propio en `mathNodeView.ts`.
- Insertar una ecuación deja el cursor dentro; las teclas que llegan
  antes de que MathLive esté listo se retienen y se reproducen con
  `typedText` (en nativo se perdían las primeras: `v_C(t)` → `C(t)`).

**Verificación**: 167/167 Playwright (13 nuevas en `zoom.spec.ts`: pasos,
atajos de ambas distribuciones, porcentaje editable, Ctrl+rueda, ajustar
al ancho con cambio de tamaño, por pestaña, clic/escritura/doble clic
exactos al 50/150/200 %, ecuaciones con zoom; y escritura real en
ecuaciones en línea y en bloque sin esperas, repetida 3 veces).
svelte-check, ESLint y Prettier limpios. **Nativo**
(`app/scripts/native-zoom-check.mjs`): 100 → 125 % con Ctrl+=,
Ctrl+rueda, ajustar al ancho 92 % sin desplazamiento, escritura completa
en una ecuación; el documento de prueba se cerró sin guardar y los 14
borradores del usuario siguen intactos. Captura
`docs/evidence/m05-native-fit-width.png`. Rendimiento:
PERFORMANCE_BUDGET.md §M05.

**Pendiente de M05**: paginación real (partir el contenido en páginas),
encabezados y pies, saltos de página. Varias páginas lado a lado con
zoom cuando exista paginación.

## M05 — continuación: paginación de vista y salto de página (esta sesión)

Zoom (`d39d9d0`) aceptado; M05 sigue con la paginación
(DOCUMENT_DESIGN.md §Paginación).

**Hecho**:
- **Hojas reales**: el contenido se reparte en hojas del tamaño del
  formato (A4/Carta), una debajo de otra, con separación. Es de vista:
  el documento sigue siendo un solo ProseMirror y no cambian contenido,
  formato ni archivo (`pagination.ts`). Ningún bloque (ni elemento de
  lista) queda cortado por el borde ni dentro de los márgenes, salvo uno
  más alto que el área útil (límite documentado). Se recalcula al
  escribir, al cambiar tamaño o márgenes y con el zoom.
- **Salto de página manual** (`PageBreakExtension.ts`): Ctrl+Enter,
  Inicio → Insertar y paleta, mismo comando del registro
  (`insert.pageBreak`). Divide el párrafo como Word; deshabilitado con su
  motivo dentro de listas, tablas y citas. Se guarda en el HTML como
  `div[data-page-break]` (sin cambio de `schemaVersion`). Ctrl+Enter ya no
  inserta además un salto de línea (atajo de HardBreak anulado).
- **Barra de estado**: "Página X de N" según el cursor.
- **Defecto encontrado y corregido**: un comando del registro ejecutado
  justo tras una flecha (Ctrl+Enter sin pausa) actuaba en la posición
  anterior del cursor, porque ProseMirror lee la selección en
  `selectionchange`, una tarea después. El comando ahora lee la selección
  del DOM antes de insertar (`syncSelectionFromDOM`). Otros comandos de
  inserción (ecuación, cálculo, tabla) podrían tener la misma carrera;
  no se ha comprobado.
- Hallazgo (no es defecto de la app): ProseMirror deshace a propósito un
  salto al inicio del documento en los 200 ms siguientes a enfocarse.
  Solo lo alcanzaban las pruebas; documentado en `pagination.spec.ts`.
- La hoja mide exactamente 210 mm con su borde por dentro (antes 210 mm +
  2 px); "Ajustar al ancho" ya no suma ese borde.

**Verificación**: 179/179 Playwright (12 nuevas en `pagination.spec.ts`:
una hoja, reparto sin cortes de 70 párrafos y de una lista de 60
elementos, cursor y "Página X de N", escritura al final, Ctrl+Enter al
final y a mitad de párrafo, deshacer, deshabilitado en listas, salto
leído del HTML, márgenes y tamaño, zoom 50/150 %, párrafo más alto que una
hoja; repetidas 4 veces sin fallos). svelte-check, ESLint y Prettier
limpios. **Nativo** (`app/scripts/native-pagination-check.mjs`): 5 hojas,
0 bloques fuera del área útil (también tras el salto, al 50 % y con ~30
hojas), "Página 6 de 6" tras Ctrl+Enter, 30 hojas paginadas en ~145 ms,
0 tareas largas al escribir. Documentos de prueba cerrados sin guardar;
los 14 borradores del usuario intactos. Capturas
`docs/evidence/m05-native-pages.png` y `m05-native-page-break.png`.
Rendimiento: PERFORMANCE_BUDGET.md §M05 — paginación.

**Pendiente de M05**:
- Partir por líneas un párrafo más alto que una hoja y por filas una
  tabla larga; viudas/huérfanas; "conservar con el siguiente".
- Encabezados, pies y numeración de páginas (campos nuevos en `.engnb`).
- Varias hojas lado a lado; impresión / PDF.

## Cinta: pestaña Insertar, pestaña contextual Tabla y cinta temporal (esta sesión)

Pedido tras la paginación (`a713614`): ponerse con los pendientes de la
cinta.

**Hecho**:
- **Pestaña Insertar propia** (Ecuaciones, Tablas, Cálculo, Páginas, con
  botones grandes). Inicio queda en Documento, Guardado, Edición, Fuente y
  Párrafo, y ya no se pliega a 820 px.
- **Pestaña contextual "Tabla"** ("Herramientas de tabla") solo con el
  cursor en una tabla; no roba la pestaña actual y, si estaba activa y el
  cursor sale, vuelve a Inicio. Comandos reales nuevos del registro:
  insertar fila arriba/debajo, columna izquierda/derecha, eliminar fila,
  columna o tabla (desplegable), más combinar/dividir (que salen de
  Inicio: el grupo fijo "Celdas" ya no existe).
- **Cinta contraída temporal**: pulsar una pestaña la muestra superpuesta
  sin mover el documento; se cierra con un comando, Escape (foco a la
  pestaña), clic fuera, foco fuera o pulsando la misma pestaña. Abrir un
  desplegable no la cierra.
- Las pruebas que asumían los comandos en Inicio usan un único mapa de
  ubicación en `ribbonTestUtils.ts`.

**Verificación**: 187/187 Playwright (8 nuevas en `ribbon-tabs.spec.ts`,
repetidas 3 veces; incluye axe con la pestaña contextual). svelte-check,
ESLint y Prettier limpios. **Nativo** (`app/scripts/native-ribbon-check.mjs`):
la pestaña Tabla aparece sin activarse, fila y columna insertadas (4 × 4),
desaparece y vuelve a Inicio al salir, cinta temporal superpuesta, Escape
la cierra con el foco en la pestaña. `native-zoom-check.mjs` (ahora por
Insertar) sigue escribiendo la ecuación completa. Documentos de prueba
cerrados sin guardar; 14 borradores intactos. Capturas
`docs/evidence/ribbon-native-{insert,table-tab,peek}.png`. Rendimiento:
PERFORMANCE_BUDGET.md §Cinta.

## Cinta: teclas de acceso con Alt (esta sesión)

Último pendiente de la cinta pedido por el usuario ("Sigue", tras
`4a63685`).

**Hecho**: Alt muestra letras sobre pestañas (A Archivo, I Inicio,
N Insertar, V Vista, T Tabla) y acceso rápido (1–3); la letra de una
pestaña muestra las de sus comandos y la de un comando hace su mismo clic
(registro de comandos). Alt+letra directo, Escape retrocede, el foco no se
mueve, letras sin destino no se escriben, AltGr/diálogos/ecuaciones
excluidos. Letras asignadas por datos (`app/src/lib/ribbon/keytips.ts`),
prefiriendo la tecla del atajo (B/I/U, S, O, Z...). En botones grandes la
letra va en la esquina del icono para no tapar la etiqueta (se vio tapando
"Ecuación en bloque" en la primera captura nativa).

**Verificación**: 200/200 Playwright (13 nuevas en `keytips.spec.ts`, con
las de cinta y teclado repetidas 3 veces; axe con letras visibles en claro
y oscuro). svelte-check, ESLint y Prettier limpios. **Nativo** con
pulsaciones reales de Windows (`app/scripts/native-keytips-check.mjs` +
`native-keys.ps1`, SendInput): Alt muestra 7 letras con el foco en la
página, N → S inserta el salto, Alt+I → 2 aplica Título 2 y se sigue
escribiendo, Alt + Escape no deja teclas atrapadas. Documento de prueba
cerrado sin guardar; 14 borradores intactos. Capturas
`docs/evidence/keytips-native-{tabs,insert,home}.png`. Rendimiento:
PERFORMANCE_BUDGET.md §Cinta: teclas de acceso.

**Sin verificar**: lector de pantalla (las letras no se anuncian);
teclados no latinos (las letras se comparan con la tecla producida).

**Pendiente de la cinta**: letras dentro de desplegables; pestaña de
ecuación cuando existan comandos de ecuación; fila de encabezado y
alineación en la pestaña Tabla. Pendiente de M05: encabezados, pies y
numeración.

## Cinta: refinamiento de diseño e interacción R01–R06 (esta sesión)

Pedido del usuario: especificación "Scientific Ink — Ribbon design and
interaction" (31 puntos). Hecho por hitos R01–R06, sin reconstruir la
aplicación.

**R01 — Auditoría**: cinta reconstruida entera en cada transacción del
editor (`groupsByTab` leía `version`); grupos definidos a mano dentro de
AppShell; Inicio mezclaba archivo y escritura; títulos como iconos H1/H2;
sin presentaciones; **colisión real**: Ctrl+Mayús+S tachaba la selección
además de Guardar como (Tiptap Strike = Mod-Shift-s), confirmada con una
prueba antes de corregirla. Esquema nuevo: `ribbonLayout.ts` declarativo
(pestaña → grupo → comando / menú / galería) sobre el registro, estados por
getter (sin reconstruir la cinta).

**R02 — Composición**: pestañas de índice (lengüeta de papel + filo
petróleo), cuerpo de 104 px, grandes de 32 px con nombre de 12 px, chicos
apilados en dos filas, filetes de 1 px, rótulos de 11 px alineados,
estados con tinte petróleo, contextuales con rótulo y tinte.

**R03 — Reorganización**: Inicio = Deshacer, Fuente (+ Tachado, Borrar
formato), Párrafo, Estilos (galería), Edición (Seleccionar todo).
Nuevo/Abrir/Guardar/Cerrar pasan a la vista Archivo (siguen en atajos,
paleta y acceso rápido). Insertar = Páginas, Tablas, Texto (Línea
horizontal), Contenido científico. Nuevas: **Disposición** (Tamaño y
Márgenes reales, los mismos del inspector; Saltos) y **Matemáticas**.

**R04 — Galerías**: muestras estáticas (`$lib/previews`) en STIX sobre
papel: 5 estilos, 21 estructuras con notación real que insertan plantillas
editables de MathLive (dentro de la ecuación en edición o en una nueva), 32
símbolos en dos menús. Pestaña contextual **Ecuación** (En línea / En
bloque convierten la ecuación conservando su contenido). Contratos de
muestras futuras en SCIENTIFIC_VISUAL_LANGUAGE.md.

**R05 — Presentación e interacción**: clásica / simplificada (44 px) /
contraída, menú de opciones + Ctrl+F1, preferencia recordada; los clics de
la cinta no roban el foco ni la selección; tooltips con descripción;
desborde verificado de 800 × 480 a 2560 × 1440.

**Defectos encontrados por las pruebas y corregidos**: una estructura
pulsada en los primeros ms tras insertar una ecuación creaba otra (la
nueva ya es la actual desde que se crea); al convertir a bloque la
pestaña Ecuación desaparecía un instante y la cinta saltaba a Inicio; las
teclas escritas antes de que MathLive esté listo se reproducían en el
campo sin actualizar el nodo del documento hasta la tecla siguiente.

**Verificación (R06)**: 228/228 Playwright (nuevas:
`ribbon-home.spec.ts`, `ribbon-math.spec.ts`, `ribbon-responsive.spec.ts`;
las de cinta repetidas 3 veces). ~70 llamadas de prueba que creaban
documentos con el botón de Inicio usan ahora `newDocument` (Ctrl+N, mismo
comando); las de Guardar/Cerrar, la vista Archivo. Capturas de la galería
revisadas antes de actualizar sus referencias (solo cambia la cinta).
svelte-check, ESLint y Prettier limpios. **Nativo**
(`native-ribbon-refinement-check.mjs`, documento "Ensayo de tracción"):
Título 1 desde la galería sin perder el foco, fracción F/A desde
Matemáticas, pestaña Ecuación visible sin activarse y que se va al salir,
simplificada 44 px, clásica 104 px, sin recortes a 1024 y 800 px, tema
restaurado, documento de prueba cerrado sin guardar, **14 borradores
intactos**. `native-keytips-check.mjs` (teclas reales) y
`native-ribbon-check.mjs` siguen pasando. Capturas
`docs/evidence/ribbon-r06-*.png` (revisadas). Rendimiento:
PERFORMANCE_BUDGET.md §Cinta: refinamiento.

**Desviaciones** (justificadas en RIBBON_SPEC.md §9): sin portapapeles,
fuentes, alineación, buscar ni pestañas futuras (no existe la
funcionalidad o requiere cambiar el formato de archivo); barra de título
nativa sin teñir; modo táctil solo preparado.

**Sin verificar**: lector de pantalla; plantillas matemáticas en todos los
casos de selección de MathLive (probados: sin selección, con ecuación
nueva y dentro de una existente).

**Siguiente**: encabezados, pies y numeración de páginas (M05), que
añadirían su grupo a Insertar y Disposición.

## Documento maestro v1.0: adopción y auditoría (esta sesión)

El usuario aportó el *Master Design Document v1.0* (suite InkX, InkNote
como primera app, cálculo vivo con alcances, proyecto híbrido, alcance de
InkNote inicial). Hecho, sin código salvo una corrección:

- Guardado en `docs/MASTER_DESIGN.md`; auditoría sección por sección en
  `docs/MASTER_DESIGN_AUDIT.md` (qué existe, qué no, discrepancias), que
  corrige su "estado conocido" (229 pruebas, ~256 MB privada, M05 iniciado).
- ADR-0006 (aceptado): el documento es la línea base de dirección;
  precedencia; roadmap conservado; InkNote inicial; pendientes de decisión
  (nombre InkNote frente a "Scientific Ink" y su migración de datos, tres
  tokens de superficie, contratos del Core, capa de traducción).
- ADR-0007 (propuesto): cálculo vivo en Rust, identidades por ID, alcances
  separados de mutabilidad, grafo con estados, unidades SI.
- ADR-0008 (propuesto): páginas físicas (de vista, no se guardan) frente a
  conceptuales (objeto con formato propio), herencia de formato, cuaderno,
  proyecto carpeta + paquete, `.engnb` con migración.
- ROADMAP.md: agrupación de entregas, InkNote inicial y backlog ordenado.
  BRAND_GUIDELINES.md: lema «The open scientific suite».
- **Defecto corregido**: `app.html` declaraba `lang="en"` con la interfaz
  en español; ahora `es`, con prueba.

**Verificación**: 229/229 Playwright (la nueva prueba de idioma incluida);
cambio de código de una línea.

**Siguiente**: backlog de ROADMAP.md, punto 1 (encabezados, pies y
numeración heredables), salvo que el usuario decida otro orden o resuelva
antes los pendientes de ADR-0006.

## M05 — encabezados, pies y numeración de páginas (esta sesión)

Punto 1 del backlog (pedido: "Dale").

**Hecho**: un encabezado y un pie por documento, con celdas izquierda,
centro y derecha y los campos `{página}`, `{páginas}` y `{título}`,
dibujados en el margen de cada hoja (no mueven el texto ni cambian la
paginación); "Primera página diferente". Insertar › Encabezado y pie:
Encabezado y Pie de página abren el inspector (aunque esté oculto por el
ancho) y enfocan el campo; Número de página con 4 posiciones y Quitar (sin
dos números a la vez). Formato: **esquema 2** (`headerFooter`), migración
1 → 2 sin pérdidas, y aviso nuevo al abrir un archivo de un esquema más
nuevo. Modelado como propiedad heredable (ADR-0008, que ahora reserva el
esquema 3 para páginas conceptuales).

**Verificación**: 237/237 Playwright (8 nuevas en `header-footer.spec.ts`,
repetidas 3 veces), 17/17 Rust (versión de esquema 2). svelte-check, ESLint
y Prettier limpios. **Nativo** (`native-header-footer-check.mjs`): un
borrador real del esquema 1 abre sin encabezado; uno del esquema 3 abre con
su encabezado y el aviso; el autoguardado escribe `schemaVersion` 2 con
`headerFooter`; los tres documentos de prueba se cerraron sin guardar y sus
borradores se borraron; **14 borradores del usuario intactos**. Captura
`docs/evidence/m05-native-header-footer.png`.

**Sin verificar**: lector de pantalla; guardar y reabrir con el diálogo de
archivo (se verificó el mismo `DocumentFilePayload` por el borrador de
recuperación, no por "Guardar como").

**Siguiente** (backlog): impresión / PDF básico.

## M05 — impresión y exportar a PDF (esta sesión)

Punto 2 del backlog (pedido: "Dale").

**Hecho**: Imprimir (Ctrl+P, vista Archivo, paleta) con el diálogo del
sistema de WebView2, y Exportar a PDF (vista Archivo, paleta; solo
escritorio) con `PrintToPdf` de WebView2 desde un comando Rust nuevo
(`export_pdf`, dependencias `webview2-com` 0.39 y `windows` 0.62, las
mismas versiones que ya usa Tauri; API comprobada en la documentación de
Tauri y en los bindings). Solo se imprimen las hojas del documento activo,
cada una en su página de papel con su encabezado y pie (`print.css`, regla
`@page` por documento). Avisos informativos nuevos (además de los de
error) para confirmar la exportación.

**Defectos encontrados y corregidos**:
- Con el relleno de pantalla, Chromium no lo partía entre páginas y movía
  el párrafo entero: en la vista previa real de WebView2 la hoja 2 tenía el
  texto ~22 mm más abajo. Ahora los cortes reales son saltos de papel con
  solo el margen como relleno, y las hojas van sin separación en impresión.
  Se descartó el primer enfoque (recalcular la paginación sin separación
  antes de imprimir), que no lo resolvía.
- La paginación medía con estilos de impresión al cambiar de medio y
  reescribía los cortes (prueba intermitente); ahora nunca mide con el
  medio `print`.
- La regla de impresión perdía por especificidad frente a la de pantalla.

**Verificación**: 245/245 Playwright (8 en `print.spec.ts`, repetidas 5
veces; incluye un PDF real de Chromium con tantas páginas como hojas y
tamaño A4). **Nativo** (`native-print-check.mjs`, con pulsaciones y rueda
reales): Exportar a PDF por el diálogo real de Windows → PDF de 3
páginas A4 para 3 hojas; Ctrl+P → vista previa de WebView2 "Total: 3
hojas de papel", con encabezado, título, ecuación y «Página 1 de 3», y el
paso a la hoja 2 con el texto en su margen; Escape cierra y la vista
vuelve a tener separación. Documentos de prueba cerrados sin guardar; 14
borradores del usuario intactos. Capturas solo de la ventana de la app:
`docs/evidence/m05-native-print-preview*.png`; PDF de muestra
`docs/evidence/m05-native-export.pdf`.

**Incidencias de la verificación**: las dos primeras corridas escribían la
ruta carácter a carácter y el autocompletado del diálogo se comía letras;
quedaron dos diálogos "Guardar como" abiertos que se cerraron a mano
(por su título). Ahora la ruta se pega (restaurando el portapapeles). Una
captura de pantalla completa de esas corridas mostró otras ventanas del
usuario: no se guardó en el repositorio y las capturas pasan a ser solo de
la ventana de la app (`native-window-capture.ps1`).

**Sin verificar**: impresión en una impresora física; lector de pantalla;
el PDF se comprobó por páginas y tamaño, no abriéndolo en un visor.

**Siguiente** (backlog): accesibilidad temprana (traducción al inglés,
`forced-colors`, lector de pantalla).

## Accesibilidad temprana: alto contraste y árbol de UI Automation (esta sesión)

Punto 3 del backlog (pedido: "Sí, accesibilidad"). Primera parte; la
traducción al inglés va aparte.

**Alto contraste de Windows** (`forced-colors`): emulado, la pestaña
activa, Negrita pulsada, el estilo actual y los filetes desaparecían (el
sistema quita fondos y sombras). Ahora `forced-colors.css` dibuja esos
estados desde sus atributos ARIA (`aria-pressed`, `aria-selected`,
`aria-current`) con Highlight/HighlightText. La primera versión de la
prueba comparaba "distinto" y pasaba sin la corrección (transparente frente
a Canvas); ahora exige el color Highlight y falla sin la corrección (10/10).

**Árbol de UI Automation** de la app nativa (`native-uia-dump.ps1`):
correcto en lo general; defectos corregidos: la ecuación se anunciaba como
`Ecuación: <mark name="…"/>` sin contenido (fallo de MathLive 0.111.4;
ahora el nombre sale del LaTeX y se mantiene); panel de la cinta, asas de
paneles y barra de estado sin nombre; el asa del inspector funcionaba al
revés con ratón y teclado.

**Verificación**: 259/259 Playwright (`forced-colors.spec.ts` 10,
`accessible-names.spec.ts` 4, repetidas 3 veces). **Nativo**
(`native-a11y-check.mjs`): 0 marcas SSML en el árbol, ecuación "Ecuación:
'capital F' over 'capital A'", panel, asas y barra de estado con nombre;
alto contraste emulado en el WebView2 real con Negrita y la pestaña activa
en Highlight (captura `docs/evidence/a11y-native-forced-colors.png`).

**Sin verificar**: escucha real con NVDA o Narrador; el alto contraste de
Windows activado de verdad (solo emulado: activarlo cambia ajustes del
sistema del usuario).

**Hallazgo sobre los borradores (para decidir)**: al empezar esta sesión
quedaban 2 borradores en disco, no 14. La app llevaba 11 h abierta desde la
última verificación y uno de los borradores tenía texto nuevo escrito en
ese intervalo; ningún script de esta sesión cerró documentos. Al revisar el
código: si un borrador no se puede leer al arrancar, `crashRecovery.ts` lo
**borra**; contradice la regla de no borrar nunca datos de recuperación.
Propuesta: apartarlo a `recovery/unreadable/` y avisar.

## Interfaz en inglés (esta sesión)

Pedido: "Sí, inglés" (diccionario propio tipado). ADR-0009.

**Qué hay**: Configuración › Idioma de la interfaz (Español / English,
cada uno en su idioma), se aplica al instante y se recuerda. Diccionarios
`app/src/lib/i18n/es.ts` (fuente) y `en.ts` (tipado contra él: una clave
que falte no compila). Traducidos: cinta (pestañas, grupos, galerías,
menús, teclas de acceso — en inglés F, H, N, L, M, W, T, E), comandos y
sus descripciones y motivos de deshabilitado, paleta, vista Archivo e
Inicio, inspector, navegación, pestañas, barra de estado, zoom, diálogos,
avisos, plantillas, nombres accesibles (también de ecuaciones ya creadas),
menús de MathLive y los diagnósticos del núcleo Rust
(`EvalError::message(Lang)`, comando `evaluate_expression` con `locale`).
Los campos de encabezado y pie se reconocen en ambos idiomas.

**Verificación**: svelte-check 0/0, eslint limpio, 263/263 Playwright
(`i18n.spec.ts` nuevo: idioma por defecto, cambio, persistencia, vuelta a
español y barrido de fugas en Inicio, cinta, contextuales, paleta y vista
Archivo; encontró dos fugas reales — nombres de estructuras matemáticas y
letras griegas — corregidas), 19/19 Rust en `engineering-core`, clippy
limpio. **Nativo** (`app/scripts/native-i18n-check.mjs`): `lang="en"`,
cinta Home/Insert/Layout/Mathematics/View, barra "Page 1 of 1", editor
"Document: Untitled 2", título de ventana en inglés, `1/0` → "Division by
zero" desde Rust; árbol de UI Automation en inglés sin textos de la app en
español (captura `docs/screenshots/i18n-native-english.png`). Después se
cerraron los documentos de prueba y la app quedó otra vez en español; el
borrador del usuario quedó intacto.

**Corrección de privacidad**: `native-window-capture.ps1` copiaba la región
de la pantalla; con la ventana minimizada o tapada capturó otra aplicación
del usuario (la imagen se borró sin guardarse en el repositorio). Ahora usa
`PrintWindow` (la ventana se dibuja a sí misma) y se niega a capturar una
ventana minimizada. Verificado el rechazo; la captura positiva con
`PrintWindow` no se probó para no restaurar la ventana sobre lo que el
usuario estaba usando.

**Sin traducir a propósito**: contenido y títulos de documentos; la página
de desarrollo `/gallery`; las reglas habladas de MathLive (solo inglés).

## Borradores ilegibles: se apartan, nunca se borran (esta sesión)

Pedido: "Yes, move them aside" (propuesta de la sesión de accesibilidad).
`crashRecovery.ts` borraba en silencio un borrador que no podía leer al
arrancar, contra la regla de no borrar nunca datos de recuperación. Ahora
lo mueve a `recovery/unreadable/` con prefijo de fecha y avisa con la ruta
(es/en); si no puede moverlo, lo deja y avisa (FILE_FORMAT.md).

**Verificación**: 264/264 Playwright (prueba nueva en `home-file.spec.ts`
con el IPC simulado: un borrador bueno se reabre, el roto se mueve con
`rename` a `recovery/unreadable/…-roto.engnb`, cero llamadas a `remove`).
**Nativo** (`app/scripts/native-unreadable-draft-check.mjs`): con un
borrador roto propio, la app real mostró el aviso con la ruta completa, el
archivo quedó en `unreadable/` con el contenido intacto y el borrador del
usuario se reabrió; después se borró solo el archivo de prueba. El borrador
del usuario es idéntico byte a byte a la copia tomada antes de reiniciar la
app.

**Sin cambiar**: la Recuperación de la vista Archivo no lista los
apartados (solo el aviso al arrancar los menciona).

## ADR-0007 y ADR-0008 aceptados (2026-11-17)

El usuario aceptó ambos ("Acepto ADR-0007 y ADR-0008"). Desbloquean el
punto 4 del backlog (páginas conceptuales y cuaderno, `schemaVersion` 3) y
el 5 (variables, unidades, alcances y grafo en Rust). Abierto dentro de las
decisiones: la extensión del proyecto, la representación de la página
conceptual en Tiptap y el crate de unidades. Sin código todavía.

## ADR-0008, primera porción: páginas con formato propio y orientación (esta sesión)

Pedido: "Dale" (a la propuesta de primera porción de ADR-0008).

**Qué hay**: orientación del documento (Disposición › Orientación,
Inspector › Página); **Página nueva** (Insertar › Páginas, Disposición ›
Saltos, paleta) que empieza hoja nueva y crea una página conceptual con id
estable; **Inspector › Esta página** con tamaño, márgenes y orientación
propios o «Como el documento»; paginación con hojas de distinto tamaño;
impresión y PDF con el papel de cada página. Esquema 3 (FILE_FORMAT.md):
`orientation` + marcas `div[data-page-start]`; los archivos 1 y 2 abren
sin cambios.

**Defectos encontrados y corregidos al verificar**:
- El PDF de una página horizontal salía con TODO el documento encogido a
  210/297 (el navegador encogía para que cupiera la hoja ancha). Las
  pruebas de tamaño de papel pasaban; se descubrió decodificando el PDF.
  Corregido en `print.css`; la prueba ahora exige escala 1:1 y el pie en
  el borde de cada papel, y falla sin la corrección.
- La escala del zoom usaba `offsetWidth` (redondeado): desfase acumulado de
  ~1 px por hoja hacia la 4.ª. Ahora usa el ancho exacto.
- La fila oculta que mide los grupos de la cinta los encogía en ventanas
  estrechas (800 px): la cinta creía que cabían y recortaba. Ahora mide el
  ancho natural.

**Verificación**: 270/270 Playwright (`page-sections.spec.ts` 6 nuevas, con
el PDF decodificado), 19/19 Rust, svelte-check, eslint y clippy limpios.
**Nativo** (`native-page-sections-check.mjs`): hojas 210×297 y 297×210,
marca «New page · Landscape» (la app estaba en inglés), borrador en disco
con esquema 3 y la marca con id y orientación; PDF de WebView2 con A4
vertical + A4 horizontal a escala 1:1 y el pie en su sitio. Los documentos
de prueba se cerraron sin guardar.

**Borrador del usuario**: el borrador «Sin título 1» (deaf0ae6) dejó de
existir a las 14:23:17, mientras ninguna acción de esta sesión tocaba la
app; no hubo «Guardar como» (no aparece en recientes), lo que coincide con
cerrarlo con «No guardar». Hay una copia del estado de las 14:03 en el
directorio temporal de la sesión; no se restauró sin preguntar.

## Documento de demostración por defecto (esta sesión)

Pedido: que todo documento nuevo se abra con un lorem ipsum que muestre
todo lo que el documento puede hacer, como prueba de carga. Decidido:
**Nuevo documento** (Ctrl+N, paleta) abre la demostración; **Documento en
blanco** de la galería sigue vacío (su nombre lo promete);
**Configuración › Documentos nuevos** permite volver a en blanco. Detalle
en DOCUMENT_DESIGN.md §Documento de demostración.

**Verificación**: 274/274 Playwright (`demo-document.spec.ts` 4 nuevas:
contenido completo, LaTeX de cada estructura, ≥5 hojas con la última
horizontal, encabezado y pie, esquema, sin cambios, sin errores; ajuste
«En blanco» recordado; Documento en blanco vacío; demostración en inglés).
Las pruebas existentes parten de una página vacía explícitamente.
**Nativo** (`native-demo-document-check.mjs`): 7 hojas (6 A4 vertical + 1
horizontal), paginado en 375 ms, 15 ecuaciones, cálculos del núcleo de
Rust `2`, `478.26…`, `18` y «Division by zero» (la app estaba en inglés),
1 520 palabras; cerrar no preguntó ni dejó borrador.

**Borrador «Sin título 1» del usuario**: el usuario confirmó que no se
restaure.

## ADR-0007, primera porción: variables en un documento (esta sesión)

Pedido: "Dale" (a empezar por variables en un solo documento).

**Qué hay**: en un bloque de cálculo, `R := 4.7` define una variable que
cualquier cálculo del documento puede usar (`V := I * R`, `P / V`), en
cualquier orden. Potencias `^`, notación científica, `pi`, `e`, `sqrt`,
`sin`, `cos`, `tan`, `exp`, `ln`, `log10`, `abs`. Diagnósticos por bloque
(no definida, duplicada, reservada, nombre inválido, circular con el ciclo
real, depende de un error, no finito). Inspector: valor completo, qué
define, qué usa y quién la usa. Resultados con 6 cifras significativas.
Toda la lógica en Rust (`sheet.rs`, `expression.rs`); el frontend manda
los bloques y muestra. Esquema de archivo 4 (`data-calc-id`). El documento
de demostración usa variables.

**Verificación**: 37/37 pruebas del núcleo (incluida la prueba de
aceptación de ADR-0007 en un ámbito y cadenas de 5 000 definiciones sin
recursión), clippy limpio, 278/278 Playwright (`calculation-sheet.spec.ts`
con un núcleo simulado: orden, ids estables, formato, inspector, idioma,
pegado duplicado). **Nativo** (`native-calculation-sheet-check.mjs`, núcleo
real): R=4.7 → V=11.75, P=29.375; R=10 → V=25, P=62.5 y `2 ^ 10` sin
cambios; I := P / 10 da «Circular definition» en P, V e I y «Depends on
'P'» en P / V; deshacerlo lo arregla; el borrador guarda los 6 ids.

**Pendiente de ADR-0007**: unidades, alcances por capítulo, referencias
guardadas por id, estados pendiente/obsoleto visibles.

## ADR-0007: unidades (esta sesión)

Continuación directa de la porción anterior (pedido: "sigue" → unidades,
lo siguiente del roadmap). `crates/engineering-core/src/units.rs`, sin
crate externo (se evaluó `uom`, `dimensioned` y `rink-core` como pide el
ADR; ninguno encaja con unidades que escribe el usuario en tiempo de
ejecución con nuestro propio parser). 7 dimensiones base SI, 28 unidades
con nombre, 20 prefijos del SI; unidades pegadas a un número (`4.7 kΩ`,
`9.81 m/s^2`); nombres sueltos resueltos como variable del documento o,
si no existe, como unidad. Diagnósticos dimensionales (unidades
incompatibles, función o exponente que no admite unidades, potencia no
entera). El resultado se muestra en una unidad legible con prefijo de
ingeniería; el valor guardado sigue en SI. Documento de demostración
ampliado con fuerza, velocidad y energía con unidades reales.

**Defecto real encontrado y corregido verificando en nativo**: la
dimensión de V se mostraba "kg·m²/s³·A" en el inspector — se lee como
(kg·m²/s³)·A, con A en el numerador, no como la dimensión real (A también
divide). Corregido: paréntesis cuando el denominador tiene más de un
factor. Ninguna prueba existente lo detectaba; se añadió una.

**Verificación**: 44/44 pruebas del núcleo (incluida la del defecto
anterior), clippy limpio, svelte-check y eslint limpios, 279/279
Playwright. **Nativo** (`native-units-check.mjs`, núcleo real): R=4.7 kΩ,
I=2.5 mA → V=11.75 V; F = 75 kg · 9.81 m/s² = 735.75 N; v = 36 km/1 h =
10 m/s; E = ½·75 kg·v² = 3.75 kJ; `2 m + 3 s` → "Incompatible units: m
and s"; `sqrt(16 m^2)` = 4 m; inspector con unidad "V" y dimensión
"kg·m²/(s³·A)". Documento de prueba cerrado sin guardar.

**Pendiente de ADR-0007**: alcances por capítulo, referencias guardadas
por id, estados pendiente/obsoleto visibles. Pendiente de unidades:
temperaturas con cero desplazado, unidad de presentación elegida por el
usuario, unidades imperiales.

## ADR-0008 (capítulos) y ADR-0007 (alcances por capítulo) (esta sesión)

Pedido: "dale al punto 1 y 2" (cuaderno/capítulos, y alcances por
capítulo — lo siguiente del roadmap tras unidades).

**Qué hay**: «Capítulo nuevo» (Insertar, Disposición, paleta) inserta una
marca con título editable que empieza hoja nueva, con identidad estable
(`ChapterStartExtension.ts`, mismo patrón que la página y el cálculo).
Navegación tiene una sección «Capítulos» propia con la lista en orden y
clic para ir a cada uno. Una variable definida dentro de un capítulo es
**privada** por defecto (solo la ven cálculos de ese capítulo, aunque el
nombre se repita en otro); marcarla **Global** (casilla del inspector,
insignia visible en el bloque) la hace visible desde cualquier capítulo
sin definición local propia. Toda la resolución vive en Rust (`sheet.rs`:
grafo compartido, evaluación por índice de bloque, nunca por nombre
global). Inspector con sección «Capítulo actual». Esquema de archivo 5.
Documento de demostración con dos capítulos que repiten R/I/V y una
global que ambos usan.

**Defecto real encontrado y corregido escribiendo las pruebas**: la
dimensión de un cálculo marcado Global no aparecía en texto plano del
documento (su vista propia reemplaza lo que generaría `renderHTML`, igual
que ya pasaba con la expresión); se añadió una insignia «Global» visible
en el propio bloque (útil además para quien lee el documento, no solo
para la prueba). Un comando de inserción de capítulo (como el de página)
ejecutado justo después de escribir en el campo de un cálculo con
`.fill()` simulado podía insertarse en un lugar distinto al esperado: con
tecleo real (como un usuario de verdad) el orden es correcto; no se
encontró evidencia de que afecte al uso real de la app, pero queda
anotado por si reaparece.

**Verificación**: 51/51 pruebas del núcleo (18 de `sheet.rs`, incluida la
prueba de aceptación exacta del documento maestro: dos capítulos con los
mismos nombres dan resultados independientes, y que cambiar una global
actualiza solo a sus dependientes), clippy, svelte-check y eslint
limpios, 284/284 Playwright (`chapters.spec.ts` nuevo: capítulo nuevo y
navegación, capítulo→alcance enviado al núcleo, casilla Global, capítulo
actual en el inspector, pegado duplicado). **Nativo**
(`native-chapters-check.mjs`, núcleo real): Ensayo A (R=4.7, I=2.5) da
V=11.75; Ensayo B (R=10, I=3, mismos nombres) da V=30, independiente;
ambos ven `Vref` global (=12); cambiar la R de A recalcula solo a A
(V=117.5); el borrador guarda las dos marcas de capítulo y
`data-global="true"`; documento de prueba cerrado sin guardar.

**Pendiente**: visibilidad "pública" intermedia y referencia calificada
(`capA.V`); referencias guardadas por id; estados pendiente/obsoleto
visibles; cuaderno como jerarquía propia (hoy es la secuencia de
capítulos); carpeta de proyecto.

## M05: tablas partidas entre hojas (esta sesión)

Pedido: "dale" (a paginación fina, punto 5 del backlog anterior —
primero tablas, lo más autocontenido y de mayor valor inmediato).

**Qué hay**: una tabla que no cabe entera en una hoja se parte por filas
(cada fila es su propia unidad de corte, igual que ya pasaba con los
elementos de una lista), en vez de pasar completa a la hoja siguiente.

**Defecto real comprobado antes de escribir código** (con una página de
prueba aparte, no adivinado): una fila de tabla (`<tr>`) ignora su propio
`padding` — el mecanismo existente de relleno superior no podía
aplicarse ahí. Se resolvió aplicando el relleno a las celdas de la fila
(`tr.page-start > td/th`), que heredan la misma variable CSS que la fila
decorada; mismo ajuste en `print.css` para el salto real. Ningún cambio
en la lógica de medición o en `computePageLayout` — la fila usa
exactamente el mismo camino que ya tenían los elementos de lista.

**Verificación**: 288/288 Playwright (`table-pagination.spec.ts` nuevo:
tabla chica sin partir, tabla de 40 filas partida sin perder ninguna,
recálculo al cambiar márgenes, PDF sin encoger con varias páginas;
comprobado que las dos primeras fallan de verdad sin el ajuste de CSS).
**Nativo** (`native-table-pagination-check.mjs`): tabla de 40 filas en 3
hojas, corte limpio entre la fila 17 y la 18 (captura
`docs/screenshots/table-pagination-native.png`), exportada a PDF real
con el comando `export_pdf` de la app (PrintToPdf de WebView2, no el de
Playwright) sin error.

**Pendiente**: repetir el encabezado de la tabla en cada hoja; partir un
párrafo largo por líneas; líneas sueltas (huérfanas/viudas).

## ADR-0007: estados pendiente/obsoleto visibles (esta sesión)

Pedido: "dale ... y el 4 también" (punto 4 del backlog anterior: estados
pendiente/obsoleto visibles, ADR-0007 §5).

**Qué hay**: mientras se escribe en un bloque de cálculo, hasta que llega
el resultado nuevo del núcleo, ese bloque se ve "pendiente"
(`--document-accent`) y sus dependientes conocidos "obsoleto"
(`--document-outdated-text`, subrayado discontinuo) — ninguno de los dos
cambia el TEXTO mostrado, solo color/subrayado (nada que un lector de
pantalla anuncie de más por cada tecla). Se limpian enteros en cuanto
llega cualquier evaluación nueva. Lógica del lado del cliente
(`calculationResults.svelte.ts: markEdited`), solo una aproximación
visual transitoria — quien recalcula de verdad sigue siendo el núcleo
de Rust; sin cambios en `sheet.rs` ni en ningún crate.

**Token nuevo**: `--document-outdated-text` (`tokens.css`) — se
descartó reutilizar `--sci-outdated-text`/`--sci-pending-text` porque
son alias de tokens que SÍ cambian con el tema oscuro (`--warning-text`,
`--text-secondary`), con valores claros pensados para fondo oscuro: el
mismo tipo de defecto ya documentado antes en este archivo para el campo
de expresión. `--document-outdated-text` es fijo (≈7.7:1 sobre blanco),
como el resto de tokens `--document-*`.

**Verificación**: 290/290 Playwright (`calculation-pending.spec.ts`
nuevo, con un núcleo simulado con demora controlable para observar el
estado transitorio antes de que se resuelva). **Nativo**
(`native-calculation-pending-check.mjs`, núcleo real de Rust, sin
simular nada): justo tras una tecla, antes de que venza el debounce de
150 ms del plugin (`CalculationExtension.ts`), el bloque editado ya se
ve "pending" y su dependiente "stale" — captura real en
`docs/screenshots/calculation-pending-native.png`. `cargo test
--workspace` (51/51) y `cargo clippy --workspace --all-targets -- -D
warnings` sin avisos, sin cambios desde la porción anterior.

**Pendiente**: sistemas simultáneos (fuera de esta porción).

## ADR-0007: referencias por id; ADR-0006: contratos mínimos del Core (esta sesión)

Pedido: "haz el 4 y 5" (puntos restantes del backlog: carpeta de proyecto —
ver sección siguiente — y, de ADR-0007, referencias por id y contratos
mínimos del Core).

**Contratos mínimos del Core**: `crates/engineering-core/src/contract.rs`,
un trait `Diagnostic` (`message(&self, lang) -> String`) que nombra lo que
ya era común entre `expression::EvalError` y `sheet::SheetError`. Sin
inventar un contrato de entrada/salida genérico sin un segundo motor real
que confirme su forma (ADR-0006 lo pedía preparar "junto con ADR-0007", no
como reestructuración aparte).

**Referencias por id**: `SheetBlock::refs` (nombre usado → id de su
definidor, aprendido de la evaluación anterior; no se guarda en el
archivo, solo dura la sesión — `refsCache` en `CalculationExtension.ts`).
Si un nombre deja de resolver por sí solo porque su definidor cambió de
nombre o se trasladó, y el id guardado sigue siendo un definidor visible
desde el mismo alcance, la referencia sobrevive (sigue evaluando con su
valor) y el texto se reescribe solo con el nombre nuevo
(`BlockResult::renamed`, `applyRenames`). Si el id ya no existe o ya no es
visible, es "no definida" — **nunca** se cae a resolver por nombre y usar
en su lugar una definición distinta que comparte el nombre por casualidad
(la reasignación silenciosa que el documento maestro pedía evitar).

**Defecto evitado durante el desarrollo**: la primera versión solo
consultaba la referencia guardada cuando el nombre no resolvía por sí
solo; un bloque trasladado a un capítulo con su propio `R` privado
resolvía primero por nombre (encontraba el `R` nuevo) y nunca llegaba a
mirar la referencia — exactamente la reasignación silenciosa que esto
existe para evitar. Detectado por una prueba del núcleo antes de darlo por
terminado; corregido dándole prioridad a la referencia guardada sobre la
resolución por nombre.

**Verificación**: 59/59 pruebas del núcleo (7 nuevas: sobrevive a un
renombrado, no cae a otra definición al perder visibilidad, una referencia
borrada es "no definida", global que se traslada y renombra a la vez…),
clippy limpio. 292/292 Playwright (`calculation-refs.spec.ts` nuevo, con
un núcleo simulado con la misma regla mínima, para probar el cableado del
lado del cliente). **Nativo** (`native-calculation-refs-check.mjs`, núcleo
real, sin simular nada): renombrar `R` a `Rload` deja `V` en `9.4` (nunca
se rompe) y reescribe sola `V := Rload * 2`; captura en
`docs/screenshots/calculation-refs-native.png`.

**Pendiente**: persistir las referencias en el archivo (hoy solo duran la
sesión de edición); visibilidad "pública" intermedia; referencia
calificada explícita (`capA.V`); un segundo motor real que confirme la
forma de un contrato de entrada/salida más amplio.

## ADR-0008: carpeta de proyecto, primera porción (esta sesión)

Pedido: "haz el 4 y 5" (punto 4 restante del backlog: carpeta de
proyecto).

**Qué hay**: un proyecto es una carpeta con `manifest.json`
(`{schemaVersion: 1, name}`) y una subcarpeta `notebooks/` con sus
`.engnb` (`projectFiles.ts`, `projectState.svelte.ts`). Sección «Proyecto»
nueva en la vista Archivo/Inicio: "Nuevo proyecto…"/"Abrir proyecto…"
piden la carpeta con el diálogo nativo del SO (igual que Guardar
como/Abrir); una vez abierto, lista sus cuadernos (clic para abrir uno) y
permite crear uno nuevo, que se guarda directo en `notebooks/` sin pasar
por el diálogo de guardar (`persistence.ts`: `saveNewDocumentToPath`,
factorizado de `saveDocumentAs`). De las subcarpetas del documento
maestro, esta porción solo crea `notebooks/` — las demás, deliberadamente
fuera de alcance. Sin "último proyecto" recordado entre arranques, sin
paquete `.siproj`.

**Límite de prueba real, no del producto, descubierto esta sesión**: se
intentó verificar el flujo completo en la app nativa interceptando
`window.__TAURI_INTERNALS__.invoke` desde un script conectado por CDP
(para simular la respuesta del diálogo nativo de carpeta sin abrirlo,
como si fuera posible "parchearlo" igual que se mockea en Playwright). Se
confirmó que en esta versión de Tauri esa propiedad (y
`window.__TAURI_INTERNALS__` mismo) son de solo lectura a propósito, por
seguridad — cuatro diálogos "Seleccionar carpeta" quedaron abiertos de
los intentos y hubo que cerrarlos a mano (capturas de pantalla de
ventanas, `Get-Process`/`EnumWindows` vía PowerShell) antes de poder
seguir. Documentado en FILE_FORMAT.md para que una sesión futura no
repita el mismo intento.

**Verificación**: 294/294 Playwright (`project.spec.ts` nuevo, con Tauri
enteramente simulado — diálogo y filesystem — probando el flujo de
interfaz completo: crear proyecto → aparece → crear cuaderno → se guarda
de verdad en el "disco" simulado → cerrar y reabrir desde la lista, el
mismo archivo). `cargo test --workspace` (59/59) y clippy limpios, sin
cambios desde la porción anterior. **Nativo**
(`native-project-check.mjs`): llamando los comandos reales del plugin de
filesystem (`mkdir`, `write_text_file`, `read_text_file`, `read_dir`,
`exists`) directamente, igual que ya se hace con `export_pdf`, confirma
que el manifiesto y el cuaderno quedan escritos de verdad en una carpeta
cualquiera del usuario (no solo la carpeta de datos de la app) y que
Node, leyendo el disco por su cuenta, ve lo mismo.

**Pendiente**: subcarpetas además de `notebooks/`; paquete `.siproj`;
recordar el último proyecto abierto; renombrar el proyecto (hoy solo toma
el nombre de la carpeta).

## ADR-0007: visibilidad pública por página (esta sesión)

Pedido: "Seguir" con el siguiente pendiente del backlog (punto 5 restante:
visibilidad "pública" intermedia).

**Qué hay**: tercer nivel de visibilidad de un cálculo (`sheet::Visibility`
en `sheet.rs`), reusando la página conceptual (ADR-0008) como el ámbito
que faltaba bajo el capítulo — el documento maestro todavía no tiene
subcapítulos reales, así que no se inventó esa jerarquía. Del más amplio
al más estrecho: **Global** (cualquier capítulo, sin cambios), **Pública**
(todo su capítulo, páginas incluidas — el valor por defecto, exactamente
el comportamiento de antes de esta porción) y **Privada** (solo su propia
página). El más interno sombrea sin pedirlo (una privada oculta a una
pública del mismo nombre en su página, una pública oculta a una global);
solo compiten (`Duplicate`) dos definiciones del mismo nivel y mismo
punto. El inspector cambia la casilla "Global" por un desplegable de tres
opciones (Privada/Pública/Global); la insignia del bloque ahora dice
también "Privada" cuando aplica. Esquema de archivo 5 → 6: el atributo
`data-global="true"` pasa a `data-visibility="private"|"global"` (ausente
= pública); un archivo del esquema 5 se migra solo (sin reescribir nada):
`data-global="true"` se lee como global, cualquier otro caso como
pública.

**Verificación**: `cargo test --workspace` 66/66 (9 pruebas nuevas:
pública entre páginas de un capítulo, privada limitada a su página,
sombreado sin conflicto, dos privadas en páginas distintas
independientes, dos privadas en la misma página ambiguas, el caso sin
páginas se comporta igual que antes, y una referencia por id a una
privada que ya no es visible desde la página actual no se reasigna) y
clippy limpio. 294/294 Playwright (`chapters.spec.ts` actualizado al
desplegable de tres opciones; `project.spec.ts` y los mocks de
`calculation-pending.spec.ts`/`calculation-refs.spec.ts` actualizados al
esquema 6). `npm run check` y `npm run lint` limpios. **Nativo**
(`scripts/native-calculation-visibility-check.mjs`, núcleo real): una
pública definida antes de una página nueva se sigue viendo desde ella
(mismo capítulo, `9.4`); marcarla Privada en el inspector la deja "no
definida" desde la otra página; volver a Pública la recupera —
capturado en `docs/screenshots/calculation-visibility-native.png`.

**Pendiente**: referencia calificada explícita (`capA.V`) — el último
punto del backlog 5; subcapítulos reales (hoy "pública" solo llega hasta
las páginas de un capítulo, no hay más niveles).

## ADR-0007: referencia calificada explícita (esta sesión)

Pedido: "Seguir" — último punto pendiente del backlog 5.

**Qué hay**: `capítulo.nombre` (p. ej. `EnsayoA.R`) nombra explícitamente
la **pública** de otro capítulo, sin tener que marcarla Global para verla
desde fuera. `expression.rs` tokeniza un punto pegado entre dos nombres
(sin espacios, y sin confundirse con un decimal) como un único nombre
opaco; `sheet.rs` lo interpreta: el calificador es el título del
capítulo, **solo** cuando ese título es él solo un nombre válido (nunca
una conversión inventada a partir de un título con espacios); dos
capítulos con el mismo título calificable hacen ambiguo el calificador.
Nunca alcanza una privada de ese capítulo (la visibilidad privada no se
puede violar con una referencia). Se resuelve de nuevo cada vez por
calificador + nombre: no participa todavía de las referencias por id
(§2) ni de ningún sombreado por página — documentado como pendiente.

**Verificación**: `cargo test --workspace` 74/74 (8 pruebas nuevas: el
tokenizador trata `capA.V` como un nombre opaco y sigue sin romper
decimales ni espacios; resolución entre capítulos, calificador
desconocido, calificador ambiguo entre dos capítulos con el mismo
título, nunca alcanza una privada, nombre que el capítulo no define,
una global no necesita ni admite calificarse, y un título con espacio no
se puede calificar) y clippy limpio. 295/295 Playwright (`chapters.spec.ts`:
nueva prueba de que cada bloque manda el título de su capítulo al
núcleo). `npm run check` y `npm run lint` limpios. **Nativo**
(`scripts/native-calculation-qualified-ref-check.mjs`, núcleo real): dos
capítulos "EnsayoA"/"EnsayoB" con su propio `R` cada uno; `EnsayoB`
define `total := EnsayoA.R + R` y da `14.7` (4.7 calificada + 10
propia); cambiar a un capítulo inexistente (`NoExiste.R`) da el
diagnóstico correcto, no un valor inventado — capturado en
`docs/screenshots/calculation-qualified-ref-native.png`.

**Pendiente**: con esto se cierra el backlog 5 completo de ADR-0007.
Quedan, documentados en el propio ADR como fuera de esta porción:
subcapítulos reales (hoy solo hay capítulos planos) y la mutabilidad
`constante | variable`.

## Auditoría de roadmap: cierre de M08/M09 y rumbo a M10/M11 (esta sesión)

Pedido: "Hagamos un auditoría del roadmap... siento que no veo avance".

**Qué había**: el trabajo real iba bien (48 commits en 6 días activos,
cada porción con pruebas de núcleo, Playwright y verificación nativa),
pero los documentos de estado estaban desactualizados y se contradecían:
el resumen de cabecera de este archivo (§Milestone actual) decía
"variables... todavía no existen" (M08) y "paginación real... todavía no
existe" (M05), ambas cosas hechas desde hacía días; no mencionaba M09 en
absoluto; `MASTER_DESIGN_AUDIT.md` §08 y "Brechas" seguían fechados
2026-11-16, antes de ADR-0007/0008, diciendo "no iniciado" para trabajo ya
terminado; y `ROADMAP.md` no tenía ninguna noción de tamaño relativo entre
milestones (M00–M09 fundacionales y chicos frente a M13–M20, motores de
dominio completos), así que "vamos por el 9 de 26" se leía como atraso en
vez de progreso real.

**Qué se hizo**: refrescado el resumen de cabecera de este archivo con el
estado real de M04–M09; **cerrados formalmente M08 (motor de expresiones)
y M09 (documentos reactivos)**, con la misma disciplina de deferrals
documentados que M02 (el usuario confirmó el cierre); refrescadas las
secciones §08 y "Brechas" de `MASTER_DESIGN_AUDIT.md`; añadida una columna
de tamaño relativo (S/M/L/XL) y estado a la tabla de entregas de
`ROADMAP.md`, y un punto 7 al backlog con el rumbo decidido.

**Decisión del usuario**: terminado el punto 6 del backlog (párrafos
largos y huérfanas/viudas, M05), el siguiente tramo es **M10** (tablas
con fórmulas y referencias reales al motor de cálculo, hoy contenido
estático) y **M11** (graficación 2D) — en vez de seguir profundizando
M08/M09 (subcapítulos, mutabilidad, sistemas simultáneos) o M05/M06.

**Pendiente**: ejecutar el punto 6 y luego M10/M11 (ver ROADMAP.md).

## M05: intento de partir párrafos largos por líneas — revertido (esta sesión)

Pedido: punto 6 del backlog, primera mitad (partir párrafos largos; las
huérfanas/viudas quedaron sin empezar).

**Qué se intentó**: igual que una fila de tabla, tratar cada línea VISUAL
de un párrafo como su propia unidad de corte (`pagination.ts`), decorando
el resto de un párrafo que no cabe con un `<span>` en línea vuelto
`display: block` (único mecanismo disponible: no hay nodo por línea, es
solo ajuste visual del navegador). Para ubicar la posición de cada línea
sin depender de coordenadas de pantalla (que solo resuelven lo visible en
el viewport — primer defecto real encontrado y corregido: `posAtCoords`
fallaba para casi todo un documento paginado largo), se implementó
búsqueda binaria por `Range.getClientRects()` ajustada a límites de
palabra.

**Por qué se revirtió — defecto real no resuelto**: envolver el resto de
un párrafo en un `<span>` de bloque cambia cuántas palabras caben en las
líneas ANTERIORES al corte, de una forma que no es la misma función
determinista en cada medición (confirmado con una reproducción aislada,
fuera de la app: la misma partición de texto da un recuento de líneas
distinto según detalles de qué nodos de texto rodean al `<span>`). Esto
rompe el supuesto central de la paginación (que cada corte depende solo
de lo que hay encima, de forma estable): la medición oscila entre dos o
más estados sin converger nunca, en vez de estabilizarse en 1–2 pasadas
como las demás unidades (filas, elementos de lista). Se probaron y
descartaron, en orden: decoración por línea individual (crea un párrafo
"texto − una línea sola − texto", el patrón que más reflowaba distinto);
agrupar las líneas de un mismo tramo en una sola decoración (de corte real
una página; necesario, pero no suficiente — un párrafo de muchas páginas
seguía sin estabilizar); seguir el relleno ya aplicado por índice de línea
en vez de por posición exacta (necesario para que el relleno no se
pierda entre pasadas, tampoco suficiente por sí solo).

**Decisión**: revertir `pagination.ts`, `DocumentEditor.svelte` y
`print.css` a como estaban (`git checkout`); no se commiteó nada roto.
Se queda únicamente un arreglo real e independiente encontrado en el
camino: `table-pagination.spec.ts` "cambiar los márgenes recalcula dónde
se parte la tabla" era intermitente de antes (7/15 fallos en 15 corridas
seguidas, confirmado con el código SIN tocar) por una condición de
`.poll()` que podía aprobar en falso a mitad de la relayout — corregida a
esperar la condición real (ninguna fila fuera de hoja), ahora 40/40.

**Pendiente, para un intento futuro con más tiempo**: una técnica que no
dependa de `display: block` en mitad del flujo de texto (quizás medir con
un elemento de maquetación aparte, fuera del documento, en vez de decorar
el contenido real en vivo) antes de reintentar partir párrafos por
líneas; huérfanas/viudas no se empezó.

## M05: partir párrafos largos por líneas, reintento con éxito (esta sesión)

Pedido: "Vuelve a intentar el 6 y haz el 10" — exactamente la técnica que
la sección anterior dejó pendiente: medir sobre un elemento aparte, no
sobre el párrafo real ya decorado.

**La técnica que funcionó**: `measureParagraphLines` (`pagination.ts`)
mide SIEMPRE sobre un **clon oculto de solo texto plano** del párrafo
(mismo ancho, hereda la tipografía por ser hijo del mismo contenedor;
`position: fixed; visibility: hidden`, se crea y se quita en el momento).
El clon nunca se decora, así que su ajuste de línea es siempre el mismo —
rompe el ciclo de realimentación que impedía converger la vez anterior
(decorar cambiaba la medición, que cambiaba la decoración…). La posición
ProseMirror de cada línea se halla aparte, caminando los nodos de texto
REALES del párrafo (estructural, no depende de dónde esté el clon).

**Dos defectos reales más, encontrados verificando el resultado con
pruebas reales (no solo que compilara)**:
1. Un párrafo de exactamente 2 líneas partido deja 1 línea sola de cada
   lado — la huérfana/viuda exacta, y esa única línea envuelta entre el
   borde del párrafo y nada más reflowaba distinto (mismo defecto de
   fondo, en un caso que el clon no cubre: ya no hay "antes" en texto
   corrido que comparar). **Corregido**: un párrafo de 2 líneas nunca se
   parte (pasa entero a la hoja siguiente); con 3+ siempre queda más de 1
   línea de un lado.
2. La propia prueba de Playwright daba falsos positivos: `Range
   .getClientRects()` sobre TODO un párrafo, cuando mezcla texto corrido
   con un `<span>` de bloque, fusiona el hueco del corte con la primera
   línea de después en un rect gigante que nunca cabría en ninguna hoja —
   no es un defecto visual, es cómo mide el propio Range cruzando ese
   límite (confirmado con una reproducción aislada). **Corregido**: la
   prueba mide con un Range POR HIJO del párrafo (nunca uno que cruce de
   texto corrido a un `<span>`), igual que ya hace por fila de tabla.

**Verificación**: `pagination.spec.ts`/`table-pagination.spec.ts` 51/51
(repetido 3 veces seguidas); suite completa 293/296 (los 3 que fallan son
`zoom.spec.ts`, doble clic a 150–200 % de zoom — intermitentes de antes,
confirmado corriéndolos solos, sin relación con este cambio). `npm run
check`/`lint` limpios. **Nativo**
(`scripts/native-paragraph-lines-check.mjs`, motor de layout real de
WebView2): un párrafo de 1400 palabras se reparte en varias hojas sin
texto perdido ni duplicado (`badCount: 0`).

**Pendiente**: huérfanas/viudas completas (un párrafo de 3+ líneas puede
seguir dejando 1 sola línea si la ruptura cae justo en la primera o la
última línea) — con esto, el punto 6 del backlog queda cerrado salvo ese
resto, documentado como tal.

## M10: tablas con fórmulas y referencias reales (esta sesión)

Pedido: "Vuelve a intentar el 6 y haz el 10" — con el punto 6 cerrado
(sección anterior), este es el 10: "tablas con fórmulas y referencias
reales al motor de cálculo (`sheet.rs`) — hoy una tabla es contenido
estático, sin vínculo con las variables del documento" (ROADMAP.md,
punto 7 del backlog).

**Hallazgo, no construcción**: investigando por dónde empezar, resultó
que una celda de tabla YA admitía un bloque de cálculo real sin ningún
cambio de código — el esquema de celda de `@tiptap/extension-table`
(`content: "block+"`) ya acepta cualquier nodo de grupo `block`, y
`CalculationExtension.ts` ya recoge los bloques recorriendo **todo** el
documento con `doc.descendants` (nunca una lista aparte por fuera de las
tablas). Detalle completo, con lo que queda pendiente fuera de esta
porción (Tab dentro del campo de un cálculo, prueba dedicada de
paginación de una fila con cálculo, copiar/pegar): ver
DOCUMENT_DESIGN.md §Tablas con fórmulas.

**Verificado con el núcleo real en la app nativa**
(`scripts/native-table-formulas-check.mjs`, captura en
`docs/screenshots/table-formulas-native.png`): una celda que define `R`
se usa desde la celda vecina de la misma tabla (`EnLaTabla := R * 2`) y
desde un cálculo fuera de la tabla (`FueraDeLaTabla := R * 3`); borrar la
columna donde vive `R` (comando real del ribbon, "Eliminar columna") deja
a ambos dependientes "no definida" ("`'R' is not defined`" en inglés, la
app estaba en ese idioma en esta corrida), sin que nada truene.

**Un defecto real de la PRUEBA (no de la función), encontrado armando el
script nativo**: la pestaña contextual de tabla no se llama "Tabla" por
accesibilidad, sino "Herramientas de tabla Tabla" (rótulo de contexto +
nombre de pestaña, `TABLE_TAB` en `ribbonTestUtils.ts`) — un `getByRole`
buscando solo "Tabla" nunca la encuentra y el intento de borrar la
columna colgaba 30s esperándola. Además, "Eliminar columna" vive dentro
de un botón-menú "Eliminar" (como Word), no es un botón directo.

**Un defecto real de PAGINACIÓN, encontrado corriendo la batería
completa con zoom distinto de 100 % antes de cerrar esta porción** (no
relacionado con tablas — es el cuarto defecto del punto 6, ver
DOCUMENT_DESIGN.md §Párrafos partidos por líneas): el clon de medición de
`measureParagraphLines` es hijo del mismo contenedor que el párrafo real,
así que el transform de zoom de un ancestro lo escala a él también;
declararle como ancho `rect.width` (ya pintado, con el zoom aplicado) lo
escalaba una segunda vez, partiendo párrafos de 2 líneas que no debían
partirse (a 50 % de zoom) o dejando de partir los que sí debían (a
150 %). Invisible a 100 % zoom, por eso no se vio al cerrar el punto 6.
**Corregido** declarando el ancho del clon sin zoom (`rect.width /
scale`, el mismo `scale` que ya usa `measure()` para cada medida que sale
de este módulo) — una línea en `pagination.ts`.

**Pruebas**: `app/tests/e2e/table-formulas.spec.ts` (dos pruebas nuevas,
cableado del lado cliente con `evaluate_sheet` simulado: cálculo dentro
de una celda evaluado igual que fuera; borrar la columna del definidor lo
saca de la hoja sin romper el resto) — 10/10 en repetición. Suite
completa: 297 pasan, 1 falla (`zoom.spec.ts`, doble clic a 50 % de zoom —
intermitente de antes, sin relación, ya documentado en la sesión
anterior); `pagination.spec.ts`/`table-pagination.spec.ts` 51/51
(repetido 3 veces) tras la corrección del defecto de zoom. `cargo test
--workspace` 74/74 (sin cambios de Rust en esta porción). `npm run
lint` y `svelte-check` limpios.

**Pendiente** (fuera de esta porción, ver DOCUMENT_DESIGN.md §Tablas con
fórmulas): Tab dentro del campo de un cálculo (hoy hace foco del
navegador, no celda siguiente — es un `<input>` nativo fuera del
contenido editable de ProseMirror); prueba dedicada de paginación de una
fila con un cálculo adentro; copiar/pegar una tabla con celdas de
cálculo.

## M11: gráfica de función, primera porción (esta sesión)

Pedido: "Sigue" — con M10 cerrado, el siguiente tramo acordado era M11
(graficación 2D de funciones y datasets, ROADMAP.md punto 7). Esta
porción ataca la pieza más simple y demostrable: `y = f(x)` en un rango.

**Decisión de diseño, antes de escribir código** (detalle completo y
alternativas consideradas en [ADR-0010](adr/0010-function-plots.md)): SVG
propio, construido a mano, sin ninguna librería de gráficos (Chart.js,
D3, Plotly…) — el caso de uso (una curva 2D estática por documento) no
necesita lo que esas librerías resuelven (series interactivas, zoom/pan,
miles de puntos), y una la habría obligado a pelear contra la estética ya
establecida (skill `professional-desktop-ui`) y el presupuesto de
RAM/dependencias (CLAUDE.md). El muestreo numérico sí es núcleo real: un
módulo nuevo, `crates/engineering-core/src/plot.rs`
(`sample_function`), que reusa el parser/evaluador del cálculo vivo
(`expression.rs`) — nunca álgebra duplicada en TypeScript (ADR-0001).

**Qué hay**: bloque "Gráfica" (Insertar › Contenido científico, icono
`ChartLineIcon`), con una cabecera editable (`f(x) = <expresión> Desde
<desde> Hasta <hasta>`, por defecto `sin(x)` entre -10 y 10) y un lienzo
SVG debajo. Cada gráfica se evalúa SOLA (expresión + rango propios, sin
variables de otros bloques todavía — ver "Pendiente"), a diferencia de
`CalculationExtension`, que sí necesita un plugin compartido porque
participa de un grafo con el resto del documento. Un punto fuera de
dominio (`1/x` en `x=0`) corta la curva en dos tramos en vez de romper el
resto o dibujar a través del hueco. Nuevo comando Tauri `evaluate_plot`,
que localiza el mensaje de error del núcleo antes de cruzar a
TypeScript — el cliente nunca inventa un texto de diagnóstico. Esquema de
archivo 6 → 7 (`div[data-plot]`); sin migración real que escribir (un
archivo sin gráficas se comporta igual que antes).

**Verificación**: `cargo test --workspace` 80/80 (6 pruebas nuevas en
`plot.rs`: muestreo correcto, error de parseo una sola vez, error de
dominio en un punto sin romper el resto, constantes, nombre no definido,
`steps=0` tratado como 1). `plot.spec.ts` (nuevo): inserción y cableado
con `evaluate_plot` simulado, 6 pruebas incluida una de axe (WCAG 2
A/AA) con la curva trazada y con un error visible — todas 18/18 en
repetición ×3. Suite completa: 302/304 (2 fallan, `zoom.spec.ts` a 50 %/
200 % de zoom — intermitentes de antes, ya documentadas, sin relación).
`cargo clippy --workspace`, `npm run lint` y `svelte-check` limpios.
**Nativo** (`scripts/native-plot-check.mjs`, motor de layout/cálculo real
de WebView2, captura en `docs/screenshots/plot-native.png`): una
parábola (`x^2` entre -2 y 2) traza una sola curva; `1 / x` entre -1 y 1
se corta en dos ramas justo en `x=0`; una expresión que no parsea (`x
+`) muestra el diagnóstico real del núcleo, no uno inventado.

**Pendiente** (fuera de esta porción, ver ADR-0010 §Pendiente):
referenciar una variable de otro cálculo del documento (necesita
integrarse con el grafo de `sheet.rs`, no solo con el evaluador);
datasets (puntos propios, no una función); gráficos estadísticos;
personalización (color, título, ejes, resolución, ticks intermedios);
integración con el inspector de propiedades.

## M11: referenciar una variable de otro cálculo, segunda porción (esta sesión)

Pedido: "Seguir en M11" — tras cerrar la primera porción de M11, el
usuario eligió profundizar M11 (en vez de pasar a M12) entre las dos
opciones ofrecidas. De lo pendiente en ADR-0010, esta porción ataca
referenciar una variable de otro cálculo (`y = R * x`): es lo que más
valor de dominio demuestra (un ingeniero normalmente grafica una
magnitud YA definida en el documento, no solo una función aislada) y lo
que obliga a la integración arquitectónica real que quedó señalada como
pendiente (con el grafo de `sheet.rs`, no solo el evaluador de
expresiones) — datasets/estadísticos/personalización no tienen esa
dependencia y quedan igual de disponibles después.

**Diseño**: la gráfica se integra con `sheet.rs` sin convertirse ella
misma en un nodo más del grafo de cálculo (no define nada, no tiene
`id` que otros bloques puedan referenciar) — nuevo
`sheet::resolve_plot_context(blocks, scope, page, sweep_name, names)`
evalúa el documento una vez y resuelve cada nombre que usa la gráfica
(salvo la variable que recorre) con la MISMA cascada de alcance que un
cálculo (privada → pública → global); el primer nombre que no resuelve
detiene la gráfica entera (su diagnóstico), nunca un valor parcial.
`plot::sample_function` gana un parámetro `context` para esos nombres
(constante entre muestras, a diferencia de la variable que sí cambia por
punto) — `plot.rs` sigue sin saber nada de documentos ni capítulos, la
resolución real vive en `sheet.rs`. El comando Tauri `evaluate_plot`
(uno por gráfica) se reemplaza por `evaluate_plots` (por lotes, igual
que `evaluate_sheet`): el frontend manda TODOS los cálculos y TODAS las
gráficas juntos, y el documento se resuelve una sola vez compartida
entre todas. Del lado TypeScript, `PlotExtension.ts` deja de evaluarse
sola por nodo: un plugin compartido nuevo (`plotPlugin`, mismo patrón
que `sheetPlugin` de `CalculationExtension`) recoge el documento entero
tras cada cambio (`documentSheet.ts`, nuevo, un solo recorrido
compartido entre ambas extensiones) y guarda el resultado en
`plotResults.svelte.ts` (nuevo store, paralelo a
`calculationResults.svelte.ts`). Efecto importante: una gráfica ahora se
vuelve a trazar sola cuando cambia el CÁLCULO que referencia, no solo
cuando se edita ella misma.

**Verificación**: `cargo test --workspace` 90/90 (3 pruebas nuevas en
`plot.rs` para `context`/`variables_of`, 6 nuevas en `sheet.rs` para
`resolve_plot_context`: pública del propio capítulo, privada de otra
página da "no definida", global desde cualquier capítulo, nombre que
nadie define, bloque con error da "depende de", nombre duplicado da
"depende de", magnitud con unidades en SI). `plot.spec.ts` actualizado
al comando por lotes (`evaluate_plots`) más una prueba nueva que
confirma que el frontend manda los cálculos del documento junto con la
gráfica — 14/14. Suite completa: 303/306 (3 fallan, `zoom.spec.ts` a 50
%/150 %/200 % de zoom — la misma intermitencia de antes, confirmada no
relacionada con una repetición ×2 de ese archivo solo). `cargo clippy
--workspace`, `npm run lint` y `svelte-check` limpios. **Nativo**
(`scripts/native-plot-refs-check.mjs`, nuevo, motor de cálculo real de
WebView2, captura en `docs/screenshots/plot-refs-native.png`): un
cálculo `R := 4.7` con una gráfica `R * x` debajo traza con el valor
real (sin error); cambiar el cálculo a `R := 10` SIN tocar la gráfica
vuelve a trazar la curva sola, con los puntos cambiados — confirma la
reactividad del plugin compartido; referenciar `NoExiste * x` muestra
"no está definida", el diagnóstico real del núcleo. `native-plot-check.mjs`
(primera porción) se volvió a correr sin cambios: sigue dando los mismos
resultados, sin regresión.

**Pendiente** (fuera de esta porción, ver ADR-0010 §Pendiente):
referencia calificada por capítulo (`capítulo.nombre`) y referencias por
id que sobreviven a un renombrado, ninguna de las dos desde una gráfica
todavía; datasets, gráficos estadísticos y personalización (sección
siguiente para datasets, hecho en esta misma sesión).

## M11: dataset de puntos propios, tercera porción (esta sesión)

Pedido: "M11 y M12" — el usuario pidió seguir en ambos (no elegir uno). De
lo pendiente en ADR-0010, esta porción ataca datasets (puntos propios, no
una función): es lo siguiente en el backlog del roadmap y, a diferencia de
referencia calificada/por id (sin caso real todavía), es alcance central
de M11 que un ingeniero usa de verdad (graficar mediciones, no solo una
fórmula). M12 se abre en paralelo con su ADR de arquitectura (ver abajo),
dejando su primera porción de código para el siguiente paso.

**Diseño**: el mismo bloque de gráfica alterna, con un selector "Tipo" en
la cabecera, entre "Función" (lo de antes) y "Datos" — nunca un tipo de
nodo nuevo, porque ambos comparten cabecera, lienzo SVG y reactividad.
Nuevo `engineering_core::plot::parse_points(source) ->
Result<Vec<DataPoint>, PointsError>`: una línea por punto, `x, y` (coma
y/o espacio); nunca pasa por `expression.rs` — un dataset no es álgebra,
son los números que alguien escribió. La primera línea con una forma
distinta a "dos números" detiene TODO el dataset con su diagnóstico
(número de línea incluido, bilingüe vía `message(lang)`, mismo patrón que
`EvalError`/`SheetError`). `evaluate_plots` gana `kind`/`points` en su
DTO de petición (retrocompatible: `kind` por defecto `"function"`); para
`kind == "dataset"` el handler llama a `parse_points` directo, sin tocar
`sheet.rs` — sin poder referenciar un cálculo del documento desde un
dataset todavía (sin caso real que lo pida). Del lado TypeScript,
`PlotNode` gana `kind`/`points`; el dibujo de un dataset no tiene un
dominio continuo (`from`/`to`) que fije el eje X como una función: los
límites de AMBOS ejes se calculan de los propios puntos. Se dibujan como
marcadores (`<circle class="plot-point">`), nunca como una curva continua
— el orden de las filas no implica una curva; la casilla "Unir puntos"
agrega el polígono que los conecta SIN quitar los marcadores. El marco
común (borde, ejes en 0, etiquetas de las 4 esquinas) se factorizó
(`drawFrame`) para compartirlo entre función y dataset, en vez de
duplicarlo. Atributos del nodo aditivos (`kind`, `points`, `connect`), sin
cambio de esquema (igual criterio que el salto de página manual de M05).

**Verificación**: `cargo test --workspace` 97/97 (7 pruebas nuevas en
`plot.rs` para `parse_points`: comas, espacios, líneas en blanco
ignoradas, espacios de más recortados, dataset vacío, línea inválida con
su número, línea con tres números también rechazada). `plot.spec.ts`
13/13 (5 pruebas nuevas: alternar tipo oculta/muestra los campos
correctos, un dataset manda sus puntos y se dibuja como marcadores sin
curva, "Unir puntos" agrega la curva sin quitar los marcadores, un
dataset vacío/mal formado muestra el error real sin marcadores, axe sin
violaciones con un dataset trazado y unido). Un defecto de CSS real
encontrado y corregido durante esta verificación: la regla que daba
`display:flex` a los grupos de campos de la cabecera tenía más
especificidad que la regla `[hidden] { display:none }` del navegador, así
que alternar a "Datos" no ocultaba de verdad los campos de función
(visibles solo por CSS aunque `hidden` estuviera puesto) — corregido
acotando esa regla con `:not([hidden])`. Suite completa: 310/311 (falla `zoom.spec.ts` a 150 % de zoom — la misma
intermitencia pre-existente, sin relación con cálculo ni gráficas,
documentada ya en la segunda porción). `cargo clippy --workspace`,
`npm run lint` y `svelte-check` (0/3423 archivos con problemas) limpios.
**Nativo** (`scripts/native-plot-dataset-check.mjs`, nuevo, motor real de
WebView2, captura en `docs/screenshots/plot-dataset-native.png`): tres
puntos reales (`0,0 / 1,1 / 2,4`) se dibujan como tres marcadores sin
curva; activar "Unir puntos" agrega el polígono real SIN quitar los
marcadores (3 círculos + 1 polígono); una línea mal formada (`hola`)
muestra el diagnóstico real del núcleo con su número de línea
("Line 2 is invalid: 'hola' (expected 'x, y')", interfaz en inglés en esa
sesión del navegador — el mismo mensaje bilingüe real, no inventado).
`native-plot-check.mjs` y `native-plot-refs-check.mjs` (primera y segunda
porción) se volvieron a correr sin cambios: mismos resultados, sin
regresión.

**Pendiente** (fuera de esta porción, ver ADR-0010 §Pendiente):
referenciar un cálculo del documento desde un dataset; gráficos
estadísticos; personalización (color, título, ejes, resolución, ticks
intermedios); integración con el inspector de propiedades.

## M11: personalización de gráficos, cuarta porción (esta sesión, ADR-0010)

Pedido del usuario: "core robusto e inquebrantable, mejor que Word" —
tras aclarar que esto significaba seguir el rumbo ya trazado (M11/M12) y
no un cambio de foco hacia el endurecimiento del núcleo Rust, eligió
"M11: personalización de gráficos" entre las piezas concretas pendientes
de ambos milestones. De las cuatro cosas que ADR-0010 agrupaba bajo
"Personalización" (color, título, etiquetas de eje, número de muestras,
ticks intermedios), esta porción ataca las tres primeras — las otras dos
tocan el comando Tauri o necesitan lógica de escala de ejes nueva, un
"right-sizing" deliberado documentado en la ADR.

**Diseño**: cuatro atributos nuevos en `Plot`, aditivos y vacíos por
defecto (`title`, `xLabel`, `yLabel`, `color`) — un archivo guardado
antes de esta porción abre con el mismo aspecto exacto. Los controles
viven en una fila nueva de la cabecera, compartida entre `kind:
"function"` y `kind: "dataset"` (la personalización no depende del tipo
de gráfica), con `<input type="color">` nativo para el color — sin
selector propio ni librería de gráficos, mismo criterio que el resto de
ADR-0010. `color` vacío sigue usando la clase CSS de siempre
(`--document-accent`); con un valor, se aplica inline (`style`) solo a
la curva/los puntos, nunca a los ejes/borde/ticks. El viewBox del SVG
crece dinámicamente (`plotArea()`, nuevo) solo del lado donde
`title`/`xLabel`/`yLabel` no están vacíos — una gráfica sin nada
personalizado ocupa exactamente el mismo espacio que antes de esta
porción. `toViewBox`/`drawFrame` pasan a recibir el área real de trazado
en vez de asumir un `VIEW_W`/`VIEW_H` fijos.

**Verificación**: `app/tests/e2e/plot.spec.ts` 23/23 (10 pruebas nuevas:
color aplicado a la curva, swatch por defecto con el color real —
Important, ver abajo —, deshacer un cambio de color en un paso, un
color no aparece con un error del núcleo, título agrega/quita su franja
del viewBox, etiquetas de eje se dibujan cuando no están vacías y
muestran placeholder cuando sí lo están — segundo Important —, la
personalización sobrevive a cambiar entre función y dataset, axe sin
violaciones con todo personalizado a la vez). Suite completa: 354/354,
lint/svelte-check limpios. Verificado con el núcleo real en la app
nativa (`scripts/native-plot-personalization-check.mjs`, captura en
`docs/screenshots/plot-personalization-native.png`): viewBox exacto
"0 0 560 260" sin personalizar, "0 0 576 304" con título + ambas
etiquetas, "0 0 576 280" tras borrar solo el título (la franja
correspondiente desaparece sola, las demás permanecen); título,
etiquetas y color `#e8590c` reales en el SVG.

**Revisión final** (subagente, modelo opus, sin contexto previo): sin
hallazgos Critical. Dos Important corregidos con RED→GREEN: (1) el
swatch de color sin personalizar mostraba `#1f6feb` (un azul inventado)
en vez de `--document-accent` real (`#315d70`), mintiendo sobre el
aspecto real de la curva; (2) las etiquetas de eje X/Y vacías no tenían
placeholder, sin ninguna pista visual de para qué sirven. Diez hallazgos
Minor ledgereados y no corregidos (deferral deliberado, no un hueco sin
decidir): sin forma de volver el color al default salvo deshacer; dos
pruebas que podrían fortalecerse (undo no revisa el swatch, "borrar
título" no confirma el estado intermedio, "color con error" no prueba el
camino más significativo); el viewBox no se resetea en el camino de
error (sin efecto visible real, el SVG no dibuja nada ahí); el título se
centra en el ancho total en vez del marco real cuando hay etiqueta Y
(corrido unos px, visible en la captura); con etiqueta Y puesta el
`.plot-canvas` sigue con `max-width: 560px` fijo (encoge la gráfica
~3 % de más) y los inputs de etiqueta usan `width` fijo en vez de
`min-width` (recortan el texto largo EN EL INPUT, aunque el dato
guardado y lo dibujado en el SVG sean correctos); el SVG sigue con
`aria-label` fijo pese a un título visible (mitigado: el valor sigue
accesible vía el input); `FILE_FORMAT.md` no documenta los cuatro
atributos nuevos (hueco preexistente, ya tampoco documentaba los de la
tercera porción).

**Pendiente** (fuera de esta porción, ver ADR-0010 §Pendiente):
referencia calificada por capítulo y por id desde una gráfica;
referenciar un cálculo desde un dataset; gráficos estadísticos; número
de muestras configurable; ticks intermedios reales; integración con el
inspector de propiedades; los diez hallazgos Minor de la revisión final
de arriba.

## M12: diagramas vectoriales, arquitectura y primera porción (esta sesión, ADR-0011)

El usuario pidió seguir en M11 Y pasar a M12, no elegir uno. M12 es un
motor completo (geometría, selección, transformaciones, snapping,
conectores, propiedades, serialización) — del tamaño de M11 entero o
mayor, así que esta sesión lo ABRE con la decisión de arquitectura
(ADR-0011) y, confirmado con "Si m12", sigue con su primera porción de
código en la misma sesión — "cambios pequeños y coherentes" (CLAUDE.md)
sigue aplicando: la porción implementada es deliberadamente la más
simple posible (formas sueltas, sin snapping ni restricciones), no todo
M12 de una pasada.

**Decisión** (ADR-0011, detalle completo ahí): SVG propio, sin librería de
diagramas — mismas razones que ADR-0010 (caso de uso estático, sin
presupuesto de GPU/bundle, consistencia visual, y una librería genérica
de todas formas no modela objetos semánticos con propiedades/relaciones,
que es el problema real que pide la skill `engineering-diagrams`). El
modelo de objetos (geometría, snapping, restricciones, valores con
unidad) vive en Rust EN CUANTO exista álgebra real que resolver — no
antes: una forma simple sin restricciones es solo coordenadas, igual
criterio YAGNI que ya evitó tocar Rust para la primera porción de tablas
(M10). La interacción de arrastre en vivo se queda en TypeScript (vista
previa local, sin round-trip a Rust por cada mouse-move); solo el commit
final de una transformación se valida contra el modelo real cuando ese
modelo exista.

**Primera porción implementada**: `DiagramExtension.ts` (nuevo) — nodo
átomo `diagram` (misma familia que `calculation`/`plot`), con un
rectángulo y una línea como formas disponibles, guardadas como JSON en un
único atributo (`shapes`, aditivo, sin cambio de esquema). Clic en una
forma la selecciona (resaltado punteado) y muestra sus valores exactos;
clic en el lienzo vacío deselecciona. Arrastrar mueve una forma con vista
previa LOCAL mientras se arrastra (`renderShapes(preview)`, sin tocar el
documento) y confirma con una única transacción al soltar — un solo paso
de deshacer por arrastre. Cada campo numérico (X/Y/Ancho/Alto o
X1/Y1/X2/Y2) confirma al teclear, sin debounce, igual que `from`/`to` de
una gráfica. La selección (estado de interfaz, no un atributo del nodo) se
guarda en un `Map` a nivel de módulo por id del diagrama — no por
instancia de `NodeView` — para sobrevivir a que ProseMirror reconstruya la
vista (encontrado deshaciendo justo después de arrastrar). Sin ningún
cambio en `engineering-core`: no hay álgebra real todavía (geometría
pura), consistente con la Decisión de ADR-0011.

**Defecto real encontrado y corregido** (fuera del diagrama en sí):
agregar un quinto comando ("Diagrama") al grupo "Contenido científico"
del ribbon recortaba ese grupo a 1024×600
(`ribbon-responsive.spec.ts`). Causa real: `CollapsibleRibbon.svelte`
comparaba el ancho disponible contra el `clientWidth` de
`.ribbon-content` tal cual, sin descontar el `padding` horizontal propio
del contenedor (8 px reales — `var(--space-2)` a cada lado — que
`clientWidth` incluye pero los grupos no pueden usar). Un defecto
pre-existente, enmascarado hasta ahora por tener margen de sobra; recién
visible al acercarse al límite con un comando más. Corregido restando ese
padding antes de decidir si un grupo entra completo
(`CONTENT_PADDING_X`); el umbral hand-tuned de
`ribbon-overflow.spec.ts` (Portapapeles/Fuente/Documento en la galería)
se corrió de 250 a 260px en consecuencia, con el porqué documentado en un
comentario ahí mismo.

**Verificación**: `app/tests/e2e/diagram.spec.ts` (nuevo) 10/10 (selección,
deselección, arrastre con un solo paso de deshacer, entrada numérica
exacta, agregar/eliminar rectángulo y línea, axe sin y con selección,
comando deshabilitado sin documento). Las 47 pruebas de
`ribbon-responsive.spec.ts`/`ribbon-overflow.spec.ts`/`ribbon-tabs.spec.ts`/
`ribbon-home.spec.ts`/`ribbon-math.spec.ts` en verde tras el fix del
padding. Suite completa: 320/321 (el único fallo es la intermitencia
pre-existente de `zoom.spec.ts` a 150 % de zoom, documentada ya en la
segunda porción de M11, sin relación). `cargo test --workspace` (97/97,
sin cambios — esta porción no tocó Rust), `cargo clippy --workspace`,
`npm run lint` y `svelte-check` (0/3425 archivos con problemas) limpios.
**Nativo** (`app/scripts/native-diagram-check.mjs`, nuevo, captura en
`docs/screenshots/diagram-native.png`): insertar, seleccionar (`X=40
Y=40` reales), arrastrar con el mouse real de WebView2 (`X=90 Y=70`),
deshacer (`X=40 Y=40` de nuevo), editar "Ancho" a 300 y confirmar que el
`<rect>` real del SVG lo refleja, agregar y eliminar una línea. Los tres
scripts nativos de gráficas (M11) se volvieron a correr sin cambios:
mismos resultados, sin regresión del fix del ribbon.

**Pendiente** (fuera de esta porción, ver ADR-0011 §Pendiente): snapping
a otros objetos y a ángulos notables, conectores entre objetos,
restricciones explícitas, cotas y ángulos con valor real (`Quantity`),
integración con el inspector de propiedades, serialización estable cuando
el modelo deje de ser solo geometría.

## M12: snapping a grilla, segunda porción (esta sesión)

Pedido: "Seguir en M12" tras cerrar la primera porción. De lo pendiente en
ADR-0011, esta porción ataca snapping a grilla: es el ítem del checklist
de la skill `engineering-diagrams` que todavía faltaba por completo
("¿Hay snapping a grilla/objetos/ángulos... ?") y, a diferencia de
conectores/restricciones/cotas (que piden un modelo de relaciones o
unidades que no existe todavía), es la pieza más simple de implementar
sobre lo que ya hay: arrastrar una forma.

**Diseño**: arrastrar una forma ajusta su punto de ancla (la esquina de
un rectángulo, el primer extremo de una línea) al múltiplo de grilla más
cercano (`GRID_SIZE = 20`, `Math.round(v / GRID_SIZE) * GRID_SIZE`); el
resto de la forma se traslada la misma distancia exacta (nunca se snapea
cada extremo por separado), así que su tamaño/ángulo no cambia por el
redondeo. La grilla se dibuja como un `<pattern>` SVG (un punto, repetido
por el propio navegador) en vez de un punto por intersección a mano. La
entrada numérica de los campos sigue sin snapping, a propósito.

**Decisión revisada (enmienda a ADR-0011)**: el ADR original agrupó
snapping junto con restricciones/cotas como algo que, en cuanto
existiera, iría a Rust. Implementarlo de verdad mostró que esa previsión
era demasiado amplia para ESTE caso: redondear a un múltiplo de grilla no
es álgebra de negocio con unidades, y para que el snapping se sienta en
vivo (enganchar mientras se arrastra, no recién al soltar) el cálculo
tiene que correr en cada `mousemove` — exactamente el round-trip por
frame que el propio ADR ya había descartado por rendimiento. Documentado
como enmienda explícita en ADR-0011 (no se calla el cambio de criterio):
snapping a grilla se queda en TypeScript; el criterio real para Rust es
más angosto (una cantidad con significado de dominio — unidad física,
restricción entre objetos —, no el solo hecho de "ajustarse a un valor
más prolijo").

**Verificación**: `app/tests/e2e/diagram.spec.ts` 12/12 (2 pruebas
nuevas: la grilla es visible; arrastrar por un desplazamiento que NO es
múltiplo de grilla —53,27— termina en el punto de grilla más cercano
—100,60—, no en 93,67, prueba de que el snapping actúa de verdad y no
solo coincide con el redondeo de otro test). `cargo test --workspace`
(97/97, sin cambios), `cargo clippy --workspace`, `npm run lint` y
`svelte-check` limpios. Suite Playwright completa: 321/323 (los dos
fallos son la intermitencia pre-existente de `zoom.spec.ts`, en zooms
distintos según la corrida — confirmado no relacionado con
`--repeat-each=2` solo sobre ese archivo). Verificado primero a mano en
el navegador embebido del shell (dev server): arrastrar a un punto no
alineado deja el rectángulo en X/Y múltiplos de 20 reales, con la grilla
visible detrás. **Nativo** (`native-diagram-check.mjs`, extendido con el
mismo arrastre no alineado —53,27— contra el motor real de WebView2,
captura actualizada en `docs/screenshots/diagram-native.png`): termina en
`X=100 Y=60` (no en 93,67), con la grilla de puntos real detrás. Los tres
scripts nativos de gráficas (M11) se volvieron a correr sin cambios:
mismos resultados, sin regresión.

## M12: snapping a otras formas, tercera porción (esta sesión)

Pedido: "Seguir en M12" otra vez, tras cerrar la segunda porción. De lo
pendiente en ADR-0011, esta porción ataca snapping a otras formas
(bordes/esquinas): es el siguiente ítem del checklist de la skill
`engineering-diagrams` que faltaba, y extiende directamente la
infraestructura de snapping recién construida (misma arquitectura que la
grilla, sin requerir arrastre de extremos individuales como sí necesita
el snapping a ángulos notables).

**Diseño**: `snapAnchor(x, y, excludeId)` busca, entre TODAS las demás
formas, la esquina (rectángulo, 4 puntos) o extremo (línea, 2 puntos) más
cercano al punto de ancla que se arrastra; si hay alguno a menos de
`SNAP_RADIUS` (12 unidades), gana sobre la grilla — alinear con algo que
ya está dibujado suele ser más útil que un múltiplo de grilla arbitrario,
incluso si ese múltiplo quedara técnicamente más cerca. Sin ninguna forma
dentro del radio, cae a la grilla exactamente como antes. Mismo criterio
que la Enmienda de la segunda porción: son distancias entre coordenadas
sueltas sin unidad, así que se queda en TypeScript — no hay nada que
justifique un módulo de Rust todavía.

**Verificación**: `app/tests/e2e/diagram.spec.ts` 13/13 (1 prueba nueva:
una segunda forma colocada a propósito fuera de grilla —esquina en 77,
143— y un arrastre de la primera que engancha a esa esquina exacta, no a
la grilla más cercana —80, 140—, prueba de que el snapping a objetos
gana de verdad sobre el de grilla). `cargo test --workspace` (97/97, sin
cambios), `cargo clippy --workspace`, `npm run lint` y `svelte-check`
limpios. Suite Playwright completa: 323/324 (el único fallo es la misma
intermitencia pre-existente de `zoom.spec.ts`, esta vez a 50 % de zoom —
confirma que rota entre niveles de zoom según la corrida, no es un nivel
específico el que falla). **Nativo** (`native-diagram-check.mjs`,
extendido con una segunda forma chica fuera de grilla —esquina real en
403, 197— y un arrastre de la primera que engancha a esa esquina exacta
contra el motor real de WebView2, captura actualizada en
`docs/screenshots/diagram-native.png`): mismo resultado que en
Playwright. Los tres scripts nativos de gráficas (M11) se volvieron a
correr sin cambios: mismos resultados, sin regresión.

## M12: conectores entre formas, cuarta porción (esta sesión, ADR-0011)

Pedido: continuar M11/M12 (rumbo ya decidido); eligió M12 → conectores
(recomendado) sobre snapping a ángulos/gráficos estadísticos/
personalización. Dos decisiones de diseño tomadas con el usuario antes de
implementar: (1) modelo de anclaje centro a centro recortado al borde
(no coordenadas fijas, para que el conector siga a la forma si cambia) y
(2) interacción de creación con un botón "Conectar" + dos clics (mismo
patrón que "Agregar rectángulo"/"Agregar línea", en vez de manijas de
conexión arrastrables tipo Visio/draw.io) — ver ADR-0011 §Cuarta porción
para el detalle completo y el por qué de cada decisión.

**Diseño**: `ConnectorShape` (`id`, `kind: "connector"`, `fromId`,
`toId`) sin coordenadas propias — sus dos puntos se calculan en cada
render (`connectorEndpoints`/`connectorAnchor`, intersección rayo-borde
del rectángulo o punto medio de una línea), nunca se guardan. Borrar una
forma borra también sus conectores en la misma transacción
(`withoutShape`). Sin módulo de Rust (mismo criterio de la Enmienda:
geometría de interacción sin unidad ni restricción que resolver).

**Verificación**: `app/tests/e2e/diagram.spec.ts` pasó de 13 a 22 pruebas
(9 nuevas: creación recortada al borde con verificación numérica exacta,
resaltado de la forma pendiente —incluida cuando ya estaba seleccionada
de antes, un bug real encontrado y corregido en la revisión final—,
autoconexión ignorada, cancelar con clic en lienzo vacío, borrado en
cascada con DOS conectores, seleccionar y borrar un conector sin tocar
las formas, deshacer la forma pendiente a mitad del modo sin dejar un
conector huérfano, y axe con el modo activo). Suite Playwright completa:
344/344 (sin la intermitencia de `zoom.spec.ts` esta corrida). `npm run
lint` y `svelte-check` limpios. **Revisión final de toda la rama**
(subagente en modelo más capaz, ADR-0011 §Cuarta porción + Review Focus
del plan): sin hallazgos Critical; dos Important reales, corregidos con
TDD en esta misma sesión — el resaltado de "pendiente" quedaba tapado
por una selección previa, y el primer test de creación de conector
afirmaba probar el undo sin la espera de `newGroupDelay` que sí usan los
demás tests de esta porción (confirmado empíricamente: sin esa espera un
solo Ctrl+Z borraba las DOS formas junto con el conector, y la aserción
original pasaba igual, vacíamente). Varios hallazgos Minor diferidos sin
tocar código (conectores duplicados permitidos, sin Escape para cancelar
el modo, el botón "Conectar" sigue habilitado con menos de dos formas
conectables, ancho/alto negativo deja el punto de anclaje fuera del
rectángulo visible, formas superpuestas pueden dar un conector cruzado,
un detalle de especificidad CSS entre `:hover` y el estado activo del
botón) — ninguno es una regresión ni un hueco de lo que esta porción
promete, quedan como mejoras futuras.

**Pendiente, fuera de esta porción**: verificación visual en la app
nativa (`app.exe` release) — el binario se reconstruyó pero WebView2
devolvió un error de navegación (`chrome-error://chromewebdata/`) no
diagnosticado del todo; parece un problema de perfil/entorno de WebView2
de este binario de desarrollo, no del código (nada en Rust/TypeScript ni
en la suite Playwright lo señala). El script
`app/scripts/native-diagram-connector-check.mjs` queda listo para
correrse en una sesión futura con el entorno despejado.

## M12: manijas de extremo y snapping a ángulos, quinta porción (esta sesión, ADR-0011)

Pedido del usuario: "Otra pieza de M11/M12" tras cerrar la cuarta
porción de M11 (personalización de gráficos) — eligió "M12: snapping a
ángulos notables" entre las piezas concretas pendientes de ambos
milestones. El propio ADR-0011 ya anotaba el prerrequisito: el snapping
a ángulos "necesita antes poder arrastrar un EXTREMO de una línea por
separado (hoy solo se traslada entera)" — esta porción construye las
dos cosas juntas.

**Diseño**: dos manijas visibles (`diagram-line-handle`, cuadrados de
8×8) aparecen en los extremos de una línea seleccionada (decisión
tomada con el usuario: manijas visibles, mismo patrón que Word/Fusion
360, en vez de un radio de agarre invisible). Arrastrar una manija mueve
SOLO ese extremo (`dragging.endpoint`); el cuerpo de la línea sigue
moviendo la línea entera, sin cambios. El ángulo resultante se fija a un
múltiplo de 45° (tolerancia 6°) solo cuando NINGUNA esquina de otra
forma está más cerca (`snapAnchor` gana `snappedToShape` para
distinguir los dos casos); la distancia real del cursor al extremo fijo
se conserva, nunca se redondea a grilla. Pura aritmética de interacción
en TypeScript, sin módulo de Rust (mismo criterio que el resto del
snapping, ADR-0011 §Enmienda).

**Verificación**: `app/tests/e2e/diagram.spec.ts` 35/35 (10 pruebas
nuevas: manijas visibles solo con la línea seleccionada, arrastrar una
manija mueve solo ese extremo, deshacer en un paso, ángulo cercano a 45°
se fija exacto, una esquina de otra forma gana sobre el ángulo si
compiten, un ángulo lejano cae a la grilla sin ajustar, cada manija usa
el extremo OPUESTO como ancla, arrastrar sobre el extremo fijo no
rompe nada, axe sin violaciones con las manijas visibles). Suite
completa: 367/367, lint/svelte-check limpios. Verificado con el mouse
real en la app nativa (`scripts/native-diagram-angle-snap-check.mjs`,
capturas en `docs/screenshots/diagram-angle-snap-native-*.png`):
arrastrar cerca de 45° fija el ángulo exacto (230.017, 190.017 respecto
a 200,160); arrastrar la misma manija a 1-3px de la esquina del
rectángulo da la esquina exacta (200,140), confirmando que gana sobre
el ángulo.

**Revisión final** (subagente, modelo opus, sin contexto previo): sin
hallazgos Critical. Cuatro Important corregidos con RED→GREEN: (1) las
manijas se dibujaban por forma, así que una forma agregada DESPUÉS de
la línea (con una esquina coincidiendo con el extremo de la línea, un
caso real al encadenar líneas) tapaba la manija para el mouse — ahora
se dibujan en un pase final, siempre encima; (2) los ángulos de
90°/180°/270° dejaban un residuo real de coma flotante
(`Math.cos(π/2) ≈ 6.12e-17`) guardado y mostrado en el campo
("200.00000000000003") — ahora usan vectores unitarios exactos para
esos cuatro ángulos; (3) un clic sin arrastre (p. ej. reseleccionar la
línea) volvía a aplicar snap y desplazaba una posición ya ajustada a
ángulo de vuelta a la grilla — ahora un `dx=dy=0` deja la forma intacta;
(4) el snapping podía colapsar un extremo exactamente sobre el otro
(línea de longitud cero, invisible y sin área de clic, sin
`stroke-linecap`) cuando el cursor nunca estuvo ahí — ahora usa el
punto crudo del cursor en ese caso. Tres hallazgos Minor ledgereados y
no corregidos (deferral deliberado): un comentario desactualizado sin
efecto funcional; una prueba de "esquina gana sobre ángulo" que podría
fortalecerse con una esquina fuera de grilla; y la misma suposición de
escala 1:1 pantalla↔viewBox que ya usaban las pruebas de snapping
anteriores a esta porción (no es nuevo).

**Pendiente** (fuera de esta porción, ver ADR-0011 §Pendiente):
redimensionar un rectángulo con manijas (hoy solo una línea las tiene);
guía visual al enganchar con otra forma o con un ángulo notable (el
enganche es real pero silencioso en los dos casos); un modo para
desactivar el snapping y tamaño de grilla configurable; arrastrar desde
el borde de una forma para crear un conector; restricciones explícitas;
cotas con unidad real; integración con el inspector de propiedades; los
tres hallazgos Minor de la revisión final de arriba.

## M11: gráfico de barras, quinta porción (esta sesión, ADR-0010)

Pedido del usuario: "Otra pieza de M11/M12" tras cerrar la quinta
porción de M12 (manijas y snapping a ángulos) — entre M11 (gráficos
estadísticos) y M12 (redimensionar con manijas), eligió M11, y dentro de
"gráficos estadísticos" (barras, dispersión con regresión) eligió
empezar por barras: autocontenido, sin álgebra real nueva en Rust, a
diferencia de la regresión lineal (mínimos cuadrados), que queda para
una porción futura.

**Diseño**: tercer `kind`, `"bars"`, en la MISMA cabecera que ya
alternaba función/dataset — reusa el campo de texto de un dataset
(`points`, sin atributo nuevo en el nodo) con una placeholder distinta
("etiqueta, valor") y oculta "Unir puntos" (no aplica a barras). Nuevo
`engineering_core::plot::parse_bars`: una línea por barra, separada por
la ÚLTIMA coma (no la primera), para que una etiqueta con su propia
coma ("Final, fase 2, 42") siga funcionando. `PlotSampleDto` gana un
campo `label: Option<String>` en vez de un tipo de resultado paralelo.
El eje Y SIEMPRE incluye 0 como línea base real (`barYRange`, nunca
`withMargin`); el eje X es categórico, un carril por barra, sin ticks
numéricos (`drawFrame` gana `hideXTicks`).

**Verificación**: `crates/engineering-core/src/plot.rs` 22/22 (6 nuevas
de `parse_bars`). `app/tests/e2e/plot.spec.ts` 29/29 (9 nuevas). Suite
completa: 373/373, lint/svelte-check limpios. Verificado con el núcleo
real en la app nativa (`scripts/native-plot-bars-check.mjs`, captura en
`docs/screenshots/plot-bars-native.png`): tres barras reales (Enero=10,
Febrero=15, "Final, fase 2"=42) con línea base compartida en 0 y la
etiqueta con coma propia intacta; una línea mal formada muestra el
diagnóstico real del núcleo.

**Durante la implementación** (no en la revisión final) encontré y
corregí un bug real: `documentSheet.ts` (`PlotKind`) solo reconocía
`"function"|"dataset"`, así que `collectDocumentSheet` colapsaba
cualquier gráfica de barras a `"function"` ANTES de llegar al comando
Tauri — el `<select>` cambiaba a "Barras" en la UI, pero la petición
real al núcleo seguía pidiendo una función, y las 26 pruebas de
Playwright de ese momento pasaban igual (su mock ignora `kind`). El
mismo defecto existía en `parseHTML`/`renderHTML` del atributo `kind`
(solo persistía "dataset", nunca "bars") y se corrigió de paso.

**Revisión final** (subagente, modelo opus, sin contexto previo): sin
Critical. Le pedí explícitamente que revisara con independencia mi
propia conclusión sobre un segundo problema que encontré al verificar
en nativo (la UI seguía sin dibujar barras incluso después de la
corrección de arriba) — yo lo había atribuido a una caché vieja de
WebView2; el revisor la refutó con una causa más precisa y más seria:
el script nativo (mismo patrón que sus hermanos) reusa cualquier
`app.exe` que ya esté escuchando en el puerto 9333 en vez de arrancar
uno nuevo, y `browser.close()` sobre una conexión por `connectOverCDP`
nunca mata ese proceso — así que un rebuild que no puede enlazar
mientras el binario viejo sigue corriendo (típico en Windows) deja la
verificación probando el binario ANTERIOR sin ningún aviso. Acepté la
corrección: es un defecto real del arnés de verificación (no del
producto), y más grave que una caché porque podía repetirse en
cualquier corrida futura de cualquier script nativo. Cuatro Important
corregidos con RED→GREEN donde aplica: (1) la prueba de "solo valores
negativos" comparaba las dos barras ENTRE SÍ, una comparación
matemáticamente siempre verdadera sin importar si el rango es correcto
— corregida comparando contra el borde real del marco; (2) el script
nativo ahora mata cualquier `app.exe` previo antes de arrancar y cierra
el suyo al terminar; (3) la coma decimal española ("10,5") en un valor
de barra se malinterpreta en silencio como separador — fijada como
comportamiento conocido y PROBADO, no corregida con una heurística
frágil; (4) Ruling: el round-trip de persistencia de `kind` (guardar y
reabrir) no tiene ninguna prueba automatizada — ni para "bars" ni para
"dataset" (hueco preexistente desde la tercera porción); construir esa
infraestructura (no existe en toda la suite para NINGÚN `plugin:fs|
write_text_file`/`read_text_file` con contenido real) es una tarea
aparte, más grande que esta porción. Seis hallazgos Minor ledgereados y
no corregidos: rango degenerado `[0,0]` con todos los valores en 0;
etiquetas que se superponen con muchas barras o una muy larga; un valor
no finito (`NaN`/`inf`) desaparece en silencio (igual que ya pasa en
datasets); un parpadeo transitorio (~200 ms) del tipo anterior al
cambiar de tipo; wording de accesibilidad/i18n (el campo reusado dice
"Barras" en vez de "Datos de barras", el texto por defecto de un
gráfico nuevo no es el de barras, `color` sigue diciendo "de la curva");
sin prueba de Rust dedicada para la rama "bars" del comando (consistente
con el resto de ramas, tampoco la tienen).

**Pendiente** (fuera de esta porción, ver ADR-0010 §Pendiente):
referencia calificada por capítulo y por id desde una gráfica;
referenciar un cálculo desde un dataset o un gráfico de barras;
dispersión con regresión lineal (necesita álgebra real nueva: mínimos
cuadrados); número de muestras configurable; ticks intermedios reales;
integración con el inspector de propiedades; los seis hallazgos Minor de
la revisión final de arriba.

## M04: portapapeles real y cierre formal (esta sesión)

Pedido explícito del usuario: "terminemos de 4 a 7 formalmente" — cerrar
M04 a M07 con el mismo rigor que M02/M08/M09 (sin marcar nada completo
sin evidencia real, deferrals documentados y razonados, no huecos sin
decidir). Una auditoría previa (fork de investigación) encontró que M04
estaba funcionalmente completo salvo un hueco real y ya documentado en
RIBBON_SPEC.md: ni Copiar/Cortar/Pegar ni Buscar/Reemplazar existían como
comandos del ribbon — Ctrl+X/C/V ya funcionaban nativos (contenteditable
real del navegador), pero nunca se habían verificado con una prueba real,
y el propio RIBBON_SPEC.md explicaba por qué Pegar en particular se había
dejado afuera a propósito: un botón de Pegar necesita leer el
portapapeles del SISTEMA, no solo escribir en él, y ninguna de las dos
vías posibles (API web con permiso, o un plugin nativo de Tauri) estaba
verificada en la app real. El usuario eligió la opción de mayor alcance
("Agregar también al ribbon", no solo verificar lo nativo).

**Diseño**: Copiar y Cortar llaman a `document.execCommand("copy"/"cut")`
sobre la selección real del navegador — funciona en cualquier campo con
texto seleccionado (el editor, un campo del inspector), no solo en el
editor, y por eso, igual que Seleccionar todo, NO tienen atajo de teclado
propio registrado (el despachador global interferiría con Ctrl+C/X en un
campo de texto fuera del editor; el navegador ya los maneja nativos en
cualquier lado). Confirmado en esta sesión que el ribbon nunca le roba el
foco/selección a lo que esté seleccionado al pulsarse con el mouse (regla
ya existente de `professional-desktop-ui`), así que `execCommand` actúa
sobre la selección real sin que el clic del botón la arruine. Pegar
necesita leer el portapapeles del SISTEMA — se evaluó la API web
(`navigator.clipboard.readText()`, permiso sin UI verificada dentro de
WebView2, el motivo original por el que RIBBON_SPEC.md lo había dejado
afuera) contra el plugin nativo de Tauri
(`@tauri-apps/plugin-clipboard-manager`, verificado con Context7 antes de
instalarlo — JS: `writeText`/`readText`/`writeHtml`/`clear`, invoca
`plugin:clipboard-manager|read_text`; crate real `2.5.0`, no la rama
alfa `3.0.0` que aparece primero en una búsqueda sin filtrar). Se eligió
el plugin nativo: va directo al portapapeles del sistema operativo, sin
el baile de permisos del navegador. Limitación real y documentada: el
plugin solo expone lectura de texto plano (no hay `read_html` en sus
bindings de JS) — Pegar con formato queda fuera de este cierre, en
RIBBON_SPEC.md como deviación conocida.

**Verificación**: `app/tests/e2e/clipboard.spec.ts` (nuevo) 7/7 — Copiar
escribe la selección real en el portapapeles del sistema (confirmado
leyendo el portapapeles real con permisos de Playwright, no solo que el
comando "se ejecutó"); Cortar quita el texto del documento y lo deja en
el portapapeles; sin selección (cursor solo) ambos quedan deshabilitados;
Pegar inserta texto real del portapapeles (plugin nativo simulado, mismo
patrón de `invoke` que `evaluate_plots`); fuera de Tauri, Pegar queda
deshabilitado con motivo; sin documento abierto, los tres quedan
deshabilitados; axe sin violaciones con una selección activa. `cargo
check` limpio tras agregar `tauri-plugin-clipboard-manager` (Cargo.toml +
registrado en `lib.rs` + permiso `clipboard-manager:allow-read-text` en
capabilities), `npm run lint` y `svelte-check` limpios. Las 40 pruebas de
ribbon (`ribbon-responsive`, `ribbon-overflow`, `ribbon-home`,
`ribbon-tabs`) en verde tras agregar el nuevo grupo "Portapapeles" — esta
vez sin recortar nada (el fix del padding del ribbon, hecho en la sesión
de M12, ya dejó margen real). Suite completa: 330/331 (el único fallo es
la misma intermitencia pre-existente de `zoom.spec.ts`). **Nativo**
(`app/scripts/native-clipboard-check.mjs`, nuevo, captura en
`docs/screenshots/clipboard-native.png`): Copiar/Cortar deshabilitados
sin selección y habilitados con una; copiar un texto real y pegarlo en
otro lugar del documento lo reproduce exacto; cortar un párrafo entero LO
ELIMINA de verdad (no deja uno vacío — 2 párrafos a 1, comportamiento
correcto de un editor real, no un defecto) y pegarlo después confirma que
pasó por el portapapeles real, no que solo se borró. Un defecto real de
diseño de prueba encontrado y corregido durante esta verificación (no del
producto): el script original asumía que cortar un párrafo entero dejaba
uno vacío en su lugar y pegaba por índice fijo — reescrito para pegar
siempre al final del documento, resiliente a que cortar corra los
índices. Los scripts nativos de M11/M12 se volvieron a correr sin
cambios: sin regresión.

**Pendiente** (fuera de este cierre, ver RIBBON_SPEC.md): Pegar con
formato (necesitaría lectura de HTML del portapapeles, que el plugin no
expone todavía), Buscar/Reemplazar (no existe la función).

## M05: huérfanas/viudas de 3+ líneas — intento revertido (esta sesión)

Tercer intento documentado sobre este mismo problema (los dos anteriores,
ambos sobre el caso de 2 líneas, están en las secciones "M05: intento de
partir párrafos largos por líneas — revertido" y "M05: partir párrafos
largos por líneas, reintento con éxito" más arriba). Diseño: pegar la
línea 1 (huérfana) y la última línea (viuda) de un párrafo de 3+ líneas a
su vecina, extendiendo el alto del candidato de corte anterior en vez de
omitir la línea sin más (ver el razonamiento completo, que sigue siendo
válido, en el historial de este archivo). Verificado matemáticamente a
mano para N=3,4,5 líneas y no rompió ninguna de las 17 pruebas existentes
de paginación/tablas.

**Por qué se revirtió**: al construir una prueba dedicada (40 párrafos
idénticos de 4 líneas, para que alguno cayera de verdad en el punto
peligroso) se encontró un caso real donde, CON el fix activo, un párrafo
entero queda SIN decorar (un solo nodo de texto, ninguna marca de corte)
mientras 2 de sus 4 líneas caen 20–100 px más abajo del margen inferior
útil de su hoja — no un error de redondeo (la tolerancia del sistema es
de 2 px), una línea entera cayendo fuera de la hoja. Confirmado que SIN
el fix, ese mismo párrafo (12 de 40) SÍ se decora (se parte, de hecho
como una huérfana real — el bug original que motivó esta porción), así
que el fix cambió el resultado de "se parte mal" a "no se detecta que
hace falta partirlo", una regresión distinta y peor. No se encontró la
causa raíz exacta dentro del tiempo de esta sesión: el archivo ya advierte
en sus propios comentarios sobre oscilaciones de convergencia entre
pasadas (`unstablePasses`) cuando el conjunto de posiciones candidatas a
corte cambia — sospecha más probable, sin confirmar, es una interacción
entre el mapa de rellenos ya aplicados (`pads`, indexado por posición) y
que ahora hay MENOS posiciones candidatas por párrafo (se fusionan dos
líneas en una sola entrada) entre una pasada y la siguiente.

Revertido por completo (`git checkout` sobre `pagination.ts` y
`pagination.spec.ts`, sin dejar nada a medias) en vez de dejar una
regresión real sin detectar. El diseño (fusionar alto, no solo omitir la
candidata) sigue siendo la idea correcta tal como se derivó a mano; lo
que falta es diagnosticar la interacción con el sistema de convergencia
existente antes de reintentarlo — candidato a su propia sesión, con
tiempo para instrumentar `measure()`/`computePageLayout()` pasada por
pasada (no solo el resultado final) en vez de inferir desde afuera.

## M05: repetir encabezado de tabla partida entre hojas (esta sesión)

Segundo de los tres gaps de M05 que el usuario pidió cerrar completos
(2026-11-27: "terminemos de 4 a 7 formalmente", alcance máximo en las
tres preguntas de `AskUserQuestion`). Límite documentado desde que se
implementó la partición de tablas por filas (sección "M05: tablas
partidas entre hojas" más arriba): una tabla larga se parte entre hojas,
pero su fila de encabezado no se repetía en la hoja siguiente.

**Mecanismo**: si la primera fila de la tabla es de encabezado
(`withHeaderRow` al insertarla; se detecta mirando si la primera celda de
la primera fila es un nodo `tableHeader`, el tipo que usa
`@tiptap/extension-table` para `<th>`), la fila que empieza hoja nueva
recibe, además de su propia unidad de corte, un `Decoration.widget`
insertado justo antes: un `<tr>` clon de las celdas reales del
encabezado (`cloneNode`, reconstruido en cada medición desde el DOM real,
así que sigue al encabezado si cambia). Es válido como hijo del mismo
`<tbody>` que ya envuelve las filas (`TableView` de prosemirror-tables).
No es contenido real — ProseMirror marca los widgets
`contenteditable="false"`, y además lleva `pointer-events: none` /
`user-select: none` propios (DocumentEditor.svelte) para que no se pueda
seleccionar ni interactuar con él.

**El relleno de corte vive en el clon, no en la fila real**: una fila
(`<tr>`) ignora su propio `padding` (límite ya conocido de este módulo).
El clon es lo primero del flujo en la hoja nueva, así que es él quien
lleva `--page-break-pad` y las clases `page-start`/`page-start-break` (y,
al imprimir, `break-before: page` — comprobado con
`page.emulateMedia({media:"print"})` en el test, no solo inferido); la
fila real que sigue no necesita relleno propio, queda justo debajo del
clon a su alto natural.

**Defecto real encontrado y corregido antes de darlo por terminado**: el
alto que el clon agrega (relleno MÁS el alto natural del encabezado) SÍ
desplaza la posición medida de la fila real (es un hermano anterior, a
diferencia del propio relleno de cualquier otra unidad, que nunca mueve
el borde superior de quien lo lleva — por eso el truco del relleno
funciona en todo el resto del módulo). Sin corregirlo, una prueba
dedicada con una tabla de 80 filas y 3 hojas mostraba el PRIMER
encabezado repetido bien colocado pero el SEGUNDO desplazado hacia abajo
por exactamente un alto de encabezado (confirmado numéricamente,
instrumentando `computePageLayout` pasada por pasada): el relleno
(`removed`) que cada corte de tabla resta para las unidades siguientes
no se devolvía (`added`) en la misma medida, porque solo se devolvía el
relleno (`pad`) y no el alto del clon que ese relleno realmente agrega.
Corregido sumando ambos (`heightByPos`, un mapa del alto ya medido de
cada unidad por posición, construido según avanza la misma pasada) solo
cuando la fila realmente inserta un clon.

**Verificado**:
- `app/tests/e2e/pagination.spec.ts` — prueba nueva con una tabla de 80
  filas (3 hojas): cada clon tiene el mismo texto que el encabezado real,
  cae en el margen superior de su hoja (geometría exacta, con el mismo
  ajuste de "una fila ignora su propio relleno, hay que leerlo de una
  celda hija" que ya usa `unitsInsideSheets`) y la fila real que sigue
  queda justo debajo sin hueco; el documento real sigue con 81 filas (no
  se duplica contenido).
- `app/tests/e2e/table-pagination.spec.ts` — actualizado para excluir el
  clon de sus conteos genéricos de `tr` (no es una fila del documento) y
  ampliado con la comprobación de impresión (`break-before: page` real,
  con media print forzado).
- Suite completa (332 pruebas e2e): sin regresiones — el único fallo
  observado (`zoom.spec.ts`, clic/selección a 150%/200%) es intermitente
  por contención de varios workers en paralelo, confirmado pasando en
  aislamiento (`--workers=1`) antes y después de este cambio.
- `npm run check` (0 errores) y `eslint` sobre los archivos tocados (sin
  avisos).

**Pendiente, fuera de esta porción**: repetirlo también si la tabla
cruza una página conceptual con otro formato (caso no cubierto, solo el
de página normal); columnas con `colspan`/`rowspan` en el encabezado no
se probaron explícitamente (el clon copia las celdas reales tal cual,
debería funcionar, pero no hay una prueba dedicada).

## M05: reglas horizontal/vertical (esta sesión)

Tercer y último de los tres gaps de M05 pedidos en el cierre de M04-M07
(2026-11-27, alcance máximo). Nuevo `app/src/lib/shell/PageRulers.svelte`:
una regla horizontal y una vertical, superpuestas al margen
superior/izquierdo de la hoja, como en Word o Affinity Publisher. Detalle
de diseño y límites deliberados en DOCUMENT_DESIGN.md §Reglas
horizontal/vertical — en resumen: reflejan la hoja del CURSOR
(`currentPage`), no la del scroll; `position: sticky` en los dos ejes;
solo marcas de centímetro numeradas; puramente visuales (`aria-hidden`),
sin pestaña Vista todavía para ocultarlas (no existe, RIBBON_SPEC.md §10
— siempre visibles).

**Dos regresiones reales encontradas y corregidas antes de darlo por
terminado** (ambas con la suite completa, no solo las pruebas nuevas):
1. El primer diseño dibujaba las reglas A UN LADO de la hoja (sumando su
   propio grosor al ancho/alto), agrandando el scroll real del área de
   trabajo más allá de la hoja — rompía "Ajustar al ancho" (zoom.spec.ts)
   y el escalado 1:1 de la impresión (page-sections.spec.ts, una página
   horizontal medía 0.53 en vez de 0.75). Corregido superponiendo las
   reglas al margen de la propia hoja (igual ancho/alto que
   `.page-sheet`, nunca más).
2. Sin ocultarlas explícitamente para impresión, `position: sticky`
   seguía afectando la maquetación al imprimir/exportar a PDF (la misma
   prueba de escala 0.75 seguía fallando incluso después de corregir el
   punto 1). Corregido con `.page-rulers { display: none !important; }`
   en `print.css` — `visibility: hidden` no habría bastado (sticky sigue
   en el flujo y afectando maquetación aunque sea invisible).
3. **Defecto de otra prueba YA EXISTENTE, encontrado al verificar esta
   porción** (no una regresión de esta porción en sí, pero solo se
   manifestó con las reglas puestas): dos pruebas de `zoom.spec.ts` sobre
   clic/doble-clic con coordenadas exactas (tolerancia de 1 px) resultaron
   intermitentes — confirmado con `--repeat-each` que el problema es una
   carrera real (no contención de workers): la paginación todavía estaba
   asentando (una pasada más, por la presencia de las reglas) en el
   instante exacto en que la prueba medía la posición de una palabra y
   hacía clic. Mismo patrón que ya documenta `table-pagination.spec.ts`
   para el mismo tipo de carrera. Corregido con una espera corta explícita
   en los dos puntos de la prueba donde mide coordenadas (tras el cambio
   de zoom y tras escribir), documentando el porqué — no una tapadera: se
   intentó primero redondear las medidas que llegan a la regla (evitar que
   el subpíxel cambiante disparara un re-render de las marcas en cada
   pasada) y no bastó por sí solo, así que la espera explícita, ya usada
   en otra prueba de este mismo proyecto para el mismo problema, es la
   solución real.

**Verificado**: `app/tests/e2e/rulers.spec.ts` (geometría exacta del A4
normal, reactividad a cambiar márgenes/tamaño de página, escalado con el
zoom 50%/150%); confirmado con la skill TDD que las pruebas nuevas
fallan sin el componente (`toHaveAttribute`, `getBoundingClientRect` de
un elemento inexistente). Verificación visual real en la app (no solo
pruebas): claro y oscuro, 50%/100%/150% de zoom, con scroll — capturas
revisadas a mano. Suite completa (335 pruebas e2e) dos veces seguidas sin
ningún fallo, `npm run check` (0 errores) y `eslint` sin avisos.

**Pendiente, fuera de esta porción**: arrastrar las reglas para mover
márgenes (como Word); ocultarlas desde una pestaña Vista (no existe
todavía); seguir el scroll en vez del cursor (limitación deliberada, ver
DOCUMENT_DESIGN.md).

Con esto, los tres gaps de M05 que el usuario pidió cerrar completos
(huérfanas/viudas, encabezado de tabla repetido, reglas) quedan: dos
hechos y verificados (encabezado de tabla, reglas) y uno revertido y
documentado con diagnóstico real pendiente (huérfanas/viudas de 3+
líneas) — M05 queda listo para una conversación de cierre formal con el
usuario (ver ROADMAP.md §Backlog, punto 6).

## Fase Word: Buscar/Reemplazar (esta sesión, ADR-0013)

Primera pieza de "terminar la fase de Word" (RIBBON_SPEC.md §9, hueco de
paridad con Word más notorio tras el cierre de M04). El usuario eligió
Buscar/Reemplazar primero y una barra flotante no modal (como VS Code) en
vez de reusar `Dialog.svelte`.

**`app/src/lib/shell/FindReplaceExtension.ts`** (nueva extensión de
Tiptap): plugin de ProseMirror que aplana cada bloque de texto
(`node.isTextblock`) a una cadena con su propio mapa de posiciones
absolutas — una coincidencia puede cruzar una marca (negrita/cursiva)
dentro del mismo bloque, pero nunca cruza dos bloques distintos (mismo
criterio que Word/VS Code). Comandos `setFindQuery`, `findNext`/
`findPrevious` (cíclico), `clearFind`, `replaceCurrent`, `replaceAll` (una
sola transacción de atrás hacia adelante). Ecuaciones, cálculos, gráficas
y diagramas quedan fuera por estructura (son nodos átomo sin `content`),
no por una lista de tipos. **`FindReplaceBar.svelte`** (nueva, no modal,
`role="search"`): contador "X de Y" (`aria-live`), Anterior/Siguiente/
Reemplazar/Reemplazar todo, casilla de mayúsculas/minúsculas. Ctrl+F/Ctrl+H
nuevos en `appCommands.ts`, dos botones en el grupo Edición de la cinta.

**Tres bugs reales encontrados y corregidos durante la implementación**
(detalle completo en el ledger ya borrado; resumen aquí): (1) cerrar
Buscar con Escape dejaba la selección de ProseMirror sobre la coincidencia
resaltada, así que la siguiente tecla la borraba en silencio — corregido
colapsando la selección en `clearFind`; (2) el cierre usaba
`editor.commands.focus()` (espera a `requestAnimationFrame`) en vez de
`editor.view.focus()` directo, perdiendo las primeras pulsaciones si se
escribía justo tras cerrar; (3) Escape no cerraba la barra si el foco
estaba en un botón recién DESHABILITADO por el propio clic (p. ej. justo
tras "Reemplazar todo") — un elemento deshabilitado pierde el foco solo;
Playwright no reproducía esto exactamente igual que la app nativa (la
prueba pasaba con un fix a medias), encontrado solo al verificar en
nativo; corregido con un único listener de `keydown` en `window`, activo
solo mientras la barra está abierta, en vez de un `onkeydown` por
elemento.

**Revisión final de toda la rama** (fresh reviewer, modelo opus, sin
Crítico): seis hallazgos Importantes, cada uno corregido con su propia
prueba verificada RED→GREEN contra el código previo al fix — (1) una
coincidencia que cruzaba una ecuación en línea o un salto de línea (la
cadena aplanada no dejaba ningún carácter para un hijo en línea sin
texto) borraba el nodo al reemplazarla, corregido con un carácter
centinela (`￼`) por cada uno; (2) "Reemplazar" se quedaba en la
misma coincidencia para siempre si el reemplazo seguía coincidiendo con
la búsqueda (p. ej. corregir mayúsculas, "gato"→"Gato" sin distinguir
mayúsculas), corregido avanzando el índice a la primera coincidencia
después del texto insertado; (3) moverse a una coincidencia lejana nunca
desplazaba la vista (`tr.scrollIntoView()` de ProseMirror no basta en
este documento paginado, mismo motivo ya documentado en
`NavigationPane.svelte`), corregido con un `scrollIntoView()` del DOM
explícito; (4) Escape para cerrar OTRO panel (la paleta de comandos)
cerraba también esta barra al mismo tiempo, corregido respetando
`e.defaultPrevented` (mismo criterio que `CollapsibleRibbon.svelte`/
`Backstage.svelte`); (5) Ctrl+F con la barra ya abierta y el foco en el
documento no devolvía el foco al campo de búsqueda, corregido con un
contador `focusRequest`; (6) cambiar de pestaña de documento dejaba el
resaltado del documento anterior para siempre y mostraba un contador
equivocado en el nuevo (cada editor montado conserva su propio estado),
corregido reejecutando la consulta en el editor activo y limpiando el
anterior.

**Verificado**: `find-replace.spec.ts` 17/17 (11 de la implementación + 6
de la revisión final); suite completa 390/390; lint y `svelte-check`
limpios; verificación visual nativa real (WebView2, no solo Playwright)
con `scripts/native-find-replace-check.mjs` —
`findBarHiddenAfterEscape: true` confirmado, captura en
`docs/screenshots/find-replace-native.png`.

**Pendiente, diferido deliberadamente** (ocho Minor de la revisión final,
ninguno Crítico ni Importante): la İ mayúscula turca puede desalinear el
mapa de posiciones en búsqueda sin distinguir mayúsculas; reemplazar por
cadena vacía puede borrar un párrafo entero en vez de dejarlo vacío;
`clearFind` colapsa cualquier selección no vacía al cerrar (no solo la
coincidencia resaltada); "Reemplazar todo" puede fusionarse en el
historial de deshacer con una escritura de los últimos 500 ms si los
rangos se tocan; sin prueba dedicada de la casilla de mayúsculas/
minúsculas ni de reemplazos que crecen el texto; `decorations()` recalcula
el `DecorationSet` completo en cada actualización (a vigilar en
documentos grandes). Ver ADR-0013 §Pendiente para la lista completa, más
comodines/regex, "palabra completa", reemplazar preservando mayúsculas,
buscar solo en la selección, posición/tamaño recordados, y buscar dentro
del LaTeX de una ecuación.

Con esto se cierra el hueco de RIBBON_SPEC.md §9 para Buscar/Reemplazar.
Restan otras piezas de la fase Word (Pegar con formato, Comentarios, notas
al pie, estilos, revisión ortográfica, importar .docx, atajos
configurables, Ink) — ninguna elegida todavía como siguiente pieza.

## M12: redimensionar un rectángulo con manijas, sexta porción (esta sesión, ADR-0011)

El usuario pidió seguir con M12 ("M12 en adelante", sin pasar a M13
todavía). Primer ítem del "Pendiente" de ADR-0011: un rectángulo
seleccionado gana 8 manijas arrastrables (4 esquinas + 4 puntos medios de
borde), mismo patrón visual que las manijas de extremo de línea de la
quinta porción — decisión de diseño (8 manijas, como Word/PowerPoint/
Fusion 360) documentada como Ruling en ADR-0011 §Sexta porción tras no
llegar una respuesta directa del usuario a la pregunta puntual.

**`DiagramExtension.ts`**: nueva función `resizedShape(original, handle, dx, dy)`
— una esquina mueve esa esquina y deja fija la diagonalmente OPUESTA,
normalizando con min/max de las dos esquinas (arrastrar más allá de la
opuesta "voltea" el rectángulo en vez de ir a tamaño negativo); un punto
medio de borde mueve solo esa coordenada, dejando intactos el borde
opuesto y la otra dimensión. `MIN_RECT_SIZE = 1` evita colapsar a un
rectángulo invisible (mismo motivo que el guard de línea de longitud cero
de la quinta porción). Una esquina reusa `snapAnchor` (grilla + esquina de
otra forma); un borde usa solo `snap()` (grilla) en su única coordenada
libre — enganchar un borde al borde de OTRA forma queda fuera de esta
porción. Reusa la infraestructura de arrastre existente (`dragging` gana
un campo opcional `resizeHandle`) en vez de un mecanismo paralelo. Un
rectángulo con un conector enganchado lo sigue sin cambios extra (el
conector recalcula su punto en cada render desde la geometría actual).
100% TypeScript/SVG, sin tocar `engineering-core` (ADR-0011 §Decisión/
§Enmienda siguen aplicando).

**Revisión final de la rama** (fresh reviewer, modelo opus): sin
hallazgos Críticos. Dos Importantes, los dos sobre pruebas débiles, no
sobre el código de producción (verificado correcto por lectura) — la
prueba de "nunca colapsa a cero" nunca llegaba de verdad al guard
`MIN_RECT_SIZE`, y varias pruebas de geometría solo comprobaban `> 0` en
vez de fijar los valores exactos esperados. Corregidas con un nuevo
helper de arrastre de delta exacto y dos pruebas paramétricas que cubren
las 8 direcciones; las dos pruebas de `MIN_RECT_SIZE` se confirmaron
RED→GREEN quitando el guard a propósito. Cuatro Minor quedan diferidos
(ver ADR-0011 §Verificado): una "astilla" de 1 unidad al colapsar cerca
del borde opuesto en vez de caer al punto crudo del cursor (inconsistente
con el guard de línea); manijas que tapan el cuerpo en un rectángulo muy
angosto; el script nativo no sale con código de error; conteo de pruebas
impreciso en el informe.

**Verificado**: `diagram.spec.ts` 48/48 (19 pruebas nuevas); suite
completa 469/469; lint y `svelte-check` limpios; verificación visual
nativa real con `scripts/native-diagram-rect-resize-check.mjs` —
capturas en `docs/screenshots/diagram-rect-resize-native-*.png`
confirman el crecimiento de la esquina "se" (160×100→200×120) y el
volteo seguro de "nw" (sin colapsar, nunca negativo).

**Pendiente, fuera de esta porción**: ver ADR-0011 §Pendiente — enganchar
un borde al borde de otra forma, guía visual de enganche, modo para
desactivar snapping, conectores arrastrables desde el borde,
restricciones explícitas, cotas con unidad real, integración con el
inspector de propiedades.

## M13: ingeniería eléctrica — primera a décima-quinta porción (ADR-0014)

Primer registro de M13 en este archivo (las sesiones de M13 hasta ahora
reportaron solo en ADR-0014, nunca aquí — hueco de documentación cerrado
con esta entrada). El usuario eligió **esquemático primero**
(2026-11-30/12-01) frente a cálculo-sin-esquemático o los dos juntos.

- **Primera porción** (2026-12-01): nodo `circuit` nuevo (familia de
  `diagram`/`plot`/`calculation`), con terminales FIJOS (a diferencia de
  las formas libres de `diagram` de M12) — resistencia y fuente DC,
  símbolo ANSI, rotación en pasos de 90°, cable entre terminales sin
  coordenadas propias (solo referencias resueltas en cada render), valor
  de cada componente como variable real evaluada por `evaluate_sheet`.
- **Segunda porción** (2026-12-01): `solve_series()` en
  `engineering_core::circuit` (unión-find de terminales) resuelve la ley
  de Ohm cuando el esquemático es una única malla serie con exactamente
  una fuente; cualquier otra topología es diagnóstico explícito, nunca un
  número incorrecto.
- **Tercera porción** (2026-12-04): snapping entre componentes — arrastrar
  uno lo engancha exacto a la terminal de otro cercano, ganando sobre la
  grilla.
- **Cuarta porción** (2026-12-05): accesibilidad por teclado completa del
  esquemático — Tab/Mayús+Tab recorre las formas, Enter/Espacio sobre un
  terminal enfocado crea/cierra un cable, foco de teclado y selección de
  mouse comparten el mismo estado. Revisión final corrigió 1 Crítico y 3
  Importantes reales (ver ADR-0014 §Cuarta porción).
- **Quinta a novena porción** (2026-12-05/06, lote único — menos ritual
  por porción chica): puntos de unión IEEE 315 donde 3+ cables comparten
  terminal; capacitor, inductor y fuente AC con el mismo modelo de dos
  terminales (deliberadamente sin resolución en `solve_series` —
  diagnóstico explícito "no soportado todavía", nunca un número con
  unidad incorrecta); los comandos `circuit.*`/`diagram.*` salieron de su
  barra de botones inline (una segunda superficie de comandos fuera de la
  cinta) a dos pestañas contextuales nuevas, "Circuito" y "Diagrama"
  (mismo patrón que Tabla/Ecuación, `circuitContext.svelte.ts`/
  `diagramContext.svelte.ts` nuevos). Revisión final (8 ángulos en
  paralelo sobre el diff completo) corrigió 4 Importantes: comandos de
  circuito/diagrama no-opeaban en silencio desde la paleta sin un
  circuito/diagrama actual (faltaba `isAvailable`); el 4° componente
  agregado por botón se recortaba contra el borde del `viewBox`; un Tab
  de teclado genuino fuera del circuito/diagrama nunca ocultaba su
  pestaña contextual (solo `mousedown` desactivaba, a propósito, para no
  confundirse con el refoco programático de Tiptap — corregido
  distinguiendo por `target` exacto); `.circuit-canvas` no tenía su
  propio anillo de `:focus-visible` pese a ser blanco de foco real al
  borrar el último componente. Detalle completo de las cinco porciones y
  los cuatro hallazgos en ADR-0014 §Quinta a novena porción.
- **Verificado** (lote completo, 2026-12-06): `circuit.spec.ts` 57/57,
  `diagram.spec.ts` 48/48; suite Playwright completa 523/526 (las 3
  fallas son `table-clipboard.spec.ts`, confirmadas preexistentes y no
  relacionadas con M13 — fallan igual en el commit `57cdb25`, antes de
  esta rama, con `--workers=1`); `svelte-check` limpio (0 errores);
  verificación nativa real (WebView2) de las 3 piezas pasivas nuevas, los
  puntos de unión y el refactor de cinta, con capturas en
  `docs/screenshots/circuit-native-*.png` y `diagram-*-native-*.png`.
- **Décima porción** (2026-12-06): tierra/referencia — última pieza
  pendiente para el Ejemplo A completo (circuito RC) de
  PRODUCT_VISION.md. Única pieza con **una sola terminal** (sin nombre ni
  valor, no es una cantidad física); excluida de `solve_circuits` sin
  ningún cambio en Rust (ya no está en la lista blanca de `kind`s de
  `documentSheet.ts`), con un test en `circuit.rs` que pin-ea que un cable
  a un componente ausente de la lista nunca cambia la solución. Símbolo
  IEEE 315/ANSI Y32.2. Hallazgo real de esta porción (no del producto):
  el helper de prueba `clickTerminal()` solo consultaba `boundingBox()`
  una vez, ya flakeaba bajo carga para piezas anteriores — corregido con
  reintento, benefició a toda prueba que lo usa. Verificado:
  `circuit.spec.ts` 63/63, `circuit.rs` 17/17, `cargo test --workspace`
  163/163, suite Playwright completa 529/529. Detalle completo en
  ADR-0014 §Décima porción.
- **Décima-primera porción** (2026-12-06): rotulado automático (letra
  fija por tipo — R/C/L/V, fuente DC y AC comparten contador de "V" —
  sin colisión con nombres ya en uso) e integración con el Inspector
  global: Nombre/Valor/X/Y de la forma seleccionada se editan ahora en
  `PropertiesInspector.svelte`, nunca más en una franja propia dentro del
  bloque — mismo criterio que tabla/imagen/cálculo. Cierra las dos
  últimas piezas chicas de "Pendiente" para M13. Hallazgo real: el
  Inspector es un `<aside>` fuera de `.circuit-block`/`.ribbon`, así que
  clickear su propio campo "Nombre" apagaba el circuito actual en el
  mismo instante en que se lo editaba — corregido agregando `.inspector`
  a la excepción que ya tenía `.ribbon` en `circuitContext.svelte.ts`.
  Verificado: `circuit.spec.ts` 62/62, `cargo test --workspace` 163/163
  (sin cambios en Rust), `svelte-check` 0 errores, suite Playwright
  completa 531/531. Detalle completo en ADR-0014 §Décima-primera porción.
- **Décima-segunda porción** (2026-12-06): resolución real de
  capacitor/inductor/fuente AC en un lazo — análisis fasorial
  (`solve_series_ac`, nuevo y separado de `solve_series`), con la fuente
  AC ganando un segundo campo propio "Frecuencia" (Hz). Impedancia
  compleja por tipo (`Z_R=R`, `Z_L=jωL`, `Z_C=-j/(ωC)`), suma en serie,
  `I=V/Z_total` con la fuente como referencia de fase (0°); resultado
  mostrado como magnitud ∠ fase. Alcance: solo cuando la ÚNICA fuente
  del lazo es AC — DC con capacitor/inductor sin fuente AC sigue "no
  soportado" (es estado estable DC, un cálculo distinto). Hallazgo real:
  la etiqueta inline "I = …" solo se dibujaba para `kind === "source"`,
  dejando afuera a la fuente AC (nunca antes resoluble) — corregido.
  Verificado: `circuit.rs` 29/29, `cargo test --workspace` 175/175,
  `svelte-check` 0 errores, `circuit.spec.ts` 66/66, suite Playwright
  completa 535/535. Detalle completo en ADR-0014 §Décima-segunda
  porción.
- **Décima-tercera porción** (2026-12-06): guía visual al enganchar un
  cable a un terminal — única pieza de "Pendiente" compartida
  textualmente con M12, resuelta solo para circuitos. `snapComponentPosition`
  gana `snappedAt?: {x, y}` (aditivo); mientras se arrastra un componente
  completo y cae dentro de `SNAP_RADIUS` de otra terminal, un anillo
  (`.circuit-snap-guide`, decorativo) se dibuja EXACTO ahí antes de
  soltar el mouse, y desaparece al soltar o salir del radio. Más una
  regla CSS `:hover` nueva en modo "Cable" para distinguir la terminal
  bajo el cursor antes del clic. Verificado: `svelte-check` 0 errores,
  `circuit.spec.ts` 68/68, suite Playwright completa 537/537, y a mano
  en el navegador real (`getComputedStyle`/`matches(':hover')`). Detalle
  completo en ADR-0014 §Décima-tercera porción.
- **Décima-cuarta porción** (2026-12-07): resolución de estado estable DC
  con capacitor/inductor presente (sin fuente AC) — última pieza de
  "Pendiente" de M13 alcanzable sin la infraestructura de M15.
  `solve_series_dc_steady_state`, nueva y separada de `solve_series`/
  `solve_series_ac`: inductor como cable ideal (0 Ω, caída 0 V exacto,
  `L=0` válido); capacitor bloquea DC por completo (corriente 0 exacto en
  todo el lazo, toda la tensión de la fuente cae en él por KVL) — nunca
  cortocircuito aunque el resto del lazo tenga resistencia total nula.
  Acotado a 0 o 1 capacitor (`MultipleCapacitors` con 2+ — repartir la
  tensión según cada capacitancia es física real, pero más de lo que pide
  el Ejemplo A de PRODUCT_VISION.md, un solo capacitor). Sin cambios de
  frontend: `renderValueLabel`/`formatQuantity` ya eran genéricos.
  Verificado: `circuit.rs` 40/40, `cargo test --workspace` 203/203
  (incluye 2 pruebas de `lib.rs` actualizadas de "no soportado" a
  resolución real, y 2 nuevas), suite Playwright completa 537/537 (sin
  cambios, las pruebas de capacitor/inductor mockean `solve_circuits` en
  el límite de IPC). Detalle completo en ADR-0014 §Décima-cuarta porción.
- **Décima-quinta porción** (2026-12-19): análisis nodal general. El
  usuario pidió terminar M13, así que el análisis nodal se adelantó
  desde M15 con un solver lineal mínimo y privado
  (`crates/engineering-core/src/circuit/nodal.rs`). M15 podrá
  reemplazarlo sin cambiar `solve_nodal`.
  - **Método**: análisis nodal modificado (MNA), DC y AC, con
    eliminación gaussiana con pivoteo parcial y equilibrado de filas.
    Pivote nulo o residuo relativo mayor que `1e-9` da un diagnóstico
    nuevo, "circuito indeterminado", nunca un número.
  - **Despachador**: el solver serie corre primero, como antes. Solo si
    responde "rama en paralelo", "más de una fuente" o "más de un
    capacitor" se reintenta con el nodal.
  - **Diagnósticos nuevos**: fuentes DC y AC juntas, y fuentes AC con
    frecuencias distintas.
  - **UI**: con un resultado nodal no hay corriente de lazo. Cada fuente
    muestra la corriente que entrega y cada pasivo "V = … · I = …"; la
    región en vivo lo anuncia por componente.
  - **Verificado**: `nodal.rs` 21/21, con resultados analíticos
    conocidos y verificaciones cruzadas de KCL/KVL y contra
    `solve_series`. `lib.rs` 21/21 (4 pruebas nuevas del despachador),
    `cargo test --workspace` 228/228, `svelte-check` 0 errores, `eslint`
    limpio. `circuit.spec.ts` suma una prueba E2E nueva: falla sin el
    cambio de frontend y pasa con él. Playwright completo: 538 pruebas.
    Pasaron 532; las 6 de `gallery.spec.ts` fallaron solo porque el
    repositorio no tenía capturas de referencia para Linux (Playwright
    las generó en esa corrida). Comparadas contra esas capturas
    generadas en la misma corrida pasaron 13/13; después se borraron.
  - **Inspección visual** (Chromium, Linux): la línea de resultado de un
    componente horizontal se dibuja encima del cable y del símbolo. Ya
    pasaba con los solvers serie y con el texto más largo del nodal se
    nota más (ADR-0014 §Pendiente).
  - **Inestabilidad que ya existía, no de esta porción**: la prueba "pasar
    el mouse sobre una terminal en modo Cable la resalta…" falla de
    forma intermitente en Chromium Linux. Repetida 6 veces, falló 4 en la
    versión base y 2 con este cambio.
- **Pendiente**: validación nativa (WebView2) de la décima-quinta
  porción; superposición (DC+AC, frecuencias distintas, fase propia de
  la fuente AC); solapamiento de etiquetas en componentes horizontales.
  Ver ADR-0014 §Pendiente.

## Cómo reanudar

1. Leer `CLAUDE.md`.
2. Leer este archivo completo — en particular **§Milestone actual** (arriba
   del todo), que es la fuente de verdad real sobre dónde está el proyecto
   hoy. Las secciones fechadas más abajo son el historial de cómo se llegó
   ahí, no una lista de pendientes vigente por sí sola.
3. Ejecutar los comandos de `CONTRIBUTING.md` y corregir este documento si
   alguno ya no es exacto.

**Resumen de §Milestone actual, al 2026-11-30** (no reemplaza leerla
completa): M00–M09 cerrados formalmente. La "fase Word" (B01–B05:
tipografía, formato de párrafo, portapapeles enriquecido, imágenes e
hipervínculos, estilos y plantillas) y M10.1–M10.5d (navegación de tablas,
portapapeles de rangos, datasets tipados con unidades SI, gráficas
vinculadas a datasets, reparación/historial/optimización) — 28 PRs
fusionados por un pipeline separado, CI verde en cada uno, esquema de
archivo en 16 — fueron verificados de nuevo en esta sesión tras traerlos:
152 pruebas Rust, `eslint`/`svelte-check` limpios, 456 pruebas Playwright,
todo en verde. Buscar/Reemplazar (ADR-0013) se construyó en esta sesión
aparte, con revisión final que corrigió 6 hallazgos Importantes. M11
(graficación) tiene cinco porciones hechas, M12 (diagramas) seis
porciones hechas (la sexta, redimensionar un rectángulo con manijas,
también esta sesión) — ver sus secciones propias más abajo para el
detalle de cada una.

**Addendum al 2026-12-19**: el resumen de arriba quedó fijado al
2026-11-30. Desde entonces el trabajo activo fue **M13 (ingeniería
eléctrica)**, con quince porciones hechas e implementación completa,
incluido el análisis nodal general (ver "M13: ingeniería eléctrica"
más abajo y ADR-0014). §Milestone actual, arriba del todo, ya refleja
este estado. Para cerrar M13 formalmente falta la validación nativa en
Windows de la décima-quinta porción. El siguiente milestone del
ROADMAP es M14 (mecánica) o M15 (cómputo numérico); falta elegirlo.

**Pendiente real, no exhaustivo** (ver ADR-0010/0011/0013 §Pendiente,
DATASET_DESIGN.md y RIBBON_SPEC.md §9 para el detalle completo): validación
nativa real (WebView2, portapapeles, impresión, round-trip de archivo y
benchmark de rendimiento) de todo B01–B05 y M10.3–M10.5, hecha hasta ahora
solo con IPC/disco simulados en CI; identidad de dataset al cortar/mover
una tabla y re-vinculación de gráficas al copiar; dispersión con regresión
lineal, número de muestras configurable y ticks intermedios en M11;
redimensionar con manijas y restricciones en M12; huérfanas/viudas de 3+
líneas en M05 (intento revertido, diagnóstico pendiente); siguiente pieza
de la fase Word sin elegir todavía (comentarios, notas al pie, revisión
ortográfica, importar `.docx`, atajos configurables, Ink).

**Huecos de documentación conocidos** (encontrados en auditoría,
2026-11-30): `docs/MASTER_DESIGN_AUDIT.md` no se actualizó desde el
2026-11-27 (antes de B01–B05, Buscar/Reemplazar y M10.1–M10.5d) — sus
tablas §01–§08 no reflejan ese trabajo todavía.
