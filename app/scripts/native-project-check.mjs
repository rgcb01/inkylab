// Proyecto (ADR-0008 §4, primera porción) — capa de archivos en la app
// NATIVA, con el plugin de filesystem real de Tauri (sin simular nada):
// crear la carpeta del proyecto, su `notebooks/` y el manifiesto, y
// leerlos de vuelta, exactamente como lo hace `projectFiles.ts`.
//
// El selector de carpeta de "Nuevo proyecto…"/"Abrir proyecto…" es un
// diálogo nativo del sistema operativo, fuera de la página — y a
// diferencia de otros scripts de esta carpeta, aquí NO se puede interceptar
// con un mock (se probó: `window.__TAURI_INTERNALS__.invoke` es de solo
// lectura en esta versión de Tauri, a propósito, por seguridad). El flujo
// de interfaz completo (diálogo → crear → listar → abrir) se prueba en
// Playwright con un Tauri simulado de principio a fin
// (tests/e2e/project.spec.ts); este script prueba la otra mitad: que el
// plugin de filesystem real funciona para una carpeta arbitraria del
// usuario (no solo la carpeta de datos de la app, ya probada en otras
// porciones) con las mismas llamadas que hace projectFiles.ts.
//
// Uso (desde app/): node scripts/native-project-check.mjs <carpeta-salida>
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? ".");
const exe = path.resolve("..", "target", "release", "app.exe");
const projectFolder = path.join(os.tmpdir(), `engnb-project-check-${Date.now()}`);
const out = { projectFolder };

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
await page.waitForTimeout(500);

// Las mismas llamadas que hace projectFiles.ts, pero invocadas directamente
// desde aquí (se puede LLAMAR el invoke real; solo no se puede reasignar).
const result = await page.evaluate(async (folder) => {
  const invoke = window.__TAURI_INTERNALS__.invoke;
  const join = (...parts) => parts.join("\\");
  const notebooksDir = join(folder, "notebooks");
  const manifestPath = join(folder, "manifest.json");
  const notebookPath = join(notebooksDir, "Cuaderno de prueba.engnb");

  await invoke("plugin:fs|mkdir", { path: folder, options: { recursive: true } });
  await invoke("plugin:fs|mkdir", { path: notebooksDir, options: { recursive: true } });

  const manifest = { schemaVersion: 1, name: "Proyecto de prueba" };
  const writeText = async (p, data) =>
    invoke("plugin:fs|write_text_file", new TextEncoder().encode(data), {
      headers: { path: encodeURIComponent(p), options: JSON.stringify(undefined) },
    });
  await writeText(manifestPath, JSON.stringify(manifest, null, 2));
  await writeText(
    notebookPath,
    JSON.stringify({
      schemaVersion: 5,
      id: "test-id",
      title: "Cuaderno de prueba",
      content: "<p></p>",
    }),
  );

  const decode = (arr) =>
    new TextDecoder("utf-8").decode(arr instanceof ArrayBuffer ? arr : Uint8Array.from(arr));

  const manifestExists = await invoke("plugin:fs|exists", {
    path: manifestPath,
    options: undefined,
  });
  const manifestRaw = await invoke("plugin:fs|read_text_file", {
    path: manifestPath,
    options: undefined,
  });
  const entries = await invoke("plugin:fs|read_dir", { path: notebooksDir, options: undefined });
  const notebookRaw = await invoke("plugin:fs|read_text_file", {
    path: notebookPath,
    options: undefined,
  });

  return {
    manifestExists,
    manifestRead: JSON.parse(decode(manifestRaw)),
    notebookEntries: entries.map((e) => e.name),
    notebookRead: JSON.parse(decode(notebookRaw)),
  };
}, projectFolder);

out.viaRealTauriFs = result;
// Lo mismo, pero mirado desde fuera (Node, acceso directo a disco): la
// escritura del Tauri real de verdad llegó al sistema de archivos, no solo
// a una respuesta simulada.
out.onDiskFromNode = {
  manifest: JSON.parse(fs.readFileSync(path.join(projectFolder, "manifest.json"), "utf8")),
  notebookFiles: fs.readdirSync(path.join(projectFolder, "notebooks")),
};

await page.screenshot({ path: path.join(outDir, "project-native.png") });

// Limpieza: nunca se abrió ni se tocó ningún documento del usuario; solo se
// borra la carpeta de prueba.
fs.rmSync(projectFolder, { recursive: true, force: true });
out.cleanedUp = !fs.existsSync(projectFolder);

console.log(JSON.stringify(out, null, 2));
await browser.close();
