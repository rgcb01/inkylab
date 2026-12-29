import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { chooseRibbonOption, newDocument } from "./ribbonTestUtils";

/**
 * Notas al margen (ADR-0044): un ancla en el texto; la hoja dibuja el
 * texto en su margen exterior, a la altura del renglón del ancla.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const slot = (page: Page) => page.locator(".editor-slot.active");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });

async function command(page: Page, tab: string, name: string) {
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name, exact: true }).click();
}

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

/** Pone el cursor al final del párrafo que contiene `text`. */
async function endOf(page: Page, text: string) {
  await editor(page).locator("p", { hasText: text }).first().click();
  await page.keyboard.press("End");
}

async function marginNote(page: Page, text: string) {
  await command(page, "Referencias", "Nota al margen");
  const field = inspector(page).locator("#inspector-margin-note-text");
  await expect(field).toBeFocused();
  await field.fill(text);
}

/** Notas que dibuja cada hoja, en orden. */
const notesBySheet = (page: Page) =>
  slot(page)
    .locator(".page-sheet")
    .evaluateAll((sheets) =>
      sheets.map((s) => [...s.querySelectorAll(".page-margin-note")].map((n) => n.textContent)),
    );

test("la nota sale en el margen derecho, a la altura de su renglón", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(
    page,
    "<p>Primer párrafo de relleno.</p><p>Segundo párrafo de relleno.</p><p>La entalpía es una función de estado.</p>",
  );
  await endOf(page, "entalpía");
  await marginNote(page, "Recuerda: h = u + Pv");
  await expect(slot(page).locator(".page-margin-note")).toHaveText("Recuerda: h = u + Pv");
  // El ancla lleva el texto para el lector de pantalla.
  await expect(editor(page).locator(".margin-note-ref")).toHaveAttribute(
    "aria-label",
    "Nota al margen: Recuerda: h = u + Pv",
  );
  const geo = await page.evaluate(() => {
    const note = document.querySelector(".editor-slot.active .page-margin-note")!;
    const sheet = document.querySelector(".editor-slot.active .page-sheet")!;
    const para = [...document.querySelectorAll(".editor-slot.active .tiptap p")].find((p) =>
      p.textContent!.includes("entalpía"),
    )!;
    const n = note.getBoundingClientRect();
    return {
      dy: n.top - para.getBoundingClientRect().top,
      inMargin: n.left > para.getBoundingClientRect().right - 1,
      insideSheet: n.right <= sheet.getBoundingClientRect().right,
    };
  });
  // Arriba del renglón (el párrafo empieza con su interlineado).
  expect(Math.abs(geo.dy)).toBeLessThan(6);
  expect(geo.inMargin).toBe(true);
  expect(geo.insideSheet).toBe(true);
});

test("dos notas en renglones vecinos no se enciman; deshacer quita la nota", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, "<p>Uno.</p><p>Dos.</p>");
  await endOf(page, "Uno.");
  await marginNote(page, "Una nota larga que ocupa varios renglones en el margen estrecho.");
  await endOf(page, "Dos.");
  await marginNote(page, "Otra nota.");
  const notes = slot(page).locator(".page-margin-note");
  await expect(notes).toHaveCount(2);
  const [a, b] = await notes.evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom };
    }),
  );
  expect(b.top).toBeGreaterThanOrEqual(a.bottom);
  await editor(page).click({ position: { x: 5, y: 5 } });
  // Deshacer: primero el texto de la segunda, luego la nota.
  for (let i = 0; i < 3 && (await notes.count()) === 2; i++) await page.keyboard.press("Control+z");
  await expect(notes).toHaveCount(1);
});

test("en otra hoja va en esa hoja; a doble cara, en la par va a la izquierda", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  const html = Array.from(
    { length: 70 },
    (_, i) => `<p>Párrafo ${i + 1}: medición de la constante de tiempo del circuito RC.</p>`,
  ).join("");
  await paste(page, html);
  await expect(slot(page)).toHaveAttribute("data-pages", /^[3-9]$/);
  await endOf(page, "Párrafo 40:");
  await marginNote(page, "En la hoja dos.");
  await expect.poll(() => notesBySheet(page)).toEqual([[], ["En la hoja dos."], []]);
  // A doble cara (Disposición › Imprenta en el Inspector).
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Imprenta", "Páginas pares e impares");
  await expect(slot(page).locator(".page-margin-notes-left")).toHaveCount(1);
  const side = await page.evaluate(() => {
    const note = document.querySelector(".editor-slot.active .page-margin-note")!;
    const text = document.querySelector(".editor-slot.active .tiptap p")!;
    return note.getBoundingClientRect().right <= text.getBoundingClientRect().left + 1;
  });
  expect(side).toBe(true);
});

test("sin violaciones de axe con una nota al margen", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, "<p>Uno.</p>");
  await endOf(page, "Uno.");
  await marginNote(page, "Nota.");
  const results = await new AxeBuilder({ page }).include(".editor-slot.active").analyze();
  expect(results.violations).toEqual([]);
});
