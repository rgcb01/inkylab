# Sistema de diseño

Fuente de verdad detallada: skill [[professional-desktop-ui]] y
[[accessibility]] en `.claude/skills/`. Este documento resume las decisiones
de nivel producto; la skill contiene las reglas operativas para cuando se
construye UI.

## Referencias funcionales (no estéticas)

Word (autoría, ribbon, paginación), Excel (densidad, tablas, fórmulas),
Fusion 360 (toolbars de ingeniería, inspección de propiedades), VS Code
(organización de workspace y comandos), Mathcad (hojas de trabajo
científicas), Affinity Publisher (tipografía y controles de publicación),
Microsoft Fluent 2 (convenciones de interacción y accesibilidad — base de
comportamiento, no necesariamente de color).

Priorizar las convenciones funcionales de software de ingeniería profesional
por sobre la novedad artística. No copiar assets, logos ni branding
propietario de estas referencias.

## Reglas anti-"AI slop" (estrictas)

Prohibido: fondos con gradientes pronunciados, gradientes morado/azul como
estética default, glassmorphism, contenedores excesivamente redondeados,
tarjetas decorativas alrededor de cada feature, títulos sobredimensionados,
secciones hero de marketing, padding innecesario excesivo, toolbars flotantes
aleatorias, emojis como iconos de aplicación, gráficos decorativos sin
propósito científico, animaciones excesivas, layouts genéricos de dashboard
SaaS, asistentes de IA decorativos, botones o controles falsos/placeholder,
complejidad visual innecesaria.

La interfaz debe ser discreta, compacta, consistente y con propósito.

## Tokens — Scientific Ink "Scientific Editorial"

Fuente única de valores: `app/src/lib/styles/tokens.css`. Este documento y
[BRAND_GUIDELINES.md](BRAND_GUIDELINES.md) describen el criterio; no
repiten hex salvo los autoritativos de marca.

- **Color**: tokens semánticos (`--surface-*`, `--border-*`, `--text-*`,
  `--accent-*`, `--state-*`). Tema claro "Paper & Ink" (fondo `#F6F5F0`,
  texto tinta `#263238`, acento petróleo `#315D70`) y oscuro "Graphite &
  Ink" (fondo `#202526`, acento `#8CBCC6`; nunca negro puro).
  `--accent-solid-bg` es aparte de `--accent-default` porque el color que
  sirve como texto no siempre sirve como fondo con texto blanco.
- **Estados semánticos**: `--success|warning|error|info-{bg,border,text}`
  (texto ≥4.5:1 sobre su fondo) y estados científicos `--sci-*`
  (aproximado, desactualizado, pendiente, en ejecución, cancelado,
  inválido). Nunca solo color: siempre con icono y/o texto.
- **Documento**: `--document-*` (página, texto, reglas, encabezado de
  tabla) son iguales en ambos temas. La página es blanca aunque la UI esté
  en oscuro; el contenido del documento nunca usa tokens temáticos.
- **Tipografía**: IBM Plex Sans (UI, 400/500/600), STIX Two Text (documento),
  IBM Plex Mono (datos técnicos, cálculo). Empaquetadas localmente vía
  Fontsource (`app/src/lib/styles/fonts.ts`), solo subconjunto latin, sin
  CDN. Costo medido: ≈155 KB woff2 en total. Ecuaciones: MathLive usa sus
  propias fuentes KaTeX (no STIX Two Math) — limitación documentada en
  BRAND_GUIDELINES.md §Tipografía.
- **Iconografía (sistema A, interfaz)**: Phosphor (`phosphor-svelte` 3.1.1,
  MIT) detrás de una abstracción central `app/src/lib/icons/`: `registry.ts`
  es el ÚNICO archivo que importa la librería y mapea nombres semánticos
  (`save`, `equationBlock`, `toggleInspector`…) a componentes; el resto de
  la app usa `<Icon name size />` y los comandos guardan un `IconName`
  (dato plano). Tamaños 12/14/16/20/24/32; peso `light` desde 24 px,
  `regular` debajo, `fill` solo para estado. Ribbon: grandes 32 px Light,
  chicos 20 px Regular. Iconos decorativos por defecto (`aria-hidden`,
  `role="presentation"`); Phosphor por sí solo pone `role="img"` sin
  nombre, lo que axe marcaría. Costo medido: +85 KB JS sin comprimir
  (+13.6 KB gzip, ≈6 %) frente a Lucide, porque cada componente incluye
  los 6 pesos; alternativa documentada si hace falta recortar: SVG crudos
  de `@phosphor-icons/core` solo para light/regular. Los iconos de
  interfaz nunca se usan como símbolos científicos (sistema B).
- **Geometría**: radios 2–4 px, bordes 1 px, escala de espaciado de 4 px,
  alturas de control 24/28/32 px, sombras solo en la página del documento y
  en superposiciones.
- `prefers-reduced-motion` desactiva transiciones globalmente.

## Shell de aplicación (M03)

Barra de título, barra de acceso rápido, menú de archivo, pestañas de ribbon,
comandos contextuales del ribbon, pestañas de documento, panel de navegación
colapsable, workspace central, inspector de propiedades colapsable, barra de
estado, controles de zoom, paleta de comandos, menús contextuales, paneles
redimensionables, atajos de teclado.

Pestañas de ribbon previstas: ver RIBBON_SPEC.md §10. En producción solo las
que tienen funcionalidad real (Archivo, Inicio, Insertar, Disposición,
Matemáticas, Vista y las contextuales Tabla y Ecuación).

Exponer solo comandos que funcionan de verdad. No poblar la UI con controles
no funcionales para que parezca completa. Usar divulgación progresiva y
ribbons contextuales para herramientas de ingeniería especializadas.

### Estado real (M03)

Implementado en `app/src/lib/shell/` y verificado (ver
`app/tests/e2e/app-shell.spec.ts`, `docs/PROJECT_STATUS.md`):

- **Registro de comandos real** (`app/src/lib/commands/`): primera
  implementación del contrato diferido en M02B. Comandos con id, label,
  icono, atajo, `isEnabled`/`checked` como funciones (no booleanos
  estáticos — ajuste hecho al implementar, ver `commandTypes.ts`). El mismo
  comando se usa desde el ribbon, la paleta y los atajos de teclado sin
  duplicar lógica (`commandAdapters.ts` convierte `Command` → `RibbonCommand`
  / entrada de `CommandPalette`).
- **Pestañas de documento**: estado real en `workspaceState.svelte.ts`
  (crear, cerrar, activar, renombrar), sin motor de documento todavía — el
  lienzo central es un placeholder honesto que dice explícitamente que el
  contenido real llega en M04.
- **Panel de navegación e inspector de propiedades**: colapsables (comandos
  `view.toggleNavPane`/`view.toggleInspector`) y redimensionables
  (`ResizeHandle`). El inspector muestra metadatos reales del documento
  (título editable, id, estado), no propiedades de objetos inexistentes.
- **Barra de estado**: documento activo y conteo de documentos abiertos —
  solo datos reales, nada inventado (p. ej. no hay zoom todavía porque no
  hay página real que hacer zoom).
- **Decisión de diseño — pestañas sin el patrón ARIA tablist/tab**: una
  pestaña de documento necesita un botón de cerrar propio, y ni
  `role="tablist"` (solo admite `tab` como hijo directo) ni `role="tab"`
  (no puede contener un control enfocable anidado) conviven con eso — axe
  lo marcó como error real (`aria-required-children`, `nested-interactive`)
  al implementarlo. Se usa en su lugar un grupo de botones con
  `aria-pressed` para el estado activo, con navegación por flechas manejada
  a mano; el botón de cerrar es hermano del botón de selección en el DOM,
  nunca su descendiente.
- Dos bugs de contraste más encontrados por axe (mismo patrón que en M02B):
  texto informativo (no deshabilitado) usando `--text-disabled` en vez de
  `--text-secondary`, en `DocumentTabs` y `PropertiesInspector`.
- La pestaña "Propiedades" de la galería (M02) no se escaneaba con axe por
  no estar montada por defecto — se agregó una prueba dedicada que cambia
  de tab antes de analizar, y así se encontraron los mismos bugs de
  etiquetado ahí también (`TextInput`/`NumericInput`/`ColorPicker` ahora
  aceptan `ariaLabel` para nombrarse accesiblemente sin duplicar el texto
  visual que ya pone `PropertyField` al lado).

## Estado real (M02)

Implementado y verificado (ver `app/src/lib/styles/tokens.css`,
`app/src/lib/ui/`, `app/src/lib/ribbon/`, `app/src/routes/gallery/`):

- **Tokens semánticos** para superficies (app, workspace de documento,
  página de documento, ribbon, toolbar, panel, overlay), bordes, texto,
  estados (hover/pressed/selected/foco), acento, warning/error, tipografía,
  espaciado, alturas de control, tamaños de icono, radios y capas (z-index).
  Tema claro y oscuro vía `[data-theme]` en `<html>`, persistido en
  `localStorage` y aplicado antes del primer paint (`app/src/app.html`).
  `--surface-document-page` es intencionalmente igual en ambos temas.
- **23 primitivas de UI** en `app/src/lib/ui/`: Button, IconButton,
  ToggleButton, SplitButton, Checkbox, RadioButton, TextInput, NumericInput,
  Select, ComboBox, DropdownMenu, ContextMenu, Tooltip, Tabs, TreeView,
  Separator, Dialog (sobre `<dialog>` nativo), ScrollArea, ResizeHandle,
  ColorPicker (sobre `<input type="color">` nativo), Slider, CommandPalette,
  PropertyField. Estados de interacción reales, navegación por teclado
  (flechas, Home/End, Enter/Espacio, Escape) y semántica ARIA en los
  patrones de menú/combobox/árbol/pestañas.
- **Sistema de ribbon** en `app/src/lib/ribbon/`: RibbonTab, RibbonGroup,
  RibbonButton (tamaños large/small, `disabledReason`), RibbonToggle,
  RibbonDropdown, RibbonSeparator, ContextualRibbonTab, CollapsibleRibbon
  (tabs con navegación por flechas, botón de contraer/expandir, overflow
  horizontal simple vía scroll en vez de un menú de desborde — ver
  limitación abajo).
- **Galería interna** en `/gallery` (`app/src/routes/gallery/`), solo para
  desarrollo; la ruta `/` sigue siendo el placeholder de M01.
- **Iconos**: Phosphor vía `app/src/lib/icons/` (antes `@lucide/svelte`, reemplazado), nunca emoji.

### M02B — hardening (overflow real, menús unificados, memoria, nativo)

Reemplaza las limitaciones de M02 original. Ver `docs/PROJECT_STATUS.md`
para el detalle completo con evidencia.

- **Overflow del ribbon real**, no scroll: cada `RibbonGroupDef` (ver
  `app/src/lib/ribbon/ribbonTypes.ts`) declara una `priority`; según el
  ancho disponible del contenedor (medido con `bind:clientWidth`, sin
  adivinar anchos con constantes — cada grupo se mide en sus 3 modos reales
  en una capa oculta), los grupos de menor prioridad pasan de `full` a
  `compact` y luego a `collapsed` (botón único con menú) antes que los de
  mayor prioridad. Ningún comando desaparece: el que no cabe vive dentro del
  menú del grupo colapsado. Un comando `dropdown` dentro de un grupo
  colapsado se vuelve un **submenú anidado real**, no se pierde su
  funcionalidad.
- **Infraestructura de menú unificada** en `app/src/lib/ui/menu/`
  (`MenuList.svelte`, `menuPosition.ts`, `menuTypes.ts`): posicionamiento
  con detección de colisión de viewport, navegación por teclado completa
  (flechas, Home/End, Enter/Espacio, Escape, ArrowRight/Left para
  submenús), submenús anidados recursivos, items deshabilitados, estado
  `checked`, restauración de foco al disparador al cerrar. La usan
  `DropdownMenu`, `ContextMenu`, `SplitButton` (vía `DropdownMenu`),
  `RibbonDropdown` (vía `DropdownMenu`) y los grupos de ribbon colapsados.
  `ComboBox` y `CommandPalette` **no** la usan a propósito — su patrón de
  filtrado por texto es suficientemente distinto como para que forzarlos
  aquí fuera sobre-abstracción, no simplificación.
- **Contrato de comandos** documentado (no implementado) en
  `app/src/lib/commands/commandTypes.ts`: se evaluó e implementar un
  registro central ahora sería acoplar infraestructura a comandos que
  todavía no existen (la app no tiene features reales hasta M03). El
  contrato queda listo para cuando sí los haya.
- Dos bugs reales encontrados y corregidos por los propios tests de
  regresión (no hipotéticos): un `ArrowLeft` que cerraba el submenú Y el
  menú padre en el mismo evento (faltaba `stopPropagation`), y la pérdida
  de foco al cerrar un submenú (el navegador lo mandaba a `<body>` en vez
  de devolverlo al menú padre).
- Revisión de consistencia: se quitó un `outline: none` sin reemplazo en
  `CommandPalette` (rompía el foco visible al tabular) y se corrigió un
  `ResizeHandle` que colapsaba a `height: 0` fuera de un contenedor flex
  con `align-items: stretch` (ahora documentado como requisito del
  componente). No se encontraron colores o radios hardcodeados fuera de
  `tokens.css`.

## Cinta (refinamiento R01–R06)

Detalle en RIBBON_SPEC.md; lenguaje de muestras en
SCIENTIFIC_VISUAL_LANGUAGE.md. Decisiones visuales:

- **Pestañas de índice**: la activa es una lengüeta de `--surface-ribbon`
  unida al cuerpo, borde de 1 px y filo petróleo de 2 px arriba; las
  demás, texto secundario sobre `--surface-chrome`. Plex Sans 13 px 500
  (activa 600). Contextuales: rótulo de 10 px encima, texto petróleo,
  fondo `--accent-subtle-bg`.
- **Cuerpo**: 104 px (clásica) o 44 px (simplificada). Grupos sin caja,
  filete vertical de 1 px `--border-default`, rótulos de 11 px alineados
  en una línea abajo.
- **Comandos**: grandes 32 px Light + nombre de 12 px; chicos 20 px en
  28 px, apilados en dos filas.
- **Estados**: pasar `--accent-subtle-bg` + borde `--border-default`;
  pulsar `--state-pressed-bg` + `--border-strong`; alternado
  `--state-selected-bg` + borde `--accent-default`.
- **Galerías**: fichas del papel de la página (`--document-page-bg`,
  borde `--document-page-border`), con la tipografía del documento. Es el
  rasgo distintivo; el resto de la cinta queda sobrio.
- Radios 2–4 px, sin gradientes, sin sombras salvo la cinta temporal
  superpuesta.

## Workspace de documento (M05)

Páginas blancas sobre un workspace neutro, formatos A4 y Letter, márgenes,
reglas horizontal/vertical, zoom y ajustar-a-página, encabezados/pies,
numeración de página, saltos de página, outline del documento, vista previa
de impresión, vista de notebook continuo. La paginación se arquitecta de
verdad (ver [DOCUMENT_MODEL.md](DOCUMENT_MODEL.md)); nunca se simula con
fondos decorativos sobre un contenteditable continuo.

## Workspace de producción (D03)

- **Superficies**: `--surface-chrome` (pestañas del ribbon, tira de
  documentos, barra de estado) → `--surface-ribbon` → `--surface-panel`
  → `--surface-document-workspace` → página. Tono + borde de 1 px entre
  niveles.
- **Densidad de inspector**: controles de 24 px (`compact`) con etiqueta a
  la izquierda en columna fija (`PropertyField`, `<label for>` real); las
  etiquetas se parten en dos líneas antes que cortarse.
- **Editable vs. derivado**: un valor calculado se muestra con
  `NumericInput readonly` (sin caja); un valor editable siempre tiene
  borde. Nunca al revés.
- **Secciones plegables**: `InspectorSection` (disclosure con
  `aria-expanded`), usado por inspector y navegación.
- **Contenido del documento**: solo tokens `--document-*` dentro de la
  página (incluida la selección: `--document-selection-bg`). Ecuaciones y
  cálculos no muestran cromo de control en reposo; el foco se indica con
  borde + anillo de 2 px.
- **Tablas del documento**: estilo booktabs por defecto.

## Inicio y vista Archivo (D04)

- **Un solo componente** (`Backstage.svelte`) en dos modos: pantalla de
  inicio (área de trabajo sin documentos) y vista Archivo (superpuesta,
  `role="dialog"`, `aria-modal`, el resto de la app `inert`). Escape o
  "Volver al documento" cierran y devuelven el foco a la pestaña Archivo.
- **Barra lateral** en azul petróleo (`--backstage-nav-*`): pluma y
  wordmark en STIX arriba, secciones con icono de 20 px, la actual con
  `aria-current="page"`, fondo sólido (`--backstage-nav-selected-bg`,
  9.3:1 con Paper) e indicador de 3 px. Flechas ↑/↓ recorren los
  elementos; Tab sigue funcionando.
- **Acciones de archivo** (Guardar, Guardar como, Cerrar) son los mismos
  comandos del registro que usan ribbon, atajos y paleta; deshabilitadas
  con su motivo en `title`. Imprimir y Exportar a PDF (M05) también son
  comandos del registro; otros formatos de exportación no aparecen porque
  no existen.
- **Plantillas**: miniatura = esquema real de la plantilla sobre página
  blanca (no ilustración). Solo plantillas `available` (ver
  DOCUMENT_DESIGN.md).
- **Recientes** (`RecentList.svelte`, compartida con el panel de
  navegación): nombre, carpeta, fecha (`Intl.DateTimeFormat("es")`),
  fijar (el relleno del icono es el estado; `aria-pressed`), quitar
  (solo edita la lista). "No encontrado" con icono + texto en color de
  advertencia; si la ruta está fuera del alcance de archivos permitido no
  se puede comprobar y no se afirma que falta.
- **Sin tarjetas de marketing**: nada de hero, ilustraciones ni
  "próximamente".

## Detalles de ventana (D04)

- **Barra de título**: la nativa de Windows (con la pluma de `icon.ico`;
  arrastre, ajuste y botones del sistema intactos). El título sigue el
  documento activo: `Documento • — Scientific Ink` (• = cambios sin
  guardar).
- **Barra de acceso rápido**: Guardar, Deshacer, Rehacer como botones de
  icono de 16 px al final de la tira de pestañas del ribbon
  (`role="toolbar"`); mismos comandos y estados que el ribbon.
- **Pestaña Archivo**: primera de la tira, fondo de acento sólido (como
  Office), abre la vista Archivo.
- **Barras de desplazamiento**: finas (`scrollbar-width: thin`) y del
  color del tema (`--scrollbar-thumb`, heredado desde `:root`). Cuesta
  ~10 MB de memoria en WebView2 (ver PERFORMANCE_BUDGET.md §D04).
