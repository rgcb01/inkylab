import { test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { newDocument } from "../e2e/ribbonTestUtils";
import { largeBookHtml, LARGE_BOOK } from "./largeBook";

/**
 * Rendimiento con un libro grande (ADR-0087). Mide, en el mismo Chromium
 * que la app de escritorio usa vía WebView:
 * - abrir: pegar el libro hasta que la paginación deja de cambiar;
 * - memoria del montón de JS después de recolectar basura;
 * - latencia de cada tecla (del `beforeinput` al cuadro siguiente) al
 *   principio, en medio y al final del libro;
 * - repaginar después de Enter al principio (todo lo de abajo se mueve).
 * Escribe `test-results/perf.json`.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const pages = (page: Page) =>
  page.locator(".editor-slot.active").evaluate((el) => Number(el.getAttribute("data-pages")));

/** Espera a que `data-pages` y los cortes no cambien durante `quietMs`;
    devuelve cuándo cambiaron por última vez (ms desde `since`). */
async function settle(page: Page, since: number, quietMs = 1500): Promise<number> {
  return page.evaluate(
    ({ since, quietMs }) =>
      new Promise<number>((resolve) => {
        const slot = document.querySelector(".editor-slot.active")!;
        let last = performance.now();
        const obs = new MutationObserver(() => (last = performance.now()));
        obs.observe(slot, {
          attributes: true,
          subtree: true,
          attributeFilter: ["data-pages", "style", "class"],
        });
        const start = performance.now();
        const tick = () => {
          // Tope: si nunca se asienta, -1.
          if (performance.now() - start > 180_000) {
            obs.disconnect();
            resolve(-1);
          } else if (performance.now() - last >= quietMs) {
            obs.disconnect();
            resolve(last - since);
          } else setTimeout(tick, 100);
        };
        tick();
      }),
    { since, quietMs },
  );
}

async function heapMb(page: Page): Promise<number> {
  return page.evaluate(() => {
    (window as unknown as { gc?: () => void }).gc?.();
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return mem ? Math.round((mem.usedJSHeapSize / 1048576) * 10) / 10 : -1;
  });
}

const stats = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return {
    median: Math.round(q(0.5) * 10) / 10,
    p95: Math.round(q(0.95) * 10) / 10,
    max: Math.round(s[s.length - 1] * 10) / 10,
  };
};

/** Escribe `text` en el cursor y mide cada tecla dentro de la página. */
async function typeMeasured(page: Page, text: string): Promise<number[]> {
  await page.evaluate(() => {
    const w = window as unknown as { __lat: number[]; __t0: number };
    w.__lat = [];
    const dom = document.querySelector(".editor-slot.active .tiptap")!;
    dom.addEventListener(
      "beforeinput",
      () => {
        const t0 = performance.now();
        // El cuadro siguiente ya pintado: rAF y luego una tarea.
        requestAnimationFrame(() => setTimeout(() => w.__lat.push(performance.now() - t0), 0));
      },
      { capture: true },
    );
  });
  for (const ch of text) {
    await page.keyboard.type(ch);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(300);
  return page.evaluate(() => (window as unknown as { __lat: number[] }).__lat.slice());
}

test("libro grande: abrir, escribir y repaginar", async ({ page }) => {
  const chapters = Number(process.env.BOOK_CHAPTERS ?? LARGE_BOOK.chapters);
  const shape = { ...LARGE_BOOK, chapters };
  const html = largeBookHtml(shape);
  const log = (...a: unknown[]) => console.log(`[perf ${chapters} cap.]`, ...a);
  await page.goto("/");
  await newDocument(page);
  const baseHeap = await heapMb(page);
  await editor(page).click();

  // Abrir (pegar) el libro entero.
  const t0 = await page.evaluate(() => performance.now());
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
  const loadMs = await settle(page, t0);
  log("cargado", loadMs, "ms");
  const pageCount = await pages(page);
  const blocks = await editor(page).evaluate((el) => el.children.length);
  const heap = await heapMb(page);
  log("páginas", pageCount, "bloques", blocks, "montón", heap);

  // Escribir al principio, en medio y al final.
  const paras = editor(page).locator(":scope > p");
  const n = await paras.count();
  const typing: Record<string, ReturnType<typeof stats>> = {};
  for (const [where, idx] of [
    ["principio", 2],
    ["medio", Math.floor(n / 2)],
    ["final", n - 3],
  ] as const) {
    const p = paras.nth(idx);
    await p.scrollIntoViewIfNeeded();
    await p.click();
    await page.keyboard.press("End");
    typing[where] = stats(await typeMeasured(page, " prueba de escritura"));
    log("tecla", where, typing[where]);
  }

  // Repaginar: Enter al principio mueve todo lo de abajo.
  await paras.nth(2).click();
  await page.keyboard.press("End");
  const t1 = await page.evaluate(() => performance.now());
  await page.keyboard.press("Enter");
  const enterRelayoutMs = await settle(page, t1, 1000);

  const result = {
    date: new Date().toISOString(),
    shape,
    htmlKb: Math.round(html.length / 1024),
    blocks,
    pages: pageCount,
    loadMs: Math.round(loadMs),
    heapMb: { empty: baseHeap, withBook: heap },
    keystrokeMs: typing,
    enterRelayoutMs: Math.round(enterRelayoutMs),
  };
  console.log(JSON.stringify(result, null, 2));
  mkdirSync("test-results", { recursive: true });
  writeFileSync(`test-results/perf-${chapters}.json`, JSON.stringify(result, null, 2));
});
