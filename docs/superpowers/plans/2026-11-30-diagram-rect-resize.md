# M12 sexta porción: redimensionar un rectángulo con manijas — Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans para implementar este plan tarea por tarea (ejecución inline, misma sesión — sin subagentes, consistente con el resto de porciones de M12/M11 ya hechas así).

**Goal:** Un rectángulo seleccionado en un diagrama (M12) gana 8 manijas
arrastrables (4 esquinas + 4 puntos medios de borde) para redimensionarlo,
igual patrón visual/de interacción que las manijas de extremo de una
línea ya existentes (quinta porción).

**Architecture:** Extiende `DiagramExtension.ts` (100% TypeScript/SVG,
sin `engineering-core` — ADR-0011 §Decisión/§Enmienda siguen aplicando:
esto es geometría de interacción, no álgebra de negocio). Reusa la
infraestructura de arrastre (`dragging`, `onMouseMove`/`onMouseUp`,
`commit`) agregándole un campo opcional `resizeHandle`. El renderizado de
manijas sigue el patrón ya existente de `selectedLineForHandles`: un pase
final después de dibujar todas las formas.

**Tech Stack:** TypeScript, SVG, Playwright (sin IPC de Tauri — mismas
pruebas 100% cliente que el resto de `diagram.spec.ts`).

**Spec:** `docs/adr/0011-vector-diagrams.md` §Sexta porción (decisión de
diseño ya tomada ahí: 8 manijas, flip por min/max de esquinas, tamaño
mínimo, snapping de esquina vía `snapAnchor` existente / snapping de
borde solo a grilla).

## Global Constraints

- Tamaño mínimo de rectángulo: `MIN_RECT_SIZE = 1` (nunca 0 ni negativo).
- Snapping de esquina: `snapAnchor` existente (grilla + esquina/extremo de
  otra forma, `SNAP_RADIUS = 12`). Snapping de borde (punto medio): solo
  `snap()` (grilla) en la única coordenada que se mueve.
- Sin snapping a ángulo para rectángulos (eso es solo de líneas).
- Un arrastre = una sola transacción al soltar (`commit`), igual que el
  resto del arrastre en este archivo — nunca una transacción por
  `mousemove`.
- Las manijas de rectángulo NUNCA aparecen junto con las de línea (cada
  tipo de forma seleccionada muestra solo las suyas) y viceversa.
- Sin cambio de esquema de archivo (las formas siguen siendo el mismo
  JSON en el atributo `shapes`, nada nuevo que serializar).

## Review Focus

- **Arrastrar una esquina más allá de la diagonalmente opuesta** debe
  "voltear" el rectángulo (min/max de las dos esquinas), nunca dejar
  ancho/alto negativo ni un tamaño invisible.
- **Arrastrar un punto medio de borde hasta casi tocar el borde opuesto**
  nunca debe colapsar esa dimensión a 0 (guard `MIN_RECT_SIZE`, mismo
  espíritu que el guard de línea de longitud cero de la quinta porción).
- **Un rectángulo con un conector enganchado** (ADR-0011 cuarta porción):
  redimensionarlo debe mover el extremo del conector con él (el conector
  recalcula sus puntos en cada render desde la geometría actual — nunca
  guarda coordenadas propias), sin acción extra.
- **Redimensionar cerca de la esquina de OTRA forma** debe enganchar ahí
  (gana sobre la grilla), igual que mover o arrastrar un extremo de línea
  ya hace.
- **Deshacer tras redimensionar** es un solo paso, separado de la
  inserción (mismo `newGroupDelay` que ya usan las demás pruebas de
  arrastre de este archivo).

---

### Task 1: Mecánica de redimensionado — 4 manijas de esquina

**Files:**
- Modify: `app/src/lib/shell/DiagramExtension.ts`
- Modify: `app/src/lib/shell/DocumentEditor.svelte` (CSS de las manijas)
- Test: `app/tests/e2e/diagram.spec.ts`

**Interfaces:**
- Produce: `type ResizeHandle = "nw" | "ne" | "sw" | "se" | "n" | "s" | "e" | "w"`
  (se define completo en esta tarea aunque la Tarea 2 sea la que use los
  cuatro valores de borde) y `resizedShape(original: RectShape, handle: ResizeHandle, dx: number, dy: number): RectShape`,
  exportados desde `DiagramExtension.ts` solo si una prueba los necesita
  importar directo — si todas las pruebas pasan por la UI (arrastre real
  con el mouse), no hace falta exportarlos; no los exportes si no se usan
  fuera del archivo.
- Consume: `snapAnchor`, `snap`, `shapes`, `dragging`, `commit`,
  `renderShapes`, `renderFields`, `clientToSvg` — todo ya existe en el
  archivo, sin cambiar sus firmas.

- [ ] **Step 1: Escribir la prueba que falla — una esquina muestra una manija**

```ts
test("un rectángulo seleccionado muestra una manija en cada esquina y en cada punto medio de borde", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  await expect(blocks(page).locator(".diagram-rect-handle")).toHaveCount(8);
  for (const dir of ["nw", "ne", "sw", "se", "n", "s", "e", "w"]) {
    await expect(blocks(page).locator(`.diagram-rect-handle[data-resize-handle="${dir}"]`)).toHaveCount(1);
  }
});
```

- [ ] **Step 2: Correr la prueba, confirmar que falla**

Run: `npx playwright test diagram.spec.ts -g "muestra una manija en cada esquina"`
Expected: FAIL — `locator resolved to 0 elements` (no existe `.diagram-rect-handle` todavía).

- [ ] **Step 3: Agregar `ResizeHandle`, `MIN_RECT_SIZE` y `resizedShape`**

En `DiagramExtension.ts`, junto a los demás tipos/constantes del módulo:

```ts
type ResizeHandle = "nw" | "ne" | "sw" | "se" | "n" | "s" | "e" | "w";
const MIN_RECT_SIZE = 1;
```

`resizedShape(original: RectShape, handle: ResizeHandle, dx: number, dy: number): RectShape`
— para esta tarea, implementa solo los cuatro casos de esquina
(`"nw" | "ne" | "sw" | "se"`); los cuatro de borde quedan para la Tarea 2
(puedes lanzar o devolver `original` sin cambios para esos cuatro por
ahora, la Tarea 2 los completa antes de que ninguna prueba dependa de
ellos). Cada caso de esquina: calcula la esquina fija (la diagonalmente
opuesta a `handle`), el punto crudo arrastrado (`original.<esquina> + dx/dy`
según cuál esquina es `handle`), pásalo por `snapAnchor(raw.x, raw.y, original.id)`,
y arma el rectángulo final con `x = Math.min(fixed.x, anchored.x)`,
`width = Math.max(MIN_RECT_SIZE, Math.abs(anchored.x - fixed.x))` (igual
para `y`/`height`).

**Step 4: Renderizar las 8 manijas (pase final) y conectar el arrastre**

En el mismo pase final donde hoy se dibujan las manijas de línea
(`if (selectedLineForHandles) { ... }`), agrega una rama paralela
`if (selectedRectForHandles)` que dibuje las 8 — mismo `<rect>` de 8×8
centrado en el punto, clase `diagram-rect-handle`, atributos
`data-shape-id` y `data-resize-handle`. Calcula las 8 posiciones desde
`shape.x/y/width/height` (las 4 esquinas y los 4 puntos medios de cada
lado). Declara `let selectedRectForHandles: RectShape | undefined;`
junto a `selectedLineForHandles` y asígnalo en la misma rama `if (selected)`
donde hoy solo se asigna el de línea (un rectángulo seleccionado asigna
el suyo; una línea seleccionada sigue asignando el suyo — nunca los dos a
la vez, porque `shapes` tiene como máximo una forma seleccionada).

En `mousedown` (donde hoy se resuelve `data-endpoint`), agrega la
resolución paralela de `data-resize-handle` con `closest(...)`, y pásalo
como un nuevo campo `resizeHandle` en el objeto `dragging` (junto a
`endpoint`, que sigue existiendo para líneas). En `draggedResult`,
agrega el caso `resizeHandle` ANTES que el de `endpoint` (son mutuamente
excluyentes, pero el orden no importa): `return resizeHandle ? resizedShape(original as RectShape, resizeHandle, dx, dy) : ...`.

- [ ] **Step 5: Correr la prueba, confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "muestra una manija en cada esquina"`
Expected: PASS.

- [ ] **Step 6: CSS de `.diagram-rect-handle`**

En `DocumentEditor.svelte`, junto a `.diagram-line-handle`, agrega
`.diagram-rect-handle` con el mismo `fill`/`stroke`/`stroke-width`, y un
`cursor` por dirección (`nwse-resize` para nw/se, `nesw-resize` para
ne/sw, `ns-resize` para n/s, `ew-resize` para e/w) — usa un selector de
atributo (`[data-resize-handle="nw"]`, etc.) encadenado a la clase, no 8
clases nuevas.

- [ ] **Step 7: Prueba — arrastrar una esquina redimensiona**

```ts
test("arrastrar la manija de una esquina cambia ancho y alto, no la posición de la esquina opuesta", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  const widthField = blocks(page).getByLabel("Ancho");
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-rect-handle[data-resize-handle="se"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 50, box.y + 30, { steps: 5 });
  await page.mouse.up();

  const newWidth = Number(await widthField.inputValue());
  const newHeight = Number(await heightField.inputValue());
  expect(newWidth).toBeGreaterThan(160);
  expect(newHeight).toBeGreaterThan(100);
});
```

- [ ] **Step 8: Correr, confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "cambia ancho y alto"`
Expected: PASS.

- [ ] **Step 9: Prueba — voltear arrastrando una esquina más allá de la opuesta**

```ts
test("arrastrar una esquina más allá de la opuesta voltea el rectángulo sin tamaño negativo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page); // rect por defecto: x=40,y=40,width=160,height=100
  await blocks(page).locator("rect.diagram-shape").first().click();
  const widthField = blocks(page).getByLabel("Ancho");
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  // Arrastrar la esquina superior-izquierda (nw, en 40,40) muy a la
  // derecha y abajo de la esquina opuesta (se, en 200,140).
  const handle = blocks(page).locator('.diagram-rect-handle[data-resize-handle="nw"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 200, { steps: 5 });
  await page.mouse.up();

  expect(Number(await widthField.inputValue())).toBeGreaterThan(0);
  expect(Number(await heightField.inputValue())).toBeGreaterThan(0);
});
```

- [ ] **Step 10: Correr, confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "voltea el rectángulo"`
Expected: PASS.

- [ ] **Step 11: Suite completa de diagram.spec.ts + lint + check**

Run: `npx playwright test diagram.spec.ts && npm run lint && npm run check`
Expected: todas pasan, 0 errores/avisos.

- [ ] **Step 12: Commit**

```bash
git add app/src/lib/shell/DiagramExtension.ts app/src/lib/shell/DocumentEditor.svelte app/tests/e2e/diagram.spec.ts
git commit -m "feat(M12): manijas de esquina para redimensionar un rectángulo"
```

---

### Task 2: Manijas de punto medio de borde + snapping de esquina + verificación

**Files:**
- Modify: `app/src/lib/shell/DiagramExtension.ts`
- Test: `app/tests/e2e/diagram.spec.ts`
- Script nativo: `app/scripts/native-diagram-rect-resize-check.mjs` (nuevo,
  mismo patrón que `native-diagram-angle-snap-check.mjs`)

**Interfaces:**
- Consume: `ResizeHandle`, `MIN_RECT_SIZE`, `resizedShape` de la Tarea 1
  (completa ahí los 4 casos de esquina; esta tarea completa los 4 de
  borde en la MISMA función, mismo `switch`/`if` ya empezado).
- Produce: nada que otra tarea consuma (es la última de este plan).

- [ ] **Step 1: Prueba que falla — arrastrar un borde cambia solo una dimensión**

```ts
test("arrastrar la manija de un borde cambia solo esa dimensión, nunca la otra", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  const xField = blocks(page).getByLabel("X");
  const widthField = blocks(page).getByLabel("Ancho");
  const heightField = blocks(page).getByLabel("Alto");
  const originalX = await xField.inputValue();
  const originalWidth = await widthField.inputValue();
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-rect-handle[data-resize-handle="s"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x, box.y + 40, { steps: 5 });
  await page.mouse.up();

  await expect(xField).toHaveValue(originalX);
  await expect(widthField).toHaveValue(originalWidth);
  expect(Number(await heightField.inputValue())).toBeGreaterThan(100);
});
```

- [ ] **Step 2: Correr, confirmar que falla**

Run: `npx playwright test diagram.spec.ts -g "cambia solo esa dimensión"`
Expected: FAIL (el borde "s" todavía no mueve nada — Tarea 1 no implementó
los casos de borde).

- [ ] **Step 3: Completar los 4 casos de borde en `resizedShape`**

Para `"n"`/`"s"` (mueven `y`/`height`, `x`/`width` intactos) y `"e"`/`"w"`
(mueven `x`/`width`, `y`/`height` intactos): el punto crudo es solo UNA
coordenada (`original.y + dy` para n/s, `original.x + dx` para e/w),
pasada por `snap()` (grilla, NO `snapAnchor` — es 1D, no un punto 2D
contra otras formas, ver ADR-0011 §Sexta porción). El lado fijo es la
coordenada opuesta de la MISMA forma (`original.y + original.height` para
`"n"`, `original.y` para `"s"`, etc.); nuevo valor = `Math.min(fijo, snapeado)`
para el origen y `Math.max(MIN_RECT_SIZE, Math.abs(snapeado - fijo))` para
el ancho/alto, mismo criterio de flip que las esquinas.

- [ ] **Step 4: Correr, confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "cambia solo esa dimensión"`
Expected: PASS.

- [ ] **Step 5: Prueba — redimensionar nunca colapsa a tamaño cero (Review Focus)**

```ts
test("arrastrar un borde casi hasta el opuesto nunca colapsa esa dimensión a cero", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page); // height=100
  await blocks(page).locator("rect.diagram-shape").first().click();
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-rect-handle[data-resize-handle="n"]'); // borde superior, y=40
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // Mover MUY por debajo del borde inferior (y=140): intenta invertir.
  await page.mouse.move(box.x, box.y + 300, { steps: 5 });
  await page.mouse.up();

  expect(Number(await heightField.inputValue())).toBeGreaterThan(0);
});
```

- [ ] **Step 6: Correr, confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "nunca colapsa esa dimensión a cero"`
Expected: PASS.

- [ ] **Step 7: Prueba — redimensionar una esquina engancha a otra forma (Review Focus)**

```ts
test("redimensionar una esquina engancha a la esquina de otra forma dentro del radio", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page); // rect 1: x=40,y=40,w=160,h=100 -> esquina se en (200,140)
  await blocks(page).getByRole("button", { name: "Agregar rectángulo" }).click();
  // rect 2 por defecto cae en (60,60)+offset; lo movemos con sus campos
  // exactos a una esquina nw cercana a (205,145) — dentro de SNAP_RADIUS
  // de la esquina se del rect 1 (200,140), pero fuera de la grilla.
  await blocks(page).getByLabel("X").fill("205");
  await blocks(page).getByLabel("Y").fill("145");
  await blocks(page).locator("rect.diagram-shape").first().click();
  const widthField = blocks(page).getByLabel("Ancho");
  const heightField = blocks(page).getByLabel("Alto");
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-rect-handle[data-resize-handle="se"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 3, box.y + 3, { steps: 3 }); // cerca de (203,143)
  await page.mouse.up();

  // Enganchado a (205,145): width=165, height=105 — no a la grilla (200,140 -> width=160,height=100).
  expect(Number(await widthField.inputValue())).toBe(165);
  expect(Number(await heightField.inputValue())).toBe(105);
});
```

- [ ] **Step 8: Correr, confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "engancha a la esquina de otra forma"`
Expected: PASS. Si la geometría exacta de arriba no engancha tal cual
(depende de dónde cae el segundo rectángulo en pantalla), ajusta las
coordenadas del test manteniendo la misma intención: una esquina
redimensionada debe caer EXACTAMENTE en la esquina de la otra forma, no
en el múltiplo de grilla más cercano.

- [ ] **Step 9: Prueba — redimensionar un rectángulo mueve el conector enganchado (Review Focus)**

```ts
test("redimensionar un rectángulo con un conector enganchado mueve el conector con él", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  await blocks(page).getByRole("button", { name: "Conectar" }).click();
  await blocks(page).locator("rect.diagram-shape").first().click();
  await blocks(page).locator("line.diagram-shape").first().click();
  await expect(blocks(page).locator(".diagram-connector")).toHaveCount(1);
  const before = await blocks(page).locator(".diagram-connector").first().getAttribute("d");

  await blocks(page).locator("rect.diagram-shape").first().click();
  await page.waitForTimeout(600);
  const handle = blocks(page).locator('.diagram-rect-handle[data-resize-handle="se"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 60, { steps: 5 });
  await page.mouse.up();

  const after = await blocks(page).locator(".diagram-connector").first().getAttribute("d");
  expect(after).not.toBe(before);
});
```

Si el conector no se renderiza con un elemento `<path d="...">` (revisa
cómo `connectorEndpoints`/el render de `ConnectorShape` realmente pintan
el conector en el código ya existente — puede ser una `<line>` con
`x1/y1/x2/y2` en vez de un `<path>`), ajusta el selector/atributo leído
para que la prueba de verdad compare la geometría renderizada del
conector antes y después, con la misma intención.

- [ ] **Step 10: Correr, confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "mueve el conector con él"`
Expected: PASS.

- [ ] **Step 11: Prueba — deshacer tras redimensionar es un solo paso**

```ts
test("deshacer tras redimensionar un rectángulo es un solo paso", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  const widthField = blocks(page).getByLabel("Ancho");
  const originalWidth = await widthField.inputValue();
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-rect-handle[data-resize-handle="e"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y, { steps: 5 });
  await page.mouse.up();
  await expect(widthField).not.toHaveValue(originalWidth);

  await page.keyboard.press("Control+z");
  await expect(widthField).toHaveValue(originalWidth);
});
```

- [ ] **Step 12: Correr, confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "redimensionar un rectángulo es un solo paso"`
Expected: PASS.

- [ ] **Step 13: Prueba — manijas de rectángulo y de línea nunca coexisten**

```ts
test("seleccionar una línea no muestra manijas de rectángulo, y viceversa", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  await expect(blocks(page).locator(".diagram-line-handle")).toHaveCount(2);
  await expect(blocks(page).locator(".diagram-rect-handle")).toHaveCount(0);

  await blocks(page).locator("rect.diagram-shape").first().click();
  await expect(blocks(page).locator(".diagram-rect-handle")).toHaveCount(8);
  await expect(blocks(page).locator(".diagram-line-handle")).toHaveCount(0);
});
```

- [ ] **Step 14: Correr, confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "no muestra manijas de rectángulo"`
Expected: PASS.

- [ ] **Step 15: axe con manijas de rectángulo visibles**

```ts
test("sin violaciones de axe con las manijas de un rectángulo visibles", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).locator("rect.diagram-shape").first().click();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});
```

- [ ] **Step 16: Correr, confirmar que pasa; luego suite completa de diagram.spec.ts**

Run: `npx playwright test diagram.spec.ts -g "manijas de un rectángulo visibles"`
Expected: PASS.

Run: `npx playwright test diagram.spec.ts`
Expected: todas pasan (suma de Tarea 1 + Tarea 2).

- [ ] **Step 17: Script de verificación visual nativa**

Crea `app/scripts/native-diagram-rect-resize-check.mjs` copiando el
patrón exacto de `native-diagram-angle-snap-check.mjs` (mata cualquier
`app.exe` previo antes Y después, conecta por CDP, fuerza español si hace
falta): inserta un diagrama, arrastra la manija "se" del rectángulo por
defecto, lee sus campos Ancho/Alto resultantes, arrastra la manija "nw"
más allá de la esquina opuesta y confirma que Ancho/Alto siguen positivos,
toma una captura en `docs/screenshots/diagram-rect-resize-native.png`.

Run: `node scripts/native-diagram-rect-resize-check.mjs "docs/screenshots"`
(desde `app/`, tras `npm run build && npx tauri build --no-bundle`)
Expected: JSON con ancho/alto > 0 en ambos casos; captura guardada.

- [ ] **Step 18: lint + check + suite completa del proyecto**

Run: `npm run lint && npm run check && npx playwright test`
Expected: 0 errores/avisos; todas las pruebas del proyecto pasan (no solo
`diagram.spec.ts` — esta porción no debería tocar nada fuera de
`DiagramExtension.ts`/`DocumentEditor.svelte`, pero confírmalo).

- [ ] **Step 19: Commit**

```bash
git add app/src/lib/shell/DiagramExtension.ts app/tests/e2e/diagram.spec.ts app/scripts/native-diagram-rect-resize-check.mjs docs/screenshots/diagram-rect-resize-native.png
git commit -m "feat(M12): manijas de borde para redimensionar un rectángulo, verificación nativa"
```
