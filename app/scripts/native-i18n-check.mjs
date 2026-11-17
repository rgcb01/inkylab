// Idioma de la interfaz (ADR-0009) en la app NATIVA. Uso (desde app/, con
// app.exe CERRADO):
//   node scripts/native-i18n-check.mjs <carpeta-capturas>
//
// 1. Lanza la app con depuración remota y anota los borradores del usuario.
// 2. Inicio › Configuración › English: comprueba lang, cinta, barra de estado
//    y el título del documento nuevo.
// 3. Un bloque de cálculo con «1/0»: el diagnóstico llega del núcleo Rust en
//    inglés (comando evaluate_expression con locale).
// 4. Captura y, si se pide, deja la app en inglés para el volcado UIA.
// 5. Cierra su documento con "Don't save" (borra solo su borrador), vuelve a
//    español y comprueba que los borradores del usuario siguen intactos.
//    Con --stay-english se detiene antes del paso 5.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const outDir = process.argv[2] ?? ".";
const stayEnglish = process.argv.includes("--stay-english");
const recovery = path.join(
  os.homedir(),
  "AppData",
  "Local",
  "com.engineeringnotebook.dev",
  "recovery",
);
const exe = path.resolve("..", "target", "release", "app.exe");
const out = {};
const drafts = () => fs.readdirSync(recovery).sort();
const before = drafts();
out.userDraftsBefore = before;

const running = await chromium.connectOverCDP("http://localhost:9333").catch(() => undefined);
if (!running) {
  spawn(exe, [], {
    detached: true,
    stdio: "ignore",
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9333" },
  }).unref();
}
let browser = running;
for (let i = 0; i < 100 && !browser; i++) {
  browser = await chromium.connectOverCDP("http://localhost:9333").catch(() => undefined);
  if (!browser) await new Promise((r) => setTimeout(r, 200));
}
const page = browser.contexts()[0].pages()[0];
await page.getByRole("tab", { name: /^(Inicio|Home)$/ }).waitFor();
await page.waitForTimeout(1000);

// 2. Inicio › Configuración › English.
const lang = () => page.evaluate(() => document.documentElement.lang);
if ((await lang()) !== "en") {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const file = page.getByRole("dialog", { name: "Archivo" });
  await file.getByRole("button", { name: "Configuración", exact: true }).click();
  await file.getByLabel("English").check();
  await page.keyboard.press("Escape");
}
out.htmlLang = await lang();
out.ribbonTabs = await page.getByRole("tab").allTextContents();

await page.keyboard.press("Control+n");
const slot = page.locator(".editor-slot.active");
await slot.locator(".tiptap").waitFor();
out.newTitle = (await page.locator(".document-tab").allTextContents()).at(-1)?.trim();
out.editorName = await slot.locator(".tiptap").getAttribute("aria-label");
out.statusBar = (await page.getByRole("contentinfo").textContent())?.replace(/\s+/g, " ").trim();

// 3. Diagnóstico del núcleo en inglés.
await page.getByRole("tab", { name: "Insert", exact: true }).click();
await page.getByRole("tabpanel").getByRole("button", { name: "Calculation", exact: true }).click();
const input = slot.locator(".calculation-expression");
await input.fill("1/0");
await page.waitForTimeout(600);
out.divByZero = await slot.locator(".calculation-result").textContent();
await input.fill("(10 - 2 * 3) / 2");
await page.waitForTimeout(600);
out.result = await slot.locator(".calculation-result").textContent();

// 4. Capturas.
await page.screenshot({ path: path.join(outDir, "i18n-native-english.png") });

if (!stayEnglish) {
  // 5. Cerrar el documento de prueba y volver a español.
  await slot.locator(".tiptap").click();
  await page.keyboard.press("Control+w");
  await page.getByRole("button", { name: "Don't save", exact: true }).click();
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "File", exact: true }).click();
  const file = page.getByRole("dialog", { name: "File" });
  await file.getByRole("button", { name: "Settings", exact: true }).click();
  await file.getByLabel("Español").check();
  await page.keyboard.press("Escape");
  out.htmlLangAfter = await lang();
  out.userDraftsAfter = drafts();
  out.userDraftsIntact = before.every((f) => out.userDraftsAfter.includes(f));
}
console.log(JSON.stringify(out, null, 2));
await browser.close();
