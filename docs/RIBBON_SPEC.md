# Especificación de la cinta (ribbon)

Implementación: `app/src/lib/ribbon/` (primitivas genéricas) y
`app/src/lib/shell/ribbonLayout.ts` (configuración de producción). Cada
control de la cinta es un comando del registro (`appCommands.ts`; ver
UX_ARCHITECTURE.md §Una sola fuente de comandos). Este documento separa lo
**implementado** (§1–§9) de la **arquitectura futura** (§10), que no tiene
botones en la aplicación.

Metáfora: una bandeja ordenada de instrumentos científicos sobre papel, no
una colección de botones genéricos. Interacción tomada de Office (cinta,
pestañas contextuales, teclas de acceso, presentaciones); identidad visual
propia (Scientific Editorial: papel, tinta, petróleo).

## 1. Anatomía

| Parte | Implementación |
|---|---|
| Barra de título | La nativa de Windows (pluma + "Documento • — Scientific Ink"). Ver §9, desviación. |
| Tira de pestañas (32 px) | Pestaña **Archivo** (acento sólido, abre la vista Archivo), pestañas `role="tab"`, barra de acceso rápido, botón de opciones de presentación. |
| Pestañas contextuales | Tabla, Ecuación, Circuito, Diagrama (§4). |
| Grupos | Comandos arriba, rótulo de 11 px abajo, todos a la misma altura; sin cajas: un filete vertical de 1 px entre grupos. |
| Desborde | Cada grupo: completo → compacto → plegado en un menú (§6). |
| Presentación | Clásica, simplificada, contraída (§5). |

### Composición visual (R02)

- **Pestañas como las de índice de un cuaderno**: la activa es una
  lengüeta de papel (el mismo papel del cuerpo, `--surface-ribbon`) unida
  al cuerpo, con un filo de tinta petróleo de 2 px arriba; las demás quedan
  sobre el cromo (`--surface-chrome`). IBM Plex Sans 13 px 500; la activa
  600.
- **Cuerpo clásico de 104 px** (comandos de ~84 + rótulos de 16).
- **Comandos grandes**: icono Phosphor Light de 32 px sobre su nombre de
  12 px (hasta dos líneas, 56–76 px de ancho). **Chicos**: icono Regular de
  20 px en 28 × 28 px; los chicos seguidos se apilan en **dos filas** (B I U
  / S borrar formato), como Fuente en Word, en vez de una fila larga.
- **Galerías sobre papel**: las muestras van en fichas del blanco de la
  página (`--document-page-bg`, igual en ambos temas) con el borde fino de
  la hoja: estilos de párrafo (88 × 58 px, una fila) y notación matemática
  (40 × 34 px, dos filas). Es el único elemento "memorable"; todo lo demás
  queda sobrio.
- **Estados**: pasar = papel teñido de petróleo (`--accent-subtle-bg`) +
  borde de tinta suave; pulsar = más tinta; activo/alternado = fondo de
  selección + borde de acento (forma, no solo color); deshabilitado =
  atenuado con el motivo en el tooltip.
- **Tooltips**: nombre y atajo; debajo, una frase de descripción si la hay;
  deshabilitado, el motivo (`ribbonTooltip.ts`, `title` nativo).
- Latón (`--brand-brass`): no se usa en la cinta. Se reserva para
  decoración y la cinta no tiene ningún elemento decorativo.

## 2. Esquema de configuración (R01)

`ribbonLayout.ts` es **declarativo**: pestañas → grupos (`id`, rótulo,
prioridad) → elementos, cada uno de los cuales nombra comandos del
registro:

- `{ command, size? }` — botón o alternador (según el comando tenga
  `checked`).
- `{ menu, label, icon, size?, preview?, commands[] }` — desplegable cuyas
  opciones son comandos (con `checked` si lo tienen).
- `{ gallery, label, icon, layout: "slip" | "tile", items: {command,
  preview}[] }` — galería de muestras.

`buildRibbonGroups` lo convierte en `RibbonGroupDef` **una sola vez**. Los
estados (`disabled`, `pressed`, `checked`) son getters que leen
`activeEditorState.version`: un cambio de selección solo reevalúa los
botones, sin reconstruir la cinta (antes se rehacía entera en cada tecla;
hallazgo de la auditoría R01). Un comando inexistente en el registro es un
error de configuración (excepción), nunca un botón muerto.

Cada comando del registro puede tener: id estable, etiqueta, descripción,
icono, atajo, `isEnabled` + `disabledReason`, `checked`, `isAvailable`.
Pendiente del contrato propuesto: estado mixto (no hay comandos con
selección mixta todavía) y nombres localizados (la app es solo en
español).

## 3. Contenido actual

| Pestaña (tecla) | Grupo (prioridad) | Contenido |
|---|---|---|
| Inicio (I) | Portapapeles (9) | Copiar, Cortar, Pegar, Copiar formato (brocha: un clic la usa una vez, doble clic la deja puesta hasta Esc; Ctrl+Mayús+C; marcado mientras está puesta; ADR-0049) |
| | Deshacer (9) | Deshacer, Rehacer |
| | Fuente (10) | Negrita, Cursiva, Subrayado, Tachado, Borrar formato |
| | Párrafo (8) | Lista con viñetas, Lista numerada, Numeración (menú: 1., 1), a), i), A., I.; ADR-0063), Conservar con el siguiente (alterna en los párrafos seleccionados; ADR-0057). Formato de párrafo (menús, se pliega primero): Alineación, Interlineado, Sangrías, Espacio antes, Espacio después (0–24 pt o Predeterminado; ADR-0057) |
| | Estilos (7) | Galería: Párrafo, Título 1–3, Cita, cada uno escrito con su estilo |
| | Edición (5) | Seleccionar todo |
| Insertar (N) | Páginas (7) | Salto de página, Página nueva |
| | Tablas (9) | Tabla |
| | Texto (6) | Línea horizontal, Hipervínculo, Código (bloque de código en Python; el lenguaje y «Sin colores» van en el Inspector, ADR-0047), Cuadro de texto (menú: insertar, a la izquierda / a la derecha, ancho 30/40/50 %, subir o bajar un bloque, quitar el cuadro; ADR-0069) |
| | Símbolos (5) | Símbolo (panel de 48 fichas: °, ±, ×, µ, Ω, relaciones, flechas, griegas; se inserta como texto; ADR-0070) |
| | Imágenes (1, solo menú) | Insertar imagen local, Ancho de imagen (25–100 %), Recortar (modo con barras en los lados, marcado mientras dura) y Quitar recorte (ADR-0041), Texto alrededor (ADR-0040): En línea con el texto, Figura a la izquierda, Figura a la derecha, Arriba de la página, Abajo de la página (ADR-0074), En página aparte (ADR-0081), Subir un bloque, Bajar un bloque (Alt+Mayús+↑/↓; ADR-0073); vale para la imagen seleccionada o el diagrama activo (la pestaña Diagrama no tiene lugar: está en el Inspector, en el lienzo); Subfiguras (ADR-0060): Agrupar en subfiguras (las figuras seguidas de la selección, o la seleccionada y las que la siguen, hasta cuatro), Separar subfiguras. El pie de cada subfigura y el del conjunto se editan en el Inspector |
| | Libro (5, después de Contenido científico) | Caja (menú): Ejemplo, Problemas, Definición, Teorema, Nota, Advertencia, Objetivos, Resumen (cajas de libro; deshabilitado dentro de otra caja; ADR-0018, ADR-0026, ADR-0042). Letra capitular (menú: Ninguna, En 2 renglones, En 3 renglones; solo en un párrafo; va aquí y no en Texto para que Ecuación conserve su «E», ADR-0052) |
| | Contenido científico (10) | Ecuación, Ecuación en bloque, Cálculo, Gráfica, Diagrama, Molécula (un diagrama vacío en el modo Molécula, con la pestaña Química abierta; ADR-0114), Circuito |
| | Encabezado y pie (5) | Encabezado, Pie de página (abren y enfocan su campo en el inspector), Número de página (desplegable: 4 posiciones con la actual marcada, Principio en romanos (ADR-0022), Empezar la numeración en… (ADR-0043: abre y enfoca «Empezar en» en el inspector), Quitar) |
| Disposición (D) | Configurar página (10) | Tamaño (A4, Carta), Márgenes (Estrecho, Normal, Ancho), Orientación (Vertical, Horizontal): desplegables con el actual marcado. Imprenta (ADR-0039): Páginas pares e impares, medianil (Sin, 5, 10, 15 mm), Capítulos en página impar, Pares e impares diferentes, Encabezado con el capítulo. Guiones (ADR-0048): Sin guiones, Guiones automáticos. Marca de agua (ADR-0050): Sin marca de agua, BORRADOR, CONFIDENCIAL, MUESTRA, Personalizada… (lleva al campo del Inspector). Números de renglón (ADR-0051): Ninguno, Reiniciar en cada página, Continuos |
| | Saltos (8) | Salto de página, Página nueva, Capítulo nuevo, Apéndice nuevo (con letra: A, B, C…; ADR-0024) |
| | Libro (7) | Portada (al principio, sola en su hoja y sin encabezado ni pie; una por documento; ADR-0024) |
| | Columnas (6) | Dos columnas (pone a dos columnas lo seleccionado o un tramo nuevo; deshabilitado adentro de otro; sigue en la hoja siguiente si no cabe; ADR-0020, ADR-0021), Salto de columna (Ctrl+Mayús+Enter, solo dentro de dos columnas; ADR-0067) |
| Referencias (R) | Índices (9) | Índices (menú: Contenido, Índice de figuras, Índice de tablas, Índice de ejemplos, Índice alfabético; ADR-0019, ADR-0023, ADR-0101) · Marcar entrada (pone lo seleccionado en el índice alfabético; ADR-0023) |
| | Problemas (8) | Respuesta (en el problema del cursor; se edita en el Inspector), Solución (en el problema del cursor, se escribe en la hoja; solo en la edición del profesor; ADR-0088), Respuestas (bloque «Respuestas a problemas seleccionados»; uno por documento; ADR-0024) |
| | Notas al pie (10) | Nota al pie (la inserta seleccionada y enfoca su texto en el Inspector, con formato y ecuaciones; ADR-0020, ADR-0021) · Nota al margen (ancla en el texto, texto en el Inspector; en el margen exterior de la hoja; ADR-0044) · Notas al final (bloque «Notas» del capítulo; uno por capítulo; ADR-0022) |
| | Glosario (9) | Nomenclatura, Glosario (listas que se escriben en la hoja; una de cada una; se ordenan desde el Inspector; ADR-0023) |
| | Citas y bibliografía (10) | Cita (diálogo con las referencias escritas), Bibliografía (una por documento; ADR-0020), Importar BibTeX… (agrega las entradas de un `.bib`; ADR-0076) |
| | Referencias cruzadas (8) | Referencia cruzada (diálogo con lo numerado; también títulos con «Títulos numerados»; ADR-0017; «Insertar: el número de página» da «ver la página 12», que se actualiza sola, ADR-0066), Títulos numerados (alterna 1.1, 1.1.1 por capítulo; ADR-0054) |
| Matemáticas (M) | Ecuación (10) | Ecuación, Ecuación en bloque, Ecuación alineada (varios renglones alineados en «=»; ADR-0056), Cantidad con unidad (convierte lo seleccionado, como «9.81 m/s^2», o inserta una vacía; valor y unidad en el Inspector, ADR-0046) |
| | Estructuras (9) | Fracción, Superíndice, Subíndice, Raíz, Raíz n-ésima, Paréntesis, Valor absoluto, Casos |
| | Cálculo infinitesimal (8) | Derivada, Derivada parcial, Integral, Integral definida, doble, de contorno, Límite, Sumatoria, Productoria |
| | Álgebra lineal (7) | Vector, Matriz 2 × 2, Determinante 2 × 2, Vector columna |
| | Símbolos (6) | Letras griegas (18), Operadores (14): desplegables |
| | Cómputo (5) | Cálculo (matemática de cómputo, separada de la de presentación) |
| Revisar (S) | Revisión (10) | Ortografía (alterna; ADR-0025), Siguiente error (F7), Sinónimos (Mayús+F7; ADR-0095), Autocorrección (alterna; -> →, +- ±, <= ≤…; ADR-0070) |
| | Comentarios (9) | Nuevo comentario (Ctrl+Alt+M), Responder (ADR-0092), Anterior, Siguiente, Eliminar comentario (ADR-0027) |
| | Control de cambios (8) | Control de cambios (alterna, Ctrl+Mayús+E), Mostrar (Con marcas, Final, Original; ADR-0032), Aceptar, Rechazar, Aceptar todos, Rechazar todos, Cambio anterior, Cambio siguiente (ADR-0031), Comparar (ADR-0085); señales y respuesta (ADR-0106): escalón, impulso, rampa, senoide, ondas cuadrada y triangular, decaimiento exponencial, respuesta al escalón, diagrama de Bode |
| | Publicar (3) | Revisar antes de publicar (ADR-0089), Edición del profesor (alterna; ADR-0088), Crear solucionario (ADR-0088) |
| Vista (V) | Paneles (10) | Panel de navegación, Inspector (alternan) |
| | Vistas (9) | Dos páginas (pliego a la medida de la ventana, marcado mientras está abierto; ADR-0077) |
| | Zoom (8) | Acercar, Alejar, 100 %, Ajustar al ancho |
| | Apariencia (5) | Tema claro/oscuro |
| **Tabla** (T, contextual) | Filas y columnas (10) | Insertar fila arriba/debajo, columna izquierda/derecha |
| | Combinar (9) | Combinar celdas, Dividir celda |
| | Datos (6) | Ordenar (menú: Ascendente, Descendente, por la columna del cursor; el título se queda arriba; ADR-0068) · Fórmula (campo `=` de Word en la celda, `=SUMA(ARRIBA)`; se edita en el Inspector; ADR-0096) |
| | Estilo (7) | Estilo de tabla (Con renglones, Cuadrícula, De libro), Sombreado (Sin sombreado, Gris, Azul, Ámbar, Verde) (ADR-0055), Alinear al punto decimal (alterna la columna; ADR-0065) |
| | Eliminar (8) | Desplegable: fila, columna, tabla |
| **Ecuación** (E, contextual) | Presentación (10) | En línea, En bloque (alternan; convierten la ecuación actual) |
| | Renglones (9) | Renglón nuevo (vuelve alineada la ecuación en bloque o le agrega un renglón; Ctrl+; dentro de la ecuación), Un solo renglón (ADR-0056), Un número por renglón (interruptor; numera la ecuación si no lo estaba; también en el Inspector, ADR-0058) |
| | Estructuras, Cálculo infinitesimal, Álgebra lineal, Símbolos | Las mismas galerías que Matemáticas, sobre la ecuación actual |
| **Circuito** (C, contextual) | Insertar (10) | Agregar resistencia, fuente, capacitor, inductor, fuente AC, tierra |
| | Edición (9) | Cable (alterna el modo "Cable"), Rotar, Eliminar componente |
| **Diagrama** (G, contextual) | Formas (13) | Galería: rectángulo, redondeado, elipse, rombo, paralelogramo, texto, línea, curva, curva libre, polilínea, arco (ADR-0038), ejes, punto (clic o arrastrar al lienzo; ADR-0016 §Curvas y gráficas) |
| | Estática (9) | Galería (ADR-0016): viga, apoyos articulado/rodillo/empotrado, suelo, nudo, fuerza, par, carga distribuida, carga triangular, cota; resistencia de materiales (ADR-0100): secciones rectangular, I, T, canal y circular hueca con ejes centroidales y centroide, elemento de esfuerzos (σx, σy, τxy), círculo de Mohr, viga deformada con δmáx; vectores en el espacio (ADR-0103): ejes x, y, z, vector con sus componentes, ángulos directores, vectores unitarios i, j, k, fuerza en la diagonal de una caja, producto cruz; armaduras y marcos (ADR-0105): Pratt, Howe, Warren, de techo, marco en A, cable con cargas |
| | Dinámica (9) | Galería (ADR-0016): masa, resorte, amortiguador, polea, cuerda, plano inclinado, techo, péndulo, velocidad, aceleración, velocidad angular, ejes; máquinas y mecanismos (ADR-0102): biela-manivela, cuatro barras, engranes, disco que rueda, bloque con fricción, transmisión por banda, leva y seguidor; dibujo técnico (ADR-0108): vistas ortogonales, corte, plano de corte, cota con tolerancia, cota de diámetro, línea de centro, círculo con ejes, acabado superficial, soldadura de filete |
| | Eléctrica (9) | Galería (ADR-0016): resistencia, capacitor, inductor, batería, fuentes de voltaje/corriente/CA, tierra, interruptor, diodo, amperímetro, voltímetro, amplificador operacional, fuentes dependientes de voltaje y corriente, potenciómetro, capacitor electrolítico, fusible, lámpara, LED, diodo Zener, transformador, motor, transistores NPN y PNP, MOSFET de canal N y P, flip-flop D, compuertas AND, OR, NOT, NAND, NOR y XOR (ADR-0097), nodo, conductor; fasores y potencia (ADR-0104): diagrama fasorial, triángulo de potencias, triángulo de impedancias, fasores trifásicos, conexión en estrella, conexión en delta |
| | Control (9) | Galería (ADR-0016): bloque G(s), integrador 1/s, ganancia, sumador, sumador (+ +), función de transferencia (fracción), controlador, planta, sensor, controlador PID, derivador, retardo, saturación, zona muerta, muestreador, retenedor de orden cero (ADR-0098), punto de bifurcación, señal |
| | Térmica y fluidos (9) | Galería (ADR-0016; «Termodinámica» hasta ADR-0099): cilindro con pistón, frontera del sistema, recipiente, turbina, compresor, bomba, intercambiador de calor, válvula, tobera, difusor, cámara de mezcla, cámara de combustión, cámara de evaporación instantánea, ventilador (ADR-0090), depósito térmico, máquina térmica, calor Q̇, trabajo Ẇ, flujo ṁ, curva de proceso, área bajo la curva, campana de saturación (ADR-0016 §Curvas y gráficas, §Zonas sombreadas); fluidos (ADR-0099): depósito abierto, superficie libre ▽, manómetro en U, piezómetro, tubo de Pitot, tubo de Venturi, compuerta sumergida, tubería, codo, te, reducción; transferencia de calor (ADR-0107): pared compuesta, red de resistencias térmicas, aleta, tubo aislado, capa límite de convección, radiación de una superficie; procesos químicos (ADR-0109): columna de destilación, columnas de platos y empacada, reactor agitado, reactor con chaqueta, reactor tubular, tambor separador, intercambiador de tubos y coraza, ciclón, instrumentos en campo y en tablero; química orgánica (ADR-0110): benceno (Kekulé y aromático), ciclohexano, ciclopentano, naftaleno, silla de ciclohexano, cadena en zigzag, enlaces doble, triple, en cuña y en cuña punteada, grupo carbonilo, proyecciones de Fischer y de Newman, flechas de reacción, de equilibrio, retrosintética, curva de par de electrones y de anzuelo |
| | Edición (10) | Conectar (alterna el modo "Conectar") y Molécula (alterna el modo de dibujar enlace por enlace; ADR-0112), grandes; Girar 90°, Voltear (solo con un símbolo seleccionado), Duplicar, Eliminar forma (borra toda la selección) |
| **Química** (Q, contextual, ADR-0113; junto a Diagrama, bajo el mismo rótulo) | Enlaces (10) | Galería de herramientas: enlace sencillo, doble, triple, cuña, cuña punteada, cadena (ADR-0114) (la puesta se ve presionada; elegir una prende Molécula) |
| | Anillos (9) | Galería de herramientas: ciclopropano, ciclobutano, ciclopentano, ciclohexano, cicloheptano, benceno (clic en blanco, en un átomo o en un enlace: suelto, con ese vértice o fusionado) |
| | Átomos (8) | Galería de herramientas: C, H, N, O, S, P, F, Cl, Br, I (clic en un átomo: su símbolo) |
| | Electrones (8) | Galería de herramientas (ADR-0114): carga positiva, carga negativa, par de electrones, flecha de mecanismo |
| | Modo (10) | Molécula (el mismo botón que en Diagrama › Edición) |
| | Organizar (8) | Menús chicos con nombre (ADR-0016 §Selección múltiple, §Texto, orden y grupos): Alinear (izquierda, centro horizontal, derecha, arriba, centro vertical, abajo, con dos o más formas; Repartir en horizontal y en vertical, con tres o más), Orden (Traer al frente, Traer adelante, Enviar atrás, Enviar al fondo) y Grupos (Agrupar, Desagrupar, Despegar; ADR-0016 §Pegado; Sombrear ciclo, ADR-0016 §Área de un ciclo) y Capas (Nueva capa, Mover a «capa» con dos o más, Mostrar todas las capas, Administrar capas, que abre la sección «Capas del lienzo» del Inspector; ADR-0035) y el desplegable con panel Estilos (de fábrica — con los de libro Tinta, Fuerza, Cota y Material, ADR-0072 — y propios, Copiar y Pegar estilo, Guardar estilo…, Administrar estilos; ADR-0037). Con Estilos ocupa 3 columnas: a 1366 px se pliega en «Organizar ▾» |
| | Lienzo (8) | Ajustar al dibujo (ADR-0016 §Tamaño del lienzo) y menú grande Exportar imagen: Exportar como SVG, Exportar como PNG (ADR-0016 §Exportar como imagen); menú Plantilla: Diagrama P-v, T-s con campana, viga simplemente apoyada, bloque en plano inclinado, circuito RC (ADR-0016 §Plantillas); desplegable con panel **Mis figuras**: las figuras guardadas (clic o arrastrar), y al pie Buscar figura, Guardar en Mis figuras y Administrar (ADR-0034) |

Nuevo, Abrir, Guardar, Guardar como y Cerrar **no** están en Inicio:
viven en la vista Archivo (pestaña Archivo), en la barra de acceso rápido
(Guardar), en sus atajos y en la paleta (R03; antes ocupaban los primeros
grupos de Inicio).

### Estructuras matemáticas (R04)

Cada estructura es una plantilla LaTeX de MathLive (`mathTemplates.ts`):
`#?` es un hueco editable y `#@` toma la selección del campo (seleccionar
`x` y pulsar Raíz da `√x`). Con una ecuación en edición se inserta
**dentro** de ella, en su cursor; si no, en una ecuación en línea nueva con
el cursor en el primer hueco. La muestra de cada botón es notación real
estática (§8), no un icono.

## 4. Pestañas contextuales

| Pestaña | Aparece mientras | Rótulo |
|---|---|---|
| Tabla | el cursor está en una tabla | "Herramientas de tabla" |
| Ecuación | hay una ecuación "actual" (`mathContext.svelte.ts`) | "Herramientas de ecuación" |
| Circuito | hay un circuito "actual" (`circuitContext.svelte.ts`) | "Herramientas de circuito" |
| Diagrama | hay un diagrama "actual" (`diagramContext.svelte.ts`) | "Herramientas de diagrama" |

Reglas:

- **Activación**: nunca se activan solas. Aparecen al final de la tira
  (rótulo de 10 px encima, texto petróleo, leve tinte petróleo) sin
  cambiar la pestaña que el usuario tiene delante.
- **Persistencia**: el objeto actual (ecuación, circuito o diagrama) es el
  último que tuvo el foco, y sigue siéndolo mientras el foco esté en la
  cinta o en sus menús (el usuario va a usar un comando sobre él). Un
  objeto recién insertado o convertido es el actual desde el primer
  instante. Circuito y Diagrama, al no recibir el foco por defecto del
  navegador (sus lienzos previenen el `mousedown` para implementar
  arrastre a mano), rastrean el objeto actual con `mousedown` además de
  `focusin` (ver cabecera de `circuitContext.svelte.ts`).
- **Descarte**: desaparecen cuando su objeto deja de ser el actual (foco o
  cursor en otro sitio — incluido un Tab de teclado sin mouse, nunca solo
  mientras el foco pasa por la cinta — u objeto borrado). Si estaba
  activa, la cinta vuelve a Inicio.

## 5. Presentaciones

Menú "Opciones de presentación de la cinta" (botón ⌃/⌄ al final de la
tira), comandos `view.ribbon.*` también en la paleta:

- **Clásica** (por defecto): cuerpo de 104 px, grandes y chicos, galerías
  desplegadas, rótulos.
- **Simplificada**: una fila de 44 px, sin rótulos; todo chico; galerías y
  desplegables como botones de icono con menú.
- **Contraída**: solo la tira; pulsar una pestaña (o su tecla de acceso)
  muestra la clásica **superpuesta**, sin mover el documento. Se cierra al
  ejecutar un comando, al elegir una opción de un desplegable (abrirlo no
  la cierra), con Escape (el foco vuelve a la pestaña), con un clic fuera,
  al pasar el foco fuera de la cinta, o pulsando otra vez la misma
  pestaña.
- **Ctrl+F1** contrae / vuelve a la presentación anterior.
- La elección se guarda como preferencia de la aplicación
  (`localStorage`, `ribbonPrefs.svelte.ts`), como el tema; no es parte
  del documento.

## 6. Adaptación al ancho

Cada grupo se mide en todos sus modos en una capa oculta (sin anchos
adivinados). Escalera: clásica completo → compacto → plegado; simplificada
→ plegado. Se baja un escalón a la vez, empezando por los grupos de
**menor prioridad**, y cada escalón se aplica a todos antes del siguiente.
Compacto: todo chico apilado en dos filas, galerías de notación como
desplegable con su primera muestra como icono, galería de estilos como
desplegable. Plegado: un botón con el menú del grupo entero (los
desplegables y galerías pasan a submenús).

Galería de símbolos de diagrama compacta: sus primeras fichas y «Más»,
que abre un panel con todas. Si la galería junta varias disciplinas
(Térmica y fluidos junta seis), el panel las muestra bajo su nombre, en
el orden de la galería, a ocho fichas por fila, y se desplaza si no cabe
en la ventana (ADR-0111). Cada sección es un grupo con nombre para el
lector de pantalla.

**Ningún comando desaparece** (`ribbon-responsive.spec.ts`): verificado en
800 × 480 (ventana mínima), 1024 × 600, 1280 × 720, 1366 × 768,
1920 × 1080 y 2560 × 1440, en todas las pestañas, sin recorte ni
desplazamiento horizontal; y en la app nativa a 1024 y 800 px. La escala de
Windows (DPI) reduce los px CSS disponibles igual que una ventana más
chica (UX_ARCHITECTURE.md §Adaptación).

## 7. Teclado y foco

- **Pestañas**: flechas, Inicio, Fin (el foco acompaña a la selección,
  patrón WAI-ARIA). Tab entra a los comandos. F6 / Mayús+F6 entre zonas.
- **El ratón no se lleva el foco**: pulsar un comando de la cinta deja el
  cursor, la selección y la ecuación en edición donde estaban (se sigue
  escribiendo). Los que abren un menú sí lo toman, porque el menú lo
  necesita para las flechas.
- **Teclas de acceso (Alt)**: Alt muestra letras sobre las pestañas (A
  Archivo, I, N, D, M, V, T, E) y el acceso rápido (1–3); la de una pestaña
  muestra las de sus comandos (cada muestra de galería tiene la suya); la
  de un comando hace su mismo clic. Alt+letra va directo; Escape retrocede;
  otra tecla, un clic o Alt las ocultan. Letras asignadas por datos
  (`keytips.ts`), prefiriendo la del atajo (Negrita B). Con más de 36
  elementos en una pestaña, los primeros conservan una letra y los últimos
  (los grupos, que solo se ven plegados) llevan dos, con un prefijo que
  ninguna letra sola usa. No se activan con
  AltGr, con un diálogo abierto ni con Alt+letra dentro de una ecuación.
  Verificado con pulsaciones reales de Windows.

## 8. Tres sistemas gráficos

Ver SCIENTIFIC_VISUAL_LANGUAGE.md. En la cinta: **A** iconos de interfaz
Phosphor (registro central, `$lib/icons`); **B** muestras de comandos
(`$lib/previews`: estilos y notación, HTML/CSS estático en STIX Two Text,
sin instancias de MathLive); **C** objetos científicos del documento (no
aparecen en la cinta).

## 9. Desviaciones de la especificación R01–R06 (justificadas)

| Pedido | Estado | Por qué |
|---|---|---|
| Portapapeles (Pegar, Cortar, Copiar) en Inicio | Hecho (M04; portapapeles enriquecido B03) | Copiar/Cortar usan `document.execCommand` sobre la selección real (sin atajo propio, igual que Seleccionar todo — Ctrl+C/X ya los maneja el navegador). Pegar intenta primero HTML mediante la Clipboard API con normalización de estilos compatibles (B01/B02); si WebView2 no lo permite, usa `@tauri-apps/plugin-clipboard-manager` para texto plano. Pegar solo texto sigue disponible en la paleta. Validación nativa real (WebView2) pendiente. |
| Superficie de la cinta en oscuro `#292F30` | Se mantiene `#2C3334` | La especificación pide usar los tokens semánticos existentes; `--surface-ribbon` oscuro ya es `#2C3334` (contraste verificado con axe). Cambiarlo es una decisión de tokens aparte. |
| Familia y tamaño de fuente, color de texto, resaltado, superíndice/subíndice | Hecho (B01, esquema 9) | Fuentes locales del sistema, tamaño en pt, color de texto y de resaltado, super/subíndice — grupos Fuente/Tipografía de la cinta. Validación nativa real pendiente. |
| Alineación, sangría, interlineado, espaciado | Hecho (B02, esquema 10) | Grupo Párrafo de la cinta. Bordes de párrafo siguen sin existir (el esquema no los tiene). |
| Buscar, Reemplazar | Hecho (ADR-0013) | Barra flotante no modal (Ctrl+F/Ctrl+H), botones en el grupo Edición junto a Seleccionar todo. |
| Imagen, vínculos | Hecho (B04, esquema 11/12) | Imágenes locales portables con redimensionado visual (manijas) e hipervínculos HTTP/HTTPS/mailto editables — grupos Imágenes/Texto de Insertar. |
| Página nueva, portada, figura, cuadro de texto | No están | No existen las funciones. (Encabezado, pie, número de página y página nueva/capítulo nuevo ya están: grupos Páginas y Encabezado y pie.) |
| Gráfico, diagrama | Hecho (M11/M12) | Botones "Gráfica" y "Diagrama" en el grupo Contenido científico de Insertar. |
| Variable, conjunto de datos | No están como botón propio | Una variable se crea escribiendo `nombre := valor`; un dataset se activa marcando columnas de una tabla ya insertada (M10.3) — ninguno tiene un botón dedicado de "Insertar" todavía. |
| Orientación, columnas, saltos de sección, organizar objetos | No están | No existen en el modelo de página. |
| Barra de título unida visualmente a la cinta | Parcial | Es la barra nativa de Windows (arrastre, acople y botones del sistema intactos, D04). Pintarla con el color del cromo requiere `DwmSetWindowAttribute` (solo Windows 11) desde Rust; queda propuesto, no hecho. |
| Vista: reglas, cuadrícula, modo concentración, pantalla completa, vistas, ajustar página, galería de papel | Reglas hechas (M05, continuación), sin pestaña propia; el resto no está | Las reglas horizontal/vertical ya son reales (`PageRulers.svelte`, siempre visibles mientras hay un documento abierto — ver DOCUMENT_DESIGN.md §Reglas), pero sin la pestaña Vista todavía no hay dónde poner un botón para ocultarlas ni para el resto de la lista (§10). |
| Modo táctil | No implementado | Preparado: la densidad vive en tokens (`--control-height-*`) y la escalera de modos; un modo táctil sería otro juego de tokens + otra escalera. |
| Pestañas Dibujar, Diseño, Ingeniería, Datos, Simulación | No están (Referencias y Revisar ya existen) | Sin funcionalidad real; contrato en §10. |
| Rótulo "Normal" en Estilos | "Párrafo" | Es el nombre del comando del registro (mismo en paleta y teclas). |
| Estado mixto en comandos | No implementado | Ningún comando actual lo necesita. |

## 10. Arquitectura futura (sin botones en la aplicación)

Las pestañas aparecen **progresivamente**, cuando su funcionalidad exista
y esté verificada. Hasta entonces no hay botón, ni deshabilitado. Orden
previsto de la tira: Archivo · Inicio · Insertar · Dibujar · Diseño ·
Disposición · Matemáticas · Ingeniería · Datos · Simulación · Referencias ·
Revisar · Vista.

- **Dibujar — bandeja de instrumentos de tinta**: pluma estilográfica,
  rotulador técnico, lápiz, resaltador, borrador (ilustraciones vectoriales
  mínimas propias, con un trazo de muestra debajo); tintas Grafito
  `#263238`, Petróleo `#315D70`, Bosque `#456B58`, Burdeos `#873F48`, Sepia
  `#826B4C`, Resaltador `#CDB66F`; selección, lazo, regla, compás, formas,
  línea, ángulos; conversión futura de tinta (texto, ecuación, forma,
  modelo). Requiere el motor de tinta, fuera de este hito.
- **Diseño**: juegos tipográficos, estilos de párrafo, esquemas de color;
  perfiles de figura (Editorial, Monocromo, Plano); perfiles de
  publicación (Scientific Ink, IEEE, ACM, ASME, APS, informe de
  laboratorio, informe técnico) — separados del tema de la interfaz y sin
  afirmar cumplimiento antes de validarlo (PUBLICATION_PROFILES.md).
- **Disposición (ampliación)**: orientación, columnas, saltos de sección,
  organizar objetos (alinear, distribuir, agrupar, orden, ajuste de
  texto), encabezados, pies y numeración, con muestras visuales de
  márgenes, tamaños y columnas.
- **Matemáticas (ampliación)**: más símbolos (relaciones, lógica,
  conjuntos, flechas, constantes, en galerías cargadas bajo demanda);
  cómputo (definir variable, evaluar, resolver, simplificar, sustituir,
  derivar, integrar, aproximación numérica); unidades (insertar,
  convertir, constantes físicas, análisis dimensional).
- **Ingeniería — instrumentos por disciplina**, cada una un desplegable o
  galería con su muestra técnica: eléctrica (resistencia/esquema),
  estática (viga apoyada con carga), mecánica (mecanismo), fluidos
  (tubería y flujo), termodinámica (diagrama p–V), óptica (lente y rayos),
  semiconductores (corte del dispositivo), control (lazo de
  realimentación), química y materiales (molécula o red). Nunca cada
  componente suelto en la cinta.
- **Datos**: importar/crear conjuntos (CSV, hoja de cálculo), gráficas
  científicas (función, línea, dispersión, barras, histograma, cajas,
  polar, contorno, mapa de calor, campo vectorial, superficie) con muestras
  monocromas o petróleo; análisis (estadística descriptiva, regresión,
  interpolación, filtrado, incertidumbre, barras de error).
- **Simulación**: ejecutar, pausar, cancelar, ajustes del solucionador,
  parámetros, escenarios, resultados, diagnósticos.
- **Referencias**: citas, bibliografía, tabla de contenido, leyendas,
  numeración de ecuaciones, referencias cruzadas, notas al pie.
- **Revisar**: ~~ortografía~~ (hecho, ADR-0025), ~~comentarios~~ (hecho, ADR-0027), ~~control de cambios~~ (hecho, ADR-0031), validación del documento,
  dimensional, diagnósticos científicos, validación de publicación.
- **Vista (ampliación)**: galería de papel (blanco, papel, marfil, rayado,
  cuadrícula de ingeniería, puntos, logarítmico) con geometría CSS/SVG
  ligera, independiente de la salida impresa salvo decisión explícita;
  reglas, cuadrícula, concentración, pantalla completa; vistas (impresión,
  cuaderno continuo, vista previa de publicación); ajustar página.
- **Contextuales futuras**: Diseño de circuito (componentes, fuentes,
  conexiones, tierra, etiquetas, medida, análisis), Diseño mecánico
  (cuerpos, vigas, apoyos, fuerzas, momentos, restricciones, cotas),
  Diseño de gráfica (tipo, datos, series, ejes, leyenda, paleta,
  regresión, barras de error), Formato de figura (tamaño, posición,
  alineación, ajuste, leyenda, exportación). Mismas reglas que §4.
- **Modo táctil**: objetivos de 44–48 px, más espacio, grupos
  simplificados, menús táctiles, nada que dependa de pasar el puntero;
  densidad separada del zoom del documento.
