# Especificación de la cinta (ribbon)

Implementación: `app/src/lib/ribbon/` (`CollapsibleRibbon`,
`RibbonGroupRenderer`). Contenido: `groupsByTab` en
`app/src/lib/shell/AppShell.svelte`. Cada botón es un comando del registro
(ver UX_ARCHITECTURE.md §Una sola fuente de comandos).

## Estructura

- **Tira**: pestaña **Archivo** (fondo de acento sólido; abre la vista
  Archivo, no es una pestaña de cinta), pestañas `role="tab"`, barra de
  acceso rápido (`role="toolbar"`: Guardar, Deshacer, Rehacer), botón
  Contraer/Expandir cinta.
- **Cuerpo**: `role="tabpanel"` con los grupos de la pestaña activa. Cada
  grupo: comandos arriba, nombre del grupo abajo.

## Contenido actual

| Pestaña | Grupo (prioridad) | Comandos |
|---|---|---|
| Inicio | Documento (10) | Nuevo documento (grande), Abrir (grande), Cerrar |
| | Guardado (5) | Guardar (grande), Guardar como |
| | Edición (9) | Deshacer, Rehacer |
| | Fuente (8) | Negrita, Cursiva, Subrayado |
| | Párrafo (7) | Párrafo, Título 1–3, lista con viñetas, lista numerada, cita |
| | Insertar (4) | Ecuación (grande), Ecuación en bloque, Tabla, Cálculo, Salto de página (Ctrl+Enter) |
| | Celdas (3) | Combinar celdas, Dividir celda |
| Vista | Paneles (10) | Panel de navegación, Inspector de propiedades (alternan) |
| | Zoom (8) | Acercar, Alejar, 100 %, Ajustar al ancho (grande, alterna) |
| | Apariencia (5) | Tema claro/oscuro |

"Guardado" no se llama "Archivo" para no chocar con la pestaña Archivo.

## Tamaños y estados

- Iconos: 32 px (peso Light) en botones grandes, 20 px (Regular) en
  chicos; acceso rápido 16 px.
- Deshabilitado: icono y texto atenuados, `title` = motivo
  (`disabledReason`). Alternables (`checked`): fondo de selección y
  `aria-pressed`.
- Etiqueta visible solo en botones grandes; los chicos tienen nombre
  accesible y `title` con el atajo.

## Adaptación al ancho

Cada grupo se mide en tres modos — completo, compacto (sin etiquetas) y
plegado (un botón con menú desplegable que contiene todos sus comandos).
Si no caben todos, se reducen primero los grupos de **menor prioridad**.
Ningún comando desaparece: siempre queda en la cinta o en el menú de su
grupo (probado en `ribbon-overflow.spec.ts` y `layout-scaling.spec.ts`).

**Cinta contraída**: hoy oculta el cuerpo por completo (los comandos
siguen en atajos y paleta). Pendiente: mostrarla temporalmente al pulsar
una pestaña, como Office; hasta entonces no se contrae sola en ventanas
bajas.

## Teclado

Flechas izquierda/derecha, Inicio y Fin recorren las pestañas y **mueven el
foco** con la selección (patrón de pestañas WAI-ARIA; corregido en D05,
antes la selección cambiaba pero el foco no). Tab entra a los comandos del
cuerpo. F6 / Mayús+F6 saltan entre la cinta y las demás zonas (ver
INTERACTION_SPEC.md).

## Pendiente

- Pestañas contextuales (Herramientas de tabla / ecuación) en lugar del
  grupo "Celdas" fijo.
- Sugerencias de teclas (Alt + letra) estilo Office.
- Pestaña Insertar propia cuando haya más tipos de bloque.
