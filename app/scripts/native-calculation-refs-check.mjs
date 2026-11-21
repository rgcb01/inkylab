// Referencias por id (ADR-0007 §2) en la app NATIVA, con el núcleo real
// (sin simular nada): renombrar el definidor de una variable no rompe a
// quien la usaba. Uso (desde app/): node scripts/native-calculation-refs-check.mjs <carpeta>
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

async function addCalc(source) {
  await page.getByRole("tab", { name: /^(Insertar|Insert)$/, exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: /^(Cálculo|Calculation)$/, exact: true })
    .click();
  const input = editor.locator(".calculation-block").last().locator("input");
  await input.click();
  await input.pressSequentially(source);
}

await addCalc("R := 4.7");
await addCalc("V := R * 2");

const blocks = editor.locator(".calculation-block");
await blocks.nth(1).locator(".calculation-result").filter({ hasText: "9.4" }).waitFor();
out.before = {
  v: await blocks.nth(1).locator(".calculation-result").textContent(),
  vText: await blocks.nth(1).locator("input").inputValue(),
};

// Renombrar R a Rload (editar el definidor, no quien lo usa): con el núcleo
// real (sheet.rs), la referencia guardada por id debería sobrevivir.
const rInput = blocks.nth(0).locator("input");
await rInput.click();
await rInput.press("Home");
await rInput.press("Delete");
await rInput.pressSequentially("Rload");
await page.waitForTimeout(600);

out.after = {
  rText: await blocks.nth(0).locator("input").inputValue(),
  v: await blocks.nth(1).locator(".calculation-result").textContent(),
  vText: await blocks.nth(1).locator("input").inputValue(),
};
await slot.screenshot({ path: path.join(outDir, "calculation-refs-native.png") });

// Cerrar sin guardar.
await editor.locator(".calculation-block").first().click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
