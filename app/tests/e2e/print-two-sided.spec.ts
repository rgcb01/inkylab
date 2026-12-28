import { test, expect, type Page } from "@playwright/test";
import { chooseRibbonOption, newDocument } from "./ribbonTestUtils";

/**
 * ADR-0039 — libro impreso a doble cara: márgenes espejo con medianil,
 * capítulos en página impar (hoja en blanco antes si hace falta), el campo
 * {capítulo} y encabezados propios de las páginas pares.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const PX_PER_MM = 96 / 25.4;
const slot = (page: Page) => page.locator(".editor-slot.active");
const sheets = (page: Page) => slot(page).locator(".page-sheet");

async function book(page: Page) {
  await page.goto("/");
  await newDocument(page);
  const html =
    `<p>Prólogo del libro.</p>` +
    `<div data-chapter-start data-chapter-id="c1" data-chapter-title="Primera ley"></div>` +
    `<p>Texto de la primera ley.</p>` +
    `<div data-chapter-start data-chapter-id="c2" data-chapter-title="Segunda ley"></div>` +
    `<p>Texto de la segunda ley.</p>`;
  await slot(page)
    .locator(".tiptap")
    .evaluate((el, h) => {
      const dt = new DataTransfer();
      dt.setData("text/html", h);
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
      );
    }, html);
  await expect(slot(page)).toHaveAttribute("data-pages", "3");
}

async function printing(page: Page, option: string) {
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await chooseRibbonOption(page, "Configurar página", "Imprenta", option);
}

async function chapterHeader(page: Page) {
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Imprenta", exact: true }).click();
  await page.getByRole("menuitem", { name: "Encabezado con el capítulo", exact: true }).click();
}

async function pdfPages(page: Page) {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  return (pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
}

test("con capítulos en impar, un capítulo que toca en par lleva una hoja en blanco antes", async ({
  page,
}) => {
  await book(page);
  expect(await pdfPages(page)).toBe(3);
  await printing(page, "Capítulos en página impar");
  // Prólogo (1), en blanco (2), capítulo 1 (3), en blanco (4), capítulo 2 (5).
  await expect(slot(page)).toHaveAttribute("data-pages", "5");
  const blank = await sheets(page).evaluateAll((els) =>
    els.map((e) => e.classList.contains("page-sheet-blank")),
  );
  expect(blank).toEqual([false, true, false, true, false]);
  // Cada capítulo queda sobre una hoja de índice par (página impar).
  for (const [text, index] of [
    ["Texto de la primera ley.", 2],
    ["Texto de la segunda ley.", 4],
  ] as const) {
    const y = await slot(page)
      .getByText(text)
      .evaluate((e) => e.getBoundingClientRect().top);
    const box = await sheets(page)
      .nth(index)
      .evaluate((e) => {
        const r = e.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom };
      });
    expect(y).toBeGreaterThan(box.top);
    expect(y).toBeLessThan(box.bottom);
  }
  // En papel también: cinco páginas, las dos en blanco incluidas.
  expect(await pdfPages(page)).toBe(5);
  // Sin la opción vuelve a tres.
  await printing(page, "Capítulos en página impar");
  await expect(slot(page)).toHaveAttribute("data-pages", "3");
  await expect(slot(page).locator(".page-blank-sheet")).toHaveCount(0);
});

test("a doble cara: medianil espejo, número afuera y el capítulo en el encabezado", async ({
  page,
}) => {
  await book(page);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await chooseRibbonOption(page, "Encabezado y pie", "Número de página", "Número de página: Abajo, a la derecha");
  await chapterHeader(page);
  const header = (i: number) => sheets(page).nth(i).locator(".page-header .page-cell");
  const footer = (i: number) => sheets(page).nth(i).locator(".page-footer .page-cell");
  // Antes del primer capítulo el campo queda vacío.
  await expect(header(0).nth(2)).toHaveText("");
  await expect(header(1).nth(2)).toHaveText("Capítulo 1 · Primera ley");
  await expect(header(2).nth(2)).toHaveText("Capítulo 2 · Segunda ley");
  // A una cara, el número siempre a la derecha.
  await expect(footer(1).nth(2)).toHaveText("2");

  await printing(page, "Páginas pares e impares");
  // La página 2 (par): número y capítulo pasan a la izquierda (afuera).
  await expect(footer(1).nth(0)).toHaveText("2");
  await expect(footer(1).nth(2)).toHaveText("");
  await expect(header(1).nth(0)).toHaveText("Capítulo 1 · Primera ley");
  await expect(footer(2).nth(2)).toHaveText("3");
  // Medianil de 10 mm: la hoja par se corre a la derecha y el texto queda
  // a 10 mm más del borde interior en ambas.
  const geo = await page.evaluate(() => {
    const s = [...document.querySelectorAll(".editor-slot.active .page-sheet")].map((e) =>
      e.getBoundingClientRect(),
    );
    const text = (t: string) =>
      [...document.querySelectorAll(".editor-slot.active .tiptap p")]
        .find((p) => p.textContent === t)!
        .getBoundingClientRect();
    return {
      sheet0: s[0].left,
      sheet1: s[1].left,
      width: s[0].width,
      text1: text("Texto de la primera ley."),
      text0: text("Prólogo del libro."),
    };
  });
  const scale = geo.width / (210 * PX_PER_MM);
  const g = 10 * PX_PER_MM * scale;
  const m = 25.4 * PX_PER_MM * scale;
  expect(geo.sheet1 - geo.sheet0).toBeCloseTo(g, 0);
  // Impar: margen exterior a la derecha, medianil a la izquierda.
  expect(geo.text0.left - geo.sheet0).toBeCloseTo(m + g, 0);
  // Par: el medianil queda a la derecha (lado de la encuadernación).
  expect(geo.text1.left - geo.sheet1).toBeCloseTo(m, 0);
  expect(geo.sheet1 + geo.width - geo.text1.right).toBeCloseTo(m + g, 0);
  expect(await pdfPages(page)).toBe(3);
});

test("pares e impares diferentes: las pares llevan su propio encabezado", async ({ page }) => {
  await book(page);
  await printing(page, "Pares e impares diferentes");
  // El encabezado abre su sección del inspector.
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Encabezado", exact: true }).click();
  const field = page.getByRole("textbox", { name: "Encabezado de las páginas pares, centro" });
  await field.fill("Termodinámica");
  // Una banda sin texto no se dibuja: se compara el texto de la hoja.
  const center = (i: number) => sheets(page).nth(i).locator(".page-header");
  await expect(center(1)).toHaveText("Termodinámica");
  await expect(center(0)).toHaveCount(0);
  await expect(center(2)).toHaveCount(0);
  // Apagarlo deja las pares como las impares; el texto se guarda.
  await printing(page, "Pares e impares diferentes");
  await expect(center(1)).toHaveCount(0);
  await printing(page, "Pares e impares diferentes");
  await expect(center(1)).toHaveText("Termodinámica");
});

test("el encabezado con capítulo se desactiva sin capítulos", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Imprenta", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Encabezado con el capítulo" })).toBeDisabled();
});

test("un salto de página justo antes del capítulo: la hoja en blanco sale también en papel", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  const html =
    `<p>Uno.</p><div data-page-break></div>` +
    `<div data-chapter-start data-chapter-id="c1" data-chapter-title="Primera ley"></div>` +
    `<p>Texto de la primera ley.</p>`;
  await slot(page)
    .locator(".tiptap")
    .evaluate((el, h) => {
      const dt = new DataTransfer();
      dt.setData("text/html", h);
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
      );
    }, html);
  await expect(slot(page)).toHaveAttribute("data-pages", "2");
  await printing(page, "Capítulos en página impar");
  // Uno (1), en blanco (2), capítulo (3); en el PDF igual.
  await expect(slot(page)).toHaveAttribute("data-pages", "3");
  await expect(slot(page).locator(".page-sheet-blank")).toHaveCount(1);
  expect(await pdfPages(page)).toBe(3);
});
