# M13 primera porción: circuitos eléctricos — esquemático semántico — Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans para implementar este plan tarea por tarea (ejecución inline, misma sesión — sin subagentes, consistente con M11/M12).

**Goal:** Insertar un circuito con resistencia, fuente de tensión DC y
cable; cada componente es un objeto semántico con terminales fijos,
arrastrable, rotable en pasos de 90°, con un valor real (unidad
incluida) evaluado por el motor de expresiones ya existente —
utilizable después en cualquier fórmula del documento. Sin resolución
de circuito todavía (ADR-0014 §Pendiente).

**Architecture:** Nodo átomo nuevo `circuit` (`CircuitExtension.ts`),
misma familia que `diagram`/`plot`/`calculation`. Geometría e
interacción (arrastre, snapping, terminales) 100% TypeScript/SVG, mismo
criterio que `DiagramExtension.ts` (ADR-0011 §Decisión/§Enmienda). El
VALOR de cada componente pasa por `evaluate_sheet` (Rust, ya existente)
vía una rama nueva en `collectDocumentSheet` — sin nodo Rust nuevo, sin
cambio de esquema de archivo.

**Tech Stack:** TypeScript, SVG, Playwright (sin IPC simulado salvo el
`evaluate_sheet` ya mockeado en los demás specs de cálculo).

**Spec:** `docs/adr/0014-electrical-circuits.md` (decisión completa:
tipos de dato, terminales fijos, por qué un nodo nuevo y no una
extensión de M12, reutilización de `evaluate_sheet`).

## Global Constraints

- Terminales fijos por tipo+rotación (`terminalsOf(shape)`), nunca
  arrastrables por separado del componente.
- Un `WireShape` referencia DOS terminales por `{componentId, terminal}`
  — nunca coordenadas propias en sus extremos conectados; se recalcula
  en cada render desde la geometría actual de los componentes (mismo
  principio que `ConnectorShape` de M12).
- Rotación en pasos de 90° exactos (0/90/180/270), sin residuo de coma
  flotante (mismo cuidado que ADR-0011 §Quinta porción con los ángulos
  notables — usar vectores unitarios exactos, no `cos`/`sin` crudos para
  los múltiplos de 90°).
- El valor de un componente (`valueExpr`) se evalúa como una definición
  (`name := valueExpr`) inyectada en el mismo grafo de variables del
  documento — nunca un segundo motor de expresiones en TypeScript.
- Un arrastre = una sola transacción al soltar (`commit`), un solo paso
  de deshacer — mismo patrón que `DiagramExtension.ts`.
- Sin cambio de `FILE_SCHEMA_VERSION`: todo el modelo nuevo vive en un
  único atributo `components` (JSON), aditivo.

## Review Focus

- **Dos componentes con el mismo nombre de variable** (p. ej. dos
  resistencias ambas llamadas "R1"): `evaluate_sheet` ya tiene su propio
  diagnóstico de nombre duplicado para cálculos normales — confirmar que
  un circuito lo dispara igual, no un error distinto o silencioso.
- **Mover o rotar un componente con un cable enganchado** debe mover el
  cable con él (recalculado desde los terminales actuales), incluyendo
  el caso de rotar 90° (el terminal cambia de lado).
- **Borrar un componente con un cable enganchado** debe borrar también
  ese cable, en el mismo paso de deshacer (mismo criterio que M12
  §Cuarta porción con los conectores).
- **Un valor vacío o con unidad incompatible** (p. ej. "10 m" para una
  resistencia) no debe romper el render del esquemático — se muestra el
  error del núcleo junto al componente, igual que un bloque de cálculo
  normal con un error.
- **Dos circuitos en el mismo documento** no deben mezclar sus
  variables por nombre si en capítulos/alcances distintos — mismo
  criterio de alcance que ya aplica a un bloque de cálculo (ADR-0007
  §3), heredado automáticamente por venir del mismo `scope`/`page` que
  `collectDocumentSheet` ya calcula para el nodo `circuit`.

---

### Task 1: Nodo `circuit`, resistencia y fuente — geometría, selección, arrastre

**Files:**
- Create: `app/src/lib/shell/CircuitExtension.ts`
- Modify: `app/src/lib/shell/EditorInstance.svelte` (agregar `Circuit` a
  la lista de extensiones)
- Modify: `app/src/lib/shell/DocumentEditor.svelte` (CSS del lienzo y
  los símbolos)
- Test: `app/tests/e2e/circuit.spec.ts` (nuevo)

**Interfaces:**
- Produce: `ResistorShape = {id, kind: "resistor", x, y, rotation: 0|90|180|270, name, valueExpr}`,
  `SourceShape = {id, kind: "source", x, y, rotation, name, valueExpr}`,
  `CircuitShape = ResistorShape | SourceShape | WireShape` (el tipo
  `WireShape` se define completo en la Tarea 2; aquí basta un `type
  WireShape = { id: string; kind: "wire" }` provisional para que el
  union compile — la Tarea 2 lo reemplaza por el real sin tocar esta
  tarea). `insertCircuit` (comando Tiptap).
- Consume: `insertBlockAtom` (`./insertBlockAtom`), `newId`/`idAttribute`/`uniqueIdPlugin`
  (`./uniqueIds`), mismo patrón que `DiagramExtension.ts`.

- [ ] **Step 1: Escribir la prueba que falla — insertar un circuito**

```ts
test("insertar un circuito crea una resistencia y una fuente visibles, sin nada seleccionado", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page); // helper: clickRibbonCommand(page, "Circuito", "Contenido científico")
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-source")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-selected")).toHaveCount(0);
});
```

(`blocks`/`editor`/`insertCircuit` helpers van al principio del archivo
nuevo, mismo patrón que `diagram.spec.ts`.)

- [ ] **Step 2: Correr, confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "sin nada seleccionado"`
Expected: FAIL (el comando "Circuito" no existe todavía).

- [ ] **Step 3: `CircuitExtension.ts` — tipos, `defaultComponents`, nodo Tiptap**

Mismo esqueleto que `DiagramExtension.ts` (atom de bloque, atributo
`components` como JSON string, `insertCircuit` vía `insertBlockAtom`).
`defaultComponents()`: una resistencia (`x=60,y=60,rotation=0,name:"R1",valueExpr:"1 kΩ"`)
y una fuente (`x=200,y=60,rotation=0,name:"V1",valueExpr:"5 V"`) — un
circuito recién insertado ya muestra algo, mismo criterio que un
diagrama trae un rectángulo.

- [ ] **Step 4: `terminalsOf(shape)` — puntos fijos por tipo y rotación**

```ts
function terminalsOf(shape: ResistorShape | SourceShape): { a: Point; b: Point } {
```

Para `rotation=0`: terminales a `(x, y)` y `(x + SYMBOL_WIDTH, y)` (un
cuerpo horizontal, terminal izquierdo y derecho). Para 90°: mismo par
pero vertical (`(x, y)` / `(x, y + SYMBOL_WIDTH)`). 180°/270°: los dos
terminales son los MISMOS dos puntos que 0°/90° (un terminal no "sabe"
cuál es cuál — solo importa el PAR de puntos, no un orden con signo),
así que 180° puede reusar el cálculo de 0° y 270° el de 90° sin
duplicar código. Usa vectores unitarios exactos por múltiplo de 90°
(mismo motivo que ADR-0011 §Quinta porción — sin `Math.cos`/`Math.sin`
crudos para 0/90/180/270).

- [ ] **Step 5: Render SVG — resistencia (zigzag) y fuente (líneas paralelas)**

`renderShapes()`: por cada `ResistorShape`, un `<path>` en zigzag entre
sus dos terminales (clase `circuit-resistor`); por cada `SourceShape`,
dos segmentos paralelos de distinto largo (clase `circuit-source`) en
el punto medio entre terminales, perpendiculares a la línea que los
une. Clic en el cuerpo selecciona (clase `circuit-selected`, mismo
patrón `extraClass` que `DiagramExtension.ts`); clic en el lienzo vacío
deselecciona. Campos de edición exacta (`renderFields`): X, Y, Nombre,
Valor — rotación se agrega en la Tarea 2 junto con el comando de rotar.

- [ ] **Step 6: Correr, confirmar que pasa**

Run: `npx playwright test circuit.spec.ts -g "sin nada seleccionado"`
Expected: PASS.

- [ ] **Step 7: Arrastre de un componente completo (grilla, sin terminales todavía)**

Mismo patrón `dragging`/`onMouseMove`/`onMouseUp`/`commit` que
`DiagramExtension.ts`, snap a grilla (constante propia de este archivo,
no reusar `GRID_SIZE` importándolo de `DiagramExtension.ts` — son
módulos independientes, ADR-0014 §Decisión). Prueba: arrastrar la
resistencia la mueve y queda como un solo paso de deshacer (mismo
patrón que la prueba equivalente de `diagram.spec.ts`, con
`newGroupDelay`).

- [ ] **Step 8: Suite + lint + check**

Run: `npx playwright test circuit.spec.ts && npm run lint && npm run check`
Expected: todas pasan, 0 errores/avisos.

- [ ] **Step 9: Commit**

```bash
git add app/src/lib/shell/CircuitExtension.ts app/src/lib/shell/EditorInstance.svelte app/src/lib/shell/DocumentEditor.svelte app/tests/e2e/circuit.spec.ts
git commit -m "feat(M13): nodo de circuito — resistencia y fuente, selección y arrastre"
```

---

### Task 2: Cable, terminales y rotación

**Files:**
- Modify: `app/src/lib/shell/CircuitExtension.ts`
- Test: `app/tests/e2e/circuit.spec.ts`

**Interfaces:**
- Produce: `WireShape = {id, kind: "wire", from: {componentId: string, terminal: "a"|"b"}, to: {componentId: string, terminal: "a"|"b"}}`
  (reemplaza el provisional de la Tarea 1); `rotateSelected()` (o un
  comando Tiptap `rotateCircuitComponent`, lo que resulte más simple de
  cablear con un botón de la barra del bloque).
- Consume: `terminalsOf` (Tarea 1) — un `WireShape` recalcula sus dos
  puntos absolutos en cada render buscando el componente por
  `componentId` y llamando a `terminalsOf` con su `rotation` actual.

- [ ] **Step 1: Prueba que falla — botón "Cable" + dos clics conecta dos terminales**

```ts
test("Cable conecta dos terminales con dos clics, recortado en cada uno", async ({ page }) => {
  ...
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, "resistor", "b"); // helper: resuelve el punto SVG del terminal y hace click ahí
  await clickTerminal(page, "source", "a");
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
});
```

- [ ] **Step 2: Correr, confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "recortado en cada uno"`
Expected: FAIL (sin botón "Cable" ni modo de conexión todavía).

- [ ] **Step 3: Modo "Cable" — botón + dos clics en terminales (mismo patrón que "Conectar" de M12)**

Hit-testing de un terminal: un círculo invisible pequeño (radio
`TERMINAL_HIT_RADIUS`) en cada punto de `terminalsOf`, con
`data-component-id`/`data-terminal`. Primer clic en modo "Cable" marca
el terminal de origen (resaltado, mismo criterio visual que
`diagram-shape-pending`); segundo clic en OTRO terminal crea el
`WireShape` y sale del modo. Clic en el mismo terminal dos veces o en
el lienzo vacío cancela el origen sin crear nada (mismo comportamiento
que M12 con una forma).

- [ ] **Step 4: Render de un cable — línea entre los dos terminales resueltos**

`renderShapes()` gana una rama para `WireShape`: resuelve ambos
extremos con `terminalsOf` del componente referenciado (si falta,
no dibuja nada — defensivo, mismo criterio que un conector de M12 sin
forma válida); dibuja un `<line>` clase `circuit-wire`.

- [ ] **Step 5: Correr, confirmar que pasa**

Run: `npx playwright test circuit.spec.ts -g "recortado en cada uno"`
Expected: PASS.

- [ ] **Step 6: Prueba — mover un componente mueve su cable con él**

```ts
test("mover un componente con un cable enganchado mueve el cable con él", async ({ page }) => {
  // conectar, leer el cable renderizado (x1/y1/x2/y2), arrastrar la
  // resistencia, confirmar que el extremo del lado de la resistencia
  // cambió y el del lado de la fuente no.
});
```

- [ ] **Step 7: Correr, confirmar que pasa** (ya debería, por construcción
  — el cable recalcula desde la geometría actual en cada render; si
  falla, es que algo cachea un punto viejo en vez de recalcular)

Run: `npx playwright test circuit.spec.ts -g "mueve el cable con él"`
Expected: PASS.

- [ ] **Step 8: Comando de rotar + prueba — rotar 90° mueve el cable al lado nuevo**

Un botón "Rotar" en la barra del bloque (mismo lugar que "Agregar
cable"/"Eliminar"), rota el componente SELECCIONADO en +90° (vuelve a 0°
tras 270°), una transacción por clic (no un arrastre). Prueba: con un
cable enganchado al terminal "b" de una resistencia horizontal, rotarla
90° dos veces (180° en total) no cambia CUÁL extremo visual ocupa cada
terminal lógico de forma distinta a la original (180° es simétrico para
un cuerpo de dos terminales) — mejor prueba: rotar UNA vez (90°) y
confirmar que el cable sigue tocando exactamente el punto que devuelve
`terminalsOf` con la rotación nueva (sin residuo de coma flotante: el
valor debe ser un entero exacto, no `99.99999999`).

- [ ] **Step 9: Correr, confirmar que pasa**

Run: `npx playwright test circuit.spec.ts -g "Rotar"`
Expected: PASS.

- [ ] **Step 10: Borrar un componente borra sus cables (cascada, un paso de deshacer)**

Mismo patrón que M12 §Cuarta porción con conectores: `deleteButton`
borra la forma seleccionada Y cualquier `WireShape` que la referencie,
en la MISMA transacción. Prueba dedicada.

- [ ] **Step 11: Suite + lint + check; commit**

Run: `npx playwright test circuit.spec.ts && npm run lint && npm run check`

```bash
git add app/src/lib/shell/CircuitExtension.ts app/tests/e2e/circuit.spec.ts
git commit -m "feat(M13): cable con terminales fijos y rotación de componentes"
```

---

### Task 3: El valor de un componente es una variable real del documento

**Files:**
- Modify: `app/src/lib/shell/documentSheet.ts`
- Modify: `app/src/lib/shell/CircuitExtension.ts` (leer y mostrar el
  resultado evaluado junto a cada componente)
- Test: `app/tests/e2e/circuit.spec.ts`, `app/tests/e2e/calculation-refs.spec.ts`
  (si existe un lugar natural para una prueba de referencia cruzada)

**Interfaces:**
- Produce: nada que otra tarea consuma (penúltima tarea de este plan).
- Consume: `collectDocumentSheet`, `SheetBlock`, `liveMathId` (patrón a
  replicar, no a importar) de `./documentSheet`; `calculationResults`
  de `./calculationResults.svelte` (mismo store que lee
  `CalculationExtension.ts`).

- [ ] **Step 1: Prueba que falla — el valor de R1 es una variable usable en un cálculo**

```ts
test("el valor de un componente del circuito se puede usar en un cálculo normal del documento", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page); // R1 := 1 kΩ por defecto
  await page.keyboard.press("Enter");
  await insertCalculation(page); // helper ya existente en otros specs de cálculo
  await page.keyboard.type("R1 * 2");
  // mock de evaluate_sheet en el test, o IPC real si el spec ya corre con uno simulado —
  // seguir el patrón exacto de calculation-refs.spec.ts para esto.
  await expect(calculationResult(page)).toContainText("2"); // 2 kΩ
});
```

- [ ] **Step 2: Correr, confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "se puede usar en un cálculo"`
Expected: FAIL ("R1" no definida — `collectDocumentSheet` todavía no
entra a los nodos `circuit`).

- [ ] **Step 3: `collectDocumentSheet` — rama `circuit`**

Agregar, junto a las ramas existentes (`calculation`/`mathBlock`/`plot`):

```ts
if (node.type.name === "circuit") {
  const components = parseComponents(node.attrs.components); // reexportar o replicar el parseo tolerante de CircuitExtension.ts
  for (const c of components) {
    if (c.kind === "wire" || !c.name) continue;
    const id = `circuit:${node.attrs.id}:${c.id}`;
    calc.push({ id, source: `${c.name} := ${c.valueExpr}`, scope, page, visibility: "public", chapterTitle, refs: refsOf(id) });
  }
  return false;
}
```

(`visibility: "public"` fijo por ahora — sin campo de visibilidad por
componente en esta porción, ver Pendiente del ADR si hiciera falta
después.)

- [ ] **Step 4: Correr, confirmar que pasa**

Run: `npx playwright test circuit.spec.ts -g "se puede usar en un cálculo"`
Expected: PASS.

- [ ] **Step 5: Mostrar el resultado evaluado junto a cada componente**

`CircuitExtension.ts`'s `renderShapes()`: por cada componente con
`name`, leer `calculationResults.get(editor, \`circuit:${circuitId}:${c.id}\`)`
y pintar un `<text>` con `displayValue`+`unit` (o el mensaje de `error`
si lo hay) junto al símbolo — mismo patrón visual que un bloque de
cálculo muestra su resultado, pero como etiqueta SVG en vez de HTML en
línea.

- [ ] **Step 6: Prueba — un valor con unidad incompatible muestra el error, no rompe el render**

```ts
test("un valor con unidad incompatible para el componente muestra el error del núcleo, sin romper nada", async ({ page }) => {
  // cambiar el campo Valor de la resistencia a algo dimensionalmente
  // raro (o simplemente a texto no numérico, p. ej. "abc") y confirmar
  // que el circuito sigue ahí, con un mensaje de error visible, no una
  // excepción ni un render vacío.
});
```

- [ ] **Step 7: Correr, confirmar que pasa**

Run: `npx playwright test circuit.spec.ts -g "muestra el error del núcleo"`
Expected: PASS.

- [ ] **Step 8: Prueba — dos componentes con el mismo nombre dispara el diagnóstico de nombre duplicado (Review Focus)**

- [ ] **Step 9: Correr, confirmar que pasa**

- [ ] **Step 10: Suite completa + lint + check; commit**

Run: `npx playwright test && npm run lint && npm run check`

```bash
git add app/src/lib/shell/documentSheet.ts app/src/lib/shell/CircuitExtension.ts app/tests/e2e/circuit.spec.ts
git commit -m "feat(M13): el valor de un componente es una variable real del documento"
```

---

### Task 4: Ribbon, i18n, axe, verificación nativa y documentación

**Files:**
- Modify: `app/src/lib/shell/appCommands.ts`, `app/src/lib/shell/ribbonLayout.ts`
- Modify: `app/src/lib/i18n/es.ts`, `app/src/lib/i18n/en.ts`
- Modify: `app/src/lib/icons/registry.ts` (si hace falta un ícono nuevo
  para "Circuito" en la cinta — reusar uno existente si alguno ya encaja
  en vez de sumar uno, mismo criterio de austeridad del resto del
  ribbon)
- Test: `app/tests/e2e/circuit.spec.ts`
- Script nativo: `app/scripts/native-circuit-check.mjs` (nuevo)

**Interfaces:**
- Consume: todo lo de las Tareas 1–3. Última tarea de este plan.

- [ ] **Step 1: Comandos del registro central**

`insert.circuit`, `insert.resistor`, `insert.source`, `insert.wire` (o
los que el diseño de la barra del bloque realmente necesite como
comandos de nivel documento vs. botones propios del bloque — "Agregar
resistencia"/"Agregar fuente"/"Cable"/"Rotar"/"Eliminar" probablemente
viven SOLO en la barra del bloque, como ya hace `DiagramExtension.ts`
con "Agregar rectángulo" etc.; el único comando de nivel documento
nuevo es `insert.circuit`, igual que `insert.diagram`). Confirmar esta
distinción releyendo cómo `appCommands.ts` registra `insert.diagram`
antes de decidir si hace falta algo más.

- [ ] **Step 2: Ribbon**

Agregar "Circuito" al grupo "Contenido científico" de la pestaña
Insertar, junto a Ecuación/Cálculo/Gráfica/Diagrama (mismo grupo,
mismo tamaño de botón).

- [ ] **Step 3: i18n**

`m.circuit.*`: `name`, `addResistor`, `addSource`, `addWire`, `rotate`,
`delete`, `noSelection`, `wireSelected` (si un cable, seleccionado,
necesita su propio mensaje sin campos — no tiene valores propios que
editar, igual que un conector de M12), `fieldName`, `fieldValue`. Más
`cmd.circuit`/`desc.circuit` para el comando de nivel documento.

- [ ] **Step 4: axe**

```ts
test("sin violaciones de axe con un circuito insertado y un componente seleccionado", async ({ page }) => {
```

- [ ] **Step 5: Correr toda la suite de `circuit.spec.ts` + la suite completa del proyecto**

Run: `npx playwright test circuit.spec.ts && npx playwright test`
Expected: todas pasan.

- [ ] **Step 6: Script de verificación visual nativa**

Copiar el patrón exacto de `native-diagram-rect-resize-check.mjs` (mata
`app.exe` antes/después, fuerza español): insertar un circuito, conectar
un cable entre la resistencia y la fuente, leer el valor evaluado de R1
mostrado junto al símbolo, capturas en
`docs/screenshots/circuit-native-*.png`.

Run: `node scripts/native-circuit-check.mjs "docs/screenshots"` (desde
`app/`, tras `npm run build && npx tauri build --no-bundle`)

- [ ] **Step 7: lint + check + suite completa**

Run: `npm run lint && npm run check && npx playwright test`

- [ ] **Step 8: Commit**

```bash
git add app/src/lib/shell/appCommands.ts app/src/lib/shell/ribbonLayout.ts app/src/lib/i18n/es.ts app/src/lib/i18n/en.ts app/tests/e2e/circuit.spec.ts app/scripts/native-circuit-check.mjs docs/screenshots/circuit-native-*.png
git commit -m "feat(M13): cinta, i18n y verificación nativa del circuito eléctrico"
```

Tras esta tarea: actualizar `docs/PROJECT_STATUS.md` (nueva sección de
sesión), `docs/ROADMAP.md` (M13 pasa de "Pendiente" a "primera porción
hecha"), `CHANGELOG.md`, y la mandatoria revisión final de rama
(fresh reviewer, modelo opus) sobre el diff completo de las 4 tareas
antes de dar por cerrada la porción — mismo cierre que M12 sexta
porción.
