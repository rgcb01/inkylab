// Unidades (ADR-0007 §6) en la app NATIVA, con el núcleo de Rust real.
// Uso (desde app/): node scripts/native-units-check.mjs <carpeta>
// Usa la app abierta con depuración remota (puerto 9333) o la lanza.
//
// Sobre un documento propio: kΩ y mA se combinan en V; una fuerza y una
// energía con unidades mixtas; una suma de unidades incompatibles (m + s)
// como diagnóstico; una velocidad km/h a m/s; y el inspector con unidad y
// dimensión. Cierra sin guardar.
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

const calc = (e) => `<div data-calculation data-expression="${e}"></div>`;
const html = [
  "R := 4.7 kΩ",
  "I := 2.5 mA",
  "V := I * R",
  "F := 75 kg * 9.81 m/s^2",
  "v := 36 km / 1 h",
  "E := 1/2 * 75 kg * v^2",
  "2 m + 3 s",
  "sqrt(16 m^2)",
]
  .map(calc)
  .join("");
await editor.evaluate((el, h) => {
  const dt = new DataTransfer();
  dt.setData("text/html", h);
  el.dispatchEvent(
    new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
  );
}, html);
await page.waitForTimeout(700);

out.results = await editor
  .locator(".calculation-block")
  .evaluateAll((els) =>
    els.map(
      (e) =>
        `${e.querySelector("input").value} = ${e.querySelector(".calculation-result").textContent}`,
    ),
  );
await page.screenshot({ path: path.join(outDir, "units-native.png") });

// Inspector: unidad y dimensión del bloque V.
await editor.locator(".calculation-block").nth(2).locator(".calculation-equals").click();
out.inspectorUnit = await page
  .getByRole("complementary", { name: /Propiedades del documento|Document properties/ })
  .locator("code")
  .allTextContents();

// Cerrar sin guardar.
await editor.locator(".calculation-block").first().locator(".calculation-equals").click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
