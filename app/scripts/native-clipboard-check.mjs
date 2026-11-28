// Portapapeles (M04, cierre formal) en la app NATIVA: Copiar/Cortar usan
// `document.execCommand` sobre la selección real del navegador; Pegar lee
// el portapapeles del SISTEMA con el plugin nativo de Tauri
// (`@tauri-apps/plugin-clipboard-manager`). Verificación de ida y vuelta:
// copiar un texto real, pegarlo en otro lugar del documento y confirmar
// que llegó — sin necesitar el permiso `clipboard-read` del navegador
// (que `navigator.clipboard.readText()` sí pediría), porque Pegar usa el
// plugin nativo, no esa API. Siempre pega al FINAL del documento (nunca
// por índice fijo de párrafo): cortar una línea entera la borra de
// verdad (no deja un párrafo vacío en su lugar, comportamiento correcto
// de un editor real), así que el índice de los párrafos siguientes se
// corre. Uso (desde app/): node scripts/native-clipboard-check.mjs <carpeta-salida>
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

const copyBtn = () => page.getByRole("button", { name: /^(Copiar|Copy)$/, exact: true });
const cutBtn = () => page.getByRole("button", { name: /^(Cortar|Cut)$/, exact: true });
const pasteBtn = () => page.getByRole("button", { name: /^(Pegar|Paste)$/, exact: true });

/** Para un nuevo párrafo vacío al final del documento y pega ahí —
    robusto a que cortar haya corrido los índices de los párrafos. */
async function pasteAtEnd() {
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await pasteBtn().click();
  await page.waitForTimeout(300);
  return editor.locator("p").last().textContent();
}

// Sin selección (cursor solo): Copiar/Cortar deshabilitados de verdad.
const firstParagraph = editor.locator("p").first();
await firstParagraph.click();
out.copyDisabledNoSelection = await copyBtn().isDisabled();
out.cutDisabledNoSelection = await cutBtn().isDisabled();

// Copiar texto real, escribirlo a mano, seleccionarlo con el mouse real.
await firstParagraph.fill("texto real para copiar en la app nativa");
await firstParagraph.click({ clickCount: 3 });
out.copyEnabledWithSelection = await copyBtn().isEnabled();
await copyBtn().click();

// Pegar al final: si el texto real llega, Copiar + el plugin nativo de
// lectura funcionan de punta a punta.
out.pastedAfterCopy = await pasteAtEnd();

// Cortar el párrafo original entero: debe desaparecer de verdad (no
// queda un párrafo vacío en su lugar — comportamiento correcto de un
// editor real, igual que seleccionar una línea completa con su marca de
// párrafo y cortarla en Word).
out.paragraphCountBeforeCut = await editor.locator("p").count();
await firstParagraph.click({ clickCount: 3 });
await cutBtn().click();
await page.waitForTimeout(200);
out.paragraphCountAfterCut = await editor.locator("p").count();

// Pegar de nuevo al final: si el texto cortado llega, confirma que SÍ
// pasó por el portapapeles real (no que simplemente se borró).
out.pastedAfterCut = await pasteAtEnd();

await slot.screenshot({ path: path.join(outDir, "clipboard-native.png") });

// Cerrar sin guardar.
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
