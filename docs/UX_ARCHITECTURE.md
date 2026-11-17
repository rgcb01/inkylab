# Arquitectura de la experiencia (UX)

Cómo está organizada la ventana de Scientific Ink y qué lugar ocupa cada
cosa. Las reglas visuales viven en DESIGN_SYSTEM.md; el comportamiento
detallado (teclado, foco, estados), en INTERACTION_SPEC.md.

## Zonas de la ventana

De arriba abajo:

| Zona | Componente | Contenido |
|---|---|---|
| Barra de título | nativa de Windows | Pluma (icon.ico) y `Documento • — Scientific Ink`. Arrastre, acople y botones del sistema intactos. |
| Tira de la cinta | `CollapsibleRibbon` | Pestaña **Archivo**, pestañas Inicio, Insertar, Disposición, Matemáticas y Vista (y las contextuales Tabla y Ecuación), barra de acceso rápido, opciones de presentación (clásica, simplificada, contraída). |
| Cinta | `CollapsibleRibbon` | Grupos de comandos de la pestaña activa (ver RIBBON_SPEC.md). |
| Pestañas de documentos | `DocumentTabs` | Una por documento abierto; menú "Todos los documentos (N)" si no caben. Oculta sin documentos. |
| Cuerpo | `AppShell` | Navegación (izq.) · página (centro) · inspector (der.). |
| Barra de estado | `StatusBar` | Documento y estado, "Página X de N", palabras, formato de página, documentos abiertos, control de zoom. |

Sin documentos abiertos, el cuerpo muestra la **pantalla de inicio** en vez
de navegación + página + inspector (estarían vacíos).

## Vistas

- **Edición** (por defecto con un documento): las hojas reales, a tamaño
  físico, una debajo de otra sobre el área de trabajo (paginación de
  vista, DOCUMENT_DESIGN.md §Paginación).
- **Inicio**: mismo componente que la vista Archivo (`Backstage.svelte`),
  dentro del cuerpo. Crear (plantillas), abrir, recientes, recuperación,
  configuración, acerca de.
- **Vista Archivo**: `Backstage` superpuesto (diálogo modal) sobre la
  edición, con además Información, Guardar, Guardar como y Cerrar. Escape o
  "Volver al documento" regresan exactamente donde se estaba (contenido y
  deshacer intactos).
- **Paleta de comandos** (Ctrl+K): búsqueda sobre el mismo registro de
  comandos.

## Una sola fuente de comandos

Todo lo que el usuario puede hacer es un comando del registro
(`commandRegistry`, definido en `appCommands.ts`): id estable, etiqueta,
icono, atajo, `isEnabled` + `disabledReason`, `checked` si alterna.
Cinta, barra de acceso rápido, vista Archivo, atajos de teclado, teclas
de acceso (Alt) y paleta leen ese registro; ninguna superficie tiene acciones propias. Un comando
que no puede ejecutarse aparece deshabilitado **con su motivo**, nunca
oculto ni falso.

## Adaptación al tamaño de la ventana (D05)

Medido en px CSS (px físicos ÷ escalado de Windows). Lo que cede es el
cromo, nunca la página:

| Ancho | Navegación | Inspector |
|---|---|---|
| ≥ 1200 | visible | visible |
| 960–1199 | visible | oculto (se abre desde Vista) |
| < 960 | oculta | oculto |

- Abrir o cerrar un panel a mano se respeta mientras la ventana siga en el
  mismo tramo; al cruzar un umbral vuelve el comportamiento automático.
- La cinta reduce grupos por prioridad (completo → compacto → menú
  desplegable) sin perder comandos (RIBBON_SPEC.md).
- La página conserva sus mm reales; si no cabe, el área de trabajo se
  desplaza, o el usuario usa el zoom / "Ajustar al ancho" (de vista, no
  de formato: DOCUMENT_DESIGN.md §Zoom).
- Ventana mínima: 800 × 480 px lógicos. Si el tamaño inicial (1280 × 800)
  no cabe en el área de trabajo del monitor, la ventana se abre
  maximizada (`src-tauri/src/lib.rs`).

## Lo que no existe todavía (y no se simula)

Imprimir, exportar, encabezados y pies de página, numeración de páginas,
perfiles de publicación, portapapeles en la cinta, fuentes y alineación,
buscar/reemplazar, y las pestañas Dibujar, Diseño, Ingeniería, Datos,
Simulación, Referencias y Revisar (contrato en RIBBON_SPEC.md §10).
Ninguno tiene botón.
