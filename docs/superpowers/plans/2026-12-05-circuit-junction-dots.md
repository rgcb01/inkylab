# Puntos de unión en el esquemático de circuitos (M13) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dibujar un punto relleno en cualquier terminal del esquemático de
circuitos (`CircuitExtension.ts`) donde 2 o más cables estén conectados, para
que una rama en paralelo (ya mecánicamente cableable hoy) se distinga sin
ambigüedad de dos cables que solo se cruzan sin tocarse.

**Architecture:** Derivado puro de render, en `renderShapes()`, justo antes
del bucle que dibuja los cables: contar, para cada `{componentId, terminal}`
que aparece en `from`/`to` de algún `WireShape`, cuántas veces aparece; por
cada clave con cuenta ≥ 2, dibujar un `<circle>` en el punto real de esa
terminal (reusando `terminalPoint()`, que ya existe y ya resuelve rotación,
snapping y referencias colgantes). Cero cambio de esquema, cero cambio de
Rust, cero cambio al solver.

**Tech Stack:** TypeScript, SVG DOM nativo (sin framework), Playwright E2E.

**Spec:** [docs/superpowers/specs/2026-12-05-circuit-junction-dots-design.md](../specs/2026-12-05-circuit-junction-dots-design.md)

## Global Constraints

- Alcance SOLO `app/src/lib/shell/CircuitExtension.ts`, `DocumentEditor.svelte`
  (CSS) y `circuit.spec.ts` — ningún cambio a Rust, a `documentSheet.ts` ni a
  `DiagramExtension.ts` (M12).
- Cero cambio de esquema/atributo: el punto se deriva 100% de `shapes`
  (componentes + cables) ya existente, nunca guarda su propia coordenada.
- Reusar `terminalPoint(ref)` tal cual existe (`CircuitExtension.ts:882-892`)
  para resolver el punto real de cada terminal — nunca reimplementar esa
  resolución (rotación, snapping) en una segunda función.
- El punto se dibuja ANTES del bucle de cables (para quedar visualmente
  DEBAJO del trazo del cable, igual que un esquemático real) — nunca
  después.
- Decorativo: `aria-hidden="true"`, sin `tabindex`, sin `role` — no es una
  forma nueva de `components`, no cambia ningún `aria-label` existente.
- Mismo color que el resto del esquemático (`var(--document-accent)`, el
  mismo que ya usan `.circuit-wire`/`.circuit-resistor`/`.circuit-source`)
  — sin color decorativo nuevo.
- Estándar IEEE 315 / ANSI Y32.2 (mismo ya documentado en ADR-0014 para
  resistencia/fuente): punto relleno donde se juntan 3+ conductores, nunca
  en una conexión simple de 2.
- TDD: cada test nuevo se ve fallar antes de implementar (RED observado).

## Review Focus

- Dos uniones distintas y simultáneas en el mismo render (p. ej. la terminal
  `a` de un componente con 2 cables Y la terminal `a` de OTRO componente
  distinto con otros 2 cables, a la vez) deben verse como dos puntos
  separados en sus posiciones reales — nunca fusionarse en uno solo ni
  confundirse entre sí porque la clave de conteo ignoró el `componentId` y
  solo miró la letra de la terminal.
- Borrar el COMPONENTE en el otro extremo de uno de los dos cables de una
  unión (en vez de seleccionar y borrar el cable directamente) también debe
  hacer desaparecer el punto — reusa el borrado en cascada de cable que ya
  existe ("borrar un componente borra también su cable", primera porción),
  pero nunca se verificó que ese camino en particular deje el conteo de
  uniones consistente.
- Rotar un componente que participa en una unión debe mover el punto con él
  en el mismo render — se deriva de `terminalPoint()`, que ya maneja
  rotación, pero ninguna prueba dedicada lo confirma todavía (mismo tipo de
  suposición "debería andar por reuso" que en la tercera porción de M13
  resultó tener un residuo real de coma flotante no detectado hasta
  escribir la prueba específica).

---

## Task 1: Punto de unión — dibujar, actualizar y cubrir los casos reales

**Files:**
- Modify: `app/src/lib/shell/CircuitExtension.ts` (`renderShapes()`, antes
  del bucle de cables, alrededor de la línea 783)
- Modify: `app/src/lib/shell/DocumentEditor.svelte` (CSS, junto a
  `.circuit-wire`/`.circuit-terminal`, alrededor de la línea 1199)
- Test: `app/tests/e2e/circuit.spec.ts`

**Interfaces:**
- Consumes: `terminalPoint(ref: {componentId: string; terminal: Terminal}): {x,y} | undefined`
  (`CircuitExtension.ts:882-892`, declaración de función, ya disponible por
  hoisting dentro del mismo cierre aunque esté definida más abajo en el
  archivo — el propio bucle de cables ya la usa así); `shapes`, `svg`,
  `svgNS` (variables de cierre del node view); `Terminal` (tipo `"a" | "b"`,
  ya definido en el archivo).
- Produces: nada que otra tarea consuma — esta es la única tarea del plan.

- [ ] **Step 1: Escribir el test que falla — una terminal con 2 cables dibuja un punto; las de 1 cable no**

```ts
test("una terminal con dos cables dibuja un punto de unión; las terminales con un solo cable no dibujan nada", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Agregar resistencia" }).click();
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  // V1.a queda con DOS cables (a R1.a y a R2.a): unión real.
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 0);
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(2);
  // R1.a y R2.a tienen un solo cable cada una: sin punto ahí. Un solo
  // punto en total, no en cualquier terminal con cable.
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(1);
});
```

- [ ] **Step 2: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "una terminal con dos cables dibuja un punto de unión"`
Expected: FAIL — `.circuit-junction-dot` no existe todavía en ningún lado,
la cuenta es 0, no 1.

- [ ] **Step 3: Escribir el test que falla — borrar uno de los dos cables hace desaparecer el punto**

```ts
test("borrar uno de los dos cables de una unión hace desaparecer su punto", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Agregar resistencia" }).click();
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 0);
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(1);

  await blocks(page).locator(".circuit-wire").first().click({ force: true });
  await page.waitForTimeout(600); // separar del paso de deshacer anterior
  await blocks(page).getByRole("button", { name: "Eliminar componente" }).click();
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(0);
});
```

- [ ] **Step 4: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "borrar uno de los dos cables de una unión"`
Expected: FAIL en la primera aserción (`toHaveCount(1)` sobre
`.circuit-junction-dot`, que no existe todavía) — nunca llega a probar el
borrado.

- [ ] **Step 5: Escribir el test que falla — borrar el componente en el otro extremo también lo hace desaparecer**

```ts
test("borrar el componente en el otro extremo de un cable de la unión también borra el punto", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Agregar resistencia" }).click();
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 0);
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(1);

  // Borrar R2 directamente (no el cable): el borrado en cascada de cable
  // ya existente (primera porción) debe dejar a V1.a con un solo cable.
  await blocks(page).locator(".circuit-resistor").nth(1).click();
  await page.waitForTimeout(600);
  await blocks(page).getByRole("button", { name: "Eliminar componente" }).click();
  await expect(blocks(page).locator(".circuit-resistor")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(0);
});
```

- [ ] **Step 6: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "borrar el componente en el otro extremo"`
Expected: FAIL en la primera aserción, mismo motivo que el Step 4.

- [ ] **Step 7: Escribir el test que falla — dos uniones simultáneas y distintas no se confunden entre sí**

```ts
test("dos uniones distintas y simultáneas se dibujan como dos puntos separados", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Agregar resistencia" }).click();
  await blocks(page).getByRole("button", { name: "Agregar resistencia" }).click();
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  // Unión A: V1.a con dos cables (a R1.a y a R2.a).
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 0);
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  // Unión B: R3.a (tercera resistencia) con dos cables (a R1.b y a R2.b) —
  // mismas LETRAS de terminal ("a") que la unión A pero en un componente
  // distinto: si la clave de conteo ignorara el componentId, esto
  // colapsaría o contaminaría la cuenta de la unión A.
  await clickTerminal(page, ".circuit-resistor", "a", 2);
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-resistor", "a", 2);
  await clickTerminal(page, ".circuit-resistor", "b", 1);

  await expect(blocks(page).locator(".circuit-wire")).toHaveCount(4);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(2);
  const positions = await blocks(page)
    .locator(".circuit-junction-dot")
    .evaluateAll((els) => els.map((el) => `${el.getAttribute("cx")},${el.getAttribute("cy")}`));
  expect(new Set(positions).size).toBe(2); // dos puntos en dos lugares reales distintos
});
```

- [ ] **Step 8: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "dos uniones distintas y simultáneas"`
Expected: FAIL — `.circuit-junction-dot` no existe, cuenta 0, no 2.

- [ ] **Step 9: Escribir el test que falla — rotar un componente de la unión mueve el punto con él**

```ts
test("rotar un componente que participa en una unión mueve el punto con él", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await insertCircuit(page);
  await blocks(page).getByRole("button", { name: "Agregar resistencia" }).click();
  await blocks(page).getByRole("button", { name: "Cable" }).click();
  // R1.b queda con DOS cables (a V1.a y a R2.a): unión real en (60, 80) —
  // mismo punto de partida que ya prueba "Rotar gira el componente
  // seleccionado 90°...", para reusar sus valores exactos conocidos.
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-source", "a");
  await clickTerminal(page, ".circuit-resistor", "b", 0);
  await clickTerminal(page, ".circuit-resistor", "a", 1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveAttribute("cx", "60");
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveAttribute("cy", "80");

  await blocks(page).locator(".circuit-resistor").nth(0).click();
  await blocks(page).getByRole("button", { name: "Rotar" }).click();

  // Mismo valor ya probado en "Rotar gira el componente seleccionado 90°...":
  // el terminal "b" de la resistencia pasa de (60,80) a (60,180), sin
  // residuo de coma flotante.
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveCount(1);
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveAttribute("cx", "60");
  await expect(blocks(page).locator(".circuit-junction-dot")).toHaveAttribute("cy", "180");
});
```

- [ ] **Step 10: Correr y confirmar que falla**

Run: `npx playwright test circuit.spec.ts -g "rotar un componente que participa en una unión"`
Expected: FAIL en el primer `toHaveCount(1)` sobre `.circuit-junction-dot`.

- [ ] **Step 11: Implementar — contar cables por terminal, dibujar el punto, CSS**

En `CircuitExtension.ts`, dentro de `renderShapes()`, justo antes del
comentario `// Cables (segunda porción...` (línea ~783, es decir DESPUÉS del
bucle de resistencia/fuente y ANTES del bucle de cables):

```ts
// Puntos de unión (quinta porción, ADR-0014, diseño
// 2026-12-05-circuit-junction-dots-design.md): un punto relleno donde 2 o
// más cables comparten la misma terminal de un componente — sin esto, esa
// unión se ve igual que dos cables que solo se cruzan sin tocarse
// (ambigüedad que el estándar IEEE 315/ANSI resuelve con este punto). Puro
// derivado de `shapes`, nunca una coordenada propia. Antes de los cables
// para que su trazo quede dibujado ENCIMA del punto, igual que un
// esquemático real.
const wireCountByTerminal = new Map<string, number>();
for (const shape of shapes) {
  if (shape.kind !== "wire") continue;
  for (const ref of [shape.from, shape.to]) {
    if (!terminalPoint(ref)) continue; // referencia colgante: no cuenta
    const key = `${ref.componentId}:${ref.terminal}`;
    wireCountByTerminal.set(key, (wireCountByTerminal.get(key) ?? 0) + 1);
  }
}
for (const [key, count] of wireCountByTerminal) {
  if (count < 2) continue;
  const separatorIndex = key.lastIndexOf(":");
  const componentId = key.slice(0, separatorIndex);
  const terminal = key.slice(separatorIndex + 1) as Terminal;
  const point = terminalPoint({ componentId, terminal });
  if (!point) continue;
  const dot = document.createElementNS(svgNS, "circle");
  dot.setAttribute("cx", String(point.x));
  dot.setAttribute("cy", String(point.y));
  dot.setAttribute("r", "3");
  dot.setAttribute("class", "circuit-junction-dot");
  dot.setAttribute("aria-hidden", "true");
  svg.appendChild(dot);
}
```

(`key.lastIndexOf(":")` en vez de `key.split(":")`: un id generado con
`newId()` podría en teoría contener `:` — separar por el ÚLTIMO `:` es lo
único que garantiza recuperar siempre la letra de terminal exacta.)

En `DocumentEditor.svelte`, junto a `.circuit-wire` (línea ~1199):

```css
.editor-slot :global(.circuit-junction-dot) {
  fill: var(--document-accent);
}
```

- [ ] **Step 12: Correr los cinco tests nuevos y confirmar que pasan**

Run: `npx playwright test circuit.spec.ts -g "una terminal con dos cables dibuja un punto de unión|borrar uno de los dos cables de una unión|borrar el componente en el otro extremo|dos uniones distintas y simultáneas|rotar un componente que participa en una unión"`
Expected: 5/5 PASS.

- [ ] **Step 13: Correr la suite completa de `circuit.spec.ts`**

Run: `npx playwright test circuit.spec.ts`
Expected: todos los tests (anteriores a esta porción incluidos) en PASS —
ninguna regresión sobre dibujo/selección/arrastre/cableado por mouse o
teclado.

- [ ] **Step 14: Commit**

```bash
git add app/src/lib/shell/CircuitExtension.ts app/src/lib/shell/DocumentEditor.svelte app/tests/e2e/circuit.spec.ts
git commit -m "feat(M13): punto de unión donde 2+ cables comparten una terminal"
```

---

## Después del plan (ritual del proyecto, fuera de la Tarea)

Una vez la Tarea está en verde: suite completa de Playwright, build nativo +
extensión de `native-circuit-check.mjs` (crear el escenario de dos cables a
una misma terminal y confirmar el punto en el DOM real de WebView2), revisión
fresca (Agent/Opus) contra este plan y el diseño, pase de correcciones si
aplica, actualizar `docs/adr/0014-electrical-circuits.md` (quinta porción),
`PROJECT_STATUS.md`, `ROADMAP.md`, `CHANGELOG.md`, y push — mismo ritual que
las cuatro porciones anteriores de M13.
