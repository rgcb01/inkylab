// Páginas con formato propio (ADR-0008, esquema 3) en la app NATIVA, en
// cualquiera de los dos idiomas de la interfaz. Uso (desde app/):
//   node scripts/native-page-sections-check.mjs <carpeta-salida>
// Si la app ya está abierta con depuración remota (puerto 9333) se usa esa;
// si no, se lanza.
//
// 1. Crea un documento propio: portada, Insertar › Página nueva, texto;
//    Inspector › Esta página › Horizontal; pie «Hoja {página} de {páginas}».
// 2. Espera al autoguardado y lee el borrador del disco: esquema 3,
//    `orientation` y la marca `data-page-start` con su orientación e id.
// 3. Exporta a PDF con el comando real (`export_pdf`, PrintToPdf de
//    WebView2) a la carpeta de salida y deja captura de la vista.
// 4. Cierra sus documentos («Sin título N» / «Untitled N») con "No guardar"
//    (borra solo sus borradores). No toca documentos con otro título.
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
const out = { draftsBefore: fs.readdirSync(recovery) };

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
const insertTab = () => page.getByRole("tab", { name: /^(Insertar|Insert)$/ });
const panel = () => page.getByRole("tabpanel");

await page.keyboard.press("Control+n");
const slot = page.locator(".editor-slot.active");
await slot.locator(".tiptap").waitFor();
const docId = await page.evaluate(() =>
  [...document.querySelectorAll(".inspector-code")]
    .map((c) => c.textContent)
    .find((t) => /^[0-9a-f]{8}$/.test(t ?? "")),
);
await page.keyboard.type("Portada: informe de ensayo de tracción.", { delay: 2 });
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Página nueva|New page)$/ })
  .click();
await page.keyboard.type(
  "Tabla apaisada: esta página es horizontal y su texto usa todo el ancho de la hoja de 297 mm.",
  { delay: 2 },
);
await page.locator("#inspector-this-page-orientation").selectOption("landscape");
await insertTab().click();
await panel()
  .getByRole("button", { name: /^(Pie de página|Footer)$/ })
  .click();
await page
  .getByRole("textbox", { name: /^(Pie de página, derecha|Footer, right)$/ })
  .fill("Hoja {página} de {páginas}");
await page.waitForTimeout(600);
out.marker = await slot.locator(".page-start-marker").textContent();
out.sheets = await slot
  .locator(".page-sheet")
  .evaluateAll((els) =>
    els.map((e) => `${e.getAttribute("data-sheet-width")}x${e.getAttribute("data-sheet-height")}`),
  );
await page.screenshot({ path: path.join(outDir, "pages-native-landscape.png") });

// 2. Borrador en disco (autoguardado cada 15 s).
let saved;
for (let i = 0; i < 40 && !saved; i++) {
  await page.waitForTimeout(1000);
  const f = fs.readdirSync(recovery).find((n) => docId && n.startsWith(docId));
  if (f) {
    const json = JSON.parse(fs.readFileSync(path.join(recovery, f), "utf8"));
    if (json.content?.includes("data-page-orientation")) saved = json;
  }
}
out.draftSchemaVersion = saved?.schemaVersion;
out.draftOrientation = saved?.orientation;
out.draftMarker = saved?.content.match(/<div[^>]*data-page-start[^>]*>/)?.[0];

// 3. PDF con el comando real.
const pdfPath = path.join(outDir, "pages-native-mixed.pdf");
out.exportError = await page.evaluate(
  (p) =>
    window.__TAURI_INTERNALS__
      .invoke("export_pdf", { path: p, widthIn: 210 / 25.4, heightIn: 297 / 25.4 })
      .then(() => null)
      .catch((e) => String(e)),
  pdfPath,
);
out.pdfBytes = fs.existsSync(pdfPath) ? fs.statSync(pdfPath).size : 0;

// 4. Cerrar los documentos de prueba sin guardar.
for (let guard = 0; guard < 10; guard++) {
  const mine = page.locator(".document-tab").filter({ hasText: /^\s*(Sin título|Untitled) \d+/ });
  if ((await mine.count()) === 0) break;
  await mine.first().click();
  await slot.locator(".tiptap").click();
  await page.keyboard.press("Control+w");
  const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
  if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
  await page.waitForTimeout(500);
}
out.tabsAfter = await page.locator(".document-tab").allTextContents();
out.draftsAfter = fs.readdirSync(recovery);
console.log(JSON.stringify(out, null, 2));
await browser.close();
