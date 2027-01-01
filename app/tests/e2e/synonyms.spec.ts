import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Sinónimos (ADR-0095): diccionario de sinónimos en español incluido en la
 * app (OpenThesaurus-es, LGPL-2.1), sin red. Revisar › Sinónimos o
 * Mayús+F7 con el cursor en una palabra; elegir uno la reemplaza.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const para = (page: Page) => editor(page).locator("p").first();
const menu = (page: Page) => page.getByTestId("synonym-menu");

async function newDoc(page: Page, html: string) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

/** Cursor dentro de `word`, a `offset` letras de su inicio. */
async function caretIn(page: Page, word: string, offset = 2) {
  await editor(page).focus();
  await editor(page).evaluate(
    (root, [w, o]) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const i = (n as Text).data.indexOf(w as string);
        if (i < 0) continue;
        const range = document.createRange();
        range.setStart(n, i + (o as number));
        range.collapse(true);
        const s = window.getSelection()!;
        s.removeAllRanges();
        s.addRange(range);
        return;
      }
      throw new Error(`no está: ${w}`);
    },
    [word, offset] as const,
  );
  await page.waitForTimeout(150);
}

async function openFromRibbon(page: Page) {
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Sinónimos", exact: true }).click();
}

test("Revisar › Sinónimos: la palabra del cursor, sus sinónimos y elegir uno la reemplaza", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await newDoc(page, "<p>El calor del sistema sube.</p>");
  await caretIn(page, "calor");
  await openFromRibbon(page);
  await expect(menu(page)).toBeVisible();
  await expect(menu(page).getByText("Sinónimos de «calor»")).toBeVisible();
  // La primera acepción arriba; las demás en submenús.
  await expect(menu(page).getByRole("menuitem", { name: "ardor", exact: true })).toBeVisible();
  await expect(menu(page).getByRole("menuitem", { name: "Como «efusión»" })).toBeVisible();
  // El diccionario es un archivo de la app: nada sale a otro sitio.
  expect(requests).toContain("/dictionaries/thesaurus-es/th_es.dat");
  expect(requests.filter((p) => p.includes("thesaurus"))).toHaveLength(1);

  await menu(page).getByRole("menuitem", { name: "ardor", exact: true }).click();
  await expect(menu(page)).toBeHidden();
  await expect(para(page)).toHaveText("El ardor del sistema sube.");
  // Se deshace como cualquier edición.
  await page.keyboard.press("Control+z");
  await expect(para(page)).toHaveText("El calor del sistema sube.");
});

test("Mayús+F7, mayúsculas, plural, submenú y Escape", async ({ page }) => {
  await newDoc(page, "<p>Calor y presiones altas.</p>");
  // Con mayúscula inicial: el sinónimo también.
  await caretIn(page, "Calor");
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+F7");
  await expect(menu(page).getByText("Sinónimos de «calor»")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press("Shift+F7");
  await menu(page).getByRole("menuitem", { name: "Como «efusión»" }).click();
  await menu(page).getByRole("menuitem", { name: "fervor", exact: true }).click();
  await expect(para(page)).toHaveText("Fervor y presiones altas.");

  // Un plural: se buscan los del singular y lo dice.
  await caretIn(page, "presiones");
  await page.keyboard.press("Shift+F7");
  await expect(menu(page).getByText("Sinónimos de «presión»")).toBeVisible();
  await page.keyboard.press("Escape");

  // Palabra que no está, y sin palabra.
  await caretIn(page, "y ", 1);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+F7");
  await expect(menu(page).getByText("Sin sinónimos para «y»")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Shift+F7");
  await expect(
    page.getByText("Pon el cursor en una palabra para ver sus sinónimos."),
  ).toBeVisible();
});

test("accesibilidad: el menú de sinónimos no tiene violaciones", async ({ page }) => {
  await newDoc(page, "<p>Medir la temperatura.</p>");
  await caretIn(page, "Medir");
  await page.keyboard.press("Shift+F7");
  await expect(menu(page).getByRole("menuitem", { name: "aforar", exact: true })).toBeVisible();
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include("[data-testid=synonym-menu]")
    .analyze();
  expect(results.violations).toEqual([]);
});
