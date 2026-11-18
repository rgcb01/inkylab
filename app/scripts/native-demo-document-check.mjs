// Documento de demostración (demoDocument.ts) en la app NATIVA. Uso (desde
// app/): node scripts/native-demo-document-check.mjs <carpeta-salida>
// Usa la app abierta con depuración remota (puerto 9333) o la lanza.
//
// Abre Nuevo documento (Ctrl+N), mide cuánto tarda en quedar paginado,
// comprueba hojas, ecuaciones y los resultados reales de los cálculos
// (núcleo de Rust, también el error de 1/0), hace capturas de la vista y
// cierra el documento (sin cambios: no pregunta ni deja borrador). Si
// Configuración › Documentos nuevos está en «En blanco», lo informa y no
// cambia la preferencia del usuario.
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
out.lang = await page.evaluate(() => document.documentElement.lang);
out.mode = await page.evaluate(() => localStorage.getItem("scientific-ink.newDocument") ?? "demo");

const t0 = Date.now();
await page.keyboard.press("Control+n");
const slot = page.locator(".editor-slot.active");
const editor = slot.locator(".tiptap");
await editor.locator("h1").waitFor();
// Paginado estable: el número de hojas deja de cambiar.
let last = -1;
for (let i = 0; i < 40; i++) {
  const n = await slot.locator(".page-sheet").count();
  if (n === last && n > 1) break;
  last = n;
  await page.waitForTimeout(150);
}
out.readyMs = Date.now() - t0;
out.title = await editor.locator("h1").textContent();
out.sheets = await slot
  .locator(".page-sheet")
  .evaluateAll((els) =>
    els.map((e) => `${e.getAttribute("data-sheet-width")}x${e.getAttribute("data-sheet-height")}`),
  );
out.mathFields = await editor.locator("math-field").count();
out.calculations = await editor
  .locator(".calculation-block")
  .evaluateAll((els) =>
    els.map(
      (e) =>
        `${e.querySelector("input")?.value} = ${e.querySelector(".calculation-result")?.textContent}`,
    ),
  );
out.status = (await page.getByRole("contentinfo").textContent())?.replace(/\s+/g, " ").trim();

// Capturas: arriba, ecuaciones y la página horizontal.
await page.screenshot({ path: path.join(outDir, "demo-native-1.png") });
await editor.locator("h2").nth(1).scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(outDir, "demo-native-2.png") });
await editor.locator(".calculation-block").first().scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(outDir, "demo-native-3.png") });
await editor.locator(".page-start-marker").scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(outDir, "demo-native-4.png") });

// Cerrar: sin cambios no pregunta.
await editor.locator("h1").click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
out.askedToSave = await dont.isVisible({ timeout: 1000 }).catch(() => false);
if (out.askedToSave) await dont.click();
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
