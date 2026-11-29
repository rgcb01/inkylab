// Gráfico de barras (M11, quinta porción, ADR-0010) en la app NATIVA, con
// el núcleo real (engineering_core::plot::parse_bars): confirma que
// "etiqueta, valor" se dibuja como barras reales con línea base en 0, que
// una etiqueta con su propia coma ("Final, fase 2, 42") parsea por la
// ÚLTIMA coma (rsplit_once), y que una línea mal formada muestra el
// diagnóstico real del núcleo. Uso (desde app/):
// node scripts/native-plot-bars-check.mjs <carpeta-salida>
import { chromium } from "playwright-core";
import { spawn, execSync } from "node:child_process";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? ".");
const exe = path.resolve("..", "target", "release", "app.exe");
const out = {};

// Revisión final (quinta porción, ADR-0010): reusar un `app.exe` que ya
// estuviera corriendo (patrón de los scripts hermanos) puede terminar
// probando un binario VIEJO si quedó corriendo de una corrida anterior
// (p. ej. un rebuild falla en enlazar mientras el proceso sigue vivo) —
// causa real de una falsa alarma durante esta misma porción. Este script
// siempre mata cualquier `app.exe` previo (acotado por nombre, el mismo
// binario de desarrollo que ya se mata a mano en esta sesión) y arranca
// uno nuevo, nunca reusa un CDP ya escuchando.
try {
  execSync("taskkill /F /IM app.exe", { stdio: "ignore" });
} catch {
  // No había ninguno corriendo — nada que matar.
}
const child = spawn(exe, [], {
  detached: true,
  stdio: "ignore",
  env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9333" },
});
child.unref();
let browser;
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
await plot.locator(".plot-kind").selectOption("bars");
// Una etiqueta con su propia coma ("Final, fase 2") confirma rsplit_once
// en el núcleo real, no solo en la prueba de Rust aislada.
await plot.locator(".plot-points").fill("Enero, 10\nFebrero, 15\nFinal, fase 2, 42");
await page.waitForTimeout(700);
out.barCount = await plot.locator(".plot-canvas rect.plot-bar").count();
out.labels = await plot.locator(".plot-canvas text.plot-tick").allTextContents();
out.barError = await plot.locator(".plot-error").isVisible();

await slot.screenshot({ path: path.join(outDir, "plot-bars-native.png") });

// Una línea mal formada: el diagnóstico real del núcleo, sin barras.
await plot.locator(".plot-points").fill("Enero, 10\nsolo texto");
await page.waitForTimeout(700);
out.invalidLineText = await plot.locator(".plot-error").textContent();
out.invalidLineBars = await plot.locator(".plot-canvas rect.plot-bar").count();

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
// Cerrar el proceso que ESTE script arrancó (no solo desconectar el CDP):
// `browser.close()` sobre una conexión por `connectOverCDP` no mata el
// proceso remoto, así que sin esto quedaría corriendo para la próxima
// corrida — exactamente la causa raíz documentada arriba.
try {
  execSync("taskkill /F /IM app.exe", { stdio: "ignore" });
} catch {
  // Ya se había cerrado solo (p. ej. si "Cerrar" arriba cerró la app
  // entera al quedar sin pestañas) — nada que matar.
}
