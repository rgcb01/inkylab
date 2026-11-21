// Pendiente/obsoleto (ADR-0007 §5) en la app NATIVA, sin simular nada: el
// núcleo real (sheet.rs) tarda muy poco, pero el plugin espera DEBOUNCE_MS
// (150ms, CalculationExtension.ts) tras la última tecla antes de mandarle
// el documento — una ventana real en la que el bloque editado debe verse
// "pending" y sus dependientes "stale" antes de que llegue el resultado
// nuevo. Uso (desde app/): node scripts/native-calculation-pending-check.mjs <carpeta>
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

async function addCalc(source) {
  await page.getByRole("tab", { name: /^(Insertar|Insert)$/, exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: /^(Cálculo|Calculation)$/, exact: true })
    .click();
  const input = editor.locator(".calculation-block").last().locator("input");
  await input.click();
  await input.pressSequentially(source);
}

await addCalc("R := 4.7");
await addCalc("V := R * 2");

const blocks = editor.locator(".calculation-block");
await blocks.nth(1).locator(".calculation-result").filter({ hasText: "9.4" }).waitFor();
out.initial = {
  r: await blocks.nth(0).locator(".calculation-result").textContent(),
  v: await blocks.nth(1).locator(".calculation-result").textContent(),
};

// Editar R: una sola tecla, y mirar las clases EN EL MISMO INSTANTE (antes
// de que venza el debounce de 150ms) — nada simulado, es la demora real del
// plugin, no del núcleo.
const rInput = blocks.nth(0).locator("input");
await rInput.click();
await rInput.press("End");
await rInput.press("0");
out.immediatelyAfterKeystroke = {
  rClass: await blocks.nth(0).getAttribute("class"),
  vClass: await blocks.nth(1).getAttribute("class"),
  rText: await blocks.nth(0).locator(".calculation-result").textContent(),
  vText: await blocks.nth(1).locator(".calculation-result").textContent(),
};
await slot.screenshot({ path: path.join(outDir, "calculation-pending-native.png") });

// Esperar a que llegue el resultado nuevo del núcleo real: se limpian los
// dos estados transitorios y el texto se actualiza (mismo valor, "4.70").
await blocks.nth(0).locator(".calculation-result").filter({ hasText: "4.7" }).waitFor();
await page.waitForTimeout(100);
out.afterResolution = {
  rClass: await blocks.nth(0).getAttribute("class"),
  vClass: await blocks.nth(1).getAttribute("class"),
  rText: await blocks.nth(0).locator(".calculation-result").textContent(),
  vText: await blocks.nth(1).locator(".calculation-result").textContent(),
};

// Cerrar sin guardar.
await editor.locator(".calculation-block").first().click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
