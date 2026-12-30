import { test, expect, type Page } from "@playwright/test";
import { newDocument } from "./ribbonTestUtils";

/**
 * Mover un capítulo entero (ADR-0079): arrastrar en la lista Capítulos de
 * Navegación, Alt+Mayús+↑/↓ sobre él, o «Subir / Bajar capítulo» en la
 * paleta de comandos. Viaja con todo lo suyo; la bibliografía del final
 * se queda al final. Un paso de deshacer.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const chapterList = (page: Page) =>
  page.locator('.outline-list[aria-describedby="chapter-move-hint"] .outline-item');

const chapter = (title: string, body: string) =>
  `<div data-chapter-start="" data-chapter-title="${title}"></div><h1>${title}</h1><p>${body}</p>`;

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
  await editor(page).evaluate(
    (el, html) => {
      const dt = new DataTransfer();
      dt.setData("text/html", html);
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
      );
    },
    chapter("Primera ley", "Energía.") +
      chapter("Segunda ley", "Entropía.") +
      chapter("Gases", "Ideales.") +
      "<div data-bibliography></div>",
  );
  await expect(chapterList(page)).toHaveText(["Primera ley", "Segunda ley", "Gases"]);
}

/** La bibliografía va después de toda marca de capítulo y su texto. */
const bibliographyLast = (page: Page) =>
  editor(page).evaluate((el) => {
    const kids = [...el.children];
    const bib = kids.findIndex((k) => k.matches("[data-bibliography]"));
    const lastBody = kids.findLastIndex(
      (k) => k.matches("h1, p") && (k.textContent ?? "").trim() !== "",
    );
    return bib > lastBody;
  });

/** Los párrafos del documento, en orden (cada capítulo lleva uno). */
const bodies = (page: Page) => editor(page).locator(":scope > p").allInnerTexts();

test("arrastrar un capítulo lo mueve entero; la bibliografía queda al final", async ({ page }) => {
  await start(page);
  await chapterList(page)
    .filter({ hasText: "Gases" })
    .dragTo(chapterList(page).filter({ hasText: "Primera ley" }), {
      targetPosition: { x: 20, y: 3 },
    });
  await expect(chapterList(page)).toHaveText(["Gases", "Primera ley", "Segunda ley"]);
  expect((await bodies(page)).slice(0, 3)).toEqual(["Ideales.", "Energía.", "Entropía."]);
  // Lo último del documento sigue siendo la bibliografía.
  expect(await bibliographyLast(page)).toBe(true);
  // «Gases» en la mitad de abajo de «Segunda ley»: después de ese capítulo.
  await chapterList(page)
    .filter({ hasText: "Gases" })
    .dragTo(chapterList(page).filter({ hasText: "Segunda ley" }), {
      targetPosition: { x: 20, y: 20 },
    });
  await expect(chapterList(page)).toHaveText(["Primera ley", "Segunda ley", "Gases"]);
  expect(await bibliographyLast(page)).toBe(true);
  // Un paso de deshacer por movimiento.
  await editor(page).locator("p", { hasText: "Energía." }).click();
  await page.keyboard.press("Control+z");
  await expect(chapterList(page)).toHaveText(["Gases", "Primera ley", "Segunda ley"]);
});

test("Alt+Mayús+↑/↓ en la lista y Subir capítulo en la paleta", async ({ page }) => {
  await start(page);
  const segunda = chapterList(page).filter({ hasText: "Segunda ley" });
  await segunda.focus();
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect(chapterList(page)).toHaveText(["Segunda ley", "Primera ley", "Gases"]);
  // El foco sigue en el mismo capítulo.
  await expect(chapterList(page).filter({ hasText: "Segunda ley" })).toBeFocused();
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect(chapterList(page)).toHaveText(["Primera ley", "Gases", "Segunda ley"]);
  // Ya es el último: no baja más.
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect(chapterList(page)).toHaveText(["Primera ley", "Gases", "Segunda ley"]);

  // Con el cursor en el texto de «Gases», desde la paleta.
  await editor(page).locator("p", { hasText: "Ideales." }).click();
  await page.keyboard.press("Control+k");
  await page.keyboard.type("Subir capítulo");
  await page.keyboard.press("Enter");
  await expect(chapterList(page)).toHaveText(["Gases", "Primera ley", "Segunda ley"]);
});
