# Manijas de extremo y snapping a ángulos (M12, quinta porción) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar que el usuario arrastre un extremo de una línea por
separado (sin mover la línea entera), con ese extremo ajustándose a un
ángulo notable (0°/45°/90°...) respecto al extremo fijo cuando no hay
una esquina de otra forma más cerca.

**Architecture:** Dos manijas (`diagram-line-handle`) se dibujan en los
extremos de una línea SELECCIONADA; arrastrar una manija mueve solo ese
extremo (`dragging.endpoint`), arrastrar el cuerpo de la línea sigue
moviendo la línea entera (sin cambios). `snapAnchor` gana un campo
`snappedToShape` en su retorno para que el nuevo código sepa si ya ganó
una esquina real; si no, se evalúa el ángulo contra el extremo fijo de
la misma línea y se fija si cae dentro de la tolerancia, conservando la
distancia real del cursor. Todo en TypeScript, geometría de interacción
pura (ADR-0011 §Quinta porción).

**Tech Stack:** TypeScript (ProseMirror NodeView, `DiagramExtension.ts`),
Playwright para pruebas e2e (simulación de mouse real, sin Tauri).

**Spec:** [docs/adr/0011-vector-diagrams.md](../../adr/0011-vector-diagrams.md)
(sección "Quinta porción: manijas de extremo y snapping a ángulos").

## Global Constraints

- Nada de Rust: toda la geometría de esta porción es aritmética de
  interacción (ángulo entre dos puntos), igual criterio que el resto del
  snapping existente (ADR-0011 §Enmienda).
- El comportamiento de arrastrar el CUERPO de una línea o un rectángulo
  no cambia en absoluto — solo se agrega un camino nuevo (arrastrar una
  manija), nunca se toca `draggedShape` existente.
- `SNAP_RADIUS`/`GRID_SIZE` existentes no cambian de valor ni de
  semántica; la esquina/extremo de otra forma sigue ganando sobre el
  ángulo (ver ADR §Quinta porción, "Prioridad").
- Accesible por diseño: cada manija es un elemento con `data-shape-id` +
  `data-endpoint`, alcanzable por el mismo flujo de mouse ya probado por
  axe en `diagram.spec.ts` (sin texto nuevo que traducir — una manija no
  lleva `aria-label` propio, es parte del lienzo SVG interactivo como el
  resto de las formas).
- Alta densidad / estética profesional (skill `professional-desktop-ui`):
  manijas cuadradas, sin radio de esquina, mismo lenguaje visual que el
  resto del diagrama.

## Review Focus

- **Arrastrar una manija hasta MUY cerca de la esquina de otra forma, en
  un ángulo que también sería notable**: la esquina de la otra forma debe
  ganar siempre (nunca un empate que decida por el ángulo).
- **Arrastrar una manija a un ángulo que NO es notable y sin ninguna otra
  forma cerca**: debe caer al snapping a grilla de siempre, sin ningún
  ajuste de ángulo (el 45° más cercano puede estar lejos, no se fuerza).
- **Arrastrar la manija del extremo fijo opuesto** (es decir, mover
  `(x1,y1)` cuando el ángulo se mide desde `(x2,y2)` como ancla, y
  viceversa): cada manija debe usar el OTRO extremo como ancla, nunca
  siempre el mismo.
- **Deshacer (Ctrl+Z) tras arrastrar una manija**: un solo paso, igual
  que arrastrar una forma entera (mismo `commit` en `onMouseUp`).
- **Arrastrar una manija hasta superponerla exactamente con el extremo
  fijo** (longitud cero): no debe lanzar (división por cero al calcular
  el ángulo) ni corromper el resto del documento.

---

### Task 1: Manijas visibles y arrastre de un extremo (sin ángulo todavía)

**Files:**
- Modify: `app/src/lib/shell/DiagramExtension.ts`
- Modify: `app/src/lib/shell/DocumentEditor.svelte` (CSS)
- Test: `app/tests/e2e/diagram.spec.ts`

**Interfaces:**
- Consumes: `snapAnchor`, `draggedShape`, el estado `dragging` y los
  handlers `onMouseMove`/`onMouseUp`/`mousedown` ya existentes en este
  archivo.
- Produces: `dragging` gana un campo opcional `endpoint?: 1 | 2`;
  `draggedEndpoint(original: LineShape, endpoint: 1 | 2, dx: number, dy:
  number): LineShape` (consumida por la Task 2, que le agrega el
  ángulo).

- [ ] **Step 1: Escribir la prueba que falla — una línea seleccionada muestra dos manijas**

```typescript
test("una línea seleccionada muestra una manija en cada extremo", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  await expect(blocks(page).locator(".diagram-line-handle")).toHaveCount(2);
});
```

- [ ] **Step 2: Correr la prueba y confirmar que falla**

Run: `npx playwright test diagram.spec.ts -g "una manija en cada extremo"`
Expected: FAIL — `.diagram-line-handle` no existe todavía.

- [ ] **Step 3: Dibujar las dos manijas en `renderShapes`, dentro de la rama `shape.kind === "line"`, solo si la línea está seleccionada**

Después de dibujar `hit`/`el` para la línea: si `selected`, por cada
extremo (`{x: shape.x1, y: shape.y1}`, `{x: shape.x2, y: shape.y2}`) un
`<rect>` de 8×8 centrado en el punto (`x - 4`, `y - 4`), clase
`diagram-line-handle`, `data-shape-id={shape.id}`, `data-endpoint="1"` o
`"2"`.

- [ ] **Step 4: CSS de `.diagram-line-handle` en `DocumentEditor.svelte`**

```css
.editor-slot :global(.diagram-line-handle) {
  fill: var(--document-bg, white);
  stroke: var(--document-accent);
  stroke-width: 1.5;
  cursor: move;
}
```

(Usar el token real de fondo del documento que ya exista en este
archivo si `--document-bg` no es el nombre correcto — revisar los
tokens ya usados más arriba en el mismo archivo.)

- [ ] **Step 5: Correr la prueba y confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "una manija en cada extremo"`
Expected: PASS

- [ ] **Step 6: Escribir la prueba que falla — arrastrar una manija mueve solo ese extremo**

```typescript
test("arrastrar la manija de un extremo mueve solo ese extremo, no la línea entera", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  const x2Field = blocks(page).getByLabel("X2");
  const y2Field = blocks(page).getByLabel("Y2");
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 40, { steps: 5 });
  await page.mouse.up();

  // Solo (x1,y1) cambió; (x2,y2) sigue en su lugar original.
  await expect(x2Field).toHaveValue(await x2Field.inputValue());
  const newX1 = Number(await x1Field.inputValue());
  const newY1 = Number(await y1Field.inputValue());
  expect(newX1).not.toBe(40);
  expect(newY1).not.toBe(40);
});
```

(Ajustar los valores iniciales exactos de `x1`/`y1` consultando
`addLineButton`'s valores por defecto en `DiagramExtension.ts` antes de
escribir la aserción final — el objetivo es solo confirmar que (x1,y1)
cambió y (x2,y2) no.)

- [ ] **Step 7: Correr la prueba y confirmar que falla**

Run: `npx playwright test diagram.spec.ts -g "mueve solo ese extremo"`
Expected: FAIL — hoy cualquier arrastre mueve la línea entera.

- [ ] **Step 8: Agregar `endpoint?: 1 | 2` al tipo de `dragging`**

```ts
let dragging:
  | { id: string; start: { x: number; y: number }; original: RectShape | LineShape; endpoint?: 1 | 2 }
  | undefined;
```

- [ ] **Step 9: Implementar `draggedEndpoint`**

```ts
function draggedEndpoint(original: LineShape, endpoint: 1 | 2, dx: number, dy: number): LineShape {
  if (endpoint === 1) {
    const anchor = snapAnchor(original.x1 + dx, original.y1 + dy, original.id);
    return { ...original, x1: anchor.x, y1: anchor.y };
  }
  const anchor = snapAnchor(original.x2 + dx, original.y2 + dy, original.id);
  return { ...original, x2: anchor.x, y2: anchor.y };
}
```

(Nota: en este Task, `snapAnchor` todavía devuelve solo `{x, y}` —
el campo `snappedToShape` y el ángulo llegan en la Task 2. No simplificar
de más: esta función YA es el lugar correcto donde la Task 2 insertará
el ángulo, así que su firma de retorno no cambia entre tasks.)

- [ ] **Step 10: En el handler `mousedown`, detectar un clic en una manija y guardar `endpoint`**

Después de encontrar `shape` y confirmar que no es un conector: buscar
`const endpointTarget = (event.target as Element).closest("[data-endpoint]");`
y, si `shape.kind === "line"` y existe, pasar
`endpoint: Number(endpointTarget.getAttribute("data-endpoint")) as 1 | 2`
al construir `dragging`.

- [ ] **Step 11: En `onMouseMove`/`onMouseUp`, bifurcar por `dragging.endpoint`**

```ts
const moved = dragging.endpoint
  ? draggedEndpoint(dragging.original as LineShape, dragging.endpoint, dx, dy)
  : draggedShape(dragging.original, dx, dy);
```//(mismo patrón en ambos handlers, reemplazando la línea actual
`const moved = draggedShape(dragging.original, dx, dy);` en los dos
sitios donde aparece).

- [ ] **Step 12: Correr la prueba y confirmar que pasa**

Run: `npx playwright test diagram.spec.ts -g "mueve solo ese extremo"`
Expected: PASS

- [ ] **Step 13: Escribir y correr la prueba de deshacer (RED → GREEN)**

```typescript
test("deshacer tras arrastrar una manija es un solo paso", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const originalX1 = await x1Field.inputValue();
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 40, { steps: 5 });
  await page.mouse.up();
  await expect(x1Field).not.toHaveValue(originalX1);

  await page.keyboard.press("Control+z");
  await expect(x1Field).toHaveValue(originalX1);
});
```

Run: `npx playwright test diagram.spec.ts -g "deshacer tras arrastrar una manija"`
Expected: PASS ya sin cambios de código (mismo `commit` en `onMouseUp`
de siempre) — si falla, es un defecto real a corregir (ver
`systematic-debugging`), no un paso de implementación nuevo.

- [ ] **Step 14: Correr `diagram.spec.ts` completo y confirmar que pasa**

Run: `npx playwright test diagram.spec.ts`
Expected: PASS (todas), sin ninguna prueba previa (snapping a
grilla/otras formas, conectores) rota por el nuevo campo `endpoint`.

- [ ] **Step 15: Lint y type-check**

Run: `npm run lint && npm run check`
Expected: sin errores.

- [ ] **Step 16: Commit**

```bash
git add app/src/lib/shell/DiagramExtension.ts app/src/lib/shell/DocumentEditor.svelte app/tests/e2e/diagram.spec.ts
git commit -m "feat(m12): manijas de extremo para arrastrar un lado de una línea por separado"
```

---

### Task 2: Snapping a ángulos notables al arrastrar una manija

**Files:**
- Modify: `app/src/lib/shell/DiagramExtension.ts`
- Test: `app/tests/e2e/diagram.spec.ts`

**Interfaces:**
- Consumes: `draggedEndpoint` y `snapAnchor` de la Task 1.
- Produces: `snapAnchor` con el campo `snappedToShape: boolean` en su
  retorno (consumido solo dentro de este mismo archivo); ninguna otra
  tarea de este plan depende de esto.

- [ ] **Step 1: Escribir la prueba que falla — arrastrar una manija cerca de 45° la fija exacta**

```typescript
test("arrastrar una manija cerca de 45° (sin otra forma alrededor) fija el ángulo exacto", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  const x2 = Number(await blocks(page).getByLabel("X2").inputValue());
  const y2 = Number(await blocks(page).getByLabel("Y2").inputValue());
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  // Mover el extremo 1 a un punto a ~43° de (x2,y2) (cerca de 45°, dentro
  // de la tolerancia de 6°, lejos de cualquier esquina de otra forma):
  // dx=-94, dy=-100 respecto al extremo fijo.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 194, box.y + box.height / 2 - 200, { steps: 5 });
  await page.mouse.up();

  const newX1 = Number(await x1Field.inputValue());
  const newY1 = Number(await y1Field.inputValue());
  const angleDeg = (Math.atan2(newY1 - y2, newX1 - x2) * 180) / Math.PI;
  const nearestNotable = Math.round(angleDeg / 45) * 45;
  expect(Math.abs(angleDeg - nearestNotable)).toBeLessThan(0.01);
});
```

(Ajustar los deltas exactos de `page.mouse.move` tras comprobar en qué
coordenadas reales cae `(x2,y2)` del `addLineButton` por defecto, de
forma que el extremo arrastrado quede claramente lejos de cualquier
esquina del rectángulo que `insertDiagram` ya trae — el objetivo es que
NINGÚN otro snap compita con el de ángulo en esta prueba.)

- [ ] **Step 2: Correr la prueba y confirmar que falla**

Run: `npx playwright test diagram.spec.ts -g "fija el ángulo exacto"`
Expected: FAIL — el ángulo no se ajusta todavía (el resultado sigue el
snapping a grilla de siempre).

- [ ] **Step 3: Escribir la prueba que falla — la esquina de otra forma sigue ganando sobre el ángulo**

```typescript
test("una esquina de otra forma gana sobre el ángulo notable si las dos compiten", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  // El rectángulo por defecto ya trae una esquina conocida (40,40)-(200,140).
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  // Soltar MUY cerca (unos pocos px) de la esquina (200,140) del
  // rectángulo, en una dirección que de otro modo también sería ~45°:
  // la esquina real debe ganar, el resultado final debe ser (200,140)
  // exactos, no un punto "redondeado a 45°" distinto.
  const svgBox = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(svgBox.x + 200 + 3, svgBox.y + 140 + 3, { steps: 5 });
  await page.mouse.up();

  await expect(x1Field).toHaveValue("200");
  await expect(y1Field).toHaveValue("140");
});
```

- [ ] **Step 4: Correr ambas pruebas y confirmar que fallan por la razón esperada**

Run: `npx playwright test diagram.spec.ts -g "ángulo notable"`
Expected: FAIL (la segunda puede ya pasar por casualidad del snapping a
grilla existente — si pasa, dejarla igual como prueba de regresión
permanente, confirmando con un comentario en el propio test que ya
pasaba antes de este Task, no por el código de ángulo).

- [ ] **Step 5: Agregar `snappedToShape` al retorno de `snapAnchor`**

```ts
function snapAnchor(
  x: number,
  y: number,
  excludeId: string,
): { x: number; y: number; snappedToShape: boolean } {
  // ... mismo cuerpo ...
  if (best) return { x: best.x, y: best.y, snappedToShape: true };
  return { x: snap(x), y: snap(y), snappedToShape: false };
}
```

- [ ] **Step 6: Introducir las constantes de ángulo**

```ts
const ANGLE_SNAP_STEP_DEG = 45;
const ANGLE_SNAP_TOLERANCE_DEG = 6;
```

- [ ] **Step 7: Implementar `snappedEndpoint(raw, anchor, excludeId)`**

```ts
function snappedEndpoint(
  raw: { x: number; y: number },
  anchor: { x: number; y: number },
  excludeId: string,
): { x: number; y: number } {
  const shapeSnap = snapAnchor(raw.x, raw.y, excludeId);
  if (shapeSnap.snappedToShape) return { x: shapeSnap.x, y: shapeSnap.y };
  const dx = raw.x - anchor.x;
  const dy = raw.y - anchor.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return { x: shapeSnap.x, y: shapeSnap.y };
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const nearest = Math.round(angleDeg / ANGLE_SNAP_STEP_DEG) * ANGLE_SNAP_STEP_DEG;
  if (Math.abs(angleDeg - nearest) > ANGLE_SNAP_TOLERANCE_DEG) {
    return { x: shapeSnap.x, y: shapeSnap.y };
  }
  const rad = (nearest * Math.PI) / 180;
  return { x: anchor.x + dist * Math.cos(rad), y: anchor.y + dist * Math.sin(rad) };
}
```

- [ ] **Step 8: Usar `snappedEndpoint` en `draggedEndpoint`, con el extremo FIJO correcto como ancla**

```ts
function draggedEndpoint(original: LineShape, endpoint: 1 | 2, dx: number, dy: number): LineShape {
  if (endpoint === 1) {
    const raw = { x: original.x1 + dx, y: original.y1 + dy };
    const anchor = { x: original.x2, y: original.y2 };
    const snapped = snappedEndpoint(raw, anchor, original.id);
    return { ...original, x1: snapped.x, y1: snapped.y };
  }
  const raw = { x: original.x2 + dx, y: original.y2 + dy };
  const anchor = { x: original.x1, y: original.y1 };
  const snapped = snappedEndpoint(raw, anchor, original.id);
  return { ...original, x2: snapped.x, y2: snapped.y };
}
```

- [ ] **Step 9: Actualizar `draggedShape`, único otro caller de `snapAnchor`, para el nuevo tipo de retorno**

`draggedShape` ya desestructura `anchor.x`/`anchor.y` — con TypeScript
estructural esto sigue compilando sin cambios (el campo extra
`snappedToShape` no rompe el acceso a `.x`/`.y`), pero confirmarlo con
`npm run check` en el Step 12 de todas formas.

- [ ] **Step 10: Correr las dos pruebas de este Task y confirmar que pasan**

Run: `npx playwright test diagram.spec.ts -g "ángulo notable"`
Expected: PASS (ambas).

- [ ] **Step 11: Escribir y correr la prueba de longitud cero (RED → GREEN)**

```typescript
test("arrastrar una manija exactamente sobre el extremo fijo no rompe nada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x2 = Number(await blocks(page).getByLabel("X2").inputValue());
  const y2 = Number(await blocks(page).getByLabel("Y2").inputValue());
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  const svgBox = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(svgBox.x + x2, svgBox.y + y2, { steps: 5 });
  await page.mouse.up();

  // No debe haber lanzado (la página sigue respondiendo) ni haber
  // corrompido el documento: la línea sigue existiendo.
  await expect(blocks(page).locator("line.diagram-shape")).toHaveCount(1);
});
```

Run: `npx playwright test diagram.spec.ts -g "exactamente sobre el extremo fijo"`
Expected: PASS ya sin cambios (el guard `dist === 0` del Step 7 ya lo
cubre) — si falla (p. ej. un error de consola detenido por Playwright),
es un defecto real a corregir antes de seguir.

- [ ] **Step 11b: Escribir y correr la prueba de "ángulo lejos de cualquier notable cae a la grilla de siempre" (RED → GREEN)**

```typescript
test("un ángulo lejos de cualquier notable (y sin otra forma cerca) cae a la grilla, sin ajuste de ángulo", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x1Field = blocks(page).getByLabel("X1");
  const y1Field = blocks(page).getByLabel("Y1");
  const x2 = Number(await blocks(page).getByLabel("X2").inputValue());
  const y2 = Number(await blocks(page).getByLabel("Y2").inputValue());
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="1"]');
  const box = (await handle.boundingBox())!;
  const svgBox = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  // Un punto deliberadamente a ~20° de (x2,y2) (lejos de 0°/45°, y lejos
  // de cualquier esquina del rectángulo por defecto): dx=140, dy=50.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(svgBox.x + x2 + 140, svgBox.y + y2 + 50, { steps: 5 });
  await page.mouse.up();

  const newX1 = Number(await x1Field.inputValue());
  const newY1 = Number(await y1Field.inputValue());
  const angleDeg = (Math.atan2(newY1 - y2, newX1 - x2) * 180) / Math.PI;
  const nearestNotable = Math.round(angleDeg / 45) * 45;
  // Sigue el snapping a grilla (múltiplo de GRID_SIZE=20), no un ángulo
  // exacto: la distancia al notable más cercano debe seguir siendo
  // mayor que la tolerancia (6°), prueba de que NO se forzó.
  expect(Math.abs(angleDeg - nearestNotable)).toBeGreaterThan(6);
  expect(newX1 % 20).toBe(0);
  expect(newY1 % 20).toBe(0);
});
```

Run: `npx playwright test diagram.spec.ts -g "cae a la grilla, sin ajuste de ángulo"`
Expected: PASS ya sin cambios de código (el guard de tolerancia del Step
7 ya lo cubre) — si falla, revisar que el punto elegido realmente no
caiga cerca de ninguna esquina del rectángulo por defecto ni de ningún
múltiplo de 45°.

- [ ] **Step 11c: Escribir y correr la prueba de "cada manija usa el extremo OPUESTO como ancla" (RED → GREEN)**

```typescript
test("arrastrar la manija del extremo 2 mide el ángulo contra el extremo 1, no al revés", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const x2Field = blocks(page).getByLabel("X2");
  const y2Field = blocks(page).getByLabel("Y2");
  const x1 = Number(await blocks(page).getByLabel("X1").inputValue());
  const y1 = Number(await blocks(page).getByLabel("Y1").inputValue());
  await page.waitForTimeout(600);

  const handle = blocks(page).locator('.diagram-line-handle[data-endpoint="2"]');
  const box = (await handle.boundingBox())!;
  const svgBox = (await blocks(page).locator(".diagram-canvas").boundingBox())!;
  // Un punto a ~43° de (x1,y1) (el extremo 1 es el ancla aquí), lejos de
  // cualquier esquina: dx=200, dy=210 respecto a (x1,y1).
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(svgBox.x + x1 + 200, svgBox.y + y1 + 210, { steps: 5 });
  await page.mouse.up();

  const newX2 = Number(await x2Field.inputValue());
  const newY2 = Number(await y2Field.inputValue());
  const angleDeg = (Math.atan2(newY2 - y1, newX2 - x1) * 180) / Math.PI;
  const nearestNotable = Math.round(angleDeg / 45) * 45;
  expect(Math.abs(angleDeg - nearestNotable)).toBeLessThan(0.01);
});
```

Run: `npx playwright test diagram.spec.ts -g "mide el ángulo contra el extremo 1"`
Expected: FAIL si `draggedEndpoint` usara el ancla equivocada (p. ej.
copiar-pegar el caso `endpoint === 1` sin invertir cuál extremo es fijo);
PASS con la implementación del Step 8 tal como está escrita (ya usa el
extremo opuesto correcto en cada rama) — de cualquier forma, correrla y
confirmar que pasa antes de seguir, no asumir.

- [ ] **Step 12: Correr `diagram.spec.ts` completo, lint y type-check**

Run: `npx playwright test diagram.spec.ts && npm run lint && npm run check`
Expected: todas las pruebas pasan, 0 errores de lint/tipos.

- [ ] **Step 13: Commit**

```bash
git add app/src/lib/shell/DiagramExtension.ts app/tests/e2e/diagram.spec.ts
git commit -m "feat(m12): snapping a ángulos notables al arrastrar una manija"
```

---

### Task 3: Axe y verificación visual real en la app nativa

**Files:**
- Modify: `app/tests/e2e/diagram.spec.ts`
- Create: `app/scripts/native-diagram-angle-snap-check.mjs`

**Interfaces:**
- Consumes: el mismo patrón CDP que
  `app/scripts/native-diagram-connect-check.mjs` (o el script nativo de
  diagramas más reciente que exista — revisar `app/scripts/` antes de
  escribir este, y seguir exactamente su mismo patrón de conexión/cierre).

- [ ] **Step 1: Escribir y correr la prueba de axe con una manija visible y arrastrada (RED → GREEN)**

```typescript
test("sin violaciones de axe con las manijas de una línea visibles", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertDiagram(page);
  await blocks(page).getByRole("button", { name: "Agregar línea" }).click();
  const results = await new AxeBuilder({ page })
    .include(".diagram-block")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});
```

Run: `npx playwright test diagram.spec.ts -g "manijas de una línea visibles"`
Expected: PASS (las manijas son elementos SVG sin texto ni rol nuevo que
declarar; si axe encuentra algo, corregirlo antes de seguir).

- [ ] **Step 2: Escribir el script nativo siguiendo el patrón ya existente para diagramas**

Inserta un diagrama, agrega una línea, arrastra una manija a un ángulo
cercano a 45° (lejos de cualquier esquina), confirma visualmente
(captura en `docs/screenshots/diagram-angle-snap-native.png`) que el
ángulo quedó exacto; luego arrastra otra manija muy cerca de la esquina
del rectángulo y confirma que esa esquina ganó sobre el ángulo.

- [ ] **Step 3: Ejecutar el script contra la app nativa**

Run: `npm run build && npx tauri build --no-bundle` (desde `app/`, en
ese orden) seguido de `node scripts/native-diagram-angle-snap-check.mjs`
Expected: el script reporta éxito y la captura muestra lo descrito — si
el entorno nativo no está disponible, ledgerar un `Ruling` explícito en
vez de forzar un workaround fuera de alcance.

- [ ] **Step 4: Commit**

```bash
git add app/tests/e2e/diagram.spec.ts app/scripts/native-diagram-angle-snap-check.mjs docs/screenshots/diagram-angle-snap-native.png
git commit -m "test(m12): axe y verificación visual nativa del snapping a ángulos"
```
