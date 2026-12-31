import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Viudas, huérfanas y títulos al pie (ADR-0025): un párrafo partido deja
 * al menos dos líneas de cada lado y un título nunca se queda solo al pie
 * de una hoja. Se comprueba sobre lo que se ve (líneas medidas contra las
 * hojas dibujadas), no sobre las decoraciones.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const slot = (page: Page) => page.locator(".editor-slot.active");
const indicator = (page: Page) => page.getByTestId("page-indicator");

async function newDoc(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(slot(page).locator(".tiptap")).toBeFocused();
}

async function pasteHtml(page: Page, html: string) {
  await slot(page)
    .locator(".tiptap")
    .evaluate((el, h) => {
      const dt = new DataTransfer();
      dt.setData("text/html", h);
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
      );
    }, html);
}

const SENTENCE =
  "La constante de tiempo del circuito se mide sobre la curva de carga del capacitor con el osciloscopio. ";

/** Párrafos de 3 a 7 líneas con un título cada pocos, para que los cortes
    caigan en todos los lugares posibles. */
function book(n: number) {
  let html = "";
  for (let i = 0; i < n; i++) {
    if (i % 4 === 0) html += `<h2>Sección ${i / 4 + 1}</h2>`;
    html += `<p>Párrafo ${i + 1}. ${SENTENCE.repeat(2 + (i % 5))}</p>`;
  }
  return html;
}

type Report = {
  orphans: string[];
  lonelyHeadings: string[];
  split: number;
  /** Líneas fuera del área útil de toda hoja (cortadas o en el margen). */
  outside: string[];
  /** Líneas de cada párrafo, para comprobar el caso de prueba. */
  lines: number[];
};

/** Hoja de cada línea de cada párrafo, y de cada título y lo que sigue. */
async function check(page: Page): Promise<Report> {
  return slot(page).evaluate((s) => {
    const sheets = [...s.querySelectorAll(".page-sheet")].map((el) => el.getBoundingClientRect());
    const sheetOf = (y: number) => sheets.findIndex((r) => y >= r.top && y < r.bottom);
    // Margen de 25,4 mm a la escala del zoom (ancho A4 a 96 ppp).
    const scale = s.getBoundingClientRect().width / ((210 * 96) / 25.4);
    const margin = 96 * scale;
    const inside = (y: number) =>
      sheets.some((r) => y >= r.top + margin - 2 && y <= r.bottom - margin + 2);
    const lineTops = (el: Element) => {
      const tops: number[] = [];
      for (const child of el.childNodes) {
        const range = document.createRange();
        if (child.nodeType === Node.TEXT_NODE) {
          range.setStart(child, 0);
          range.setEnd(child, (child as Text).data.length);
        } else range.selectNodeContents(child);
        for (const r of range.getClientRects()) {
          if (r.width <= 0 || r.height <= 0) continue;
          const mid = r.top + r.height / 2;
          if (!tops.some((t) => Math.abs(t - mid) < 2)) tops.push(mid);
        }
      }
      return tops.sort((a, b) => a - b);
    };
    const orphans: string[] = [];
    const lonelyHeadings: string[] = [];
    let split = 0;
    const outside: string[] = [];
    const lines: number[] = [];
    for (const p of s.querySelectorAll(".tiptap > p")) {
      const perSheet = new Map<number, number>();
      const tops = lineTops(p);
      lines.push(tops.length);
      for (const t of tops) {
        if (!inside(t)) outside.push((p.textContent ?? "").slice(0, 14));
        const k = sheetOf(t);
        perSheet.set(k, (perSheet.get(k) ?? 0) + 1);
      }
      if (perSheet.size > 1) {
        split += 1;
        if ([...perSheet.values()].some((c) => c < 2))
          orphans.push((p.textContent ?? "").slice(0, 14));
      }
    }
    for (const h of s.querySelectorAll(".tiptap > h2")) {
      const next = h.nextElementSibling;
      if (!next) continue;
      // Por su texto, no por su caja (que incluye el relleno de corte).
      const own = lineTops(h)[0];
      const first = lineTops(next)[0] ?? next.getBoundingClientRect().top;
      if (sheetOf(own) !== sheetOf(first)) lonelyHeadings.push(h.textContent ?? "");
    }
    return { orphans, lonelyHeadings, split, outside, lines };
  });
}

test("ningún párrafo deja una línea sola al pie ni al principio de una hoja", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, book(48));
  await expect(indicator(page)).toHaveText(/de ([4-9]|1\d)$/);
  await expect.poll(async () => (await check(page)).orphans, { timeout: 15000 }).toEqual([]);
  const r = await check(page);
  // Se partieron párrafos de verdad (no es que todo cupiera entero).
  expect(r.split).toBeGreaterThan(0);
  expect(r.outside).toEqual([]);
});

test("40 párrafos iguales de 4 líneas: ninguna línea sola y ninguna fuera de la hoja", async ({
  page,
}) => {
  // El caso que hizo revertir el intento anterior (PROJECT_STATUS.md, «M05:
  // huérfanas/viudas de 3+ líneas — intento revertido»): con párrafos
  // iguales, alguno cae justo en el punto de corte en cada hoja, y había
  // líneas que quedaban debajo del margen inferior.
  await newDoc(page);
  const text = `${SENTENCE.repeat(3)}Fin del párrafo.`;
  await pasteHtml(
    page,
    Array.from({ length: 40 }, (_, i) => `<p>Párrafo ${i + 1}. ${text}</p>`).join(""),
  );
  await expect(indicator(page)).toHaveText(/de ([3-9]|1\d)$/);
  await expect
    .poll(async () => {
      const r = await check(page);
      return { orphans: r.orphans, outside: r.outside };
    })
    .toEqual({ orphans: [], outside: [] });
  const r = await check(page);
  expect(new Set(r.lines)).toEqual(new Set([4]));
  expect(r.split).toBeGreaterThan(0);
});

test("un título nunca se queda solo al pie: pasa a la hoja de su texto", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, book(48));
  await expect(indicator(page)).toHaveText(/de ([4-9]|1\d)$/);
  await expect.poll(async () => (await check(page)).lonelyHeadings, { timeout: 15000 }).toEqual([]);
});

test("un título que caería al pie de la hoja pasa a la siguiente con su párrafo", async ({
  page,
}) => {
  await newDoc(page);
  // Párrafos de una línea hasta casi llenar la hoja 1, luego un título y
  // un párrafo largo: sin la regla, el título quedaba como última línea.
  const short = (n: number) =>
    Array.from({ length: n }, (_, i) => `<p>Renglón ${i + 1}</p>`).join("");
  // Se busca cuántos renglones dejan al título justo al pie.
  let found = false;
  for (let n = 20; n <= 40 && !found; n++) {
    await page.evaluate(() => {
      const ed = document.querySelector(".editor-slot.active .tiptap") as HTMLElement;
      ed.focus();
    });
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Delete");
    await pasteHtml(page, `${short(n)}<h2>Título al pie</h2><p>${SENTENCE.repeat(6)}</p>`);
    await expect(slot(page).locator(".tiptap > h2")).toHaveCount(1);
    // Más que la pausa de escritura (400 ms): con la máquina cargada medir
    // puede pasar de un cuadro y la paginación espera esa pausa (ADR-0087).
    await page.waitForTimeout(700);
    const heading = slot(page).locator(".tiptap > h2");
    // El título empieza hoja aunque cabría: la regla lo movió.
    if (await heading.evaluate((h) => h.classList.contains("page-start-break"))) {
      found = true;
      const prev = await slot(page).evaluate((sl, i) => {
        const sheets = [...sl.querySelectorAll(".page-sheet")].map((el) =>
          el.getBoundingClientRect(),
        );
        // Escala del zoom: ancho en pantalla / ancho A4 a 96 ppp.
        const scale = sl.getBoundingClientRect().width / ((210 * 96) / 25.4);
        const margin = ((25.4 * 96) / 25.4) * scale;
        const p = sl.querySelectorAll(".tiptap > p")[i].getBoundingClientRect();
        const h = sl.querySelector(".tiptap > h2") as HTMLElement;
        const natural =
          h.getBoundingClientRect().height - parseFloat(getComputedStyle(h).paddingTop) * scale;
        const sheet = sheets.find((r) => p.top >= r.top && p.top < r.bottom)!;
        // Lo que queda libre al pie de la hoja del último renglón.
        return { free: sheet.bottom - margin - p.bottom, heading: natural };
      }, n - 1);
      expect(prev.free).toBeGreaterThan(prev.heading);
      await expect.poll(async () => (await check(page)).lonelyHeadings).toEqual([]);
      // Y el párrafo que sigue empieza en la misma hoja que el título.
      await expect(heading).toHaveClass(/page-start-break/);
    }
  }
  expect(found, "algún largo deja el título al pie").toBe(true);
});
