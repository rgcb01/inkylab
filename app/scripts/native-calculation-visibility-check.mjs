// Visibilidad pública/privada por página (ADR-0007 §3, cuarta porción) en
// la app NATIVA, con el núcleo real (sin simular nada): una definición
// pública (el valor por defecto) se ve desde cualquier página de su
// capítulo; marcarla Privada en el inspector la limita a su propia página.
// Uso (desde app/): node scripts/native-calculation-visibility-check.mjs <carpeta>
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

async function insert(name) {
  await page.getByRole("tab", { name: /^(Insertar|Insert)$/, exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: new RegExp(`^(${name})$`), exact: true })
    .click();
}

async function addCalc(source) {
  await insert("Cálculo|Calculation");
  const input = editor.locator(".calculation-block").last().locator("input");
  await input.click();
  await input.pressSequentially(source);
}

const visibilitySelect = () => page.locator("#inspector-calc-visibility");

// R pública (por defecto) en la primera página; V la usa desde una página
// nueva del MISMO capítulo (sin capítulos todavía: capítulo implícito).
await addCalc("R := 4.7");
await insert("Página nueva|New page");
await addCalc("V := R * 2");
const blocks = editor.locator(".calculation-block");
await blocks.nth(1).locator(".calculation-result").filter({ hasText: "9.4" }).waitFor();
out.publicAcrossPages = {
  v: await blocks.nth(1).locator(".calculation-result").textContent(),
};

// Marcar R como Privada (su propia página, no la de V): V debería dejar de
// resolverla ("no definida"), sin reasignarse a otra cosa.
await blocks.nth(0).locator(".calculation-equals").click();
await visibilitySelect().selectOption("private");
await page.waitForTimeout(600);
out.afterPrivate = {
  v: await blocks.nth(1).locator(".calculation-result").textContent(),
};

// Volver a pública: V vuelve a verla.
await visibilitySelect().selectOption("public");
await page.waitForTimeout(600);
out.afterPublicAgain = {
  v: await blocks.nth(1).locator(".calculation-result").textContent(),
};

await slot.screenshot({ path: path.join(outDir, "calculation-visibility-native.png") });

// Cerrar sin guardar.
await editor.locator(".calculation-block").first().click();
await page.keyboard.press("Control+w");
const dont = page.getByRole("button", { name: /^(No guardar|Don't save)$/ });
if (await dont.isVisible({ timeout: 1500 }).catch(() => false)) await dont.click();
await page.waitForTimeout(500);
out.tabsAfter = await page.locator(".document-tab").count();
console.log(JSON.stringify(out, null, 2));
await browser.close();
