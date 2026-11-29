# Buscar/Reemplazar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ctrl+F abre una barra flotante no modal de búsqueda; Ctrl+H
también muestra Reemplazar. Busca texto plano (insensible a mayúsculas
por defecto, con casilla para hacerla sensible) dentro de párrafos,
encabezados y celdas de tabla; resalta todas las coincidencias y navega
entre ellas; Reemplazar/Reemplazar todo editan el documento en pasos de
deshacer reales.

**Architecture:** Una extensión de Tiptap nueva (`FindReplaceExtension.ts`)
mantiene el estado de búsqueda (`editor.storage.findReplace`) y un
plugin de ProseMirror que recalcula las coincidencias (aplanando cada
bloque de texto a una cadena con mapa de posiciones, para no perderse
una coincidencia que cruza una marca como negrita) y las resalta con
`DecorationSet` (mismo mecanismo que `pagination.ts` ya usa). Un
componente Svelte nuevo (`FindReplaceBar.svelte`), montado una vez en
`AppShell.svelte` igual que `CommandPalette`, lee ese estado vía
`activeEditorState` y llama a los comandos de la extensión.

**Tech Stack:** TypeScript, Tiptap/ProseMirror (`Decoration`,
`DecorationSet`, `Plugin`), Svelte 5 runes, Playwright + axe-core.

**Spec:** [docs/adr/0013-find-and-replace.md](../../adr/0013-find-and-replace.md)

## Global Constraints

- Sin cambio de esquema de archivo: la búsqueda no persiste nada en el
  documento, es estado de sesión puro (igual que la selección).
- No modal: la barra nunca bloquea la interacción con el documento ni
  con el resto de la cinta (ADR-0013 §Decisión).
- Bilingüe: toda etiqueta/placeholder nueva en `en.ts`/`es.ts`.
- Accesible por diseño: el contador de resultados usa `aria-live`, foco
  visible en todos los controles de la barra, Escape cierra y devuelve
  el foco al documento, Tab/Shift+Tab recorre los controles de la barra
  sin salirse de ella mientras está abierta (skill `accessibility`).
- Alta densidad, sin espacio decorativo (skill `professional-desktop-ui`):
  la barra es compacta, una fila por función, nunca un panel grande.
- Un `Ctrl+Z` después de "Reemplazar todo" deshace TODOS los reemplazos
  en un solo paso (una sola transacción).

## Review Focus

- **Una coincidencia que cruza una marca de formato** (p. ej. "mundo" en
  "hola **mun**do"): debe encontrarse igual — la prueba central de por
  qué el aplanado es por bloque y no por nodo de texto suelto.
- **Reemplazar todo con coincidencias que se solapan en longitud
  distinta del reemplazo** (buscar "a", reemplazar por "bb" en un texto
  con varias "a"): las posiciones de las coincidencias posteriores no
  deben corromperse — reemplazar de atrás hacia adelante.
- **Buscar dentro de una celda de tabla**: debe encontrarse (las tablas
  son parte real del documento, a diferencia de ecuaciones/cálculos).
- **Buscar algo que solo existe dentro de una ecuación o un cálculo**:
  no debe encontrar nada ahí (su contenido no es texto del documento,
  ADR-0013 §Por qué) — sin romper ni lanzar.
- **Escape con la barra abierta y foco en el campo de búsqueda**: cierra
  la barra y limpia el resaltado, sin cerrar el documento ni disparar
  otro atajo global.

---

### Task 1: `FindReplaceExtension.ts` — motor de búsqueda y comandos

**Files:**
- Create: `app/src/lib/shell/FindReplaceExtension.ts`
- Test: `app/tests/e2e/find-replace.spec.ts` (nuevo archivo)

**Interfaces:**
- Consumes: ninguna otra tarea de este plan.
- Produces: la extensión `FindReplace` (añadida a `EditorInstance.svelte`
  en la Task 2) y sus comandos (`setFindQuery`, `findNext`,
  `findPrevious`, `clearFind`, `replaceCurrent`, `replaceAll`), y
  `editor.storage.findReplace: { query: string; caseSensitive: boolean;
  matches: { from: number; to: number }[]; currentIndex: number }`
  (consumido por `FindReplaceBar.svelte` en la Task 2).

- [ ] **Step 1: Escribir la prueba que falla — buscar encuentra todas las coincidencias y resalta la actual**

```typescript
test("Ctrl+F encuentra todas las coincidencias y resalta la actual", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato perro gato pájaro gato");
  await page.keyboard.press("Control+f");
  await page.getByPlaceholder(/[Bb]uscar/).fill("gato");
  await expect(page.locator(".find-match")).toHaveCount(3);
  await expect(page.locator(".find-match-current")).toHaveCount(1);
  await expect(page.getByText(/1 de 3|1 of 3/)).toBeVisible();
});
```

(Adaptar el selector del placeholder/contador al texto real de
`m.findReplace.*` que se defina en el Step 5 de este task.)

- [ ] **Step 2: Correr la prueba y confirmar que falla**

Run: `npx playwright test find-replace.spec.ts -g "encuentra todas las coincidencias"`
Expected: FAIL — ni la barra ni la extensión existen todavía.

- [ ] **Step 3: Crear `FindReplaceExtension.ts` con el tipo de estado y `findMatchesInDoc`**

```ts
export type FindMatch = { from: number; to: number };
export type FindReplaceState = {
  query: string;
  caseSensitive: boolean;
  matches: FindMatch[];
  currentIndex: number;
};

/** Aplana el texto de CADA bloque (`node.isTextblock`) a una sola cadena
    con su propio mapa de posiciones absolutas, para que una coincidencia
    que cruza una marca (negrita, cursiva) dentro del mismo bloque no se
    pierda — buscar nodo de texto por nodo de texto sí la perdería (ver
    ADR-0013 §Por qué). Nunca cruza dos bloques distintos. Los nodos
    átomo (ecuación, cálculo, gráfica, diagrama) no aportan texto. */
export function findMatchesInDoc(doc: PMNode, query: string, caseSensitive: boolean): FindMatch[]
```

Implementar recorriendo `doc.descendants((node, pos) => {...})`: si
`node.isTextblock`, acumular con `node.forEach((child, offset) => {...})`
el texto de los hijos `child.isText` (ignorar los demás) junto con un
arreglo `offsets[i] = pos + 1 + offset + i` por cada carácter, buscar
todas las ocurrencias NO solapadas de `query` (recortado; cadena vacía
nunca produce coincidencias) dentro de esa cadena (comparando en
minúsculas si `!caseSensitive`), devolver `false` desde el callback
`descendants` para ese nodo (no bajar más adentro de un textblock).

- [ ] **Step 4: Implementar el plugin de ProseMirror y el storage**

Un `Plugin` con `state.init` devolviendo `{ query: "", caseSensitive:
false, matches: [], currentIndex: -1 }`, `state.apply(tr, prev)`
recalculando `matches` con `findMatchesInDoc(tr.doc, prev.query,
prev.caseSensitive)` cuando `tr.docChanged` o la metadata
`findReplaceQueryChanged` está presente (los comandos del Step 5 la
setean), conservando `currentIndex` si sigue dentro de rango o
reiniciándolo a `matches.length ? 0 : -1`. `props.decorations(state)`
devuelve un `DecorationSet` con `Decoration.inline(from, to, { class:
"find-match" })` por cada coincidencia y `Decoration.inline(from, to, {
class: "find-match find-match-current" })` para la de `currentIndex`
(sin duplicar: solo una de las dos clases por rango). El storage de la
extensión (`addStorage`) expone una copia de solo lectura del estado del
plugin (sincronizada en `onCreate`/`onTransaction` de la extensión,
leyendo `pluginKey.getState(editor.state)`).

- [ ] **Step 5: Implementar los comandos**

```ts
addCommands() {
  return {
    setFindQuery: (query: string, caseSensitive = false) => ({ tr, dispatch }) => {
      if (dispatch) dispatch(tr.setMeta(findReplaceMeta, { query, caseSensitive }));
      return true;
    },
    findNext: () => ({ editor, tr, dispatch }) => { /* avanza currentIndex cíclico, mueve la selección real al match, dispatch */ },
    findPrevious: () => ({ /* ... */ }) => { /* igual, hacia atrás */ },
    clearFind: () => ({ tr, dispatch }) => { /* query: "", matches: [] */ },
    replaceCurrent: (replacement: string) => ({ editor, tr, dispatch }) => {
      /* si hay coincidencia actual: tr.insertText(replacement, from, to), luego recalcular y avanzar a la siguiente (misma posición relativa) */
    },
    replaceAll: (replacement: string) => ({ editor, tr, dispatch }) => {
      /* recorrer `matches` de ATRÁS hacia ADELANTE (Review Focus), tr.insertText por cada una, UNA sola transacción */
    },
  };
},
```

- [ ] **Step 6: Reescribir el Step 1 como una prueba de la extensión sola, sin UI**

(El Step 1 original necesita la barra de la Task 2 para disparar
`setFindQuery` desde Ctrl+F — reescribirlo aquí como una prueba de más
bajo nivel que llame los comandos directamente, y volver a confirmarlo
con UI real al final de la Task 2.)

```typescript
test("findMatchesInDoc encuentra coincidencias que cruzan una marca de negrita", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("hola ");
  await page.keyboard.press("Control+b");
  await page.keyboard.type("mun");
  await page.keyboard.press("Control+b");
  await page.keyboard.type("do");
  const count = await page.evaluate(() => {
    const w = window as unknown as { __editorForTests?: { commands: { setFindQuery: (q: string) => void }; storage: { findReplace: { matches: unknown[] } } } };
    w.__editorForTests!.commands.setFindQuery("mundo");
    return w.__editorForTests!.storage.findReplace.matches.length;
  });
  expect(count).toBe(1);
});
```

(Esto necesita un hook de prueba — ver Step 7. Si ya existe algo
equivalente en el archivo para otra extensión, reusar ese patrón en vez
de inventar uno nuevo.)

- [ ] **Step 7: Exponer un hook de pruebas para el editor activo (si no existe ya uno)**

Revisar `app/src/lib/shell/EditorInstance.svelte`/`activeEditorState.ts`
por si ya hay una forma de llegar al `Editor` real desde Playwright
(p. ej. algo expuesto solo en modo dev/test). Si no existe, NO inventar
un global nuevo: en su lugar, escribir la prueba de "coincidencia que
cruza una marca" operando por teclado/UI real una vez que la Task 2
tenga la barra (mover este caso de prueba a la Task 2 o 3 si hace falta
el `input` real de la barra para no tocar arquitectura nueva solo para
testear). Ajustar este plan sobre la marcha y dejar constancia en el
ledger de cuál camino se tomó.

- [ ] **Step 8: Correr lint y type-check**

Run: `npm run lint && npm run check`
Expected: sin errores (la extensión compila y tipa sola, aunque todavía
nadie la registre en `EditorInstance.svelte`).

- [ ] **Step 9: Commit**

```bash
git add app/src/lib/shell/FindReplaceExtension.ts app/tests/e2e/find-replace.spec.ts
git commit -m "feat: motor de búsqueda (FindReplaceExtension) con coincidencias por bloque"
```

---

### Task 2: Barra flotante, comandos del registro y ribbon

**Files:**
- Create: `app/src/lib/ui/FindReplaceBar.svelte`
- Modify: `app/src/lib/shell/EditorInstance.svelte`
- Modify: `app/src/lib/shell/AppShell.svelte`
- Modify: `app/src/lib/shell/appCommands.ts`
- Modify: `app/src/lib/shell/ribbonLayout.ts`
- Modify: `app/src/lib/i18n/en.ts`, `app/src/lib/i18n/es.ts`
- Test: `app/tests/e2e/find-replace.spec.ts`

**Interfaces:**
- Consumes: la extensión `FindReplace` y sus comandos/storage de la
  Task 1.
- Produces: comandos `edit.find`/`edit.findReplace` en el registro
  central (consumidos por cualquier prueba de paleta de comandos o
  atajos existente, ninguna otra tarea de este plan los necesita).

- [ ] **Step 1: Registrar la extensión en `EditorInstance.svelte`**

Agregar `FindReplace` (importado de `./FindReplaceExtension`) a la
lista `extensions: [...]`, junto a `Pagination`.

- [ ] **Step 2: Escribir el componente `FindReplaceBar.svelte`**

Sin props: lee `findBarState.open`/`findBarState.replaceVisible` (Step
3) y `activeEditorState.version`/`activeEditorState.editor` (mismo
patrón reactivo que el resto de la cinta) para mostrar
`editor.storage.findReplace`. Campo "Buscar" (`bind:value` dispara
`editor.commands.setFindQuery(query, caseSensitive)` en cada `input`),
casilla "Coincidir mayúsculas/minúsculas", contador `"{currentIndex+1}
de {matches.length}"` o el texto de "sin resultados" cuando
`matches.length === 0` y `query` no está vacío (`aria-live="polite"`),
botones Anterior/Siguiente (llaman a `findPrevious`/`findNext`). Si
`replaceVisible`: campo "Reemplazar por" + botones "Reemplazar"/
"Reemplazar todo" (llaman a `replaceCurrent`/`replaceAll`). `Escape` en
cualquier campo de la barra cierra (`findBarState.hide()`,
`editor.commands.clearFind()`, devuelve el foco a
`editor.view.focus()`). Sin `role="dialog"`/`aria-modal` (no es modal);
`position: fixed` en la esquina superior derecha del área del documento,
`z-index` por debajo de un diálogo modal real pero por encima del
contenido (revisar la escala ya usada en `tokens.css`, mismo criterio
que `CommandPalette`).

- [ ] **Step 3: Crear `findBarState.svelte.ts` (mismo patrón que `activeEditorState.svelte.ts`)**

`paletteOpen` resultó ser un caso especial (Ctrl+K se intercepta ANTES
del despachador genérico en `AppShell.svelte`, sin pasar por el
registro de comandos) — no es el mecanismo a seguir. Ctrl+F/Ctrl+H SÍ
pueden ser comandos normales: `dispatchShortcut` (despachador genérico
ya existente, `../commands/shortcutDispatcher`) ya llama a
`execute()` de cualquier comando con `shortcut` que calce, incluso con
el editor de Tiptap enfocado (la única exclusión existente es Ctrl+B/I/
U/Z, el propio keymap de ProseMirror — `f`/`h` no están ahí). Un módulo
nuevo, mínimo, compartido:

```ts
function createFindBarState() {
  let open = $state(false);
  let replaceVisible = $state(false);
  return {
    get open() { return open; },
    get replaceVisible() { return replaceVisible; },
    show(withReplace: boolean) { open = true; replaceVisible = withReplace; },
    hide() { open = false; },
  };
}
export const findBarState = createFindBarState();
```

- [ ] **Step 4: Montar la barra en `AppShell.svelte`**

`<FindReplaceBar />` junto a `<CommandPalette .../>` (el componente lee
`findBarState` directamente, sin props `bind:` — ver Step 2, que debe
ajustarse a leer/llamar `findBarState` en vez de props `open`/
`replaceVisible`).

- [ ] **Step 5: Registrar `edit.find`/`edit.findReplace` en `appCommands.ts`**

```ts
commandRegistry.register({
  id: "edit.find",
  label: () => m.cmd.find,
  icon: "search",
  shortcut: "Ctrl+F",
  description: () => m.desc.find,
  isEnabled: editorOpen,
  disabledReason: () => m.common.noDocument,
  execute: () => findBarState.show(false),
});
commandRegistry.register({
  id: "edit.findReplace",
  label: () => m.cmd.findReplace,
  icon: "findReplace",
  shortcut: "Ctrl+H",
  description: () => m.desc.findReplace,
  isEnabled: editorOpen,
  disabledReason: () => m.common.noDocument,
  execute: () => findBarState.show(true),
});
```

Confirmar el nombre de icono `findReplace`/`search` existe ya en el
registro de iconos Phosphor (`$lib/icons`) — si no, usar el que más se
acerque y anotarlo como Ruling.

- [ ] **Step 6: Agregar las claves de i18n**

`en.ts`/`es.ts`, junto a `selectAll`: `cmd.find` ("Find"/"Buscar"),
`cmd.findReplace` ("Find and replace"/"Buscar y reemplazar"),
`desc.find`, `desc.findReplace`, y un bloque nuevo `findReplace: {
searchPlaceholder, replacePlaceholder, matchCase, previous, next,
replace, replaceAll, noResults, resultCount: (i, n) => \`${i} de
${n}\`/`${i} of ${n}\` }` (ajustar la forma exacta al patrón ya usado
por otros bloques con funciones, p. ej. revisar `m.document.label` en
`EditorInstance.svelte` como ejemplo de clave-función existente).

- [ ] **Step 7: Agregar los dos botones al grupo "Edición" del ribbon**

En `ribbonLayout.ts`, grupo `editing`: `items: [{ command:
"edit.selectAll", size: "large" }, { command: "edit.find" }, {
command: "edit.findReplace" }]`.

- [ ] **Step 8: Correr la prueba del Step 1 de la Task 1 (ahora con UI real) y confirmar que pasa**

Run: `npx playwright test find-replace.spec.ts -g "encuentra todas las coincidencias"`
Expected: PASS.

- [ ] **Step 9: Escribir y correr la prueba de Reemplazar todo (RED → GREEN)**

```typescript
test("Reemplazar todo cambia todas las coincidencias en un solo paso de deshacer", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato perro gato");
  await page.keyboard.press("Control+h");
  await page.getByPlaceholder(/[Bb]uscar/).fill("gato");
  await page.getByPlaceholder(/[Rr]eemplazar/).fill("perro");
  await page.getByRole("button", { name: /[Rr]eemplazar todo/ }).click();
  await expect(editor(page)).toContainText("perro perro perro");
  await page.keyboard.press("Control+z");
  await expect(editor(page)).toContainText("gato perro gato");
});
```

Run: `npx playwright test find-replace.spec.ts -g "Reemplazar todo"`
Expected: FAIL primero, luego PASS.

- [ ] **Step 10: Correr `find-replace.spec.ts` completo, lint y type-check**

Run: `npx playwright test find-replace.spec.ts && npm run lint && npm run check`
Expected: todas PASS, sin errores.

- [ ] **Step 11: Commit**

```bash
git add app/src/lib/ui/FindReplaceBar.svelte app/src/lib/shell/EditorInstance.svelte app/src/lib/shell/AppShell.svelte app/src/lib/shell/appCommands.ts app/src/lib/shell/ribbonLayout.ts app/src/lib/i18n/en.ts app/src/lib/i18n/es.ts app/tests/e2e/find-replace.spec.ts
git commit -m "feat: barra flotante de Buscar/Reemplazar, comandos Ctrl+F/Ctrl+H y botones de la cinta"
```

---

### Task 3: Casos del Review Focus restantes, axe y verificación visual nativa

**Files:**
- Modify: `app/tests/e2e/find-replace.spec.ts`
- Create: `app/scripts/native-find-replace-check.mjs`

- [ ] **Step 1: Escribir y correr la prueba de "busca dentro de una celda de tabla" (RED → GREEN)**

```typescript
test("busca dentro de una celda de tabla", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Tabla", "Insertar");
  await editor(page).locator("table td").first().click();
  await page.keyboard.type("buscame");
  await page.keyboard.press("Control+f");
  await page.getByPlaceholder(/[Bb]uscar/).fill("buscame");
  await expect(page.locator(".find-match")).toHaveCount(1);
});
```

- [ ] **Step 2: Escribir y correr la prueba de "no encuentra nada dentro de una ecuación" (RED → GREEN)**

```typescript
test("no encuentra nada dentro de una ecuación ni rompe nada", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await clickRibbonCommand(page, "Ecuación en línea", "Matemáticas");
  // Escribir algo en el campo de LaTeX de MathLive si el flujo lo permite
  // directo por teclado (revisar el patrón ya usado en math-equation.spec.ts).
  await page.keyboard.press("Control+f");
  await page.getByPlaceholder(/[Bb]uscar/).fill("x");
  await expect(page.locator(".find-match")).toHaveCount(0);
});
```

- [ ] **Step 3: Escribir y correr la prueba de Escape (RED → GREEN)**

```typescript
test("Escape cierra la barra, limpia el resaltado y devuelve el foco al documento", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato");
  await page.keyboard.press("Control+f");
  await page.getByPlaceholder(/[Bb]uscar/).fill("gato");
  await expect(page.locator(".find-match")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".find-match")).toHaveCount(0);
  await expect(page.getByPlaceholder(/[Bb]uscar/)).toBeHidden();
});
```

- [ ] **Step 4: Escribir y correr la prueba de axe con la barra abierta y resultados (RED → GREEN)**

```typescript
test("sin violaciones de axe con la barra de Buscar/Reemplazar abierta", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("gato perro gato");
  await page.keyboard.press("Control+h");
  await page.getByPlaceholder(/[Bb]uscar/).fill("gato");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});
```

- [ ] **Step 5: Correr `find-replace.spec.ts` completo y la suite e2e completa**

Run: `npx playwright test find-replace.spec.ts && npx playwright test`
Expected: todas PASS, sin regresión en ningún otro archivo.

- [ ] **Step 6: Escribir el script de verificación nativa**

Mismo patrón que los scripts nativos ya existentes (conectar/arrancar
`app.exe` vía CDP en el puerto 9333, matando cualquier instancia previa
primero — ver la corrección de esta misma sesión para
`native-plot-bars-check.mjs` y replicar ese mismo patrón de limpieza de
proceso desde el principio, no como corrección posterior): escribir
texto real, Ctrl+F, confirmar visualmente las coincidencias resaltadas
(captura en `docs/screenshots/find-replace-native.png`), Ctrl+H,
reemplazar todo, confirmar el texto cambiado.

- [ ] **Step 7: Ejecutar el script contra la app nativa**

Run (desde `app/`): `npm run build && npx tauri build --no-bundle`,
luego `node scripts/native-find-replace-check.mjs`
Expected: el script reporta éxito y la captura muestra lo descrito.

- [ ] **Step 8: Commit**

```bash
git add app/tests/e2e/find-replace.spec.ts app/scripts/native-find-replace-check.mjs docs/screenshots/find-replace-native.png
git commit -m "test: casos de tabla/ecuación/Escape, axe y verificación visual nativa de Buscar/Reemplazar"
```
