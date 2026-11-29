// Gráfica que referencia una variable de otro cálculo del documento (M11,
// segunda porción, ADR-0010) en la app NATIVA, con el motor real
// (engineering-core::sheet::resolve_plot_context + plot::sample_function):
// confirma que "R * x" traza con el valor real de "R" definido en un
// cálculo del documento, que cambiar "R" vuelve a trazar la curva sola (sin
// tocar la gráfica), y que referenciar un nombre que no existe muestra el
// diagnóstico real del núcleo ("no está definida"), no un mensaje
// inventado. Uso (desde app/): node scripts/native-plot-refs-check.mjs <carpeta-salida>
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

// Un cálculo "R := 4.7" y, debajo, una gráfica "R * x": la gráfica debe ver
// el valor real de R (no "no definida"), con la misma regla de alcance que
// vería un cálculo puesto en su lugar.
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Cálculo|Calculation)$/, exact: true })
  .click();
const calc = editor.locator(".calculation-block").last();
await calc.locator("input.calculation-expression").fill("R := 4.7");

await editor.locator("> *").last().click();
await page.keyboard.press("Control+End");
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Gráfica|Chart)$/, exact: true })
  .click();
const plot = editor.locator(".plot-block").last();
await plot.locator(".plot-expression").fill("R * x");
await plot.locator(".plot-range-input").first().fill("0");
await plot.locator(".plot-range-input").last().fill("2");
await page.waitForTimeout(700);
out.refCurves = await plot.locator(".plot-canvas polyline.plot-curve").count();
out.refError = await plot.locator(".plot-error").isVisible();
const pointsBefore = await plot.locator(".plot-canvas polyline.plot-curve").getAttribute("points");

// Cambiar R (sin tocar la gráfica): la curva se vuelve a trazar sola con
// el valor nuevo — confirma que la gráfica reacciona al cálculo, no solo
// a su propia edición.
await calc.locator("input.calculation-expression").fill("R := 10");
await page.waitForTimeout(700);
const pointsAfter = await plot.locator(".plot-canvas polyline.plot-curve").getAttribute("points");
out.curveChangedWhenRChanged =
  pointsBefore !== null && pointsAfter !== null && pointsBefore !== pointsAfter;

await slot.screenshot({ path: path.join(outDir, "plot-refs-native.png") });

// Referenciar un nombre que ningún cálculo define: "no está definida", el
// mismo diagnóstico real que mostraría un cálculo con el mismo problema.
await plot.locator(".plot-expression").fill("NoExiste * x");
await page.waitForTimeout(700);
out.undefinedRefText = await plot.locator(".plot-error").textContent();
out.undefinedRefCurves = await plot.locator(".plot-canvas polyline.plot-curve").count();

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
