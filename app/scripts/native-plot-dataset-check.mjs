// Gráfica de dataset — puntos propios (M11, tercera porción, ADR-0010) en la
// app NATIVA, con el motor real (engineering-core::plot::parse_points):
// confirma que "0,0 / 1,1 / 2,4" se dibuja como tres marcadores (no una
// curva de función), que activar "Unir puntos" agrega el polígono sin
// quitarlos, y que una línea mal formada muestra el diagnóstico real del
// núcleo ("Línea 2 inválida…"), no un mensaje inventado. Uso (desde app/):
// node scripts/native-plot-dataset-check.mjs <carpeta-salida>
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
await plot.locator(".plot-kind").selectOption("dataset");
await plot.locator(".plot-points").fill("0, 0\n1, 1\n2, 4");
await page.waitForTimeout(700);
out.pointMarkers = await plot.locator(".plot-canvas circle.plot-point").count();
out.curvesBeforeConnect = await plot.locator(".plot-canvas polyline.plot-curve").count();
out.datasetError = await plot.locator(".plot-error").isVisible();

// "Unir puntos": agrega el polígono sin quitar los marcadores.
await plot.locator(".plot-connect").check();
await page.waitForTimeout(700);
out.curvesAfterConnect = await plot.locator(".plot-canvas polyline.plot-curve").count();
out.pointMarkersAfterConnect = await plot.locator(".plot-canvas circle.plot-point").count();

await slot.screenshot({ path: path.join(outDir, "plot-dataset-native.png") });

// Una línea que no es "x, y": el diagnóstico real de todo el dataset (sin
// marcadores), igual criterio que un error de parseo de una función.
await plot.locator(".plot-points").fill("0, 0\nhola\n2, 4");
await page.waitForTimeout(700);
out.invalidLineText = await plot.locator(".plot-error").textContent();
out.invalidLineMarkers = await plot.locator(".plot-canvas circle.plot-point").count();

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
