// Referencia calificada explícita `capítulo.nombre` (ADR-0007 §3, quinta
// porción) en la app NATIVA, con el núcleo real (sin simular nada): nombra
// la pública de un capítulo que no es ni el propio ni una global. Uso
// (desde app/): node scripts/native-calculation-qualified-ref-check.mjs <carpeta>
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

async function toEnd() {
  await editor.locator("> p").first().click();
  await page.keyboard.press("Control+End");
}

async function addChapter(title) {
  await toEnd();
  await page.getByRole("tab", { name: /^(Insertar|Insert)$/, exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: /^(Capítulo nuevo|New chapter)$/, exact: true })
    .click();
  const input = editor.locator(".chapter-title-input").last();
  await input.click();
  await input.pressSequentially(title);
}

async function addCalc(source) {
  await toEnd();
  await page.getByRole("tab", { name: /^(Insertar|Insert)$/, exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: /^(Cálculo|Calculation)$/, exact: true })
    .click();
  const input = editor.locator(".calculation-block").last().locator("input");
  await input.click();
  await input.pressSequentially(source);
}

// Dos capítulos con título de un solo nombre; el segundo usa la pública del
// primero con una referencia calificada, además de la suya propia.
await addChapter("EnsayoA");
await addCalc("R := 4.7");
await addChapter("EnsayoB");
await addCalc("R := 10");
await addCalc("total := EnsayoA.R + R");

const blocks = editor.locator(".calculation-block");
await blocks.nth(2).locator(".calculation-result").filter({ hasText: "14.7" }).waitFor();
out.qualifiedWorks = await blocks.nth(2).locator(".calculation-result").textContent();

// Capítulo que no existe: diagnóstico, no un valor inventado.
const totalInput = blocks.nth(2).locator("input");
await totalInput.click();
await totalInput.press("End");
for (let i = 0; i < "total := EnsayoA.R + R".length; i++) await totalInput.press("Backspace");
await totalInput.pressSequentially("total := NoExiste.R");
await page.waitForTimeout(600);
out.unknownChapter = await blocks.nth(2).locator(".calculation-result").textContent();

await slot.screenshot({ path: path.join(outDir, "calculation-qualified-ref-native.png") });

// Cerrar sin guardar.
await editor.locator(".calculation-block").first().click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
