---
name: professional-desktop-ui
description: Usar siempre que se diseñe o implemente cualquier parte de la interfaz de escritorio (ribbon, menús, paneles, barras de herramientas, diálogos, iconografía, tipografía, espaciado, estados de interacción). Define la dirección de arte y las convenciones de interacción del software y prohíbe explícitamente la estética genérica de IA.
---

# Professional Desktop UI

Esta skill gobierna la estética y la interacción de toda la interfaz de escritorio del
proyecto. El objetivo es que el software se vea y se sienta como una herramienta
profesional de productividad/ingeniería (clase Office/Autodesk), nunca como una demo
de IA o una landing page de startup.

## Principio rector

Si una pantalla podría confundirse con el marketing de una app de IA, está mal.
Si podría confundirse con una pantalla real de Word, Excel, Fusion 360 o VS Code,
va por buen camino.

## Referencias visuales obligatorias

Antes de diseñar cualquier componente nuevo, consulta mentalmente estas referencias
y explica (aunque sea en una frase) de cuál te estás inspirando:

- **Microsoft Word** — ribbon, barra de herramientas contextual, reglas, paginación,
  interacción de edición de documentos.
- **Microsoft Excel** — densidad de información, tablas, formato condicional,
  fórmulas, barra de nombres/celdas.
- **Autodesk Fusion 360** — herramientas de dibujo técnico, paneles de propiedades,
  árbol de construcción, edición paramétrica.
- **Visual Studio Code** — organización de espacios de trabajo, paneles acoplables,
  paleta de comandos, extensiones, barra de estado.
- **Mathcad** — integración de notación matemática dentro del flujo del documento.
- **Affinity Publisher** — precisión visual, reglas, guías, herramientas de
  publicación de alta fidelidad.
- **Microsoft Fluent 2** — sistema de referencia para convenciones de interacción,
  tokens de densidad, foco de teclado y accesibilidad. Úsalo como base de
  comportamiento, no necesariamente de color.

## Convenciones obligatorias

- **Ribbon/menús**: agrupar comandos por tarea, no por tipo de widget. Cada grupo
  tiene una etiqueta visible; los comandos más usados van en la pestaña "Inicio"
  equivalente.
- **Densidad**: preferir alta densidad de información sobre espacio en blanco
  decorativo. Esto es una herramienta de trabajo, no un sitio de marketing.
- **Paneles**: acoplables, redimensionables, con estado persistente entre sesiones
  (posición, tamaño, visibilidad).
- **Tipografía**: una familia de UI del sistema (segoe UI / system-ui o equivalente
  multiplataforma), tamaños consistentes definidos en una escala, nunca tamaños
  arbitrarios por componente.
- **Iconografía**: monocromática o de dos tonos, lineal, consistente en grosor de
  trazo; nunca ilustraciones a color ni emojis como iconos funcionales.
- **Estados de interacción**: hover, focus, active, disabled y selected deben ser
  perceptibles pero sutiles (cambios de fondo/borde de bajo contraste), nunca
  animaciones grandes ni transformaciones de escala.
- **Esquinas**: bordes rectos o con radio mínimo (1–4px). Nada de "pill buttons"
  generalizados.
- **Color**: paleta neutra (grises/azules de UI) con acentos de marca limitados a
  elementos de acción primaria. Nunca como fondo de superficies grandes.

## Prohibido explícitamente ("AI slop")

No se permite, bajo ninguna circunstancia, en ninguna pantalla del producto:

- Tarjetas gigantes con sombras pronunciadas usadas como layout principal.
- Gradientes morados/azul-violeta (o cualquier gradiente decorativo de marca).
- Botones redondeados por todas partes ("pill buttons" como default).
- Glassmorphism, blur de fondo decorativo, superficies translúcidas.
- Iconos emoji o ilustraciones "friendly" en contextos funcionales.
- Cualquier composición que se parezca a la landing page de un producto de IA
  (hero gigante, CTA centrado, mucho espacio en blanco decorativo, tipografía
  display gigante).

Si el diseño propuesto se parece a cualquiera de estos puntos, se rechaza y se
rediseña usando las referencias de la sección anterior.

## Cinta de Scientific Ink (convenciones vigentes)

Detalle en `docs/RIBBON_SPEC.md` y `docs/SCIENTIFIC_VISUAL_LANGUAGE.md`.

- La cinta se configura en `app/src/lib/shell/ribbonLayout.ts`
  (declarativo) y cada elemento nombra comandos del registro
  (`appCommands.ts`). Nunca un `onclick` propio en una pestaña.
- Solo funcionalidad real: una pestaña o grupo futuro va a la sección
  "Arquitectura futura" de RIBBON_SPEC.md, no a la aplicación (ni
  deshabilitado).
- Tres sistemas gráficos separados: iconos Phosphor (interfaz), muestras
  estáticas en `$lib/previews` (estilos, notación: tipografía del
  documento sobre papel, sin instancias de MathLive) y objetos científicos
  del documento (biblioteca propia). Un icono nunca representa un
  componente de ingeniería.
- Pestañas contextuales: aparecen con su objeto, nunca se activan solas,
  desaparecen cuando el objeto deja de ser el actual.
- Los comandos de la cinta no roban el foco al pulsarlos con el ratón.
- Toda pestaña nueva se prueba en `ribbon-responsive.spec.ts` (800 × 480 a
  2560 × 1440: nada recortado, ningún grupo perdido) y con axe en claro y
  oscuro.

## Checklist antes de dar por terminado un componente de UI

1. ¿Qué referencia (Word/Excel/Fusion/VS Code/Mathcad/Affinity) se usó como base?
2. ¿La densidad de información es alta y consistente con el resto de la app?
3. ¿Los estados de foco y teclado son visibles y siguen Fluent 2?
4. ¿Se evitó cada uno de los puntos de la lista "Prohibido explícitamente"?
5. ¿El componente reutiliza tokens de espaciado/tipografía/color ya existentes en
   vez de definir valores nuevos ad hoc?

Relacionada: [[accessibility]] para contraste y navegación por teclado,
[[document-editor-engine]] para la interacción dentro del lienzo de edición.
