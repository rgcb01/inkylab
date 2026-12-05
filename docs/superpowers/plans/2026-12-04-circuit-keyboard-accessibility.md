# Accesibilidad por teclado del esquemático (M13) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hacer que seleccionar un componente/cable y conectar dos terminales
con un cable en el esquemático de circuitos (`CircuitExtension.ts`) funcione
con teclado, sin mouse — hoy es 100% mouse.

**Architecture:** Cada forma/terminal ya tiene un elemento DOM pensado como
blanco de clic (hit-area invisible para resistencia/fuente, la propia línea
para un cable, los círculos de terminal). Se les agrega `tabindex="0"` +
`role="button"` + `aria-label`, y dos listeners delegados en `svg` nuevos
(`focusin`, `keydown`) junto al `mousedown` ya existente, reusando
exactamente las mismas funciones que ya usa el mouse (`setSelected`,
`handleTerminalClick`) — cero lógica de negocio nueva. El reto real es que
`renderShapes()` hace `svg.replaceChildren()` en cada render (incluidos los
que no dispara el usuario): el foco debe sobrevivir, derivado de
`document.activeElement` antes de destruir el DOM y restaurado después,
nunca con estado nuevo fuera del DOM.

**Tech Stack:** TypeScript, SVG DOM nativo (sin framework), Playwright E2E
(el proyecto no tiene test runner de unidad para TS).

**Spec:** [docs/superpowers/specs/2026-12-04-circuit-keyboard-accessibility-design.md](../specs/2026-12-04-circuit-keyboard-accessibility-design.md)

## Global Constraints

- Alcance SOLO `app/src/lib/shell/CircuitExtension.ts` y sus archivos de
  apoyo directos (i18n, CSS, tests) — `DiagramExtension.ts` (M12) no se toca.
- Reusar `setSelected`, `getSelected`, `renderFields`, `renderShapes`,
  `handleTerminalClick`, `shapes`, `svg` tal como existen — nunca duplicar
  selección o cableado en una segunda implementación.
- Ningún nudge de posición con flechas sobre el SVG: los campos `X`/`Y`
  (`<input type="number">`) ya incrementan con flecha una vez que el
  componente es seleccionable sin mouse.
- Sin estado nuevo fuera del DOM para rastrear el foco: se deriva de
  `document.activeElement` en cada `renderShapes()`.
- Todo texto nuevo pasa por `m.circuit.*` en `app/src/lib/i18n/es.ts` y
  `en.ts` — nunca un literal de cadena en `CircuitExtension.ts`.
- El indicador de foco visible es más que un cambio de 1px de stroke-width
  (regla del proyecto: ningún estado solo con un cambio apenas perceptible);
  reusar el criterio de "anillo de foco" ya establecido
  (`ACCESSIBILITY.md`) con `:focus-visible`.
- TDD: cada test nuevo se ve fallar antes de implementar (RED observado, no
  asumido).

## Review Focus

- Volver a enfocar un elemento después de que `renderShapes()` reconstruya
  el DOM no debe volver a disparar la lógica de selección y recursar — un
  usuario que simplemente tabula hasta una forma no debe congelar ni
  romper la página.
- Un render disparado por algo distinto al propio cambio de foco del
  usuario (una resolución del circuito que llega mientras el foco está en
  un botón de la barra) debe dejar el foco exactamente donde el usuario lo
  puso, nunca arrastrarlo al lienzo.
- Borrar el componente que tiene el foco de teclado (botón "Eliminar
  componente") no debe lanzar un error, aunque el nodo del DOM enfocado
  deje de existir.
- Un cable — cuyo único nodo del DOM hace de blanco de clic Y de trazo
  visual a la vez, a diferencia del hit-area separado de una
  resistencia/fuente — debe ser tan alcanzable y seleccionable con Tab como
  una resistencia o una fuente.
- Presionar Enter dos veces sobre la MISMA terminal en modo "Cable" debe
  cancelar el cable pendiente igual que el doble clic ya existente con
  mouse, nunca crear un cable de un componente consigo mismo.

---

## Task 1: Formas enfocables, selección al enfocar, foco que sobrevive al render

**Files:**
- Modify: `app/src/lib/i18n/es.ts:542-555` (bloque `circuit`)
- Modify: `app/src/lib/i18n/en.ts:533-545` (mismo bloque, inglés — confirmar línea exacta al editar)
- Modify: `app/src/lib/shell/CircuitExtension.ts` (`renderShapes()`, listeners delegados en `svg`)
- Modify: `app/src/lib/shell/DocumentEditor.svelte:1172-1192` (CSS `:focus-visible`)
- Test: `app/tests/e2e/circuit.spec.ts`

**Interfaces:**
- Consumes: `CircuitComponent`, `WireShape`, `CircuitShape`, `Terminal`
  (`CircuitExtension.ts:37-74`); `setSelected`, `getSelected`, `renderFields`,
  `shapes`, `svg`, `svgNS`, el `mousedown` delegado existente
  (`CircuitExtension.ts:890-916`).
- Produces: función interna `shapeAriaLabel(shape: CircuitComponent | WireShape): string`
  (usada también en la Tarea 2 para el label de una terminal). Nuevas claves
  `m.circuit.resistorLabel(name: string): string`,
  `m.circuit.sourceLabel(name: string): string`,
  `m.circuit.wireAriaLabel(from: string, to: string): string`.

- [ ] **Step 1: Escribir el test que falla — enfocar selecciona**

```ts
test("enfocar una forma con teclado la selecciona, igual que un clic, y el foco sobrevive al render que eso dispara", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await expect(blocks(page).locator(".circuit-resistor")).toHaveClass(/circuit-selected/);
  await expect(blocks(page).getByLabel("Nombre")).toHaveValue("R1");
  // La propia selección dispara renderShapes() (reconstruye el SVG entero
  // con replaceChildren()): sin restaurar el foco, quedaría en <body>.
  const focusedLabel = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  expect(focusedLabel).toBe("Resistencia R1");
});
```

- [ ] **Step 2: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "enfocar una forma con teclado la selecciona"`
Expected: FAIL — no existe ningún elemento con rol "button" y nombre
accesible "Resistencia R1" (el `getByRole(...).focus()` no encuentra nada).

- [ ] **Step 3: Escribir el test que falla — un render disparado por OTRA cosa (rotar) no le roba el foco a un control externo**

Rotar cambia la geometría del componente seleccionado y por lo tanto
dispara `render()` → `renderShapes()` (reconstruye todo el SVG) — un
render que no es consecuencia de enfocar nada. El foco, al hacer clic en
"Rotar", queda naturalmente en el propio botón (comportamiento estándar de
cualquier `<button>`): la restauración de foco de esta Tarea NUNCA debe
arrastrarlo al lienzo porque el blanco actual no matchea
`[data-shape-id]`/`[data-terminal]`.

```ts
test("rotar un componente no le roba el foco al botón Rotar", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await blocks(page).getByRole("button", { name: "Rotar" }).click();
  const focusedIsRotate = await page.evaluate(() => document.activeElement?.textContent === "Rotar");
  expect(focusedIsRotate).toBe(true);
});
```

- [ ] **Step 4: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "rotar un componente no le roba el foco"`
Expected: FAIL — `getByRole("button", { name: "Resistencia R1" })` no existe
todavía (nada tiene ese rol/nombre sin la Tarea implementada), así que el
`.focus()` falla antes de llegar siquiera a clicar "Rotar".

- [ ] **Step 5: Escribir el test que falla — un cable es tan enfocable como una forma**

El `aria-label` del cable NUNCA es el literal "Cable" a secas — colisionaría
con el nombre accesible del botón "Cable" (el interruptor de modo), que ya
existe. Se arma a partir de sus dos componentes, reusando
`shapeAriaLabel`: `"Conexión de Resistencia R1 a Fuente V1"` para el cable
por defecto de este test (R1/V1 son los nombres que trae un componente
recién insertado, ya cubierto por el test "hacer clic en un componente lo
selecciona..." más arriba en este archivo).

```ts
test("un cable ya creado se puede seleccionar con teclado, igual que una resistencia", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-resistor", "b");
  await clickTerminal(page, ".circuit-source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
  await blocks(page)
    .getByRole("button", { name: "Conexión de Resistencia R1 a Fuente V1" })
    .focus();
  await expect(blocks(page).locator(".circuit-wire")).toHaveClass(/circuit-selected/);
});
```

- [ ] **Step 6: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "un cable ya creado se puede seleccionar"`
Expected: FAIL — ningún elemento tiene todavía ese rol/nombre accesible
(el cable no lleva `tabindex`/`role`/`aria-label` aún).

- [ ] **Step 7: Escribir el test que falla — borrar la forma enfocada no rompe nada**

```ts
test("borrar el componente que tiene el foco de teclado no lanza un error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await blocks(page).getByRole("button", { name: "Eliminar componente" }).click();
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(0);
  expect(errors).toEqual([]);
});
```

- [ ] **Step 8: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "borrar el componente que tiene el foco"`
Expected: FAIL — el botón "Eliminar componente" está deshabilitado porque
nada quedó seleccionado (no hay forma enfocable todavía que seleccione al
enfocarse), así que el click no borra nada y la cuenta de `.circuit-resistor`
sigue en 1.

- [ ] **Step 9: Implementar — `shapeAriaLabel`, tabindex/role/aria-label, `focusin` delegado con guarda, captura/restauración de foco alrededor de `replaceChildren()`, CSS de foco**

En `app/src/lib/i18n/es.ts` (bloque `circuit`) y `en.ts`, agregar:

```ts
resistorLabel: (name: string) => (name ? `Resistencia ${name}` : "Resistencia"),
sourceLabel: (name: string) => (name ? `Fuente ${name}` : "Fuente"),
wireAriaLabel: (from: string, to: string) => `Conexión de ${from} a ${to}`,
```

(en inglés: `Resistor ${name}` / `"Resistor"`, `Source ${name}` / `"Source"`, `` `Connection from ${from} to ${to}` ``).

En `CircuitExtension.ts`, cerca de `renderShapes()`, agregar (usa `shapes`,
la variable de la clausura del node view, para resolver los componentes de
los extremos del cable — nunca una referencia a un id que ya no exista, por
el mismo motivo que `terminalPoint`):

```ts
function shapeAriaLabel(shape: CircuitComponent | WireShape): string {
  if (shape.kind !== "wire") {
    return shape.kind === "resistor"
      ? m.circuit.resistorLabel(shape.name)
      : m.circuit.sourceLabel(shape.name);
  }
  const owner = (ref: { componentId: string }) =>
    shapes.find((s): s is CircuitComponent => s.id === ref.componentId && s.kind !== "wire");
  const from = owner(shape.from);
  const to = owner(shape.to);
  return m.circuit.wireAriaLabel(
    from ? shapeAriaLabel(from) : "?",
    to ? shapeAriaLabel(to) : "?",
  );
}
```

En el bucle de resistencia/fuente de `renderShapes()`, al `hit` (la línea
`.circuit-shape-hitarea` ya existente): `hit.tabIndex = 0;
hit.setAttribute("role", "button"); hit.setAttribute("aria-label",
shapeAriaLabel(shape));`. En el bucle de cables, lo mismo sobre `el` (la
línea `.circuit-wire`).

Al PRINCIPIO de `renderShapes()` (antes de `svg.replaceChildren()`),
capturar identidad de lo enfocado:

```ts
const active = document.activeElement;
const focusedShapeId = active?.closest?.("[data-shape-id]")?.getAttribute("data-shape-id") ?? null;
```

Al FINAL de `renderShapes()` (después de construir todo), restaurar:

```ts
if (focusedShapeId) {
  svg.querySelector<SVGElement>(`[data-shape-id="${focusedShapeId}"][tabindex]`)?.focus();
}
```

(`[tabindex]` en el selector evita matchear el trazo decorativo del
resistor/fuente, que comparte `data-shape-id` pero nunca lleva `tabindex` —
solo el hit-area/la línea del cable lo tienen.)

Junto al `mousedown` delegado existente, agregar:

```ts
svg.addEventListener("focusin", (event) => {
  const target = (event.target as Element).closest("[data-shape-id][tabindex]");
  const id = target?.getAttribute("data-shape-id") ?? null;
  if (!id || id === getSelected()) return;
  setSelected(id);
  renderFields();
  renderShapes();
});
```

La guarda `id === getSelected()` es lo que evita la recursión infinita: el
`.focus()` de la restauración (arriba) dispara este mismo `focusin` de
nuevo, pero como `getSelected()` ya es `id`, la segunda vuelta no hace nada.

CSS en `DocumentEditor.svelte` (junto a `.circuit-shape-hitarea` y
`.circuit-wire` ya existentes):

```css
.editor-slot :global(.circuit-shape-hitarea:focus-visible) {
  stroke: var(--document-accent);
  stroke-dasharray: 4 2;
}
.editor-slot :global(.circuit-wire:focus-visible) {
  stroke-width: 3;
}
```

- [ ] **Step 10: Correr los cuatro tests nuevos y confirmar que pasan**

Run: `npx playwright test circuit.spec.ts -g "enfocar una forma con teclado la selecciona|rotar un componente no le roba el foco|un cable ya creado se puede seleccionar|borrar el componente que tiene el foco"`
Expected: 4/4 PASS.

- [ ] **Step 11: Correr la suite completa de `circuit.spec.ts`**

Run: `npx playwright test circuit.spec.ts`
Expected: todos los tests existentes (anteriores a esta porción) siguen en
PASS — ninguna regresión sobre selección/arrastre/cableado por mouse.

- [ ] **Step 12: Commit**

```bash
git add app/src/lib/i18n/es.ts app/src/lib/i18n/en.ts app/src/lib/shell/CircuitExtension.ts app/src/lib/shell/DocumentEditor.svelte app/tests/e2e/circuit.spec.ts
git commit -m "feat(M13): formas del esquemático enfocables y seleccionables con teclado"
```

---

## Task 2: Terminales enfocables, Enter/Espacio crea el cable

**Files:**
- Modify: `app/src/lib/i18n/es.ts` / `en.ts` (bloque `circuit`: `terminalLabel`)
- Modify: `app/src/lib/shell/CircuitExtension.ts` (bucle de terminales en `renderShapes()`, `keydown` delegado, extender la captura/restauración de foco de la Tarea 1 a terminales)
- Modify: `app/src/lib/shell/DocumentEditor.svelte` (CSS `:focus-visible` para `.circuit-terminal`)
- Test: `app/tests/e2e/circuit.spec.ts`

**Interfaces:**
- Consumes: `shapeAriaLabel` (Tarea 1); `handleTerminalClick(componentId: string, terminal: Terminal)`
  (`CircuitExtension.ts:867-888`); la captura/restauración de foco de la
  Tarea 1 (se EXTIENDE, no se duplica: mismo bloque de código, una rama más
  para `[data-terminal]`).
- Produces: `m.circuit.terminalLabel(component: string, terminal: string): string`.

- [ ] **Step 1: Escribir el test que falla — Enter sobre dos terminales enfocadas crea el cable**

```ts
test("Enter sobre dos terminales enfocadas con teclado crea el cable, igual que dos clics", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  const resistorId = await blocks(page).locator(".circuit-resistor").getAttribute("data-shape-id");
  const sourceId = await blocks(page).locator(".circuit-source").getAttribute("data-shape-id");
  await blocks(page)
    .locator(`[data-component-id="${resistorId}"][data-terminal="b"]`)
    .focus();
  await page.keyboard.press("Enter");
  await blocks(page)
    .locator(`[data-component-id="${sourceId}"][data-terminal="a"]`)
    .focus();
  // Nombre de tecla de Playwright para la barra espaciadora es "Space";
  // en el DOM, `event.key` de ese mismo evento es " " (así se compara en
  // el handler de producción, según el spec de UI Events).
  await page.keyboard.press("Space");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});
```

- [ ] **Step 2: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "Enter sobre dos terminales enfocadas"`
Expected: FAIL — los círculos de terminal no son enfocables todavía
(`.focus()` sobre un elemento sin `tabindex` no lo convierte en el elemento
activo; `document.activeElement` queda en `<body>` y Enter/Espacio no hacen
nada).

- [ ] **Step 3: Escribir el test que falla — Enter dos veces sobre la MISMA terminal cancela, no crea nada**

```ts
test("Enter dos veces sobre la misma terminal (teclado) cancela, no crea un cable consigo mismo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  const resistorId = await blocks(page).locator(".circuit-resistor").getAttribute("data-shape-id");
  const terminal = blocks(page).locator(`[data-component-id="${resistorId}"][data-terminal="b"]`);
  await terminal.focus();
  await page.keyboard.press("Enter");
  await terminal.focus();
  await page.keyboard.press("Enter");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(0);
});
```

- [ ] **Step 4: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "Enter dos veces sobre la misma terminal"`
Expected: FAIL (mismo motivo que el Step 2 — sin tabindex, `.focus()` no
hace nada y Enter no dispara `handleTerminalClick`; la aserción de hecho
pasaría por accidente con 0 cables, así que confirmar en su lugar que SIN
la implementación el PRIMER test de este Task ya está en rojo es lo que
prueba que el arnés funciona — este test por sí solo es una guarda de no
regresión que se vuelve significativa recién con la Tarea implementada).

- [ ] **Step 5: Implementar — terminales enfocables, `keydown` delegado, extender la restauración de foco**

En `es.ts`/`en.ts`, agregar bajo `circuit`:

```ts
terminalLabel: (component: string, terminal: string) => `Terminal ${terminal} de ${component}`,
```

(en inglés: `` `Terminal ${terminal} of ${component}` ``).

En el bucle de terminales de `renderShapes()` (dentro del `if (wireMode)`),
al círculo `el` ya existente: `el.tabIndex = 0; el.setAttribute("role",
"button"); el.setAttribute("aria-label", m.circuit.terminalLabel(shapeAriaLabel(shape), terminal));`.

Extender la captura/restauración de foco de la Tarea 1 (mismo bloque, una
rama más):

```ts
const focusedTerminal = active?.closest?.("[data-terminal]");
const focusedTerminalKey = focusedTerminal
  ? {
      componentId: focusedTerminal.getAttribute("data-component-id"),
      terminal: focusedTerminal.getAttribute("data-terminal"),
    }
  : null;
// ... al final, antes o en vez de la restauración de focusedShapeId:
if (focusedTerminalKey) {
  svg
    .querySelector<SVGElement>(
      `[data-component-id="${focusedTerminalKey.componentId}"][data-terminal="${focusedTerminalKey.terminal}"]`,
    )
    ?.focus();
} else if (focusedShapeId) {
  /* ... restauración de la Tarea 1 ... */
}
```

Agregar, junto al `focusin` de la Tarea 1:

```ts
svg.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const terminalTarget = (event.target as Element).closest("[data-terminal]");
  if (!terminalTarget) return;
  event.preventDefault();
  handleTerminalClick(
    terminalTarget.getAttribute("data-component-id")!,
    terminalTarget.getAttribute("data-terminal") as Terminal,
  );
});
```

CSS en `DocumentEditor.svelte` (junto a `.circuit-terminal` ya existente):

```css
.editor-slot :global(.circuit-terminal:focus-visible) {
  stroke-width: 3;
}
```

- [ ] **Step 6: Correr los dos tests nuevos y confirmar que pasan**

Run: `npx playwright test circuit.spec.ts -g "Enter sobre dos terminales enfocadas|Enter dos veces sobre la misma terminal"`
Expected: 2/2 PASS.

- [ ] **Step 7: Correr la suite completa de `circuit.spec.ts`**

Run: `npx playwright test circuit.spec.ts`
Expected: todos los tests (Tarea 1 incluida) en PASS.

- [ ] **Step 8: Commit**

```bash
git add app/src/lib/i18n/es.ts app/src/lib/i18n/en.ts app/src/lib/shell/CircuitExtension.ts app/src/lib/shell/DocumentEditor.svelte app/tests/e2e/circuit.spec.ts
git commit -m "feat(M13): conectar un cable entre dos terminales con teclado (Enter/Espacio)"
```

---

## Task 3: Prueba de integración 100% teclado y axe con foco de teclado

**Files:**
- Test: `app/tests/e2e/circuit.spec.ts`

**Interfaces:**
- Consumes: todo lo producido por las Tareas 1 y 2 — ningún código de
  producción nuevo en este Task, solo pruebas de cierre que amarran el
  conjunto.

- [ ] **Step 1: Escribir el test que falla — flujo completo sin un solo `page.mouse`**

```ts
test("flujo completo: seleccionar, armar el modo Cable y conectar dos terminales sin usar el mouse", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  await expect(blocks(page).getByLabel("Nombre")).toHaveValue("R1");
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  const resistorId = await blocks(page).locator(".circuit-resistor").getAttribute("data-shape-id");
  const sourceId = await blocks(page).locator(".circuit-source").getAttribute("data-shape-id");
  await blocks(page).locator(`[data-component-id="${resistorId}"][data-terminal="b"]`).focus();
  await page.keyboard.press("Enter");
  await blocks(page).locator(`[data-component-id="${sourceId}"][data-terminal="a"]`).focus();
  await page.keyboard.press("Enter");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});
```

- [ ] **Step 2: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "flujo completo: seleccionar"`
Expected: en este punto del plan (si se ejecuta ANTES de las Tareas 1/2) —
FAIL. Si las Tareas 1/2 ya están implementadas (orden normal de ejecución
del plan), este test ya pasaría: en ese caso, confirmar igual que el test
describe correctamente el comportamiento ya construido corriéndolo una vez
en verde no es TDD clásico, pero es aceptable aquí porque no agrega código
de producción nuevo — es una prueba de integración que amarra las Tareas 1
y 2, no una unidad de comportamiento nueva.

- [ ] **Step 3: Escribir el test de axe con foco de teclado**

```ts
test("sin violaciones de axe con una forma seleccionada por teclado (no por clic)", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Resistencia R1" }).focus();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
});
```

- [ ] **Step 4: Correr ambos y confirmar**

Run: `npx playwright test circuit.spec.ts -g "flujo completo: seleccionar|sin violaciones de axe con una forma seleccionada por teclado"`
Expected: 2/2 PASS (dado que las Tareas 1 y 2 ya están implementadas).

- [ ] **Step 5: Correr la suite completa de `circuit.spec.ts`**

Run: `npx playwright test circuit.spec.ts`
Expected: todos los tests del archivo en PASS.

- [ ] **Step 6: Commit**

```bash
git add app/tests/e2e/circuit.spec.ts
git commit -m "test(M13): flujo de integración 100% teclado y axe con foco de teclado"
```

---

## Después del plan (ritual del proyecto, fuera de las Tareas)

Una vez las 3 Tareas están en verde: suite completa de Playwright, build
nativo + extensión de `native-circuit-check.mjs` con
`page.keyboard.press("Tab"/"Enter")` en vez de `page.mouse.click`, revisión
fresca (Agent/Opus) contra este plan y el diseño, pase de correcciones si
aplica, actualizar `docs/adr/0014-electrical-circuits.md` (cuarta porción),
`docs/ACCESSIBILITY.md`, `PROJECT_STATUS.md`, `ROADMAP.md`, `CHANGELOG.md`,
y push — mismo ritual que las tres porciones anteriores de M13.
