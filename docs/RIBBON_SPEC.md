# Especificación de la cinta (ribbon)

Implementación: `app/src/lib/ribbon/` (`CollapsibleRibbon`,
`RibbonGroupRenderer`). Contenido: `groupsByTab` en
`app/src/lib/shell/AppShell.svelte`. Cada botón es un comando del registro
(ver UX_ARCHITECTURE.md §Una sola fuente de comandos).

## Estructura

- **Tira**: pestaña **Archivo** (fondo de acento sólido; abre la vista
  Archivo, no es una pestaña de cinta), pestañas `role="tab"` (Inicio,
  Insertar, Vista y, si aplica, la contextual Tabla), barra de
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
| Insertar | Ecuaciones (10) | Ecuación, Ecuación en bloque (grandes) |
| | Tablas (9) | Tabla (grande) |
| | Cálculo (8) | Cálculo (grande) |
| | Páginas (7) | Salto de página (grande, Ctrl+Enter) |
| **Tabla** (contextual) | Filas y columnas (10) | Insertar fila arriba / debajo, columna a la izquierda / derecha |
| | Combinar (9) | Combinar celdas, Dividir celda (grandes) |
| | Eliminar (8) | Desplegable: Eliminar fila, Eliminar columna, Eliminar tabla |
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

## Pestaña contextual "Tabla"

Aparece al final de la tira solo mientras el cursor está en una tabla,
con el rótulo "Herramientas de tabla" encima y barra de acento arriba (no
depende solo del color). No se activa sola (no roba la pestaña actual);
si estaba activa y el cursor sale de la tabla, la cinta vuelve a Inicio.
Sus comandos son del registro (`table.*`) y se ejecutan con
@tiptap/extension-table; cada uno se deshabilita con su motivo si no se
puede en la selección. No hay pestaña "Ecuación": todavía no existen
comandos de ecuación reales que poner en ella.

## Cinta contraída

Contraída, la cinta muestra solo la tira. Pulsar una pestaña la muestra
**temporalmente, superpuesta** sobre el documento (no lo desplaza), con
`aria-expanded` en la pestaña. Se cierra al ejecutar un comando, al elegir
una opción de un desplegable (abrir el desplegable no la cierra), con
Escape (el foco vuelve a la pestaña), con un clic fuera, al pasar el foco
fuera de la cinta, o pulsando otra vez la misma pestaña. Sigue sin
contraerse sola en ventanas bajas.

## Teclado

Flechas izquierda/derecha, Inicio y Fin recorren las pestañas y **mueven el
foco** con la selección (patrón de pestañas WAI-ARIA; corregido en D05,
antes la selección cambiaba pero el foco no). Tab entra a los comandos del
cuerpo. F6 / Mayús+F6 saltan entre la cinta y las demás zonas (ver
INTERACTION_SPEC.md).

## Pendiente

- Sugerencias de teclas (Alt + letra) estilo Office.
- Pestaña contextual de ecuación cuando haya comandos de ecuación reales
  (p. ej. modo display, numeración).
- Fila de encabezado alternable y alineación de celdas en la pestaña Tabla.
