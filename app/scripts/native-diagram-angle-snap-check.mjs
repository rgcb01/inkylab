// Manijas de extremo y snapping a ángulos (M12, quinta porción, ADR-0011)
// en la app NATIVA: una línea seleccionada muestra dos manijas; arrastrar
// una con el mouse real de WebView2 mueve solo ese extremo; arrastrar cerca
// de un ángulo notable (45°) lo fija exacto; arrastrar cerca de la esquina
// de otra forma gana sobre el ángulo. Sin núcleo de Rust (ver ADR-0011
// §Quinta porción): nada de esto pasa por `invoke`. Uso (desde app/):
// node scripts/native-diagram-angle-snap-check.mjs <carpeta-salida>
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
await diagram.locator("rect.diagram-shape").first().waitFor();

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

await diagramCommand(/^(Agregar línea|Add line)$/);
const line = diagram.locator("line.diagram-shape");
const field = (i) => diagram.locator(".diagram-field-input").nth(i);
out.initial = {
  x1: await field(0).inputValue(),
  y1: await field(1).inputValue(),
  x2: await field(2).inputValue(),
  y2: await field(3).inputValue(),
};
out.handleCount = await diagram.locator(".diagram-line-handle").count();

await slot.screenshot({ path: path.join(outDir, "diagram-angle-snap-native-handles.png") });

// Arrastrar la manija del extremo 1 cerca de 45° (lejos de cualquier
// esquina): mismo delta (171, 129) verificado en diagram.spec.ts.
await page.waitForTimeout(600);
const handle1 = diagram.locator('.diagram-line-handle[data-endpoint="1"]');
const box1 = await handle1.boundingBox();
await page.mouse.move(box1.x + box1.width / 2, box1.y + box1.height / 2);
await page.mouse.down();
await page.mouse.move(box1.x + box1.width / 2 + 171, box1.y + box1.height / 2 + 129, { steps: 8 });
await page.mouse.up();
out.afterAngleSnap = { x1: await field(0).inputValue(), y1: await field(1).inputValue() };

await slot.screenshot({ path: path.join(outDir, "diagram-angle-snap-native-after-angle.png") });

// Arrastrar la misma manija MUY cerca de la esquina del rectángulo por
// defecto (200, 140): la esquina real debe ganar sobre el ángulo.
await page.waitForTimeout(600);
await line.click();
const handle1b = diagram.locator('.diagram-line-handle[data-endpoint="1"]');
const box1b = await handle1b.boundingBox();
const svgBox = await diagram.locator(".diagram-canvas").boundingBox();
await page.mouse.move(box1b.x + box1b.width / 2, box1b.y + box1b.height / 2);
await page.mouse.down();
await page.mouse.move(svgBox.x + 201, svgBox.y + 143, { steps: 8 });
await page.mouse.up();
out.afterCornerWins = { x1: await field(0).inputValue(), y1: await field(1).inputValue() };

await slot.screenshot({ path: path.join(outDir, "diagram-angle-snap-native-corner-wins.png") });

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
