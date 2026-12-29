import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Ejercicios de fin de capítulo (ADR-0045): la numeración sigue por todo
 * el capítulo, aunque los problemas estén en varias cajas o listas, y cada
 * problema puede llevar su dificultad en estrellas.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const items = (page: Page) => editor(page).locator(".textbook-box-problems > ol > li");
const pseudo = (page: Page, n: number, which: "::before" | "::after") =>
  items(page)
    .nth(n)
    .evaluate((el, p) => getComputedStyle(el, p).content, which);

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

const box = (lists: string) =>
  `<div data-textbook-box="problems" data-box-id="b${Math.random().toString(36).slice(2, 8)}">${lists}</div>`;

const CHAPTERS =
  `<div data-chapter-start data-chapter-id="c1" data-chapter-title="Estática"></div>` +
  box(
    `<p><strong>Sección 1.1</strong></p><ol><li><p>Uno</p></li><li data-difficulty="2"><p>Dos</p></li></ol>` +
      `<p><strong>Sección 1.2</strong></p><ol><li data-difficulty="3"><p>Tres</p></li></ol>`,
  ) +
  `<p>Texto entre cajas.</p>` +
  box(`<ol><li><p>Cuatro</p></li></ol>`) +
  `<div data-chapter-start data-chapter-id="c2" data-chapter-title="Dinámica"></div>` +
  box(`<ol><li data-difficulty="1"><p>Otra vez uno</p></li></ol>`);

test("la numeración sigue por todo el capítulo y vuelve a 1 en el siguiente", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, CHAPTERS);
  await expect(items(page)).toHaveCount(5);
  const numbers = await items(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-problem-number")),
  );
  expect(numbers).toEqual(["1.1", "1.2", "1.3", "1.4", "2.1"]);
  expect(await pseudo(page, 2, "::before")).toBe('"1.3"');
  // Estrellas debajo del número.
  expect(await pseudo(page, 0, "::after")).toBe('""');
  expect(await pseudo(page, 1, "::after")).toBe('"★★"');
  expect(await pseudo(page, 2, "::after")).toBe('"★★★"');
});

test("la dificultad se cambia en el Inspector y se deshace en un paso", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, CHAPTERS);
  await items(page).nth(3).locator("p").click();
  await expect(inspector(page).getByRole("heading", { name: "Problema 1.4" })).toBeVisible();
  const select = inspector(page).locator("#inspector-problem-difficulty");
  await expect(select).toHaveValue("0");
  await select.selectOption("2");
  await expect(items(page).nth(3)).toHaveAttribute("data-difficulty", "2");
  expect(await pseudo(page, 3, "::after")).toBe('"★★"');
  await editor(page).focus();
  await page.keyboard.press("Control+z");
  await expect(items(page).nth(3)).not.toHaveAttribute("data-difficulty");
  // Fuera de un problema, la sección no está.
  await editor(page).getByText("Texto entre cajas.").click();
  await expect(inspector(page).locator("#inspector-problem-difficulty")).toHaveCount(0);
});

test("la respuesta lleva el número seguido del capítulo", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(
    page,
    CHAPTERS.replace(
      "<p>Tres</p>",
      '<p>Tres<span data-answer-id="a1"><span class="answer-body">42 N</span></span></p>',
    ) + `<div data-answer-list data-answer-list-id="l1"></div>`,
  );
  await expect(editor(page).locator(".answer-list")).toContainText("1.3");
  await expect(editor(page).locator(".answer-list")).toContainText("42 N");
});

test("sin violaciones de axe con el Inspector de un problema", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, CHAPTERS);
  await items(page).nth(1).locator("p").click();
  await expect(inspector(page).locator("#inspector-problem-difficulty")).toBeVisible();
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .include("aside")
    .analyze();
  expect(results.violations).toEqual([]);
});
