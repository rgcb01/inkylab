// Capítulos y alcances (ADR-0008 resto del punto 1; ADR-0007 §3) en la app
// NATIVA, con el núcleo de Rust real. Uso (desde app/):
//   node scripts/native-chapters-check.mjs <carpeta>
// Usa la app abierta con depuración remota (puerto 9333) o la lanza.
//
// Documento propio: Vref := 12 (global) fuera de cualquier capítulo;
// capítulo "Ensayo A" con R, I, V (privados); capítulo "Ensayo B" con los
// MISMOS nombres y otros valores. Comprueba: 1. V de A y V de B son
// independientes (prueba de aceptación de ADR-0007 en dos capítulos);
// 2. ambos ven Vref (global); 3. cambiar la R de A no toca a B;
// 4. el borrador en disco guarda las marcas de capítulo y, al reescribirse,
//    la global con el atributo actual (`data-visibility`, esquema 6 —
//    aunque se pegó con el `data-global` del esquema 5, prueba la
//    migración);
// 5. cierra sin guardar.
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

// Documento propio, en blanco (sin tocar la preferencia del usuario).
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

const calc = (e, g = false) =>
  `<div data-calculation data-expression="${e}"${g ? ' data-global="true"' : ""}></div>`;
const chapter = (t) => `<div data-chapter-start data-chapter-title="${t}"></div>`;
const html =
  calc("Vref := 12", true) +
  chapter("Ensayo A") +
  calc("R := 4.7") +
  calc("I := 2.5") +
  calc("V := I * R") +
  calc("Vref - V") +
  chapter("Ensayo B") +
  calc("R := 10") +
  calc("I := 3") +
  calc("V := I * R") +
  calc("Vref - V");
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
out.chapterTitles = await editor
  .locator(".chapter-title-input")
  .evaluateAll((els) => els.map((e) => e.value));
out.navChapters = await page
  .getByRole("navigation", { name: /Navegación|Navigation/ })
  .getByRole("button", { name: /Ensayo/ })
  .allTextContents();

// Cambiar la R del capítulo A (bloque 1, tras Vref) no debe tocar B.
const input = (i) => editor.locator(".calculation-block").nth(i).locator("input");
await input(1).fill("R := 47");
out.afterChangingA = await results();

// Borrador en disco con las marcas de capítulo y la global.
let saved;
for (let i = 0; i < 40 && !saved; i++) {
  await page.waitForTimeout(1000);
  const f = fs.readdirSync(recovery).find((n) => docId && n.startsWith(docId));
  if (f) {
    const json = JSON.parse(fs.readFileSync(path.join(recovery, f), "utf8"));
    if (json.content?.includes("data-chapter-start")) saved = json;
  }
}
out.draftSchemaVersion = saved?.schemaVersion;
out.draftChapterMarks = (saved?.content.match(/data-chapter-start[^>]*>/g) ?? []).map((s) =>
  s.replace(/data-chapter-id="[^"]+"/, 'data-chapter-id="…"'),
);
out.draftHasGlobal = saved?.content.includes('data-visibility="global"') ?? false;

await page.screenshot({ path: path.join(outDir, "chapters-native.png") });

// Cerrar sin guardar.
await editor.locator(".calculation-block").first().locator(".calculation-equals").click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
