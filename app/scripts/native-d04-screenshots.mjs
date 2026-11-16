// Capturas nativas de D04: vista Archivo (Inicio, Recientes, Información)
// y editor tras abrir un documento desde Recientes. Ver
// docs/TESTING.md §Inspección visual nativa.
//
// Requisitos: app.exe de release corriendo con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/):
//   node scripts/native-d04-screenshots.mjs <carpeta-salida>
//
// No cierra documentos ni toca borradores de recuperación: si la app
// reabrió borradores, la pantalla de inicio "sin documentos" no aparece y
// se captura la misma vista desde Archivo → Inicio. Restaura la lista de
// recientes y el tema del usuario al terminar.
import { chromium } from "playwright-core";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";

const outDir = process.argv[2] ?? ".";
const fixture = path.resolve("tests/fixtures/circuito-rc.engnb");
const RECENTS = "engnb-recent-files";
const TITLE = "Análisis de circuito RC";
const missing = path.join(os.homedir(), "Documents", "Practica-4", "transitorio-rl.engnb");
if (fs.existsSync(missing)) throw new Error(`${missing} existe; elige otra ruta`);

const browser = await chromium.connectOverCDP("http://localhost:9333");
const page = browser.contexts()[0].pages()[0];
const saved = await page.evaluate(
  (k) => ({ recents: localStorage.getItem(k), theme: localStorage.getItem("theme") }),
  RECENTS,
);

const fileView = () => page.getByRole("dialog", { name: "Archivo" });
async function shot(name, theme) {
  await page.waitForTimeout(350);
  const out = path.join(outDir, `d04-${name}-${theme}.png`);
  await page.screenshot({ path: out });
  console.log("captura:", out);
}

try {
  const now = Date.now();
  await page.evaluate(
    ([k, list]) => localStorage.setItem(k, JSON.stringify(list)),
    [
      RECENTS,
      [
        { path: fixture, title: TITLE, lastOpened: now - 20 * 60e3, pinned: true },
        {
          // Ruta inexistente a propósito, dentro del alcance permitido
          // ($HOME): muestra "No encontrado". Fuera del alcance la app no
          // puede comprobarlo y no afirma que falta.
          path: missing,
          title: "Transitorio RL (movido)",
          lastOpened: now - 26 * 3600e3,
        },
      ],
    ],
  );
  await page.reload();
  await page.locator("[data-home-ready], .editor-slot.active .tiptap").first().waitFor();

  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    const hasDoc = (await page.locator(".editor-slot.active").count()) > 0;
    if (hasDoc) {
      await page.locator(".file-tab").click();
      await fileView().getByRole("button", { name: "Inicio", exact: true }).click();
    }
    await shot("home", theme);

    const root = hasDoc ? fileView() : page.getByRole("region", { name: "Inicio" });
    await root.getByRole("button", { name: "Recientes", exact: true }).click();
    await shot("recent", theme);

    await root.getByRole("button", { name: TITLE, exact: true }).click();
    await page
      .locator(".document-tabs")
      .getByRole("button", { name: TITLE, exact: true })
      .first()
      .click();
    await page.locator(".editor-slot.active .tiptap h1").waitFor({ timeout: 10000 });
    await page.locator(".editor-slot.active .tiptap h2").nth(1).click();
    await shot("editor", theme);

    await page.locator(".file-tab").click();
    await fileView().getByRole("button", { name: "Información", exact: true }).click();
    await shot("file-info", theme);
    await page.keyboard.press("Escape");
  }
} finally {
  await page.evaluate(
    ([k, s]) => {
      if (s.recents === null) localStorage.removeItem(k);
      else localStorage.setItem(k, s.recents);
      document.documentElement.setAttribute("data-theme", s.theme ?? "light");
    },
    [RECENTS, saved],
  );
  await browser.close();
}
