// Tiempo hasta "listo para interactuar" del binario nativo — complementa
// tools/perf/measure-native.ps1 (que mide hasta que la ventana tiene título).
//
// Uso (desde app/, con app.exe cerrado):
//   node scripts/measure-ready.mjs [corridas=3] [ruta app.exe]
//
// Por corrida: lanza app.exe con depuración remota de WebView2, se conecta
// por CDP en cuanto el puerto responde y espera a que la interfaz esté
// lista: el ribbon hidratado (botón Negrita presente) y además, si
// hay documentos abiertos (p. ej. borradores recuperados), un editor
// Tiptap editable activo; si no hay documentos, la pantalla de inicio.
// Reporta (a) ms desde el lanzamiento del proceso medido por este script y
// (b) `performance.now()` dentro de la página en ese momento (ms desde el
// inicio de la navegación del WebView, sin el costo de arrancar el proceso).
// La conexión CDP añade algo de latencia a (a): es una cota superior.
import { spawn, execSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright-core";

const runs = Number(process.argv[2] ?? 3);
const exe = path.resolve(process.argv[3] ?? "../target/release/app.exe");
const PORT = 9334;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kill = () => {
  try {
    execSync("taskkill /IM app.exe /F", { stdio: "ignore" });
  } catch {
    /* no estaba corriendo */
  }
};

const results = [];
for (let i = 1; i <= runs; i++) {
  kill();
  await sleep(1500);
  const t0 = performance.now();
  const child = spawn(exe, [], {
    env: {
      ...process.env,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}`,
    },
    detached: true,
    stdio: "ignore",
  });
  child.unref();
  let browser;
  while (!browser) {
    try {
      browser = await chromium.connectOverCDP(`http://localhost:${PORT}`, { timeout: 500 });
    } catch {
      await sleep(25);
    }
    if (performance.now() - t0 > 30000) throw new Error("CDP no respondió en 30 s");
  }
  let page;
  while (!page) {
    page = browser
      .contexts()[0]
      ?.pages()
      .find((p) => p.url().startsWith("http://tauri"));
    if (!page) await sleep(10);
  }
  const inPage = await page.waitForFunction(
    () => {
      // Cinta hidratada desde el registro: su botón Negrita existe. (Hasta
      // el refinamiento R03 se usaba "Nuevo documento" habilitado, que ya
      // no está en Inicio: pasó a la vista Archivo.)
      const ribbonReady = !!document.querySelector('.ribbon-content button[aria-label="Negrita"]');
      if (!ribbonReady) return false;
      // Listo = editor activo editable, o la pantalla de inicio marcada como
      // lista (`data-home-ready`, que la app pone solo DESPUÉS de terminar
      // la recuperación de borradores — si no, "listo" se dispararía antes
      // de que los documentos recuperados aparezcan).
      const editorReady = !!document.querySelector(
        ".editor-slot.active .tiptap[contenteditable='true']",
      );
      const homeReady = !!document.querySelector("[data-home-ready]");
      return editorReady || homeReady ? performance.now() : false;
    },
    undefined,
    { timeout: 30000, polling: 5 },
  );
  const readyMs = Math.round(performance.now() - t0);
  const pageMs = Math.round(await inPage.jsonValue());
  const docs = await page.evaluate(() => document.querySelectorAll(".document-tab-wrapper").length);
  results.push({ run: i, readyMs, pageMs, docs });
  console.log(
    `corrida ${i}: listo ${readyMs} ms desde lanzamiento | ${pageMs} ms en página | ${docs} documentos`,
  );
  await browser.close().catch(() => {});
}
kill();
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
console.log(
  `mediana: listo ${median(results.map((r) => r.readyMs))} ms desde lanzamiento | ` +
    `${median(results.map((r) => r.pageMs))} ms en página`,
);
