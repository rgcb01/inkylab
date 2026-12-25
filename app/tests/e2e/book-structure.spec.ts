import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Portada, apéndices y respuestas a problemas seleccionados (ADR-0024).
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const slot = (page: Page) => page.locator(".editor-slot.active");
const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Propiedades del documento" });
const ribbonButton = (page: Page, name: string) =>
  page.getByRole("tabpanel").getByRole("button", { name, exact: true });

async function command(page: Page, tab: string, name: string) {
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await ribbonButton(page, name).click();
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

/** Clic en un texto del documento y espera a que el editor tome el
    cursor (sin esto, End/Enter inmediatos pueden llegar antes). */
async function clickText(page: Page, text: string) {
  await editor(page).getByText(text).click();
  await expect(editor(page)).toBeFocused();
  await page.waitForTimeout(150);
}

async function newDoc(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await expect(editor(page)).toBeFocused();
}

test("portada: sola en su hoja, sin pie, y se escribe en la hoja", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.type("Prólogo del libro.");
  // Un pie con el número en todas las hojas.
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await ribbonButton(page, "Número de página").click();
  await page.getByRole("menuitemcheckbox", { name: /Abajo, centrado$/ }).click();
  await expect(slot(page).locator(".page-footer")).toHaveCount(1);

  await command(page, "Disposición", "Portada");
  const cover = editor(page).locator(".title-page");
  await expect(cover).toHaveCount(1);
  // Al principio del documento, con el cursor en el título.
  await expect(editor(page).locator(":scope > *").first()).toHaveClass(/title-page/);
  await expect(cover.locator(".title-page-title")).toHaveAttribute(
    "data-placeholder",
    "Título del libro",
  );
  await page.keyboard.type("Termodinámica para ingenieros");
  await cover.locator(".title-page-subtitle").click();
  await page.keyboard.type("Con problemas resueltos");
  await cover.locator(".title-page-author").click();
  await page.keyboard.type("R. García");
  await expect(cover.locator(".title-page-title")).toHaveText("Termodinámica para ingenieros");
  await expect(cover.locator(".title-page-author")).toHaveText("R. García");
  await expect(cover.locator(".title-page-title")).toHaveCSS("text-align", "center");
  // Lo que había sigue en la hoja siguiente, que sí lleva su pie.
  await expect(slot(page)).toHaveAttribute("data-pages", "2");
  const sheets = slot(page).locator(".page-sheet");
  await expect(sheets.nth(0).locator(".page-footer")).toHaveCount(0);
  await expect(sheets.nth(1).locator(".page-footer")).toHaveCount(1);
  await expect(editor(page).getByText("Prólogo del libro.")).toHaveClass(/page-start/);
  // Una sola portada; el Inspector la explica y la quita.
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await expect(ribbonButton(page, "Portada")).toBeDisabled();
  await cover.locator(".title-page-title").click();
  await expect(inspector(page).getByText(/El primer renglón es el título/)).toBeVisible();
  await inspector(page).getByRole("button", { name: "Quitar portada" }).click();
  await expect(cover).toHaveCount(0);
  await expect(slot(page)).toHaveAttribute("data-pages", "1");
  // Deshacer la devuelve con lo escrito.
  await editor(page).focus();
  await page.keyboard.press("Control+z");
  await expect(cover.locator(".title-page-title")).toHaveText("Termodinámica para ingenieros");
});

test("apéndices: con letra, su contenido numerado con ella y en el índice", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<div data-document-index="contents"></div>` +
      `<div data-chapter-start="" data-chapter-title="Primera ley"></div>` +
      `<div data-textbook-box="problems"><ol><li><p>Problema uno.</p></li></ol></div>` +
      `<div data-chapter-start="" data-chapter-title="Tablas de vapor"></div>` +
      `<div data-textbook-box="problems"><ol><li><p>Lee la tabla.</p></li></ol></div>` +
      `<div data-chapter-start="" data-chapter-title="Segunda ley"></div><p>Fin.</p>`,
  );
  const captions = editor(page).locator(".chapter-start-marker");
  await expect(captions).toHaveCount(3);
  const caption = (i: number) =>
    captions
      .nth(i)
      .locator(".chapter-caption")
      .evaluate((el) => getComputedStyle(el, "::before").content);
  await expect.poll(() => caption(1)).toBe('"Capítulo 2"');

  // El segundo pasa a apéndice desde el Inspector (con el cursor en él).
  await editor(page).getByText("Lee la tabla.").click();
  const appendix = inspector(page).getByRole("checkbox", { name: "Es un apéndice" });
  await expect(appendix).not.toBeChecked();
  await appendix.check();
  await expect.poll(() => caption(1)).toBe('"Apéndice A"');
  // Los capítulos siguen contando sin él.
  await expect.poll(() => caption(2)).toBe('"Capítulo 2"');
  // Sus problemas llevan la letra: A.1.
  const box = editor(page).locator(".textbook-box-problems").nth(1);
  await expect(box).toHaveAttribute("style", /--chapter-prefix: "A\."/);
  // El índice dice «Apéndice A».
  const labels = editor(page).locator(".document-index .document-index-label");
  await expect(labels).toHaveText(["1", "Apéndice A", "2"]);

  // Insertar › Apéndice nuevo pone otro: Apéndice B.
  await clickText(page, "Fin.");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await command(page, "Disposición", "Apéndice nuevo");
  await expect(captions).toHaveCount(4);
  await expect.poll(() => caption(3)).toBe('"Apéndice B"');
  // Y vuelve a ser capítulo.
  await editor(page).getByText("Lee la tabla.").click();
  await appendix.uncheck();
  await expect.poll(() => caption(1)).toBe('"Capítulo 2"');
  await expect.poll(() => caption(3)).toBe('"Apéndice A"');
});

test("respuestas: se escriben en el problema y salen al final del libro", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<div data-chapter-start="" data-chapter-title="Primera ley"></div>` +
      `<div data-textbook-box="problems"><ol><li><p>Un gas se expande.</p></li><li><p>Un tanque se calienta.</p></li></ol></div>` +
      `<p>Texto después.</p>`,
  );
  // Fuera de un problema, no se puede.
  await editor(page).getByText("Texto después.").click();
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await expect(ribbonButton(page, "Respuesta")).toBeDisabled();

  // En el segundo problema.
  await editor(page).getByText("Un tanque se calienta.").click();
  await command(page, "Referencias", "Respuesta");
  const text = inspector(page).getByRole("textbox", { name: "Texto de la respuesta" });
  await expect(text).toBeFocused();
  await expect(inspector(page).getByText("Respuesta del problema 1.2")).toBeVisible();
  await page.keyboard.type("Q = 12 kJ");
  const tag = editor(page).locator(".problem-answer-tag");
  await expect(tag).toHaveCount(1);
  // La etiqueta, en el margen: a la derecha del texto.
  const tagBox = await tag.boundingBox();
  const li = await editor(page).getByText("Un tanque se calienta.").boundingBox();
  expect(tagBox!.x).toBeGreaterThan(li!.x + li!.width);
  // Una sola por problema.
  await editor(page).getByText("Un tanque se calienta.").click();
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await expect(ribbonButton(page, "Respuesta")).toBeDisabled();

  // El bloque de respuestas, al final.
  await clickText(page, "Texto después.");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await command(page, "Referencias", "Respuestas");
  const list = editor(page).locator(".answer-list");
  await expect(list.locator(".answer-list-title")).toHaveText(
    "Respuestas a problemas seleccionados",
  );
  await expect(list.locator(".answer-list-chapter")).toHaveText(["Capítulo 1"]);
  await expect(list.locator(".answer-list-item")).toHaveText(["1.2Q = 12 kJ"]);
  await expect(ribbonButton(page, "Respuestas")).toBeDisabled();

  // Un problema nuevo antes cambia el número.
  await clickText(page, "Un gas se expande.");
  await page.keyboard.press("Home");
  await page.waitForTimeout(100);
  await page.keyboard.press("Enter");
  await expect(list.locator(".answer-list-number")).toHaveText(["1.3"]);

  // Clic en la respuesta: la selecciona para editarla.
  await list.getByRole("button", { name: /1\.3/ }).click();
  await expect(inspector(page).getByText("Respuesta del problema 1.3")).toBeVisible();
  await expect(text).toHaveText("Q = 12 kJ");

  // Al imprimir, la etiqueta no se ve.
  await page.emulateMedia({ media: "print" });
  await expect(tag).toBeHidden();
  await page.emulateMedia({ media: "screen" });

  // Quitarla: el problema queda; la lista dice que no hay.
  await inspector(page).getByRole("button", { name: "Quitar respuesta" }).click();
  await expect(tag).toHaveCount(0);
  await expect(editor(page).getByText("Un tanque se calienta.")).toBeVisible();
  await expect(list.locator(".answer-list-empty")).toBeVisible();
});

test("portada, apéndice y respuestas: accesibilidad (axe)", async ({ page }) => {
  await newDoc(page);
  await paste(
    page,
    `<div data-title-page=""><p>Termodinámica</p><p></p><p>R. García</p></div>` +
      `<div data-chapter-start="" data-chapter-title="Primera ley"></div>` +
      `<div data-textbook-box="problems"><ol><li><p>Un gas.<span data-answer-id="a1"><span class="answer-body">W = 3 kJ</span></span></p></li></ol></div>` +
      `<div data-chapter-start="" data-chapter-appendix="true" data-chapter-title="Tablas"></div>` +
      `<div data-answer-list=""></div>`,
  );
  await expect(editor(page).locator(".answer-list-item")).toHaveCount(1);
  const results = await new AxeBuilder({ page })
    .include(".editor-slot.active")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
