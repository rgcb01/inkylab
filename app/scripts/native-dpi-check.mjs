// D05 — comprobación del escalado (DPI) en la app NATIVA (WebView2 real).
//
// Uso (desde app/, con target/release/app.exe compilado y sin otra
// instancia abierta):
//   node scripts/native-dpi-check.mjs <carpeta-capturas>
//
// Para cada escala lanza app.exe con
//   --force-device-scale-factor=<escala>  (lo que haría Windows al 125/150/200 %)
// coloca la ventana en 1920×1080 px físicos (un monitor 1080p maximizado)
// y mide dentro de la página: tamaño CSS resultante, desbordamiento,
// barra de estado visible, ancho real de la página A4 y paneles visibles.
// Guarda una captura por escala. Solo lee: no crea, cierra ni guarda
// documentos (los borradores recuperados del usuario quedan intactos).
import { spawn, execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright-core";

const outDir = process.argv[2] ?? ".";
const exe = path.resolve("../target/release/app.exe");
const PORT = 9335;
const scales = [1, 1.25, 1.5, 2];

function placeWindow(pid, width, height) {
  // SetWindowPos sobre la ventana principal del proceso (solo la nuestra).
  const ps = `
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class W { [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f); }
"@
$p = Get-Process -Id ${pid}
for ($i = 0; $i -lt 50 -and $p.MainWindowHandle -eq 0; $i++) { Start-Sleep -Milliseconds 100; $p.Refresh() }
[W]::SetWindowPos($p.MainWindowHandle, [IntPtr]::Zero, 0, 0, ${width}, ${height}, 0x0044) | Out-Null`;
  execFileSync("powershell", ["-NoProfile", "-Command", ps]);
}

async function connect() {
  for (let i = 0; i < 100; i++) {
    try {
      return await chromium.connectOverCDP(`http://localhost:${PORT}`);
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  throw new Error("CDP no respondió");
}

const results = [];
for (const scale of scales) {
  const child = spawn(exe, [], {
    env: {
      ...process.env,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT} --force-device-scale-factor=${scale}`,
    },
    stdio: "ignore",
  });
  try {
    const browser = await connect();
    const page = browser.contexts()[0].pages()[0];
    await page
      .locator(".editor-slot.active .tiptap, [data-home-ready]")
      .first()
      .waitFor({ timeout: 15000 });
    placeWindow(child.pid, 1920, 1080);
    await page.waitForTimeout(1200);
    const m = await page.evaluate(() => {
      const de = document.documentElement;
      const status = document.querySelector(".status-bar")?.getBoundingClientRect();
      const slot = document.querySelector(".editor-slot.active")?.getBoundingClientRect();
      return {
        css: `${innerWidth}×${innerHeight}`,
        dpr: devicePixelRatio,
        overflowX: de.scrollWidth - de.clientWidth,
        overflowY: de.scrollHeight - de.clientHeight,
        statusVisible: !!status && status.bottom <= innerHeight + 1 && status.top >= 0,
        pageWidthPx: slot ? Math.round(slot.width) : null,
        nav: !!document.querySelector(".nav-pane"),
        inspector: !!document.querySelector(".inspector"),
      };
    });
    const out = path.join(outDir, `d05-native-${Math.round(scale * 100)}.png`);
    await page.screenshot({ path: out });
    results.push({ scale: `${Math.round(scale * 100)} %`, ...m, captura: path.basename(out) });
    await browser.close();
  } finally {
    child.kill();
    await new Promise((r) => setTimeout(r, 1500));
  }
}
console.table(results);
