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

## Tokens (a formalizar en M02)

- Color: tokens semánticos (superficie, borde, texto, acento, estado), tema
  claro y oscuro, superficies neutras, bordes/separadores sutiles, un color de
  acento contenido.
- Tipografía: escala compacta y consistente, fuente de sistema o licenciada
  apropiadamente; la tipografía de documentos científicos es independiente de
  la tipografía de la UI de la aplicación.
- Iconografía: lineal, monocromática o de dos tonos, grosor de trazo
  consistente.
- Densidad: opciones de densidad de la interfaz (no solo un modo "cómodo"
  por defecto).
- Dimensiones de componentes predecibles.
- Indicadores de foco accesibles; estados disabled/selected/hover/active/error
  explícitos y nunca comunicados solo por color.

## Shell de aplicación (M03)

Barra de título, barra de acceso rápido, menú de archivo, pestañas de ribbon,
comandos contextuales del ribbon, pestañas de documento, panel de navegación
colapsable, workspace central, inspector de propiedades colapsable, barra de
estado, controles de zoom, paleta de comandos, menús contextuales, paneles
redimensionables, atajos de teclado.

Pestañas de ribbon iniciales: Archivo, Inicio, Insertar, Diseño, Referencias,
Matemáticas, Ingeniería, Datos, Simulación, Revisar, Vista.

Exponer solo comandos que funcionan de verdad. No poblar la UI con controles
no funcionales para que parezca completa. Usar divulgación progresiva y
ribbons contextuales para herramientas de ingeniería especializadas.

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
- **Iconos**: `@lucide/svelte` (MIT, lineales, consistentes), nunca emoji.

### Limitaciones conocidas de M02

- El overflow del ribbon en ventanas angostas se resuelve con scroll
  horizontal del grupo de comandos, no con un menú de "más comandos"
  dedicado — simplificación deliberada para no sobre-construir antes de
  tener comandos reales.
- `ContextMenu`/`DropdownMenu`/`ComboBox` duplican una porción de su lógica
  de menú en vez de compartir un primitivo interno común; candidato a
  refactor cuando haya un tercer caso de uso real que lo justifique.
- No se implementó un panel de "overflow" para RibbonGroup en pantallas muy
  angostas (<1024px aprox.); los grupos simplemente se comprimen por scroll.

## Workspace de documento (M05)

Páginas blancas sobre un workspace neutro, formatos A4 y Letter, márgenes,
reglas horizontal/vertical, zoom y ajustar-a-página, encabezados/pies,
numeración de página, saltos de página, outline del documento, vista previa
de impresión, vista de notebook continuo. La paginación se arquitecta de
verdad (ver [DOCUMENT_MODEL.md](DOCUMENT_MODEL.md)); nunca se simula con
fondos decorativos sobre un contenteditable continuo.
