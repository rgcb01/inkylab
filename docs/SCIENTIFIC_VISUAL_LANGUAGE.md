# Lenguaje visual científico

Scientific Ink usa **tres sistemas gráficos separados**. Mezclarlos es un
error de diseño, no una cuestión de gusto: un icono de interfaz nunca es la
representación autoritativa de un objeto científico.

| Sistema | Qué es | Dónde vive | Estado |
|---|---|---|---|
| **A. Iconos de interfaz** | Acciones de la aplicación (guardar, deshacer, zoom, tabla) | `app/src/lib/icons/` (Phosphor, registro central) | Implementado |
| **B. Muestras de comandos** | Lo que un comando va a producir, dibujado con su notación o tipografía real | `app/src/lib/previews/` | Implementado: estilos y notación matemática |
| **C. Objetos científicos del documento** | Resistencias, vigas, fuerzas, circuitos, gráficas, modelos | Biblioteca de símbolos y motores de render propios | Futuro (skill `engineering-diagrams`) |

## A. Iconos de interfaz

Ver DESIGN_SYSTEM.md §Tokens (Iconografía). Phosphor Light para comandos
grandes (32 px), Regular para chicos (20 px) y la barra de acceso rápido
(16 px); relleno solo cuando significa estado. Decorativos para el árbol de
accesibilidad (el nombre lo lleva el botón).

## B. Muestras de comandos (`$lib/previews`)

Reglas:

1. **Notación o tipografía real, estática.** HTML/CSS (o SVG) compuesto a
   mano, sin red y sin editores: nada de instancias de MathLive ni de
   motores de render para dibujar un botón (decenas de ellas costarían
   memoria y arranque). Se verifica en `ribbon-math.spec.ts` (la cinta no
   contiene ningún `math-field`).
2. **Tipografía del documento**: STIX Two Text, cursiva para variables,
   recta para operadores y la "d" diferencial. Las muestras de estilos
   siguen las proporciones de la página (cuerpo y títulos a 1.6 / 1.25 /
   1.1 em).
3. **Papel**: en galerías, la muestra va sobre el blanco de la página
   (`--document-page-bg`) con tinta del documento (`--document-text`),
   igual en ambos temas, porque es una muestra de lo que se escribe. Fuera
   del papel (icono de un desplegable) usa el color de la interfaz
   (`--preview-ink: currentColor`).
4. **Huecos**: un argumento por rellenar es un cuadro punteado
   (`--document-text-secondary`), la convención de los editores de
   ecuaciones.
5. **Accesibilidad**: la muestra es `aria-hidden`; el botón lleva el nombre
   ("Fracción", "Título 2") y el tooltip.
6. **Clave**: `familia:nombre` (`math:frac`, `style:heading1`), resuelta por
   `CommandPreview.svelte`. Una muestra nueva es una rama nueva ahí, no un
   componente por botón.

Implementadas: estilos de párrafo (Párrafo, Título 1–3, Cita); estructuras
(fracción, súper/subíndice, raíces, paréntesis, valor absoluto, casos);
cálculo (derivadas, integrales, límite, sumatoria, productoria); álgebra
(vector, matriz, determinante, vector columna); símbolos (α β θ, ± ≤ ∞).

### Contratos de muestras futuras (sin implementar)

Cada una se implementará solo cuando exista su comando real.

- **Ingeniería** (una muestra por disciplina, trazo de 1–1.5 px a 32 px,
  tinta petróleo o grafito, sin color decorativo): resistencia en zigzag
  entre dos terminales (eléctrica); viga sobre apoyo fijo y móvil con una
  carga puntual (estática); dos barras articuladas (mecánica); tubo con
  flecha de flujo (fluidos); curva p–V con un ciclo (termodinámica); lente
  biconvexa con tres rayos (óptica); capas p/n en corte (semiconductores);
  bloque, sumador y lazo de realimentación (control); hexágono o red
  cúbica (química y materiales). Reconocibles a 32 px; nada más detallado.
- **Datos**: cada tipo de gráfica con un ejemplo mínimo reconocible (ejes
  finos, 5–8 marcas), en monocromo o petróleo; nunca paletas arcoíris.
- **Dibujar**: instrumentos (pluma, rotulador, lápiz, resaltador, borrador)
  como ilustraciones vectoriales mínimas propias, con un trazo de muestra
  en su tinta debajo; sin fotos ni esqueumorfismo.
- **Papel** (Vista): blanco, papel, marfil, rayado, cuadrícula de
  ingeniería, puntos, logarítmico, dibujados con geometría CSS/SVG.
- **Márgenes, tamaños y columnas** (Disposición): una hoja en miniatura con
  el área de texto marcada, a escala real de la proporción.

## C. Objetos científicos del documento

Los objetos del documento (componentes de un circuito, apoyos, fuerzas,
momentos, gráficas) se dibujan con la biblioteca de símbolos científicos y
sus motores, con dimensiones, unidades y normas propias. Una muestra del
sistema B puede parecerse a un objeto C, pero no lo sustituye: insertar
"Circuito eléctrico" crea un objeto C editable, nunca una copia del
dibujo del botón.
