// Cálculo vivo (ADR-0007) en la app NATIVA, con el núcleo de Rust real.
// Uso (desde app/): node scripts/native-calculation-sheet-check.mjs <carpeta>
// Usa la app abierta con depuración remota (puerto 9333) o la lanza.
//
// Sobre un documento propio con R, I, V := I * R, P := V * I y P / V:
// 1. valores iniciales; 2. cambiar R recalcula V, P y P / V y no toca un
//    cálculo independiente; 3. un ciclo (I := P / 10) es diagnóstico en los
//    bloques del ciclo y en sus usuarios; deshacer lo arregla; 4. el
//    borrador en disco guarda `data-calc-id`; 5. cierra sin guardar.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? ".");
const recovery = path.join(
  os.homedir(),
  "AppData",
  "Local",
  "com.engineeringnotebook.dev",
  "recovery",
);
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

// Documento propio, en blanco, sin tocar la preferencia del usuario: se
// pega el contenido.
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
const docId = await page.evaluate(() =>
  [...document.querySelectorAll(".inspector-code")]
    .map((c) => c.textContent)
    .find((t) => /^[0-9a-f]{8}$/.test(t ?? "")),
);
const calc = (e) => `<div data-calculation data-expression="${e}"></div>`;
const html = ["P := V * I", "V := I * R", "R := 4.7", "I := 2.5", "P / V", "2 ^ 10"]
  .map(calc)
  .join("");
await editor.evaluate((el, h) => {
  const dt = new DataTransfer();
  dt.setData("text/html", h);
  el.dispatchEvent(
    new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
  );
}, html);

const results = async () => {
  await page.waitForTimeout(700);
  return editor
    .locator(".calculation-block")
    .evaluateAll((els) =>
      els.map(
        (e) =>
          `${e.querySelector("input").value} = ${e.querySelector(".calculation-result").textContent}`,
      ),
    );
};
out.initial = await results();

const input = (i) => editor.locator(".calculation-block").nth(i).locator("input");
await input(2).fill("R := 10");
out.afterR = await results();

await input(3).fill("I := P / 10");
out.cycle = await results();
await page.screenshot({ path: path.join(outDir, "calc-native-cycle.png") });
await input(3).fill("I := 2.5");
out.fixed = await results();
await page.screenshot({ path: path.join(outDir, "calc-native-sheet.png") });

// Borrador en disco con ids de cálculo.
let saved;
for (let i = 0; i < 40 && !saved; i++) {
  await page.waitForTimeout(1000);
  const f = fs.readdirSync(recovery).find((n) => docId && n.startsWith(docId));
  if (f) {
    const json = JSON.parse(fs.readFileSync(path.join(recovery, f), "utf8"));
    if (json.content?.includes("R := 10")) saved = json;
  }
}
out.draftCalcIds = saved ? (saved.content.match(/data-calc-id="[0-9a-f-]{36}"/g) ?? []).length : 0;

await editor.locator(".calculation-block").first().locator(".calculation-equals").click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
out.draftsAfter = fs.readdirSync(recovery);
console.log(JSON.stringify(out, null, 2));
await browser.close();
