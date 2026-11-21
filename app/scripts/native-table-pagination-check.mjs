// Tablas que se parten entre hojas (M05, continuación) en la app NATIVA.
// Uso (desde app/): node scripts/native-table-pagination-check.mjs <carpeta>
// Usa la app abierta con depuración remota (puerto 9333) o la lanza.
//
// Pega una tabla de 40 filas (no cabe en una hoja A4), comprueba que se
// reparte en varias hojas sin perder ninguna fila, captura la vista y
// exporta a PDF con el comando real de la app (export_pdf, PrintToPdf de
// WebView2) para ver el salto real, no el de Playwright.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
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

const rows = Array.from(
  { length: 40 },
  (_, r) =>
    `<tr><td><p>Fila ${r + 1}: resultado del ensayo número ${r + 1}, con un texto algo más largo para que ocupe su línea entera.</p></td></tr>`,
).join("");
const html = `<h1>Resultados</h1><table><tbody><tr><th><p>Resultado</p></th></tr>${rows}</tbody></table>`;
await editor.evaluate((el, h) => {
  const dt = new DataTransfer();
  dt.setData("text/html", h);
  el.dispatchEvent(
    new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
  );
}, html);
await page.waitForTimeout(700);

out.rowCount = await editor.locator("table tr").count(); // 41: encabezado + 40
out.sheetCount = await slot.locator(".page-sheet").count();
out.rowTexts = {
  first: await editor.locator("table tr").nth(1).textContent(),
  last: await editor.locator("table tr").last().textContent(),
};
await page.screenshot({ path: path.join(outDir, "table-pagination-native.png") });

// Desplazarse a donde cae el corte (primera fila con la clase page-start)
// y capturar esa zona para verla de verdad.
const brokenRow = editor.locator("table tr.page-start").first();
if (await brokenRow.count()) {
  await brokenRow.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(outDir, "table-pagination-native-break.png") });
  out.brokenRowText = await brokenRow.textContent();
}

// PDF real con el comando de la app (PrintToPdf de WebView2).
const pdfPath = path.join(outDir, "table-pagination-native.pdf");
out.exportError = await page.evaluate(
  (p) =>
    window.__TAURI_INTERNALS__
      .invoke("export_pdf", { path: p, widthIn: 210 / 25.4, heightIn: 297 / 25.4 })
      .then(() => null)
      .catch((e) => String(e)),
  pdfPath,
);
out.pdfBytes = fs.existsSync(pdfPath) ? fs.statSync(pdfPath).size : 0;

// Cerrar sin guardar.
await editor.locator("h1").click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
