// Rendimiento de la cinta en la app NATIVA: cambio de pestaña, apertura de
// menú, cambio de presentación y escritura (tareas largas y tiempo por
// tecla con la cinta reaccionando a la selección). Requiere app.exe con
//   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// Uso (desde app/): node scripts/native-ribbon-perf.mjs
//
// Cada medida: del evento al segundo fotograma pintado después (el
// contenido nuevo ya está en pantalla). Mediana de N repeticiones. Crea UN
// documento de prueba y lo cierra con "No guardar".
import { chromium } from "playwright-core";

const browser = await chromium.connectOverCDP("http://localhost:9333");
const page = browser.contexts()[0].pages()[0];
const editor = page.locator(".editor-slot.active .tiptap");
await page.locator(".editor-slot.active .tiptap, [data-home-ready]").first().waitFor();
const before = await page.locator(".document-tab").count();
await page.keyboard.press("Control+n");
await editor.waitFor();

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** ms desde un clic sintético en `selector` hasta dos fotogramas después. */
const clickToPaint = (selector) =>
  page.evaluate(
    (sel) =>
      new Promise((resolve) => {
        const el = document.querySelector(sel);
        const t0 = performance.now();
        el.click();
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - t0)));
      }),
    selector,
  );

const out = {};
const tabs = ["home", "insert", "layout", "math", "view"];
const tabTimes = [];
for (let r = 0; r < 5; r++)
  for (const id of tabs) tabTimes.push(await clickToPaint(`[role="tab"][data-tab-id="${id}"]`));
out.tabSwitchMedianMs = +median(tabTimes).toFixed(1);
out.tabSwitchMaxMs = +Math.max(...tabTimes).toFixed(1);

await page.click('[role="tab"][data-tab-id="layout"]');
const menuTimes = [];
for (let r = 0; r < 7; r++) {
  menuTimes.push(await clickToPaint('.ribbon-content [aria-label="Márgenes"]'));
  await page.keyboard.press("Escape");
}
out.menuOpenMedianMs = +median(menuTimes).toFixed(1);

// Escritura con la cinta en Inicio (los estados de Negrita, Estilos… se
// reevalúan en cada transacción): tareas largas y tiempo por tecla.
await page.click('[role="tab"][data-tab-id="home"]');
await editor.click();
await page.evaluate(() => {
  window.__lt = [];
  new PerformanceObserver((l) =>
    window.__lt.push(...l.getEntries().map((e) => e.duration)),
  ).observe({
    type: "longtask",
    buffered: false,
  });
});
const t0 = Date.now();
const text =
  "La deformación unitaria se obtiene dividiendo el alargamiento entre la longitud inicial. ";
for (let i = 0; i < 3; i++) await page.keyboard.type(text);
out.typedChars = text.length * 3;
out.typingMsPerKeyIncludingCdp = +((Date.now() - t0) / out.typedChars).toFixed(1);
out.longTasksWhileTyping = await page.evaluate(() => window.__lt.length);

// Una tecla real (Playwright) medida dentro de la página: del keydown a
// dos fotogramas después, con la cinta en Inicio reaccionando.
await page.evaluate(() => {
  window.__keyTimes = [];
  window.addEventListener(
    "keydown",
    () => {
      const t = performance.now();
      requestAnimationFrame(() =>
        requestAnimationFrame(() => window.__keyTimes.push(performance.now() - t)),
      );
    },
    true,
  );
});
for (let i = 0; i < 20; i++) {
  await page.keyboard.press("x");
  await page.waitForTimeout(40);
}
out.keyToPaintMedianMs = +median(await page.evaluate(() => window.__keyTimes)).toFixed(1);

// Cambio de presentación (clásica ↔ simplificada) vía su menú.
const modeTimes = [];
for (let r = 0; r < 4; r++)
  for (const label of ["Cinta simplificada", "Cinta clásica"]) {
    await page.getByRole("button", { name: "Opciones de presentación de la cinta" }).click();
    const item = page.getByRole("menuitemcheckbox", { name: label });
    await item.waitFor();
    modeTimes.push(
      await item.evaluate(
        (el) =>
          new Promise((resolve) => {
            const t = performance.now();
            el.click();
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(performance.now() - t)),
            );
          }),
      ),
    );
  }
out.displayModeSwitchMedianMs = +median(modeTimes).toFixed(1);

await editor.click();
await page.keyboard.press("Control+w");
await page.getByRole("button", { name: "No guardar" }).click();
await page.waitForTimeout(300);
out.closed = (await page.locator(".document-tab").count()) === before;
console.log(JSON.stringify(out, null, 1));
await browser.close();
