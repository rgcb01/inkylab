// Capturas del workspace REAL de la app nativa (no la galería) — ver
// docs/TESTING.md §Inspección visual nativa.
//
// Requisitos: app.exe de release corriendo con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/):
//   node scripts/native-workspace-screenshots.mjs <prefijo-salida>
// Abre tests/fixtures/circuito-rc.engnb por la lista de recientes (sin
// diálogo), toma una captura de ventana completa en tema claro y oscuro, y
// RESTAURA la lista de recientes y el tema del usuario al terminar.
import { chromium } from "playwright-core";
import path from "node:path";

const prefix = process.argv[2] ?? "workspace";
const fixture = path.resolve("tests/fixtures/circuito-rc.engnb");
const RECENTS = "engnb-recent-files";

const browser = await chromium.connectOverCDP("http://localhost:9333");
const page = browser.contexts()[0].pages()[0];
const saved = await page.evaluate(
  (k) => ({ recents: localStorage.getItem(k), theme: localStorage.getItem("theme") }),
  RECENTS,
);
try {
  await page.evaluate(
    ([k, p]) => {
      const list = JSON.parse(localStorage.getItem(k) ?? "[]");
      list.push({ path: p, title: "Análisis de circuito RC", lastOpened: Date.now() + 1e9 });
      localStorage.setItem(k, JSON.stringify(list));
    },
    [RECENTS, fixture],
  );
  await page.reload();
  await page.getByRole("button", { name: "Análisis de circuito RC", exact: true }).first().click();
  await page.waitForTimeout(500);
  // Si el documento ya estaba abierto (o hay borradores recuperados), abrirlo
  // desde recientes no siempre lo deja activo: activar su pestaña.
  await page
    .locator(".document-tabs")
    .getByRole("button", { name: "Análisis de circuito RC", exact: true })
    .first()
    .click();
  await page.locator(".editor-slot.active .tiptap h1").waitFor({ timeout: 10000 });
  // Selección realista: cursor dentro del primer párrafo de la sección 2.
  await page.locator(".editor-slot.active .tiptap h2").nth(1).click();
  await page.waitForTimeout(800);
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    await page.waitForTimeout(300);
    const out = `${prefix}-${theme}.png`;
    await page.screenshot({ path: out });
    console.log("captura:", out);
  }
} finally {
  await page.evaluate(
    ([k, s]) => {
      if (s.recents === null) localStorage.removeItem(k);
      else localStorage.setItem(k, s.recents);
      const t = s.theme ?? "light";
      document.documentElement.setAttribute("data-theme", t);
    },
    [RECENTS, saved],
  );
  await browser.close();
}
