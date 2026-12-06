// Conectores de diagrama (M12, cuarta porción, ADR-0011) en la app NATIVA:
// "Conectar" + dos clics crea un conector recortado en el borde de cada
// forma; arrastrar una de las dos formas con el mouse real de WebView2
// hace que el conector la siga en vivo; "Eliminar forma" sobre una forma
// conectada borra también su conector. Sin núcleo de Rust (ver ADR-0011
// §Cuarta porción): nada de esto pasa por `invoke`. Uso (desde app/):
// node scripts/native-diagram-connector-check.mjs <carpeta-salida>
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
const rect1 = diagram.locator("rect.diagram-shape").first();
await rect1.waitFor();

// Campos por posición (ADR-0009, app bilingüe): X, Y, Ancho/Width,
// Alto/Height, en ese orden.
const field = (i) => diagram.locator(".diagram-field-input").nth(i);

// Comandos de edición de diagrama: viven en la pestaña contextual
// "Herramientas de diagrama" de la cinta desde el refactor de M13 que
// los sacó de la barra inline del bloque — nunca se activa sola.
async function diagramCommand(name) {
  const tab = page.getByRole("tab", {
    name: /^(Herramientas de diagrama Diagrama|Diagram tools Diagram)$/,
  });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await panel().getByRole("button", { name, exact: true }).click();
}

// Segunda forma, lejos de la primera (sin superponerse en pantalla).
await diagramCommand(/^(Agregar rectángulo|Add rectangle)$/);
await field(0).fill("300");
await field(1).fill("40");
await field(2).fill("160");
await field(3).fill("100");
const rect2 = diagram.locator("rect.diagram-shape").nth(1);

// "Conectar" + dos clics: crea un conector recortado en el borde de cada
// forma, no de centro a centro.
await diagramCommand(/^(Conectar|Connect)$/);
await rect1.click({ position: { x: 5, y: 5 } });
// Centro, no la esquina (5,5): rect2 sigue SELECCIONADA desde "Agregar
// rectángulo" (entrar al modo Conectar no cambia `selected`, solo limpia
// el origen pendiente — ver setConnectMode en DiagramExtension.ts), así
// que su propia manija de redimensionar "nw" se dibuja justo sobre esa
// esquina y Playwright se niega a hacer clic ahí (bloquea el clic si el
// elemento real que recibiría el puntero no es el que se pidió).
await rect2.click();
const connector = diagram.locator("line.diagram-connector");
out.connectorCountAfterConnect = await connector.count();
out.connectorAttrsAfterConnect = {
  x1: await connector.getAttribute("x1"),
  y1: await connector.getAttribute("y1"),
  x2: await connector.getAttribute("x2"),
  y2: await connector.getAttribute("y2"),
};

await slot.screenshot({ path: path.join(outDir, "diagram-connector-native-before-drag.png") });

// Arrastrar rect1 con el mouse real: el conector debe seguirla en vivo
// (sus puntos se recalculan en cada render, nunca se guardan).
await page.waitForTimeout(600); // separar del paso de deshacer de crear el conector
const box = await rect1.boundingBox();
await page.mouse.move(box.x + 5, box.y + 5);
await page.mouse.down();
await page.mouse.move(box.x + 5 - 100, box.y + 5 - 20, { steps: 8 });
out.connectorAttrsMidDrag = {
  x1: await connector.getAttribute("x1"),
  y1: await connector.getAttribute("y1"),
};
await page.mouse.up();
out.connectorAttrsAfterDrag = {
  x1: await connector.getAttribute("x1"),
  y1: await connector.getAttribute("y1"),
  x2: await connector.getAttribute("x2"),
  y2: await connector.getAttribute("y2"),
};

await slot.screenshot({ path: path.join(outDir, "diagram-connector-native-after-drag.png") });

// Eliminar la forma conectada (rect1): el conector se borra también.
// Centro, no la esquina: el arrastre de arriba la dejó seleccionada
// (mismo motivo que el clic a rect2 más arriba), con su propia manija
// sobre esa esquina.
await rect1.click();
await diagramCommand(/^(Eliminar forma|Delete shape)$/);
out.connectorCountAfterDeleteShape = await connector.count();
out.rectCountAfterDeleteShape = await diagram.locator("rect.diagram-shape").count();

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
