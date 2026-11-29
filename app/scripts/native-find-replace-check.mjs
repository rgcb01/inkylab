// Buscar/Reemplazar (ADR-0013) en la app NATIVA: confirma que Ctrl+F
// resalta coincidencias reales y Ctrl+H reemplaza de verdad. Mata
// cualquier `app.exe` previo antes de arrancar uno nuevo y cierra el
// suyo al terminar (mismo patrón que el resto de los scripts nativos,
// corregido en la quinta porción de M11 tras una falsa alarma real por
// reusar un binario viejo — ver docs/PROJECT_STATUS.md). Uso (desde app/):
// node scripts/native-find-replace-check.mjs <carpeta-salida>
import { chromium } from "playwright-core";
import { spawn, execSync } from "node:child_process";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? ".");
const exe = path.resolve("..", "target", "release", "app.exe");
const out = {};

try {
  execSync("taskkill /F /IM app.exe", { stdio: "ignore" });
} catch {
  // No había ninguno corriendo.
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

await editor.click();
// `delay` entre teclas: sin esto, escribir texto real (no vía `.fill()`)
// en el WebView2 nativo puede perder o duplicar letras bajo la velocidad
// de un `keyboard.type()` sin pausa (encontrado al depurar esta misma
// verificación: el documento terminaba con "gatod"/"ddel" en vez de
// "gato"/"el" — no un defecto de Buscar/Reemplazar, de la simulación de
// tecleo).
await page.keyboard.type("el gato persigue al perro, y el gato duerme", { delay: 30 });
await page.keyboard.press("Control+f");
const findBar = page.locator(".find-bar");
await findBar.waitFor();
const searchInput = findBar.getByPlaceholder(/^(Buscar|Find)$/).first();
await searchInput.fill("gato");
await page.waitForTimeout(400);
out.matchCount = await editor.locator(".find-match").count();
out.counterText = await findBar.textContent();

await slot.screenshot({ path: path.join(outDir, "find-replace-native.png") });

await page.keyboard.press("Control+h");
const replaceInput = findBar.getByPlaceholder(/^(Reemplazar por|Replace with)$/);
await replaceInput.fill("perro");
await findBar.getByRole("button", { name: /^(Reemplazar todo|Replace all)$/ }).click();
await page.waitForTimeout(400);
out.textAfterReplaceAll = await editor.textContent();

await page.keyboard.press("Escape");
await page.waitForTimeout(300);
out.findBarHiddenAfterEscape = !(await findBar.isVisible());

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
try {
  execSync("taskkill /F /IM app.exe", { stdio: "ignore" });
} catch {
  // Ya se había cerrado solo.
}
