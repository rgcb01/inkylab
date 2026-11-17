// Teclas de acceso de la cinta (Alt) en la app NATIVA, con pulsaciones
// REALES de Windows (scripts/native-keys.ps1, SendInput): Alt solo pasa
// por el "modo menú" de Win32 antes de llegar a WebView2, cosa que las
// teclas simuladas por CDP no ejercitan. Requiere app.exe con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/): node scripts/native-keytips-check.mjs <carpeta-capturas>
//
// Crea UN documento de prueba propio y lo cierra con "No guardar". No toca
// documentos ni borradores del usuario.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import path from "node:path";

const outDir = process.argv[2] ?? ".";
const keys = (...k) =>
  execFileSync("powershell", ["-NoProfile", "-File", "scripts/native-keys.ps1", ...k], {
    stdio: "inherit",
  });
const browser = await chromium.connectOverCDP("http://localhost:9333");
const page = browser.contexts()[0].pages()[0];
const editor = page.locator(".editor-slot.active .tiptap");
const layer = page.getByTestId("keytips");
const level = async () => ((await layer.count()) ? layer.getAttribute("data-level") : "off");
const out = {};

await page.locator(".editor-slot.active .tiptap, [data-home-ready]").first().waitFor();
await page.keyboard.press("Control+n");
await editor.waitFor();
const before = await page.locator(".document-tab").count();
await page.keyboard.type("Uno", { delay: 5 });

// 1) Alt real: aparecen las letras de las pestañas; el foco sigue en la página.
keys("ALT");
await page.waitForTimeout(200);
out.altShowsTabs = await level();
out.badges = await layer.locator(".keytip").allTextContents();
out.editorStillFocused = await editor.evaluate((el) => el === document.activeElement);
await page.screenshot({ path: path.join(outDir, "keytips-native-tabs.png") });

// 2) N (Insertar) → letras de comandos; S → salto de página.
keys("N");
await page.waitForTimeout(200);
out.afterN = await level();
out.insertSelected = await page
  .getByRole("tab", { name: "Insertar", exact: true })
  .getAttribute("aria-selected");
await page.screenshot({ path: path.join(outDir, "keytips-native-insert.png") });
keys("S");
await page.waitForTimeout(200);
out.afterS = await level();
out.pageBreaks = await editor.locator("[data-page-break]").count();
out.firstParagraph = await editor.locator("p").first().textContent();

// 3) Alt+I real directo, luego 2 → Título 2; después se sigue escribiendo.
keys("ALT+I");
await page.waitForTimeout(200);
out.altIlevel = await level();
await page.screenshot({ path: path.join(outDir, "keytips-native-home.png") });
keys("2");
await page.waitForTimeout(200);
out.h2 = await editor.locator("h2").count();
keys("X");
await page.waitForTimeout(150);
out.typingAfter = await editor.evaluate((el) => el.textContent);

// 4) Alt y Escape: ninguna tecla queda "atrapada" por Windows.
keys("ALT", "ESC");
await page.waitForTimeout(150);
out.escHides = await level();
keys("Y");
await page.waitForTimeout(150);
out.typingAfterEsc = await editor.evaluate((el) => el.textContent);

// Cerrar SOLO el documento de prueba, descartándolo.
await page.keyboard.press("Control+w");
await page.getByRole("button", { name: "No guardar" }).click();
await page.waitForTimeout(300);
out.closed = (await page.locator(".document-tab").count()) === before - 1;

console.log(JSON.stringify(out, null, 1));
await browser.close();
