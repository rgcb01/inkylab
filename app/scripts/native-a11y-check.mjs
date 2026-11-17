// Accesibilidad en la app NATIVA: árbol de UI Automation (lo que reciben
// NVDA y Narrador) y alto contraste emulado dentro del propio WebView2.
// Requiere app.exe con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/): node scripts/native-a11y-check.mjs <carpeta-salida>
//
// No activa Narrador ni cambia el alto contraste de Windows (son ajustes
// del sistema del usuario): el alto contraste se emula con CDP solo en la
// página. Crea UN documento de prueba y lo cierra con "No guardar".
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? ".");
const ps = (script, ...args) =>
  execFileSync(
    "powershell",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", `scripts/${script}`, ...args],
    { encoding: "utf8" },
  );
const browser = await chromium.connectOverCDP("http://localhost:9333");
const context = browser.contexts()[0];
const page = context.pages()[0];
const ed = page.locator(".editor-slot.active .tiptap");
const panel = page.getByRole("tabpanel");
const out = {};

await page.locator(".editor-slot.active .tiptap, [data-home-ready]").first().waitFor();
const before = await page.locator(".document-tab").count();
await page.keyboard.press("Control+n");
await ed.waitFor();
await page.keyboard.type("Ensayo de tracción", { delay: 3 });
await page.getByRole("tab", { name: "Inicio", exact: true }).click();
await panel.getByRole("button", { name: "Título 1", exact: true }).click();
await page.keyboard.press("End");
await page.keyboard.press("Enter");
await page.keyboard.type("La tensión es ", { delay: 3 });
await page.getByRole("tab", { name: "Matemáticas", exact: true }).click();
await panel.getByRole("button", { name: "Fracción", exact: true }).click();
await page.waitForTimeout(600);
await page.keyboard.type("F", { delay: 30 });
await page.keyboard.press("Tab");
await page.keyboard.type("A", { delay: 30 });
await page.waitForTimeout(400);
await page.getByRole("tab", { name: "Inicio", exact: true }).click();

// 1. Árbol de UI Automation.
const dump = path.join(outDir, "uia.txt");
ps("native-uia-dump.ps1", dump, "4000");
const lines = fs.readFileSync(dump, "utf8").split(/\r?\n/);
const has = (re) => lines.find((l) => re.test(l)) ?? null;
out.uiaNodes = lines.length;
out.ssmlMarksInTree = lines.filter((l) => l.includes("<mark")).length;
out.equation = has(/\|Edit\|Ecuación/);
out.ribbonPanel = has(/\|(Pane|Group|Custom|TabItem)\|Inicio\|$/)
  ? "nombrado"
  : has(/\|Pane\|Inicio/);
out.inspectorHandle = has(/Ancho del inspector/);
out.navHandle = has(/Ancho del panel de navegación/);
out.statusBar = has(/Barra de estado/);
out.unnamedThumbs = lines.filter((l) => /\|Thumb\|\|/.test(l)).length;

// 2. Alto contraste emulado en el WebView2 real (oscuro).
const cdp = await context.newCDPSession(page);
await cdp.send("Emulation.setEmulatedMedia", {
  features: [
    { name: "forced-colors", value: "active" },
    { name: "prefers-color-scheme", value: "dark" },
  ],
});
await page.keyboard.press("Escape");
await ed.locator("p").last().click();
await page.keyboard.press("End");
await page.keyboard.press("Control+b");
await page.keyboard.type(" negrita", { delay: 5 });
await page.waitForTimeout(400);
ps("native-window-capture.ps1", path.join(outDir, "a11y-native-forced-colors.png"));
out.forcedColorsHighlight = await page.evaluate(() => {
  const probe = document.createElement("div");
  probe.style.cssText = "forced-color-adjust:none;background:Highlight";
  document.body.append(probe);
  const hl = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const bold = document.querySelector('.ribbon-content button[aria-label="Negrita"]');
  const tab = document.querySelector('[role="tab"][aria-selected="true"]');
  return {
    boldPressed: bold?.getAttribute("aria-pressed"),
    boldIsHighlight: bold ? getComputedStyle(bold).backgroundColor === hl : null,
    activeTabIsHighlight: tab ? getComputedStyle(tab).backgroundColor === hl : null,
  };
});
await cdp.send("Emulation.setEmulatedMedia", { features: [] });

// 3. Cerrar SOLO el documento de prueba, descartándolo.
await ed.click();
await page.keyboard.press("Control+w");
await page.getByRole("button", { name: "No guardar" }).click();
await page.waitForTimeout(400);
out.closed = (await page.locator(".document-tab").count()) === before;
console.log(JSON.stringify(out, null, 1));
await browser.close();
