// Borradores ilegibles en la app NATIVA: se apartan, nunca se borran.
// Uso (desde app/, con app.exe CERRADO):
//   node scripts/native-unreadable-draft-check.mjs
//
// Coloca un borrador roto propio (`zz-unreadable-check.engnb`), lanza la app
// con depuración remota y comprueba: el aviso aparece con la ruta; el
// archivo está en recovery/unreadable/ con su contenido intacto; los
// borradores del usuario siguen y se reabren. Al final borra SOLO su propio
// archivo de prueba apartado. Deja la app abierta.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const NAME = "zz-unreadable-check.engnb";
const BROKEN = "{ esto no es JSON";
const recovery = path.join(
  os.homedir(),
  "AppData",
  "Local",
  "com.engineeringnotebook.dev",
  "recovery",
);
const unreadable = path.join(recovery, "unreadable");
const exe = path.resolve("..", "target", "release", "app.exe");
const out = {};

fs.writeFileSync(path.join(recovery, NAME), BROKEN);
const userDrafts = fs.readdirSync(recovery).filter((f) => f.endsWith(".engnb") && f !== NAME);
out.userDraftsBefore = userDrafts;

spawn(exe, [], {
  detached: true,
  stdio: "ignore",
  env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9333" },
}).unref();
let browser;
for (let i = 0; i < 100 && !browser; i++) {
  browser = await chromium.connectOverCDP("http://localhost:9333").catch(() => undefined);
  if (!browser) await new Promise((r) => setTimeout(r, 200));
}
const page = browser.contexts()[0].pages()[0];
const notice = page.getByText(/no se pudo leer al arrancar|could not be read at startup/);
await notice.waitFor({ timeout: 15000 });
out.notice = (await notice.textContent())?.trim();
out.openTabs = (await page.locator(".document-tab").allTextContents()).map((t) => t.trim());

out.stillInRecovery = fs.existsSync(path.join(recovery, NAME));
const moved = fs.existsSync(unreadable)
  ? fs.readdirSync(unreadable).filter((f) => f.endsWith(`-${NAME}`))
  : [];
out.movedTo = moved;
out.contentIntact =
  moved.length === 1 && fs.readFileSync(path.join(unreadable, moved[0]), "utf8") === BROKEN;
out.userDraftsAfter = fs.readdirSync(recovery).filter((f) => f.endsWith(".engnb"));
out.userDraftsIntact = userDrafts.every((f) => out.userDraftsAfter.includes(f));

// Limpieza: solo el archivo de prueba propio.
for (const f of moved) fs.unlinkSync(path.join(unreadable, f));
if (fs.existsSync(unreadable) && fs.readdirSync(unreadable).length === 0) fs.rmdirSync(unreadable);
console.log(JSON.stringify(out, null, 2));
await browser.close();
