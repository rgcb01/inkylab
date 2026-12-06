// Diagrama vectorial (M12, ADR-0011) en la app NATIVA: insertar crea un
// rectángulo real; seleccionarlo muestra sus valores exactos; arrastrarlo
// con el mouse real de WebView2 lo mueve (un solo paso de deshacer) y lo
// ajusta a la grilla más cercana (segunda porción); un campo numérico lo
// mueve con precisión exacta, SIN snapping; "Agregar línea" crea una
// segunda forma seleccionada; "Eliminar forma" la borra. Sin núcleo de
// Rust (geometría pura y snapping son aritmética de interacción, ver
// ADR-0011 §Decisión/§Enmienda): a diferencia de plot/calculation, nada
// de esto pasa por `invoke`. Uso (desde app/):
// node scripts/native-diagram-check.mjs <carpeta-salida>
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? ".");
const exe = path.resolve("..", "target", "release", "app.exe");
const out = {};

let browser = await chromium.connectOverCDP("http://localhost:9333").catch(() => undefined);
if (!browser) {
  spawn(exe, [], {
    detached: true,
    stdio: "ignore",
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9333" },
  }).unref();
}
for (let i = 0; i < 100 && !browser; i++) {
  browser = await chromium.connectOverCDP("http://localhost:9333").catch(() => undefined);
  if (!browser) await new Promise((r) => setTimeout(r, 200));
}
const page = browser.contexts()[0].pages()[0];
await page.getByRole("tab", { name: /^(Inicio|Home)$/ }).waitFor();
await page.waitForTimeout(800);

const mode = await page.evaluate(() => localStorage.getItem("scientific-ink.newDocument"));
await page.evaluate(() => localStorage.setItem("scientific-ink.newDocument", "blank"));
await page.keyboard.press("Control+n");
await page.evaluate(
  (m) =>
    m === null
      ? localStorage.removeItem("scientific-ink.newDocument")
      : localStorage.setItem("scientific-ink.newDocument", m),
  mode,
);
const slot = page.locator(".editor-slot.active");
const editor = slot.locator(".tiptap");
await editor.waitFor();

const insertTab = () => page.getByRole("tab", { name: /^(Insertar|Insert)$/, exact: true });
const panel = () => page.getByRole("tabpanel");

await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Diagrama|Diagram)$/, exact: true })
  .click();
const diagram = editor.locator(".diagram-block").last();
const rect = diagram.locator("rect.diagram-shape").first();
await rect.waitFor();
out.initialRectCount = await diagram.locator("rect.diagram-shape").count();

// Comandos de edición de diagrama (Agregar rectángulo/línea, Eliminar
// forma, Conectar): viven en la pestaña contextual "Herramientas de
// diagrama" de la cinta desde el refactor de M13 que los sacó de la
// barra inline del bloque — nunca se activa sola, hay que seleccionarla
// antes del primer comando.
async function diagramCommand(name) {
  const tab = page.getByRole("tab", {
    name: /^(Herramientas de diagrama Diagrama|Diagram tools Diagram)$/,
  });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await panel().getByRole("button", { name, exact: true }).click();
}

// Campos por posición, no por `aria-label` (bilingüe, ADR-0009: esta app
// puede estar en inglés o español según la sesión) — para un rectángulo:
// X, Y, Ancho/Width, Alto/Height, en ese orden.
const field = (i) => diagram.locator(".diagram-field-input").nth(i);

// Seleccionar: valores exactos del rectángulo por defecto.
await rect.click();
out.selectedFieldCount = await diagram.locator(".diagram-field-input").count();
out.xBefore = await field(0).inputValue();
out.yBefore = await field(1).inputValue();

// Arrastrar con el mouse real: un solo paso de deshacer (igual criterio
// que la verificación nativa de plot-dataset: ver el ANCHO/ALTO como
// prueba de que el motor de arrastre real del WebView2 funciona, no solo
// el sintético del navegador de inspección).
await page.waitForTimeout(600); // separar del paso de deshacer de insertar
const box = await rect.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.mouse.move(box.x + box.width / 2 + 50, box.y + box.height / 2 + 30, { steps: 5 });
await page.mouse.up();
out.xAfterDrag = await field(0).inputValue();
out.yAfterDrag = await field(1).inputValue();
await page.keyboard.press("Control+z");
out.xAfterUndo = await field(0).inputValue();
out.yAfterUndo = await field(1).inputValue();

// Snapping a grilla (segunda porción): un desplazamiento que NO es
// múltiplo de 20 (53, 27) debe terminar en el punto de grilla más
// cercano (100, 60 desde 40,40) con el mouse REAL del WebView2 — no solo
// en el navegador de inspección sintético.
await page.waitForTimeout(600);
const box2 = await rect.boundingBox();
await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2);
await page.mouse.down();
await page.mouse.move(box2.x + box2.width / 2 + 53, box2.y + box2.height / 2 + 27, { steps: 5 });
await page.mouse.up();
out.xAfterSnapDrag = await field(0).inputValue();
out.yAfterSnapDrag = await field(1).inputValue();
out.gridDotCount = await diagram.locator(".diagram-canvas pattern .diagram-grid-dot").count();

// Snapping a otra forma (tercera porción): una segunda forma chica, lejos
// de la primera (sin superponerse en pantalla), con una esquina a
// propósito fuera de grilla (400, 200); arrastrar la primera hasta ahí
// debe enganchar a esa esquina exacta, no a la grilla (400, 200 ya es
// múltiplo de 20 en X pero no en... usamos 403, 197 para que NINGÚN eje
// caiga justo en la grilla).
await diagramCommand(/^(Agregar rectángulo|Add rectangle)$/);
await field(0).fill("403");
await field(1).fill("197");
await field(2).fill("40");
await field(3).fill("40");
await rect.click({ position: { x: 5, y: 5 } });
await page.waitForTimeout(600);
const box3 = await rect.boundingBox();
const dx3 = 403 - Number(out.xAfterSnapDrag);
const dy3 = 197 - Number(out.yAfterSnapDrag);
await page.mouse.move(box3.x + 5, box3.y + 5);
await page.mouse.down();
await page.mouse.move(box3.x + 5 + dx3, box3.y + 5 + dy3, { steps: 5 });
await page.mouse.up();
out.xAfterObjectSnap = await field(0).inputValue();
out.yAfterObjectSnap = await field(1).inputValue();

// Entrada numérica exacta.
await field(2).fill("300");
out.widthAttrAfterFieldEdit = await rect.getAttribute("width");

await slot.screenshot({ path: path.join(outDir, "diagram-native.png") });

// Agregar línea y eliminar forma.
await diagramCommand(/^(Agregar línea|Add line)$/);
out.lineCount = await diagram.locator("line.diagram-shape").count();
out.lineSelected = /diagram-shape-selected/.test(
  (await diagram.locator("line.diagram-shape").getAttribute("class")) ?? "",
);
await diagramCommand(/^(Eliminar forma|Delete shape)$/);
out.lineCountAfterDelete = await diagram.locator("line.diagram-shape").count();

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
