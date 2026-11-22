// Gráfica de función (M11, primera porción) en la app NATIVA, con el
// motor de cálculo real (engineering-core::plot, que reusa
// expression.rs): confirma que `evaluate_plot` muestrea de verdad (una
// parábola conocida), que un punto fuera de dominio (1/x en x=0) no
// rompe el resto de la curva, y que una expresión que no parsea muestra
// el diagnóstico real del núcleo, no un mensaje inventado. Uso (desde
// app/): node scripts/native-plot-check.mjs <carpeta-salida>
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

// Gráfica 1: x^2 entre -2 y 2 (parábola conocida, sin puntos fuera de
// dominio) — confirma que el núcleo real muestrea de verdad.
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Gráfica|Chart)$/, exact: true })
  .click();
let block = editor.locator(".plot-block").last();
await block.locator(".plot-expression").fill("x^2");
await block.locator(".plot-range-input").first().fill("-2");
await block.locator(".plot-range-input").last().fill("2");
await page.waitForTimeout(700);
out.parabolaCurves = await block.locator(".plot-canvas polyline.plot-curve").count();
out.parabolaError = await block.locator(".plot-error").isVisible();

// Gráfica 2: 1/x entre -1 y 1 — x=0 cae justo en un punto muestreado (201
// pasos entre -1 y 1 reparten en incrementos de 0.01, y 0 es uno de
// ellos): debe cortar la curva en dos tramos, no romper nada.
await editor.locator("> p").last().click();
await page.keyboard.press("Control+End");
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Gráfica|Chart)$/, exact: true })
  .click();
block = editor.locator(".plot-block").last();
await block.locator(".plot-expression").fill("1 / x");
await block.locator(".plot-range-input").first().fill("-1");
await block.locator(".plot-range-input").last().fill("1");
await page.waitForTimeout(700);
out.domainGapCurves = await block.locator(".plot-canvas polyline.plot-curve").count();

await slot.screenshot({ path: path.join(outDir, "plot-native.png") });

// Gráfica 3: una expresión que no parsea muestra el diagnóstico real del
// núcleo (no un mensaje inventado en el cliente).
await editor.locator("> p").last().click();
await page.keyboard.press("Control+End");
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Gráfica|Chart)$/, exact: true })
  .click();
block = editor.locator(".plot-block").last();
await block.locator(".plot-expression").fill("x +");
await page.waitForTimeout(700);
out.parseErrorText = await block.locator(".plot-error").textContent();

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
