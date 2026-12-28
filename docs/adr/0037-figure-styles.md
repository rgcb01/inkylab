# ADR-0037: Estilos de figura

## Estado

Aceptada (2026-12-28). Hecha.

## Contexto

Dar a varias figuras el mismo aspecto (el cuerpo gris de trazo grueso
de estática, las líneas auxiliares finas y punteadas) obligaba a cambiar
trazo, relleno y letra uno por uno en el Inspector. Word tiene estilos
de forma y copiar formato; draw.io tiene estilos y Copiar/Pegar estilo.

## Decisión

1. **Qué es un estilo.** Una combinación de trazo (fino, normal,
   grueso), relleno, tamaño de letra, negrita, cursiva y línea punteada
   (`FigureStyle`, `figureStyles.svelte.ts`). Cada campo es opcional: lo
   que el estilo no dice, no cambia.
2. **Se aplica copiando, no vinculando.** Aplicar un estilo escribe sus
   valores en las formas seleccionadas, en un paso de deshacer
   (`withStyle`). El documento no depende de nada de afuera y no cambia
   su formato. Los valores de siempre ("normal", "paper", sin negrita,
   cursiva por defecto) quitan el campo, para que una forma vuelta a
   Normal quede como una sin estilo.
   - El relleno solo va a figuras (no a símbolos ni a líneas).
   - El punteado solo va a líneas y conectores.
3. **De fábrica**, pensados para figuras de libro:
   - Normal: quita el estilo.
   - Cuerpo: trazo grueso y gris.
   - Resaltado: amarillo y negrita.
   - Destacado: trazo grueso y azul.
   - Auxiliar: fino, sin relleno y punteado.
   - Título: letra grande y negrita.
4. **Propios.** «Guardar estilo…» guarda con nombre el estilo completo
   de la forma seleccionada (`styleOfShape`).
   - Son del equipo, como Mis figuras: `localStorage`
     (`scientific-ink.figureStyles`, `version: 1`), hasta 50.
   - Al leerlos, solo se aceptan campos y valores conocidos
     (`validStyle`).
   - Se renombran y eliminan en «Administrar estilos».
5. **Copiar y pegar estilo.** Toma el estilo de la forma seleccionada y
   lo aplica a otra selección. Atajos Ctrl+Mayús+C y Ctrl+Mayús+V, como
   copiar formato en Word, solo con formas seleccionadas en el lienzo;
   fuera de eso, Ctrl+Mayús+V sigue pegando sin formato. El estilo
   copiado es de la sesión.
6. **En la cinta.** Desplegable con panel «Estilos» en el grupo
   Organizar (el modo `panel` de ADR-0034):
   - las muestras, con su nombre (un rectángulo con su trazo y relleno
     y "Aa" con su letra, `FigureStylePreview`);
   - al pie, Copiar estilo, Pegar estilo, Guardar estilo… y Administrar
     estilos;
   - sin selección, las muestras están deshabilitadas con su motivo.

   También están en la paleta de comandos (`diagram.style.*`,
   `diagram.ustyle.*`).

De paso se corrigió un error de las capas (ADR-0035): Ctrl+A
seleccionaba también las formas de capas ocultas o bloqueadas.

## Costo en la cinta

Organizar pasa de 2 a 3 columnas (unos 95 px). No hay lugar libre en
otro grupo, y cualquier lugar le quita ese ancho a algo:
- a 1920 px, Termodinámica, que era la única galería que se veía entera,
  queda compacta como las demás (cuatro fichas y «Más»; las del panel
  también se arrastran);
- a 1366 px, Organizar se pliega en un menú «Organizar ▾», con los
  mismos submenús. Es el grupo de menor prioridad.

1600 px queda igual, y a 1024 Organizar ya estaba plegado. La prueba de
la galería Termodinámica ahora acepta las dos formas.

## Alternativas descartadas

- **Estilos vinculados** (cambiar el estilo cambia todas las formas que
  lo usan), como los estilos de párrafo. Haría que el documento dependa
  de una lista guardada aparte y cambiaría el formato de archivo. Copiar
  los valores alcanza para dar un aspecto uniforme.
- **Solo en el Inspector.** Las herramientas van en la cinta (memoria
  del proyecto; ADR-0014).

## Límites

- No hay colores de trazo ni de letra libres: los estilos usan los
  mismos rellenos y grosores del Inspector (ADR-0016 §Trazo y relleno).
- Los estilos propios no se exportan a un archivo (Mis figuras sí,
  ADR-0036).
- Cambiar un estilo guardado no cambia las formas que ya lo usaron.

## Pruebas

`tests/e2e/diagram-styles.spec.ts` (3 pruebas):

- sin selección, las muestras están deshabilitadas;
- Cuerpo se aplica en un paso de deshacer, con rehacer, y el Inspector
  lo refleja;
- Normal lo quita;
- copiar y pegar con Ctrl+Mayús+C/V;
- Auxiliar deja la línea fina y punteada;
- un estilo propio se guarda, sigue tras recargar, se aplica, se
  renombra y se elimina;
- axe sin violaciones en los dos diálogos.

Pasan las suites de diagramas, cinta, atajos de teclado y paleta.
Capturas a 1024, 1366, 1600 y 1920 px y del panel abierto.
