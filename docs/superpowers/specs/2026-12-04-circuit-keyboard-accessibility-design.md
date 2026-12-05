# Accesibilidad por teclado del esquemático de circuitos (M13) — Diseño

**Intención y por qué**: hoy, en el bloque de circuito (`CircuitExtension.ts`),
seleccionar un componente, arrastrarlo y conectar dos terminales con un cable
son operaciones **100% de mouse** (`svg.addEventListener("mousedown", ...)`).
Una vez seleccionado un componente por mouse, Rotar/Eliminar/Nombre/X/Y ya
funcionan con teclado. El usuario pidió que el producto "termine primero como
un buen editor" (lo visual/edición es el foco principal, el cálculo es un
extra) y, dado tres opciones para seguir M13, eligió cerrar este hueco de
edición en vez de profundizar cálculo (nodal) o sumar piezas nuevas.

**Alcance decidido con el usuario**: solo M13 (`CircuitExtension.ts`). M12
(`DiagramExtension.ts`) comparte el mismo hueco (ya anotado en
`PROJECT_STATUS.md`) y queda pendiente para una porción futura — no se toca en
este cambio.

## Objetivos

- Seleccionar cualquier componente o cable del esquemático con teclado
  (Tab), sin mouse.
- Conectar dos terminales con un cable (modo "Cable") con teclado.
- El foco es visible y se conserva correctamente entre renders (el canvas se
  reconstruye por completo —`svg.replaceChildren()`— en cada `renderShapes()`).

## No objetivos

- Mover un componente seleccionado con flechas directamente sobre el canvas.
  **No hace falta**: los campos numéricos X/Y ya son `<input type="number">`
  nativos — ArrowUp/ArrowDown ya incrementan/decrementan su valor con el
  teclado en cuanto el componente es seleccionable sin mouse (que es
  justamente lo que este cambio resuelve). Añadir un segundo camino (flechas
  sobre el SVG) sería redundante con cero ganancia real.
- Reordenar el DOM del bloque (`toolbar`, `fields`, `svg`) para que Tab hacia
  adelante llegue de una forma recién seleccionada directamente a sus campos
  Nombre/X/Y. Ese reordenamiento cambiaría el layout visual (los tres son
  `display: flex` en flujo normal dentro de `.circuit-block`, sin grid/orden
  explícito) — es un cambio de diseño visual aparte, no de accesibilidad.
  Camino real, documentado como tal: Tab selecciona la forma; Shift+Tab hacia
  atrás llega a sus campos (toolbar → fields → svg es el orden DOM actual).
- M12 (ver alcance arriba).

## Diseño

### 1. Foco en formas (resistencia/fuente/cable)

Cada forma ya tiene un elemento DOM con `data-shape-id` pensado como blanco de
clic — para resistencia/fuente es la línea invisible `.circuit-shape-hitarea`
(más ancha que el trazo real); para un cable es la propia línea visible. Se le
agrega `tabindex="0"` + `role="button"` + `aria-label` a **ese único
elemento** por forma (nunca también al trazo visual decorativo, para no
duplicar el tab-stop).

`aria-label` nuevo (claves `m.circuit.*`, ES/EN):
- Resistencia con nombre: `"Resistencia {name}"` · sin nombre: `"Resistencia"`.
- Fuente: igual con `"Fuente"`.
- Cable: `"Conexión de {etiqueta del origen} a {etiqueta del destino}"` —
  nunca contiene el literal "Cable"/"Wire" ni como subcadena: colisionaría
  con el nombre accesible del botón "Cable" al buscarlo por rol (coincidencia
  de subcadena, no solo exacta) — confirmado por una regresión real.

### 2. Selección = foco (sin paso de confirmación)

Un `focusin` delegado en `svg` (mismo patrón que el `mousedown` delegado ya
existente) hace exactamente lo que hace un mousedown-sin-arrastre: si el
blanco tiene `data-shape-id`, `setSelected(id); renderFields(); renderShapes();`.
Nunca inicia arrastre (no hay gesto de teclado equivalente a mover el mouse).
Mouse y teclado quedan consistentes: tabular a una forma la selecciona, igual
que clicarla.

### 3. Terminales con teclado (modo "Cable")

Las terminales (`[data-terminal]`) solo existen en el DOM cuando `wireMode`
está activo (ya es así hoy). Se les agrega `tabindex="0"` + `aria-label`
(`"Terminal {a|b} de {etiqueta del componente}"`). Un `keydown` delegado en
`svg` escucha Enter/Espacio: si el blanco tiene `data-terminal`, llama a
`handleTerminalClick(componentId, terminal)` — la MISMA función que ya usa el
mousedown con mouse, cero lógica nueva de negocio.

### 4. Foco visible

- Selección de forma: ya existe `.circuit-selected` (stroke-width 1.5→2.5),
  pero es un cambio sutil, insuficiente como único indicador de foco (regla
  del proyecto: nunca un único cambio apenas perceptible). Se agrega
  `.circuit-shape-hitarea:focus-visible` con un trazo discontinuo visible
  (`stroke`, `stroke-dasharray`, color de acento) y `.circuit-wire:focus-visible`
  con stroke-width mayor — mismo criterio de "anillo de foco" ya establecido
  en el resto de la app (`ACCESSIBILITY.md`: "anillo de 2 px con
  `:focus-visible`"), adaptado a trazos SVG en vez de `outline`.
- Terminales: `.circuit-terminal:focus-visible` con stroke-width mayor
  (mismo criterio).

### 5. Foco sobreviviente a los re-renders

`renderShapes()` hace `svg.replaceChildren()` en cada llamada (hay llamadas
disparadas por eventos ajenos al usuario: nueva evaluación/resolución del
circuito). Si el elemento enfocado estaba dentro del `svg`, se pierde el foco
al reconstruirlo. Antes de `replaceChildren()`, se captura la identidad de lo
enfocado (`data-shape-id`, o `data-component-id`+`data-terminal` si era una
terminal) a partir de `document.activeElement`; al final de la función, se
vuelve a enfocar el elemento nuevo con esa misma identidad (si todavía
existe). Sin estado nuevo fuera del DOM — se deriva de
`document.activeElement` en cada render, igual de confiable sea el motivo del
render.

## Pruebas

- `circuit.spec.ts`: Tab (sin clic) hasta una forma selecciona (los campos
  reflejan sus valores); Tab/Shift+Tab hacia/desde terminales en modo
  "Cable" + Enter crea el cable igual que el clic; el foco sobrevive a un
  render disparado por una resolución nueva (no vuelve a `<body>`); axe sin
  violaciones con una forma enfocada por teclado.
- `native-circuit-check.mjs`: el mismo flujo de selección y cableado contra
  la app real, usando `page.keyboard.press("Tab"/"Enter")` en vez de
  `page.mouse.click`.

## Documentación

ADR-0014 gana una cuarta sección ("Cuarta porción: accesibilidad por
teclado"); `ACCESSIBILITY.md` gana una entrada bajo "Lo que se cumple" (o
"Limitaciones conocidas" para lo que quede fuera, p. ej. M12 pendiente).
