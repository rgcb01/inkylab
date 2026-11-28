# Personalización de gráficos (M11, cuarta porción) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar que una gráfica (función o dataset) tenga título, etiqueta
de eje X, etiqueta de eje Y y color de curva/puntos personalizados, sin
cambiar el aspecto de ninguna gráfica ya existente que no use nada de
esto.

**Architecture:** Cuatro atributos nuevos aditivos en el nodo `Plot`
(`title`, `xLabel`, `yLabel`, `color`), tres inputs de texto + un
`<input type="color">` nativo en una fila nueva de `plot-header`
compartida entre `kind: "function"` y `kind: "dataset"`. El `viewBox` del
SVG crece dinámicamente (franja arriba/abajo/izquierda) solo cuando el
atributo correspondiente no está vacío; `toViewBox`/`drawFrame` reciben
el área real de trazado en vez de asumir `VIEW_W`/`VIEW_H` fijos. `color`
no vacío se aplica como `style` inline en la curva/los puntos, nunca en
`drawFrame` (ejes/borde/ticks siempre neutros).

**Tech Stack:** TypeScript/Svelte, Tiptap/ProseMirror NodeView (igual
patrón que el resto de `PlotExtension.ts`), Playwright + axe-core para
pruebas e2e/accesibilidad. Sin cambios en Rust (presentación pura).

**Spec:** [docs/adr/0010-function-plots.md](../../adr/0010-function-plots.md)
(sección "Cuarta porción: personalización").

## Global Constraints

- Ningún archivo `.engnb` guardado antes de esta porción cambia de
  aspecto al abrirse — los cuatro atributos nuevos son aditivos con
  default `""` (CLAUDE.md: formato de archivo versionado, sin romper lo
  existente).
- Nada de librería de gráficos ni selector de color propio — `<input
  type="color">` nativo, mismo criterio que ADR-0010 (sin funcionalidad
  decorativa, CLAUDE.md).
- Bilingüe: toda etiqueta/placeholder nueva tiene clave en `en.ts` y
  `es.ts`.
- Accesible por diseño: los inputs nuevos llevan `aria-label`; el SVG
  sigue siendo `role="img"` con un `aria-label` que no cambia; axe sin
  violaciones con título/etiquetas/color activos (skill `accessibility`).
- Alta densidad, sin espacio decorativo de más (skill
  `professional-desktop-ui`): los inputs nuevos siguen el mismo patrón
  visual (mono, bordes transparentes hasta hover/focus) que
  `plot-expression`/`plot-range-input`, no un estilo nuevo.

## Review Focus

- **Título/etiqueta vacía tras tener una no vacía** (borrar el texto):
  la franja de espacio correspondiente debe desaparecer del `viewBox`,
  no quedar en blanco — si no, una gráfica "sin personalizar de nuevo"
  se ve distinta a una que nunca se personalizó.
- **`color` con un valor pero el dataset/función da error** (el
  `errorBanner` se muestra, `svg.replaceChildren()` ya limpia todo): el
  color no debe filtrarse a ningún elemento del banner de error.
- **Cambiar `kind` de "function" a "dataset" con título/etiquetas ya
  puestas**: deben sobrevivir (la personalización no depende del tipo,
  por diseño) y seguir aplicándose al nuevo modo de dibujo.
- **Deshacer (Ctrl+Z) tras cambiar el color o el título**: debe revertir
  exactamente ese atributo en un solo paso, igual que cualquier otro
  commit de `PlotExtension` (mismo patrón que `exprInput`).
- **`color` con un valor pero vacío tras recorte** (`color: "   "` con
  solo espacios, o un valor no hex de un navegador que no valide):
  tratar cualquier string no vacío como "usar este valor" sin validar
  formato — el navegador ya fuerza un hex válido en `<input
  type="color">`, así que no hace falta un fallback propio.

---

### Task 1: Atributos, controles de cabecera y aplicación del color

**Files:**
- Modify: `app/src/lib/shell/PlotExtension.ts`
- Modify: `app/src/lib/shell/DocumentEditor.svelte` (CSS)
- Modify: `app/src/lib/i18n/en.ts`, `app/src/lib/i18n/es.ts`
- Test: `app/tests/e2e/plot.spec.ts`

**Interfaces:**
- Consumes: `node.attrs` existente de `Plot` (`kind`, `expression`,
  `points`, `connect`, …), `renderCurve`/`renderPoints`/`drawFrame`/
  `toViewBox` ya definidos en este mismo archivo.
- Produces: atributos `title`, `xLabel`, `yLabel`, `color` en `Plot`
  (consumidos por la Task 2 para el layout dinámico del `viewBox`).

- [ ] **Step 1: Escribir la prueba que falla — el color personalizado se aplica a la curva**

```typescript
test("un color personalizado se pinta en la curva, vacío usa el color por defecto", async ({ page }) => {
  await insertDefaultPlot(page);
  await stubPlotEvaluation(page, [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  const colorInput = blocks(page).locator(".plot-color");
  await colorInput.fill("#ff0000");
  await expect(blocks(page).locator("polyline.plot-curve")).toHaveAttribute("style", /stroke:\s*#ff0000/);
});
```

(Usar los helpers ya existentes del archivo — `insertDefaultPlot`/
`stubPlotEvaluation`/`blocks` — con la misma firma que el resto de
`plot.spec.ts`; si sus nombres reales difieren, usar los que el archivo
ya define.)

- [ ] **Step 2: Correr la prueba y confirmar que falla**

Run: `npx playwright test plot.spec.ts -g "color personalizado"`
Expected: FAIL — `.plot-color` no existe todavía.

- [ ] **Step 3: Agregar los cuatro atributos a `addAttributes()` de `Plot`**

Mismo patrón que `connect` (string, no boolean): `title`, `xLabel`,
`yLabel`, `color`, los cuatro `{ default: "", parseHTML: (el) =>
el.getAttribute("data-<kebab>") ?? "", renderHTML: (attrs) => attrs.<x>
? { "data-<kebab>": attrs.<x> } : {} }` (omitir el atributo del HTML
cuando está vacío, igual que `connect` omite `data-connect` en false).

- [ ] **Step 4: Agregar la fila `plot-personalization-fields` a la cabecera**

Tres `<input type="text">` (título, etiqueta X, etiqueta Y) con
`aria-label` desde `m.plot.title`/`m.plot.xLabel`/`m.plot.yLabel`, clase
`plot-title`/`plot-x-label`/`plot-y-label`, y un `<input type="color">`
clase `plot-color` con `aria-label` desde `m.plot.color`, valor inicial
`node.attrs.color || "#1f6feb"` (o el hex que resuelva
`--document-accent` en este tema — usar un literal fijo razonable, el
input de color siempre necesita un valor hex válido aunque el atributo
esté vacío). Igual que `exprInput`, cada uno dispara `commit({ <attr>:
input.value })` en su evento `input`/`change`. Agregar la fila después de
`functionFields`/`datasetFields` en `header.append(...)`. Actualizar el
hook `update()` del NodeView para sincronizar los cuatro inputs desde
`node.attrs` (mismo patrón que ya hace con `exprInput`/`pointsInput`).

- [ ] **Step 5: Aplicar `color` a la curva/los puntos**

En `renderCurve`, tras crear la `<polyline>`: `if (node.attrs.color)
poly.setAttribute("style", \`stroke: ${node.attrs.color}\`);`. En
`renderPoints`, lo mismo en la `<polyline>` de unión (`style: stroke`)
y en cada `<circle>` (`style: fill`). Vacío ⇒ no se toca `style`, la
clase CSS sigue aplicando el color por defecto.

- [ ] **Step 6: Añadir las claves de i18n**

En `en.ts`/`es.ts`, bloque `plot`: `title`, `titlePlaceholder`, `xLabel`,
`yLabel`, `color` (etiquetas cortas, p. ej. en inglés "Title"/"Chart
title"/"X axis label"/"Y axis label"/"Curve color"; en español
"Título"/"Título de la gráfica"/"Etiqueta del eje X"/"Etiqueta del eje
Y"/"Color de la curva").

- [ ] **Step 7: CSS de la fila nueva en `DocumentEditor.svelte`**

`.plot-personalization-fields` con el mismo `display: flex; flex-wrap:
wrap; gap: var(--space-2);` que `.plot-function-fields`; `.plot-title`
con el mismo estilo que `.plot-expression`; `.plot-x-label`/
`.plot-y-label` con el mismo estilo pero `width: 10ch`; `.plot-color`
sin borde propio (usa el estilo nativo del input de color), solo
`width`/`height` (24px) y `cursor: pointer`.

- [ ] **Step 8: Correr la prueba y confirmar que pasa**

Run: `npx playwright test plot.spec.ts -g "color personalizado"`
Expected: PASS

- [ ] **Step 9: Escribir y correr la prueba de deshacer sobre un cambio de color (RED → GREEN)**

```typescript
test("deshacer un cambio de color lo revierte en un solo paso", async ({ page }) => {
  await insertDefaultPlot(page);
  await stubPlotEvaluation(page, [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  await page.waitForTimeout(600);
  await blocks(page).locator(".plot-color").fill("#00ff00");
  await expect(blocks(page).locator("polyline.plot-curve")).toHaveAttribute("style", /stroke:\s*#00ff00/);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(blocks(page).locator("polyline.plot-curve")).not.toHaveAttribute("style", /stroke:\s*#00ff00/);
});
```

(El `waitForTimeout(600)` evita que `prosemirror-history` agrupe este
commit con el de inserción anterior, mismo patrón ya usado en
`diagram.spec.ts` para `newGroupDelay` — ver ADR-0011 cuarta porción.)

Run: `npx playwright test plot.spec.ts -g "deshacer un cambio de color"`
Expected: FAIL primero (sin el paso 5 de este task, `color` nunca se
aplica, así que la aserción post-fill ya falla), luego PASS.

- [ ] **Step 10: Escribir y correr la prueba de color con error del núcleo (RED → GREEN)**

```typescript
test("un color personalizado no aparece cuando la gráfica muestra un error", async ({ page }) => {
  await insertDefaultPlot(page);
  await blocks(page).locator(".plot-color").fill("#ff0000");
  await stubPlotEvaluationError(page, "mensaje de error real");
  await expect(blocks(page).locator(".plot-error")).toBeVisible();
  await expect(blocks(page).locator("polyline.plot-curve")).toHaveCount(0);
});
```

(Usar el helper de error ya existente en el archivo —
`stubPlotEvaluationError` o el nombre real que ya use `plot.spec.ts` para
simular un error del núcleo; adaptar la firma si difiere.)

Run: `npx playwright test plot.spec.ts -g "no aparece cuando la gráfica muestra un error"`
Expected: PASS ya sin cambios de código (`renderCurve` limpia el SVG y
retorna antes de aplicar `color` cuando hay error) — si falla, es un
defecto real a corregir (ver `systematic-debugging`), no un paso de
implementación nuevo.

- [ ] **Step 11: Commit**

```bash
git add app/src/lib/shell/PlotExtension.ts app/src/lib/shell/DocumentEditor.svelte app/src/lib/i18n/en.ts app/src/lib/i18n/es.ts app/tests/e2e/plot.spec.ts
git commit -m "feat(m11): atributos y controles de personalización de gráficos"
```

---

### Task 2: Layout dinámico del viewBox (título, etiquetas de eje) y pruebas restantes

**Files:**
- Modify: `app/src/lib/shell/PlotExtension.ts`
- Test: `app/tests/e2e/plot.spec.ts`

**Interfaces:**
- Consumes: atributos `title`/`xLabel`/`yLabel` producidos por la Task 1;
  `toViewBox`/`drawFrame`/`renderCurve`/`renderPoints` existentes.
- Produces: `toViewBox(x, y, from, to, yMin, yMax, area)` y
  `drawFrame(svg, xMin, xMax, yMin, yMax, area, labels)` con una firma
  ampliada — ninguna otra tarea de este plan depende de esto todavía,
  pero lo anota por si una porción futura (ticks intermedios) también
  toca estas funciones.

- [ ] **Step 1: Escribir la prueba que falla — el título agrega espacio y se dibuja**

```typescript
test("un título agrega una franja arriba y se dibuja como texto", async ({ page }) => {
  await insertDefaultPlot(page);
  await stubPlotEvaluation(page, [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  const svg = blocks(page).locator(".plot-canvas");
  const [, , , heightBefore] = (await svg.getAttribute("viewBox"))!.split(" ").map(Number);
  await blocks(page).locator(".plot-title").fill("Velocidad vs tiempo");
  const [, , , heightAfter] = (await svg.getAttribute("viewBox"))!.split(" ").map(Number);
  expect(heightAfter).toBeGreaterThan(heightBefore);
  await expect(svg.locator("text.plot-title-text")).toHaveText("Velocidad vs tiempo");
});
```

- [ ] **Step 2: Correr la prueba y confirmar que falla**

Run: `npx playwright test plot.spec.ts -g "franja arriba"`
Expected: FAIL — el `viewBox` no cambia todavía, no existe
`text.plot-title-text`.

- [ ] **Step 3: Escribir la prueba que falla — borrar el título quita la franja**

```typescript
test("borrar el título quita la franja de nuevo", async ({ page }) => {
  await insertDefaultPlot(page);
  await stubPlotEvaluation(page, [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  const svg = blocks(page).locator(".plot-canvas");
  const [, , , heightOriginal] = (await svg.getAttribute("viewBox"))!.split(" ").map(Number);
  await blocks(page).locator(".plot-title").fill("Título temporal");
  await blocks(page).locator(".plot-title").fill("");
  const [, , , heightAfter] = (await svg.getAttribute("viewBox"))!.split(" ").map(Number);
  expect(heightAfter).toBe(heightOriginal);
});
```

- [ ] **Step 4: Correr ambas pruebas y confirmar que fallan**

Run: `npx playwright test plot.spec.ts -g "franja"`
Expected: FAIL (ambas, por la misma razón que el Step 2).

- [ ] **Step 5: Introducir constantes de espacio y una función `plotArea(node)`**

```ts
const TITLE_SPACE = 24;
const X_LABEL_SPACE = 20;
const Y_LABEL_SPACE = 16;

type PlotArea = { width: number; height: number; left: number; top: number; right: number; bottom: number };

function plotArea(node: { attrs: { title: string; xLabel: string; yLabel: string } }): PlotArea {
  const top = node.attrs.title ? TITLE_SPACE : 0;
  const leftExtra = node.attrs.yLabel ? Y_LABEL_SPACE : 0;
  const bottomExtra = node.attrs.xLabel ? X_LABEL_SPACE : 0;
  const width = VIEW_W + leftExtra;
  const height = VIEW_H + top + bottomExtra;
  return { width, height, left: PAD + leftExtra, top: PAD + top, right: width - PAD, bottom: height - PAD - bottomExtra };
}
```

- [ ] **Step 6: Reescribir `toViewBox` para recibir el área real de trazado**

Firma: `toViewBox(x: number, y: number, from: number, to: number, yMin:
number, yMax: number, area: PlotArea): [number, number]` — mismo cálculo
que hoy, pero usando `area.left`/`area.right`/`area.top`/`area.bottom` en
vez de `PAD`/`VIEW_W - PAD`/etc. Actualizar los cuatro call sites
(`renderCurve`, `renderPoints`, las dos llamadas dentro de `drawFrame`).

- [ ] **Step 7: Reescribir `drawFrame` para usar el área y dibujar título/etiquetas**

Firma: `drawFrame(svg: SVGSVGElement, xMin: number, xMax: number, yMin:
number, yMax: number, area: PlotArea, labels: { title: string; xLabel:
string; yLabel: string }): void`. El borde/ejes/corner-ticks usan
`area.left`/`area.right`/`area.top`/`area.bottom` en vez de
`PAD`/`VIEW_W - PAD`/`VIEW_H - PAD`. Al final, si `labels.title`: un
`<text class="plot-title-text">` en `x = area.width / 2, y = area.top -
8` (dentro de la franja superior), `text-anchor: middle`,
`textContent = labels.title`. Si `labels.xLabel`: `<text
class="plot-axis-label">` en `x = (area.left + area.right) / 2, y =
area.height - 4`, `text-anchor: middle`. Si `labels.yLabel`: `<text
class="plot-axis-label">` en `x = 12, y = (area.top + area.bottom) / 2`,
`text-anchor: middle`, `transform="rotate(-90 12 ${(area.top +
area.bottom) / 2})"`.

- [ ] **Step 8: Actualizar `renderCurve`/`renderPoints` para calcular el área, fijar el `viewBox` y pasar `labels`**

Al inicio de cada función: `const area = plotArea(node); svg.setAttribute("viewBox", \`0 0 ${area.width} ${area.height}\`);`
luego pasar `area` a cada llamada de `toViewBox`/`drawFrame`, y
`{ title: node.attrs.title, xLabel: node.attrs.xLabel, yLabel:
node.attrs.yLabel }` como `labels` a `drawFrame`.

- [ ] **Step 9: Correr las pruebas de este task y confirmar que pasan**

Run: `npx playwright test plot.spec.ts -g "franja"`
Expected: PASS (ambas).

- [ ] **Step 10: Escribir y correr la prueba de las etiquetas de eje (RED → GREEN)**

```typescript
test("las etiquetas de los ejes se dibujan cuando no están vacías", async ({ page }) => {
  await insertDefaultPlot(page);
  await stubPlotEvaluation(page, [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  await blocks(page).locator(".plot-x-label").fill("tiempo (s)");
  await blocks(page).locator(".plot-y-label").fill("velocidad (m/s)");
  const labels = blocks(page).locator("text.plot-axis-label");
  await expect(labels).toHaveCount(2);
  await expect(labels.nth(0)).toHaveText("tiempo (s)");
  await expect(labels.nth(1)).toHaveText("velocidad (m/s)");
});
```

Run: `npx playwright test plot.spec.ts -g "etiquetas de los ejes se dibujan"`
Expected: FAIL primero (sin `drawFrame` emitiendo las etiquetas, que ya
se escribió en el Step 7 — si ya pasa en este punto, es evidencia de que
el Step 7 ya lo cubre; dejar la prueba igual, como regresión permanente),
luego PASS tras confirmar.

- [ ] **Step 11: Escribir y correr la prueba de "la personalización sobrevive a cambiar `kind`" (RED → GREEN)**

```typescript
test("el título y el color sobreviven a cambiar entre función y dataset", async ({ page }) => {
  await insertDefaultPlot(page);
  await stubPlotEvaluation(page, [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  await blocks(page).locator(".plot-title").fill("Mi gráfica");
  await blocks(page).locator(".plot-color").fill("#00ff00");
  await blocks(page).locator(".plot-kind").selectOption("dataset");
  await expect(blocks(page).locator("text.plot-title-text")).toHaveText("Mi gráfica");
  await expect(blocks(page).locator("circle.plot-point").first()).toHaveAttribute("style", /fill:\s*#00ff00/);
});
```

Run: `npx playwright test plot.spec.ts -g "sobreviven a cambiar"`
Expected: debería pasar ya sin cambios de código (los atributos no
dependen de `kind`) — si falla, es un defecto real a corregir antes de
seguir (ver `systematic-debugging`), no un paso de implementación nuevo.

- [ ] **Step 12: Escribir y correr la prueba de axe con personalización activa (RED → GREEN)**

```typescript
test("sin violaciones de axe con título, etiquetas y color personalizados", async ({ page }) => {
  await insertDefaultPlot(page);
  await stubPlotEvaluation(page, [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  await blocks(page).locator(".plot-title").fill("Mi gráfica");
  await blocks(page).locator(".plot-x-label").fill("x");
  await blocks(page).locator(".plot-y-label").fill("y");
  await blocks(page).locator(".plot-color").fill("#ff00ff");
  const results = await new AxeBuilder({ page }).include(".plot-block").analyze();
  expect(results.violations).toEqual([]);
});
```

(Usar el mismo import/patrón de `AxeBuilder` que las demás pruebas de
axe del archivo.)

Run: `npx playwright test plot.spec.ts -g "título, etiquetas y color"`
Expected: PASS.

- [ ] **Step 13: Correr `plot.spec.ts` completo y confirmar que pasa**

Run: `npx playwright test plot.spec.ts`
Expected: PASS (todas), sin ninguna prueba previa de la primera/segunda/
tercera porción rota por el cambio de firma de `toViewBox`/`drawFrame`.

- [ ] **Step 14: Lint y type-check**

Run: `npm run lint && npm run check` (o los scripts equivalentes del
`package.json` de `app/`)
Expected: sin errores.

- [ ] **Step 15: Commit**

```bash
git add app/src/lib/shell/PlotExtension.ts app/tests/e2e/plot.spec.ts
git commit -m "feat(m11): layout dinámico del viewBox para título y etiquetas de eje"
```

---

### Task 3: Verificación visual real en la app nativa

**Files:**
- Create: `app/scripts/native-plot-personalization-check.mjs`

**Interfaces:**
- Consumes: el mismo patrón CDP que `native-plot-check.mjs`/
  `native-plot-dataset-check.mjs` (sin firma nueva que otra tarea
  consuma).

- [ ] **Step 1: Escribir el script siguiendo el patrón de `native-plot-dataset-check.mjs`**

Inserta una gráfica, llena título/etiqueta X/etiqueta Y/color con
valores reales, confirma visualmente (captura en
`docs/screenshots/plot-personalization-native.png`) que el título
aparece arriba, las etiquetas junto a los ejes, y la curva con el color
elegido; luego borra el título y confirma que la franja superior
desaparece (segunda captura o el mismo `viewBox` leído del DOM).

- [ ] **Step 2: Ejecutar el script contra la app nativa (`npm run tauri dev` o el binario ya compilado)**

Run: `node app/scripts/native-plot-personalization-check.mjs`
Expected: el script reporta éxito y las capturas muestran lo descrito —
si el entorno nativo no está disponible (mismo problema de WebView2 ya
documentado en `PROJECT_STATUS.md` para M12 cuarta porción), ledgerar un
`Ruling` explícito en vez de forzar un workaround fuera de alcance.

- [ ] **Step 3: Commit**

```bash
git add app/scripts/native-plot-personalization-check.mjs docs/screenshots/plot-personalization-native.png
git commit -m "test(m11): verificación visual nativa de la personalización de gráficos"
```
