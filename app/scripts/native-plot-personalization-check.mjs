// Personalización de gráficos (M11, cuarta porción, ADR-0010) en la app
// NATIVA: confirma que título/etiquetas de eje/color se dibujan de verdad en
// el SVG (no solo en las pruebas de Playwright con el núcleo simulado), que
// el viewBox crece solo cuando hay algo que dibujar, y que borrar el título
// quita la franja de nuevo. Uso (desde app/):
// node scripts/native-plot-personalization-check.mjs <carpeta-salida>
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
  .getByRole("button", { name: /^(Gráfica|Chart)$/, exact: true })
  .click();
const plot = editor.locator(".plot-block").last();
await page.waitForTimeout(700);

const svg = plot.locator(".plot-canvas");
out.viewBoxBefore = await svg.getAttribute("viewBox");

// Título, etiquetas de eje y color reales — el núcleo (sample_function) ya
// se prueba en los otros scripts nativos; este confirma el DIBUJO.
await plot.locator(".plot-title").fill("Velocidad vs tiempo");
await plot.locator(".plot-x-label").fill("tiempo (s)");
await plot.locator(".plot-y-label").fill("velocidad (m/s)");
await plot.locator(".plot-color").fill("#e8590c");
await page.waitForTimeout(700);

out.viewBoxAfter = await svg.getAttribute("viewBox");
out.titleText = await svg.locator("text.plot-title-text").textContent();
out.axisLabels = await svg.locator("text.plot-axis-label").allTextContents();
out.curveStyle = await svg.locator("polyline.plot-curve").getAttribute("style");

await slot.screenshot({ path: path.join(outDir, "plot-personalization-native.png") });

// Borrar el título: la franja superior del viewBox debe desaparecer de
// nuevo (misma altura que antes de personalizar nada).
await plot.locator(".plot-title").fill("");
await page.waitForTimeout(700);
out.viewBoxAfterClearingTitle = await svg.getAttribute("viewBox");

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
