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

## Workspace de documento (M05)

Páginas blancas sobre un workspace neutro, formatos A4 y Letter, márgenes,
reglas horizontal/vertical, zoom y ajustar-a-página, encabezados/pies,
numeración de página, saltos de página, outline del documento, vista previa
de impresión, vista de notebook continuo. La paginación se arquitecta de
verdad (ver [DOCUMENT_MODEL.md](DOCUMENT_MODEL.md)); nunca se simula con
fondos decorativos sobre un contenteditable continuo.
