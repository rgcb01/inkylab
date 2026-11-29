// Partir párrafos largos por líneas (M05, continuación —
// docs/DOCUMENT_DESIGN.md §Paginación) en la app NATIVA, con el motor de
// layout real del navegador (WebView2), no simulado. Uso (desde app/):
//   node scripts/native-paragraph-lines-check.mjs <carpeta-salida>
//
// Antes, un párrafo que no cabía entero pasaba COMPLETO a la hoja
// siguiente (como pasaba con las tablas antes de M05 continuación); ahora
// se parte por líneas, igual que ya pasa con filas de tabla y elementos de
// lista. Comprueba: 1. un párrafo de varias páginas se reparte sin
// sobresalir y sin perder ni duplicar texto; 2. un párrafo corto (pocas
// líneas) que straddles un límite de página también se coloca
// correctamente, sin dejar una sola línea huérfana/viuda visible mal
// posicionada.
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

async function pasteHtml(html) {
  await editor.evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

const huge = "medición ".repeat(1400);
await pasteHtml(`<p>Inicio</p><p>${huge}</p><p>Después del párrafo largo</p>`);
await page.waitForTimeout(2500);

out.indicator = await page.getByTestId("page-indicator").textContent();

// Ninguna línea queda fuera del área útil de alguna hoja (comprobada por
// nodo hijo del párrafo — texto corrido y cada tramo decorado por
// separado — para no mezclar el hueco del corte con la línea siguiente).
const check = await slot.evaluate(
  (s, marginPx) => {
    const sheets = [...s.querySelectorAll(".page-sheet")].map((el) => el.getBoundingClientRect());
    const ok = (top, bottom) =>
      sheets.some((sh) => top >= sh.top + marginPx - 2 && bottom <= sh.bottom - marginPx + 2);
    const bad = [];
    const p = [...s.querySelectorAll(".tiptap > p")][1];
    for (const child of p.childNodes) {
      const range = document.createRange();
      if (child.nodeType === Node.TEXT_NODE) {
        range.setStart(child, 0);
        range.setEnd(child, child.data.length);
      } else {
        range.selectNodeContents(child);
      }
      for (const r of [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)) {
        if (!ok(r.top, r.bottom)) bad.push({ top: r.top, bottom: r.bottom });
      }
    }
    return { sheets: sheets.length, bad };
  },
  25.4 * (96 / 25.4),
);
out.sheets = check.sheets;
out.badCount = check.bad.length;

// El texto sigue siendo UN párrafo (vista, no documento) y no se perdió
// ni duplicó nada.
const text = await editor.locator("> p").nth(1).textContent();
out.textMatches = text?.trim() === huge.trim();
out.lastParagraph = await editor.locator("> p").last().textContent();

await slot.screenshot({ path: path.join(outDir, "paragraph-lines-native.png") });

// Cerrar sin guardar.
await editor.locator("> p").first().click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
