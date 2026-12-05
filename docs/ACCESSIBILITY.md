# Accesibilidad

Objetivo: WCAG 2.2 nivel AA en la interfaz y en el contenido que se ve en
pantalla. La skill `accessibility` tiene el método; aquí va el estado
real y cómo se verifica.

## Cómo se verifica

| Qué | Cómo | Dónde |
|---|---|---|
| Reglas automáticas (contraste, nombres, roles, landmarks) | axe-core en claro y oscuro | `accessibility.spec.ts`, `home-file.spec.ts` |
| Recorrido solo con teclado | Playwright sin clics | `keyboard-walkthrough.spec.ts` |
| Tamaños y escalado (reflow) | 10 tamaños efectivos, escala 1–2 | `layout-scaling.spec.ts` |
| Escalado en la app real | WebView2 al 100/125/150/200 % | `app/scripts/native-dpi-check.mjs` |
| Contraste de tokens | cálculo de razón WCAG | DESIGN_SYSTEM.md, BRAND_GUIDELINES.md |
| Alto contraste de Windows | `forced-colors` emulado (oscuro y claro): los estados deben usar Highlight | `forced-colors.spec.ts`; nativo con CDP en `app/scripts/native-a11y-check.mjs` |
| Lo que recibe un lector de pantalla en la app real | Árbol de UI Automation de WebView2 (nombres, tipos y estados) | `app/scripts/native-uia-dump.ps1`, `native-a11y-check.mjs`; nombres en `accessible-names.spec.ts` |

## Lo que se cumple (verificado)

- **1.4.3 / 1.4.11 Contraste**: texto ≥ 4.5:1 y elementos gráficos
  necesarios ≥ 3:1 en ambos temas (axe sin violaciones). Barra lateral de
  Inicio/Archivo: Paper sobre `#244a59` = 9.3:1. Ecuación vacía: 6.6:1.
- **1.4.10 Reflow / 1.4.4 Redimensionado**: sin desplazamiento horizontal
  de la ventana desde 800×480 px CSS (equivale a 1600×960 al 200 %); los
  paneles se pliegan y la cinta se compacta sin perder comandos. La página
  del documento conserva su tamaño físico y se desplaza dentro del área
  de trabajo (es contenido de tamaño fijo, como una imagen).
- **2.1.1 Teclado / 2.1.2 Sin trampas**: todo se alcanza con teclado; F6
  entre zonas; Escape cierra paleta, menús y vista Archivo; con la vista
  Archivo abierta el resto está `inert`.
- **2.4.3 Orden del foco / 2.4.7 Foco visible / 2.4.11 Foco no oculto**:
  anillo de 2 px con `:focus-visible`; el foco vuelve a su origen al
  cerrar menús y la vista Archivo.
- **4.1.2 Nombre, función, valor**: botones de icono con nombre
  accesible; estados con `aria-pressed`, `aria-current`, `aria-expanded`;
  iconos decorativos `aria-hidden`. El nombre accesible de los recientes
  coincide con su texto visible (2.5.3).
- **1.4.1 Uso del color**: ningún estado se comunica solo con color
  ("No encontrado" lleva icono y texto; "sin guardar", texto).
- **Movimiento reducido**: `prefers-reduced-motion` anula transiciones.
- **Esquemático de circuitos (M13)**: cada forma (componente o cable) es
  un elemento con `tabindex`, recorrible con Tab/Mayús+Tab; Enter/Espacio
  sobre un terminal enfocado crea o cierra un cable, mismo gesto que un
  clic. Foco por teclado y selección por mouse comparten el mismo
  estado — nunca se desincronizan entre sí. `aria-label` distingue
  componentes sin nombre propio (índice ordinal) y cables de un mismo
  lazo cerrado (terminal de cada extremo). Verificado con teclado puro en
  Playwright y en la app nativa real (WebView2), ver ADR-0014 §Cuarta
  porción.

## Limitaciones conocidas

- **Idioma**: el documento HTML declara `lang="es"` (antes `en`, con
  toda la interfaz en español: un lector de pantalla la leía con voz
  inglesa; corregido en la auditoría del documento maestro, con prueba en
  `accessibility.spec.ts`). Interfaz en español o inglés (ADR-0009,
  Configuración › Idioma de la interfaz): `lang` cambia con el idioma y
  los nombres accesibles también (incluidas las ecuaciones ya creadas);
  verificado en el árbol de UI Automation nativo en inglés. Pendiente: un
  idioma del documento separado del de la interfaz. WebView2 añade
  "contenido web" al nombre de su panel en el idioma de Windows (no es
  texto de la app).
- **Lector de pantalla**: verificado el árbol de **UI Automation** de la
  app nativa (lo que consumen NVDA, Narrador y JAWS): pestañas con
  selección, alternadores con estado, campos y desplegables con nombre,
  encabezados y pies no repetidos. **No** se ha escuchado con NVDA ni
  Narrador (activar Narrador cambia el sistema del usuario).
- **Ecuaciones**: MathLive 0.111.4 nombraba el campo con marcas SSML
  (`Ecuación: <mark name="…"/>`) y sin el contenido. Ahora el nombre se
  calcula del LaTeX ("Ecuación: 'capital F' over 'capital A'") y se
  mantiene al escribir y al enfocar (`mathNodeView.ts`). Limitación: las
  reglas habladas de MathLive están en inglés.
- **Alto contraste de Windows** (`forced-colors`): el sistema quita
  fondos y sombras; pestaña activa, comandos pulsados, estilo actual,
  sección actual, título actual del esquema y documento activo se dibujan
  ahora desde sus atributos ARIA con los colores del sistema
  (`app/src/lib/styles/forced-colors.css`). Verificado emulado en
  Chromium y en el WebView2 real; no con el alto contraste de Windows
  activado de verdad.
- **Nombres añadidos** (encontrados en el árbol de UI Automation): el
  panel de comandos de la cinta se llama como su pestaña; las asas de los
  paneles ("Ancho del inspector", "Ancho del panel de navegación") tienen
  valor en px; la barra de estado es "Barra de estado". El asa del
  inspector iba al revés (arrastrar a la izquierda lo estrechaba; con
  flechas, igual): corregido.
- **Tamaño de objetivo 2.5.8 (24 px)**: botones chicos de 24 px; los de
  fijar/quitar en Recientes cumplen, sin auditoría completa del resto.
- **Cinta**: la pestaña contextual "Tabla" lleva su rótulo "Herramientas
  de tabla" como texto (nombre accesible "Herramientas de tabla Tabla") y
  barra de acento, no solo color. Con la cinta contraída, las pestañas
  exponen `aria-expanded`. axe sin violaciones con la pestaña contextual
  activa (`ribbon-tabs.spec.ts`).
- **Teclas de acceso** (Alt): todo comando de la cinta se alcanza con
  dos o tres teclas sin mover el foco. Las letras son decorativas
  (`aria-hidden`; el nombre accesible de cada control no cambia) y no se
  anuncian todavía al lector de pantalla. Contraste ≥ 12:1 (deshabilitadas:
  borde discontinuo y texto secundario ≥ 4.5:1, no solo color); axe sin
  violaciones con las letras visibles en ambos temas (`keytips.spec.ts`).
- **Cinta refinada** (R02–R06): axe sin violaciones en Inicio,
  Disposición, Matemáticas, la pestaña Ecuación y la cinta simplificada,
  en claro y oscuro (`ribbon-home.spec.ts`, `ribbon-math.spec.ts`). Las
  muestras de galería son `aria-hidden`; cada ficha es un botón con nombre
  ("Fracción", "Título 2") y, en Estilos, `aria-pressed` para el estilo
  actual (marcado también con marco de acento, no solo color). Todo
  comando sigue alcanzable a 800 × 480 (`ribbon-responsive.spec.ts`). Los
  comandos no roban el foco con el ratón; con teclado nada cambia.
  Limitación: las galerías se recorren con Tab ficha a ficha (no con
  flechas como un `listbox`); sin probar con NVDA/Narrador.
- **Encabezados y pies** (M05): se dibujan dentro de las hojas
  (`aria-hidden`), así que el lector de pantalla no los repite en cada
  hoja; su texto se lee y se edita en el inspector, con nombres "Encabezado,
  izquierda", etc. (2.5.3: contienen la etiqueta visible). axe sin
  violaciones con encabezado, pie e inspector abiertos, en claro y oscuro
  (`header-footer.spec.ts`).
- **Páginas** (M05): las hojas son decorativas (`aria-hidden`); el
  lector de pantalla recibe un solo texto continuo, sin cortes. El salto
  manual es `role="separator"` con nombre "Salto de página". "Página X de
  N" está en la barra de estado como texto. Sin probar con NVDA/Narrador.
- **Zoom de página** (M05): 25–400 % con teclado (Ctrl+Más/Menos/0),
  ratón y control deslizante con `aria-valuetext`; independiente del
  escalado del sistema.
