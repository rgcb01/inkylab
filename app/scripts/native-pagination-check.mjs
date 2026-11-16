// M05 — comprobación de la paginación en la app NATIVA (WebView2 real).
// Requiere app.exe corriendo con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/): node scripts/native-pagination-check.mjs <carpeta-capturas>
//
// Crea UN documento de prueba propio (Ctrl+N) y al final lo cierra con
// "No guardar": solo se descarta su propio borrador. Los documentos y
// borradores del usuario no se tocan.
import { chromium } from "playwright-core";
import path from "node:path";

const outDir = process.argv[2] ?? ".";
const browser = await chromium.connectOverCDP("http://localhost:9333");
const page = browser.contexts()[0].pages()[0];
const slot = page.locator(".editor-slot.active");
const indicator = page.locator('[data-testid="page-indicator"]');
const out = {};

const para = (i) =>
  `<p>Párrafo ${i}: la constante de tiempo del circuito RC se mide sobre la curva de carga del capacitor con el osciloscopio.</p>`;
const paste = (html) =>
  slot.locator(".tiptap").evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
const pagesNow = async () => Number((await indicator.textContent()).match(/de (\d+)/)[1]);
const stable = async () => {
  let last = -1;
  for (let i = 0; i < 40; i++) {
    const n = await pagesNow();
    if (n === last) return n;
    last = n;
    await page.waitForTimeout(100);
  }
  return last;
};
/** Unidades fuera del área útil de las hojas (debe ser 0). */
const outside = (marginMm) =>
  slot.evaluate((s, m) => {
    const scale = s.getBoundingClientRect().width / ((210 * 96) / 25.4);
    const mm = (m * 96) / 25.4;
    const sheets = [...s.querySelectorAll(".page-sheet")].map((e) => e.getBoundingClientRect());
    let bad = 0;
    for (const u of s.querySelectorAll(
      ".tiptap > :not(ul):not(ol), .tiptap > ul > li, .tiptap > ol > li",
    )) {
      const r = u.getBoundingClientRect();
      const pad = u.classList.contains("page-start")
        ? parseFloat(getComputedStyle(u).paddingTop) * scale
        : 0;
      if (
        !sheets.some(
          (sh) => r.top + pad >= sh.top + mm * scale - 1 && r.bottom <= sh.bottom - mm * scale + 1,
        )
      )
        bad++;
    }
    return bad;
  }, marginMm);
/** Tareas largas (>50 ms) del hilo principal mientras se escribe. */
const typingLongTasks = async (text) => {
  await page.evaluate(() => {
    window.__lt = [];
    window.__ltObs = new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => window.__lt.push(e.duration)),
    );
    window.__ltObs.observe({ type: "longtask" });
  });
  const t0 = Date.now();
  await page.keyboard.type(text, { delay: 30 });
  await page.waitForTimeout(300);
  const lt = await page.evaluate(() => (window.__ltObs.disconnect(), window.__lt));
  return {
    ms: Date.now() - t0,
    longTasks: lt.length,
    maxLongTaskMs: Math.round(Math.max(0, ...lt)),
  };
};

await page.locator(".editor-slot.active .tiptap, [data-home-ready]").first().waitFor();
await page.keyboard.press("Control+n");
await slot.locator(".tiptap").waitFor();
const before = await page.locator(".document-tab").count();

// 1) Contenido de ~5 páginas.
await paste(
  `<h1>Informe de práctica</h1>${Array.from({ length: 70 }, (_, i) => para(i + 1)).join("")}`,
);
out.pages = await stable();
out.sheets = await slot.locator(".page-sheet").count();
out.outsideNormal = await outside(25.4);

// 2) Escribir al final y salto de página manual.
await page.waitForTimeout(250);
await page.keyboard.press("Control+End");
await page.keyboard.press("Enter");
out.typingAtEnd = await typingLongTasks("Conclusiones de la práctica");
await page.keyboard.press("Control+Enter");
await page.keyboard.type("Anexo A");
out.afterBreak = await indicator.textContent();
out.outsideAfterBreak = await outside(25.4);

// 3) Vista de varias hojas al 50 %.
const zoomInput = page.getByRole("textbox", { name: "Porcentaje de zoom" });
await zoomInput.fill("50");
await zoomInput.press("Enter");
await page.waitForTimeout(300);
await slot.locator(".page-sheet").nth(3).scrollIntoViewIfNeeded();
out.outsideAt50 = await outside(25.4);
await page.screenshot({ path: path.join(outDir, "m05-native-pages.png") });
await page.keyboard.press("Control+0");

// 4) Documento largo (~30 páginas): tiempo hasta paginar y escritura.
await slot.locator(".tiptap").click();
await page.keyboard.press("Control+Home");
const t0 = Date.now();
await paste(Array.from({ length: 400 }, (_, i) => para(i + 100)).join(""));
out.bigPages = await stable();
out.bigPaginateMs = Date.now() - t0;
out.outsideBig = await outside(25.4);
await page.keyboard.press("Control+Home");
out.typingBigDocStart = await typingLongTasks("Texto al inicio de un documento largo");

// Cerrar SOLO el documento de prueba, descartándolo.
await page.keyboard.press("Control+w");
await page.getByRole("button", { name: "No guardar" }).click();
await page.waitForTimeout(300);
out.closed = (await page.locator(".document-tab").count()) === before - 1;

console.log(JSON.stringify(out, null, 1));
await browser.close();
