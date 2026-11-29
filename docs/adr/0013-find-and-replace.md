# ADR-0013: Buscar/Reemplazar — barra flotante no modal, coincidencias por bloque

## Estado

Aceptada e implementada (2026-11-29).

## Contexto

RIBBON_SPEC.md §9 documenta este hueco desde M04: "Buscar, Reemplazar:
No están — no existe la función. Edición tiene Seleccionar todo." Es el
hueco de paridad con Word más notorio y, a diferencia de otros (Ink,
comentarios), no necesita un modelo de datos nuevo: opera sobre el
documento ProseMirror ya existente.

Antes de escribir código hacían falta dos decisiones, tomadas con el
usuario:

1. **Cómo aparece en pantalla.**
2. **Qué tan grande es esta primera porción** (Word tiene comodines,
   "palabra completa", preservar mayúsculas al reemplazar…).

## Decisión

1. **Barra flotante NO modal**, igual que VS Code o el Word moderno
   (Ctrl+F abre solo "Buscar"; Ctrl+H abre también la fila
   "Reemplazar"), en vez de un diálogo modal (`Dialog.svelte` ya
   existente, descartado) — el uso real de Buscar/Reemplazar es
   iterativo (ver el documento mientras se busca), y un modal se lo
   impide.
2. **Alcance de esta porción**: texto plano, sin comodines ni regex;
   insensible a mayúsculas por defecto con una casilla "Coincidir
   mayúsculas/minúsculas"; sin "palabra completa" todavía. Reemplazar
   uno (avanza al siguiente) y Reemplazar todo (una sola transacción,
   un solo paso de deshacer). Busca dentro de párrafos, encabezados y
   celdas de tabla; NO dentro de ecuaciones, cálculos, gráficas ni
   diagramas (su contenido no es prosa del documento — ver "Por qué").

## Por qué

- **No modal**: un diálogo que bloquea el documento mientras se busca
  contradice el propio uso de la función — nadie busca/reemplaza sin
  mirar el documento. `professional-desktop-ui` ya cita VS Code como
  referencia de convenciones de interacción.
- **Coincidencias por BLOQUE, no por nodo de texto suelto**: ProseMirror
  separa el contenido en línea de un párrafo en varios nodos de texto
  cuando hay una marca distinta (negrita, cursiva) en el medio — buscar
  nodo por nodo se perdería una coincidencia que cruza ese límite (p. ej.
  "hola **mun**do" con "mun" en negrita: una búsqueda nodo por nodo nunca
  encuentra "ndo mun"). La solución: aplanar el texto de CADA bloque
  (`node.isTextblock`) a una sola cadena con su propio mapa de
  posiciones absolutas, y buscar ahí — una coincidencia nunca cruza dos
  bloques distintos (igual criterio que Word/VS Code: un párrafo es la
  unidad natural de búsqueda), pero sí cruza marcas dentro del mismo
  bloque.
- **Excluir ecuaciones/cálculos/gráficas/diagramas**: son nodos átomo
  (`atom: true`) cuyo contenido real (LaTeX, expresión, puntos) no es
  texto legible del documento — incluirlos requeriría decidir qué
  "buscar en una ecuación" significa siquiera (¿el LaTeX crudo? ¿el
  resultado renderizado?), una pregunta de diseño propia fuera del
  alcance de esta porción.
- **Sin comodines/regex en esta porción**: YAGNI — el 90% del uso real
  de Buscar/Reemplazar es texto literal; comodines son una extensión
  aditiva clara para una porción futura, sin tocar la arquitectura ya
  construida.

## Diseño

- **`FindReplaceExtension.ts`** (nueva extensión de Tiptap, agregada a
  la misma lista de extensiones que `Pagination`/`Plot`/`Diagram` en
  `EditorInstance.svelte`): un plugin de ProseMirror (`findReplaceKey`,
  exportada) guarda el estado vivo (`query`, `caseSensitive`,
  `matches: {from,to}[]`, `currentIndex`), leído por la UI vía
  `findReplaceKey.getState(editor.state)` en vez de `editor.storage` (más
  simple, sin copia que pueda desincronizarse), recalculado en cada
  transacción relevante
  (documento, `query` o `caseSensitive` cambiados) por un plugin de
  ProseMirror, igual patrón que `Pagination`
  (`crates`→`pagination.ts` ya usa `DecorationSet`/`Decoration.inline`
  para resaltar contenido calculado, mismo mecanismo reusado aquí para
  resaltar TODAS las coincidencias; la coincidencia ACTUAL además mueve
  la selección real de ProseMirror, así que "Reemplazar" es solo
  reemplazar la selección).
- **Comandos** (`addCommands`): `setFindQuery(query, caseSensitive)`,
  `findNext()`, `findPrevious()` (cíclico), `clearFind()`,
  `replaceCurrent(replacement)`, `replaceAll(replacement)` (una sola
  transacción recorriendo las coincidencias de atrás hacia adelante,
  para que reemplazar una no corra las posiciones de las demás).
- **`FindReplaceBar.svelte`** (nuevo componente, mismo patrón que
  `CommandPalette.svelte`: `bind:open` en `AppShell.svelte`,
  `let findBarOpen = $state(false)`): dos filas (Buscar siempre visible,
  Reemplazar oculta hasta Ctrl+H o el botón "▾"), contador "X de Y"
  (`aria-live="polite"`), botones Anterior/Siguiente/Reemplazar/
  Reemplazar todo, casilla "Coincidir mayúsculas/minúsculas". Lee el
  estado vía `activeEditorState.version`/`activeEditorState.editor`
  (mismo mecanismo reactivo que el resto de la cinta), nunca mantiene su
  propia copia del estado de búsqueda.
- **Comandos del registro central** (`appCommands.ts`): `edit.find`
  (Ctrl+F) y `edit.findReplace` (Ctrl+H), ambos abren la barra (el
  segundo con la fila de reemplazar visible); `isEnabled` igual que el
  resto de comandos de edición (hay un documento abierto).
- **Ribbon**: dos botones nuevos en el grupo "Edición" ya existente
  (junto a "Seleccionar todo"), cerrando el hueco documentado en
  RIBBON_SPEC.md §9.

## Verificado

- `find-replace.spec.ts`: 17/17 (incluye las 6 pruebas añadidas tras la
  revisión final de rama — ver más abajo).
- Suite completa del proyecto: 390/390. Lint y `svelte-check` limpios.
- Verificación visual nativa (WebView2 real, no solo Playwright):
  `scripts/native-find-replace-check.mjs`,
  `docs/screenshots/find-replace-native.png` —
  `findBarHiddenAfterEscape: true` confirmado.
- Revisión final de rama (fresh reviewer, modelo opus, sin Crítico): seis
  hallazgos Importantes corregidos, cada uno con su propia prueba
  verificada RED→GREEN —
  una coincidencia que cruzaba una ecuación en línea o un salto de línea
  borraba el nodo al reemplazarla (centinela en la cadena aplanada);
  "Reemplazar" se quedaba en la misma coincidencia para siempre si el
  reemplazo seguía coincidiendo (p. ej. corregir mayúsculas); moverse a
  una coincidencia lejana no desplazaba la vista; Escape para cerrar OTRO
  panel (paleta de comandos) cerraba también esta barra; Ctrl+F con la
  barra ya abierta no devolvía el foco al campo; cambiar de pestaña de
  documento dejaba resaltado viejo y un contador equivocado. Ver
  `docs/PROJECT_STATUS.md` para el detalle completo.

Ver también `docs/PROJECT_STATUS.md` (sección de esta sesión) para el
detalle de pruebas y verificación.

## Pendiente (fuera de esta porción)

- Comodines/expresiones regulares.
- "Palabra completa".
- Reemplazar preservando mayúsculas/minúsculas de cada coincidencia.
- Buscar dentro de la selección solamente.
- Posición/tamaño de la barra recordados entre sesiones.
- Buscar dentro del LaTeX de una ecuación o la expresión de un cálculo
  (pregunta de diseño propia, no decidida).
- Diferido de la revisión final (Minor, ninguno corregido en esta
  porción): la İ mayúscula turca puede desalinear el mapa de posiciones
  en búsqueda sin distinguir mayúsculas; reemplazar por cadena vacía
  puede borrar un párrafo entero en vez de dejarlo vacío; `clearFind`
  colapsa cualquier selección no vacía al cerrar (no solo la coincidencia
  resaltada); "Reemplazar todo" puede fusionarse en el historial de
  deshacer con una escritura de los últimos 500 ms si los rangos se
  tocan; sin prueba dedicada de la casilla "Coincidir
  mayúsculas/minúsculas" ni de reemplazos que crecen el texto (p. ej.
  "a"->"bb"); `decorations()` recalcula el `DecorationSet` completo en
  cada actualización (a vigilar en documentos grandes).

## Corrección de integración (2026-11-29)

Se reemplaza el centinela por corridas de texto separadas por nodos no
textuales; las marcas siguen siendo transparentes. El mapa de límites
Unicode traduce índices de la cadena en minúsculas a posiciones originales
y descarta coincidencias parciales de un carácter expandido. Una sustitución
vacía usa borrado exacto para conservar párrafos. Se cachean las decoraciones
por documento y estado de búsqueda, sin cambiar el motor científico.
Cuatro pruebas de regresión añadidas; CI combinado y medición de rendimiento
con documentos grandes pendientes. No se afirma todavía que la validación
nativa de esta corrección haya ocurrido.
