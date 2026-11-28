# Conectores entre formas (M12, cuarta porción) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un diagrama (M12) puede tener conectores — un tercer tipo de
forma que une dos formas existentes con una línea recortada en el borde de
cada una, que se recalcula sola cuando cualquiera de las dos se mueve o
cambia de tamaño.

**Architecture:** Todo en TypeScript, dentro de
`app/src/lib/shell/DiagramExtension.ts` (ningún cambio en
`engineering-core`, mismo criterio de la Enmienda de ADR-0011: geometría de
interacción sin unidad ni restricción que resolver). Un `ConnectorShape`
no tiene coordenadas propias: sus dos puntos se calculan en cada render a
partir de las formas que referencia (`fromId`/`toId`), nunca se guardan.

**Tech Stack:** Svelte/TypeScript existente, SVG propio, sin librerías
nuevas. Pruebas: Playwright e2e (`app/tests/e2e/diagram.spec.ts`) — este
proyecto no tiene un runner de pruebas unitarias de TypeScript; toda la
lógica de este archivo ya se prueba end-to-end contra el DOM/SVG real,
nunca en aislamiento (ver la cabecera de `diagram.spec.ts`).

**Spec:** [docs/adr/0011-vector-diagrams.md §Cuarta porción: conectores](../../adr/0011-vector-diagrams.md)

## Global Constraints

- Sin ningún cambio en `engineering-core` (Rust) — toda la lógica de esta
  porción es TypeScript (ADR-0011 §Cuarta porción, punto 1).
- Un conector es aditivo dentro del atributo `shapes` (JSON) que ya
  existe — sin subir `FILE_SCHEMA_VERSION`.
- Un conector no tiene coordenadas propias: no es arrastrable y no
  participa como origen de `snapAnchor` de otras formas.
- Borrar una forma borra también, en la misma transacción (un solo paso
  de deshacer), cualquier conector que la referenciaba — nunca debe
  quedar un conector con un id que ya no existe.
- Toda cadena nueva de interfaz va en `app/src/lib/i18n/en.ts` **y**
  `app/src/lib/i18n/es.ts` (ambos idiomas, nunca uno solo).
- El botón que activa el modo de conexión usa `aria-pressed` (patrón ya
  usado en `ToggleButton.svelte`/`RibbonToggle.svelte` para un botón de
  alternancia accesible).

## Review Focus

- Conectar una forma consigo misma (clic en la misma forma dos veces
  durante el modo de conexión): no debe crearse un conector con
  `fromId === toId`.
- Borrar una forma con dos o más conectores: TODOS deben desaparecer
  junto con ella, no solo el primero encontrado.
- El modo de conexión activo y un clic en el lienzo vacío (ningún
  `data-shape-id`): no debe lanzar un error ni crear un conector con un
  id vacío; debe cancelar el origen pendiente sin salir del modo.
- La forma que está pendiente como origen de un conector (modo de
  conexión activo, con un primer clic ya hecho) deja de existir antes del
  segundo clic — p. ej. por deshacer la transacción que la creó: el
  siguiente clic sobre otra forma no debe crear un conector que
  referencie un id que ya no existe.
- Deshacer la creación de un conector quita exactamente ese conector (un
  solo paso); deshacer un borrado en cascada restaura la forma Y sus
  conectores juntos, en el mismo paso.

---

### Task 1: Modelo, geometría, creación e interacción de conectores

**Files:**
- Modify: `app/src/lib/shell/DiagramExtension.ts`
- Modify: `app/src/lib/i18n/en.ts:325-339`
- Modify: `app/src/lib/i18n/es.ts:332-346`
- Modify: `app/src/lib/shell/DocumentEditor.svelte:728-829` (estilos del
  bloque de diagrama)
- Test: `app/tests/e2e/diagram.spec.ts`

**Interfaces:**
- Produce: `export type ConnectorShape = { id: string; kind: "connector"; fromId: string; toId: string }`,
  sumado a la unión `export type DiagramShape = RectShape | LineShape | ConnectorShape`.
- Produce: `m.diagram.connect` y `m.diagram.connectorSelected` (nuevas
  claves de i18n, en ambos idiomas).
- Produce: clases CSS nuevas `.diagram-tool-button-active`,
  `.diagram-shape-pending`, `.diagram-connector` (en
  `DocumentEditor.svelte`, mismo bloque que el resto de `.diagram-*`).

- [ ] **Step 1: Escribir las pruebas e2e que fallan (RED)**

Agregar a `app/tests/e2e/diagram.spec.ts`, después del test "Eliminar
forma la borra del diagrama...":

```typescript
/** Coloca una segunda forma rectangular a la derecha de la primera, con el
    mismo centro vertical (y = 90), para que el conector resultante sea
    horizontal y sus puntos de recorte sean fáciles de verificar a mano:
    rect1 = (40, 40, 160×100) → centro (120, 90), borde derecho en x=200;
    rect2 = (300, 40, 160×100) → centro (380, 90), borde izquierdo en x=300. */
async function addSecondRectAlignedHorizontally(page: Page) {
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).getByLabel("X", { exact: true }).fill("300");
  await blocks(page).getByLabel("Y", { exact: true }).fill("40");
  await blocks(page).getByLabel("Ancho").fill("160");
  await blocks(page).getByLabel("Alto").fill("100");
}

test("Conectar crea un conector recortado en el borde de cada forma, no de centro a centro", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();

  const connector = blocks(page).locator("line.diagram-connector");
  await expect(connector).toHaveCount(1);
  await expect(connector).toHaveAttribute("x1", "200");
  await expect(connector).toHaveAttribute("y1", "90");
  await expect(connector).toHaveAttribute("x2", "300");
  await expect(connector).toHaveAttribute("y2", "90");

  // Crear el conector es un commit más: deshacerlo quita solo el conector,
  // mismo paso de deshacer que cualquier otro cambio de este bloque.
  await page.keyboard.press("Control+z");
  await expect(connector).toHaveCount(0);
});

test("el primer clic del modo Conectar resalta la forma de origen como pendiente", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  const rect1 = blocks(page).locator("rect.diagram-shape").first();
  await rect1.click();

  await expect(rect1).toHaveClass(/diagram-shape-pending/);
  await expect(blocks(page).getByRole("button", { name: "Conectar" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("conectar una forma consigo misma no crea ningún conector y el modo sigue activo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  const rect1 = blocks(page).locator("rect.diagram-shape").first();
  await rect1.click();
  await rect1.click();

  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(0);
  await expect(blocks(page).getByRole("button", { name: "Conectar" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // El modo sigue activo y el origen pendiente sigue siendo rect1: completar
  // con la segunda forma crea el conector con normalidad.
  await blocks(page).locator("rect.diagram-shape").nth(1).click();
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(1);
});

test("clic en el lienzo vacío durante el modo Conectar cancela el origen pendiente sin salir del modo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  const rect1 = blocks(page).locator("rect.diagram-shape").first();
  await rect1.click();
  await expect(rect1).toHaveClass(/diagram-shape-pending/);

  const svgBox = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.click(svgBox.x + svgBox.width - 5, svgBox.y + svgBox.height - 5);

  await expect(rect1).not.toHaveClass(/diagram-shape-pending/);
  await expect(blocks(page).getByRole("button", { name: "Conectar" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(0);

  // El modo sigue activo: un nuevo primer clic + segundo clic conecta igual.
  await rect1.click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(1);
});

test("borrar una forma con DOS conectores los borra a ambos, en un solo paso de deshacer", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page); // segunda forma
  // Tercera forma, también conectada a la primera.
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).getByLabel("X", { exact: true }).fill("40");
  await blocks(page).getByLabel("Y", { exact: true }).fill("250");
  await blocks(page).getByLabel("Ancho").fill("80");
  await blocks(page).getByLabel("Alto").fill("60");

  // Conector 1: primera forma — segunda forma.
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();
  // Conector 2: primera forma — tercera forma.
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(2).click();
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(2);

  // Pasado el `newGroupDelay` (500 ms) de prosemirror-history: el borrado
  // debe quedar como su PROPIO paso de deshacer, separado de los commits
  // anteriores (igual criterio que el test de arrastre ya existente).
  await page.waitForTimeout(600);
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).getByRole("button", { name: "Eliminar forma" }).click();

  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(2);
  // Los DOS conectores desaparecieron, no solo el primero encontrado.
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(0);

  await page.keyboard.press("Control+z");
  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(3);
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(2);
});

test("seleccionar un conector habilita Eliminar forma, y borrarlo deja las formas intactas", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await addSecondRectAlignedHorizontally(page);
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();

  await blocks(page).locator("line.diagram-shape-hitarea").click();
  await expect(blocks(page).getByRole("button", { name: "Eliminar forma" })).toBeEnabled();
  await expect(blocks(page).getByText("Conector entre dos formas")).toBeVisible();

  await blocks(page).getByRole("button", { name: "Eliminar forma" }).click();
  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(0);
  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(2);
});

test("deshacer la creación de la forma pendiente a mitad del modo Conectar no deja un conector huérfano", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);

  // Pasado el `newGroupDelay` (500 ms) de prosemirror-history: agregar
  // rect2 debe quedar como su PROPIO paso de deshacer, separado de la
  // inserción del diagrama (igual criterio que el test de arrastre ya
  // existente) — si no, el Ctrl+Z de abajo deshace de más.
  await page.waitForTimeout(600);

  // rect2: se agrega (su propio paso de deshacer) y de inmediato se marca
  // como pendiente del modo Conectar, SIN completar el conector todavía.
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();

  // Deshace la inserción de rect2: desaparece del documento, pero
  // `pendingConnectFrom` seguía apuntando a su id si no se limpia en
  // `update()` cuando la forma pendiente deja de existir.
  await page.keyboard.press("Control+z");
  await expect(blocks(page).locator("rect.diagram-shape")).toHaveCount(1);

  // rect3: una forma real nueva para completar el conector. Si el bug
  // existiera, este primer clic completaría (mal) un conector contra el id
  // ya borrado de rect2 en vez de iniciar un par nuevo — ese conector no
  // renderiza (su `connectorEndpoints` no encuentra `fromId`) y el modo se
  // apagaría solo, así que el clic siguiente ya no crearía nada.
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("rect.diagram-shape").nth(1).click();

  await expect(blocks(page).locator("line.diagram-connector")).toHaveCount(1);
});
```

- [ ] **Step 2: Correr las pruebas nuevas y confirmar que fallan**

Run: `npx playwright test diagram.spec.ts -g "Conectar|conector|conectar"`
Expected: FAIL — no existe el botón "Conectar" ni la clase
`diagram-connector` todavía.

- [ ] **Step 3: Tipo `ConnectorShape` y helpers de geometría en `DiagramExtension.ts`**

Agregar junto a `RectShape`/`LineShape`:

```typescript
export type ConnectorShape = { id: string; kind: "connector"; fromId: string; toId: string };
export type DiagramShape = RectShape | LineShape | ConnectorShape;
```

Agregar, cerca de `snapAnchor` (misma sección de geometría):

- `function shapeCenter(shape: RectShape | LineShape): { x: number; y: number }`
  — centro de un rectángulo o punto medio de una línea.
- `function connectorAnchor(shape: RectShape | LineShape, toward: { x: number; y: number }): { x: number; y: number }`
  — para un rectángulo, el punto donde el rayo desde su centro hacia
  `toward` cruza su borde (`scale = min(halfW/|dx|, halfH/|dy|)` con los
  casos `dx === 0`/`dy === 0` tratados como denominador infinito, es
  decir, esa componente no limita); para una línea, su centro sin
  recortar (ADR-0011 §Cuarta porción, punto 1).
- `function connectorEndpoints(connector: ConnectorShape, allShapes: DiagramShape[]): { from: { x: number; y: number }; to: { x: number; y: number } } | undefined`
  — busca `fromId`/`toId` en `allShapes`; `undefined` si cualquiera no
  existe o es a su vez un conector (defensivo: en uso normal esto no
  pasa, ver `withoutShape`).
- `function withoutShape(shapes: DiagramShape[], id: string): DiagramShape[]`
  — quita la forma `id` y, en la misma operación, cualquier conector
  cuyo `fromId` o `toId` sea `id`.

- [ ] **Step 4: Botón "Conectar", estado de modo y creación del conector**

En `createDiagramNodeView`, junto a `dragging`, agregar:
`let connectMode = false;` y `let pendingConnectFrom: string | null = null;`.

Crear `connectButton` (mismo patrón que `addRectButton`/`addLineButton`,
texto `m.diagram.connect`, `type="button"`, con `aria-pressed="false"`
inicial) y añadirlo al `toolbar` entre `addLineButton` y `deleteButton`.

Función `setConnectMode(active: boolean)`: fija `connectMode`, limpia
`pendingConnectFrom` a `null`, y refleja `active` en
`connectButton.setAttribute("aria-pressed", ...)` y
`connectButton.classList.toggle("diagram-tool-button-active", active)`.

`connectButton` dispara `setConnectMode(!connectMode)` y vuelve a
dibujar (`renderShapes()`).

Función `handleConnectClick(id: string | null)`:
- `id` nulo (clic en lienzo vacío): `pendingConnectFrom = null;
  renderShapes();` y retorna (cancela el origen pendiente, el modo sigue
  activo).
- la forma de `id` no existe o es un conector: retorna sin hacer nada.
- sin `pendingConnectFrom` todavía: lo fija a `id` y vuelve a dibujar.
- `id === pendingConnectFrom` (misma forma dos veces): retorna sin hacer
  nada (no crea un conector a sí misma; el modo y el origen pendiente
  quedan como estaban).
- en otro caso: construye el `ConnectorShape` con `fromId:
  pendingConnectFrom, toId: id`, llama `setConnectMode(false)`, hace
  `commit([...shapes, connector])`, `setSelected(connector.id)` y
  `render()`.

En el listener `mousedown` del `svg`: si `connectMode` es verdadero,
llamar `handleConnectClick(id)` y retornar antes de la lógica de
selección/arrastre existente. Fuera del modo de conexión, después de
`setSelected`/`renderFields`/`renderShapes` y de encontrar `shape`,
agregar `if (shape.kind === "connector") return;` antes de iniciar el
arrastre (un conector no tiene posición propia que arrastrar).

En `deleteButton`: si la forma seleccionada es la `pendingConnectFrom`
actual, limpiarla también (`pendingConnectFrom = null`) antes de
`commit(withoutShape(shapes, selected))` (reemplaza el `filter` actual).

En `update()` del `NodeView`: después de reasignar `shapes`, si
`pendingConnectFrom` ya no existe entre las formas actuales, limpiarlo
(mismo criterio que ya aplica a `getSelected()`/`setSelected(null)`
unas líneas más abajo).

- [ ] **Step 5: Render de conectores y resaltado pendiente**

En `renderShapes(preview)`: antes del bucle que dibuja `preview`,
separar `preview` en conectores y el resto; dibujar primero cada
conector (vía `connectorEndpoints`, omitiendo el que devuelva
`undefined`) como un `<line class="diagram-connector">` más su
`<line class="diagram-shape-hitarea">` (mismo patrón que `LineShape`),
ambos con `data-shape-id` del conector y la clase extra
`diagram-shape-selected` si está seleccionado; luego dibujar el resto de
`preview` (rects/líneas) como ya existe, agregando la clase
`diagram-shape-pending` cuando `shape.id === pendingConnectFrom`.

- [ ] **Step 6: Campos al seleccionar un conector**

En `renderFields()`: cambiar el `if (shape.kind === "rect") {...} else
{...}` de dos ramas a tres (`"rect"`, `"line"`, en otro caso
`"connector"`); la rama de conector agrega un `<span
class="diagram-no-selection">` con `m.diagram.connectorSelected` (sin
campos numéricos — un conector no tiene nada propio que editar).
`deleteButton.disabled = false` ya corre antes de esta rama, así que un
conector seleccionado puede borrarse igual que cualquier forma.

- [ ] **Step 7: Cadenas de i18n**

En `app/src/lib/i18n/en.ts` (bloque `diagram`, junto a `delete`):
`connect: "Connect",` y (junto a `noSelection`) `connectorSelected: "Connector between two shapes",`.

En `app/src/lib/i18n/es.ts` (mismo bloque): `connect: "Conectar",` y
`connectorSelected: "Conector entre dos formas",`.

- [ ] **Step 8: Estilos nuevos en `DocumentEditor.svelte`**

Junto al resto de `.diagram-*` (después de `.diagram-shape-hitarea`):

```css
.editor-slot :global(.diagram-tool-button-active) {
  background: var(--document-table-header-bg);
  border-color: var(--document-accent);
  color: var(--document-accent);
}
.editor-slot :global(.diagram-shape-pending) {
  stroke: var(--document-accent);
  stroke-width: 2.5;
  stroke-dasharray: 2 2;
}
.editor-slot :global(.diagram-connector) {
  fill: none;
  stroke: var(--document-accent);
  stroke-width: 1.5;
  cursor: default;
}
```

- [ ] **Step 9: Correr las pruebas nuevas y confirmar que pasan (GREEN)**

Run: `npx playwright test diagram.spec.ts`
Expected: PASS — las 7 pruebas nuevas y las 13 ya existentes, 20/20.

- [ ] **Step 10: Lint y type-check**

Run: `npm run lint && npx svelte-check`
Expected: sin errores.

- [ ] **Step 11: Commit**

```bash
git add app/src/lib/shell/DiagramExtension.ts app/src/lib/i18n/en.ts app/src/lib/i18n/es.ts app/src/lib/shell/DocumentEditor.svelte app/tests/e2e/diagram.spec.ts
git commit -m "feat(m12): conectores entre formas de un diagrama (ADR-0011, cuarta porción)"
```

### Task 2: Accesibilidad y verificación visual real

**Files:**
- Modify: `app/tests/e2e/diagram.spec.ts`

**Interfaces:**
- Consume: todo lo producido por Task 1 (`ConnectorShape`, el botón
  "Conectar", `.diagram-connector`, `.diagram-shape-pending`).

- [ ] **Step 1: Escribir la prueba de axe que falla (RED, por ausencia de la UI que cubre)**

Agregar a `diagram.spec.ts`, junto al test de axe existente:

```typescript
test("sin violaciones de axe con el modo Conectar activo y con un conector seleccionado", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();

  let results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

  await blocks(page).locator("rect.diagram-shape").nth(1).click();
  await blocks(page).locator("line.diagram-shape-hitarea").click();
  results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});
```

- [ ] **Step 2: Correr la prueba y confirmar que falla por el motivo correcto si algo falta**

Run: `npx playwright test diagram.spec.ts -g "axe con el modo Conectar"`
Expected: si Task 1 quedó completa, PASA directamente (esta tarea es de
verificación, no de código nuevo); si falla, es una violación de axe real
que Task 1 dejó sin cubrir (p. ej. `connectButton` sin `aria-pressed`) —
corregirla en `DiagramExtension.ts` antes de seguir.

- [ ] **Step 3: Verificación visual real en la app nativa**

Levantar la app nativa (`npm run tauri dev` o el flujo ya establecido en
`app/scripts/native-diagram-check.mjs`), insertar un diagrama, agregar una
segunda forma, usar "Conectar" para unirlas, arrastrar una de las dos
formas y confirmar visualmente que la línea del conector se recalcula en
vivo siguiéndola. Guardar una captura si el flujo ya lo hace (mismo
criterio que la Primera porción de ADR-0011).

- [ ] **Step 4: Correr toda la suite Playwright**

Run: `npx playwright test`
Expected: sin regresiones sobre el recuento previo (321/323, con las
mismas dos intermitencias pre-existentes de `zoom.spec.ts` documentadas
en ADR-0010/0011) más las pruebas nuevas de esta porción, todas en verde.

- [ ] **Step 5: Commit**

```bash
git add app/tests/e2e/diagram.spec.ts
git commit -m "test(m12): axe sobre el modo Conectar y verificación visual real de conectores"
```
