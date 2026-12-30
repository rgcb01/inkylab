import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Revisar antes de publicar (ADR-0089): Revisar › Revisar antes de
 * publicar lista lo que se vería mal en el libro y lleva a cada lugar.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
const dialog = (page: Page) => page.getByRole("dialog", { name: "Revisar antes de publicar" });

async function paste(page: Page, html: string) {
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

async function openCheck(page: Page) {
  await page.getByRole("tab", { name: "Revisar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Revisar antes de publicar", exact: true })
    .click();
  await expect(dialog(page)).toBeVisible();
}

const section = (page: Page, title: string) =>
  dialog(page).getByRole("region", { name: new RegExp(`^${title}`) });

test("encuentra referencias rotas, tablas sin citar, referencias sin cita y comentarios", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await paste(
    page,
    `<h1>Primera ley</h1>` +
      `<p>Ver <span data-xref="no-existe"></span> y <span data-xref="t1"></span>, con <span data-cite="r1"></span> y <span data-cite="r9"></span>.</p>` +
      `<table data-caption="Propiedades" data-table-id="t1"><tr><td><p>1</p></td></tr></table>` +
      `<table data-caption="" data-table-id="t2"><tr><td><p>2</p></td></tr></table>` +
      `<p><span data-comment-id="c1" data-comment-text="¿Unidades?" data-comment-author="Ana">Ojo</span>.</p>` +
      `<h2></h2>` +
      `<div data-bibliography><p data-ref-id="r1">Çengel, Y. Termodinámica. 2015.</p><p data-ref-id="r2">Moran, M. Fundamentos. 2018.</p></div>`,
  );
  await openCheck(page);
  await expect(dialog(page).getByRole("status")).toHaveText(/cosas por revisar/);
  await expect(section(page, "Referencias cruzadas rotas").getByRole("listitem")).toHaveCount(1);
  await expect(
    section(page, "Citas a referencias que no existen").getByRole("listitem"),
  ).toHaveText([/r9/]);
  // Sin título, la segunda tabla no lleva número.
  await expect(section(page, "Figuras y tablas sin título").getByRole("listitem")).toHaveText([
    /Tabla/,
  ]);
  // La tabla 1 se cita.
  await expect(section(page, "Tablas que el texto no cita")).toHaveCount(0);
  await expect(section(page, "Referencias que el texto no cita").getByRole("listitem")).toHaveText([
    /\[2\] Moran/,
  ]);
  await expect(section(page, "Títulos vacíos").getByRole("listitem")).toHaveCount(1);
  await expect(section(page, "Comentarios abiertos").getByRole("listitem")).toHaveText([
    /¿Unidades\?/,
  ]);
  const axe = await new AxeBuilder({ page }).include("dialog[open]").analyze();
  expect(axe.violations).toEqual([]);
  if (process.env.OUT)
    await dialog(page).screenshot({ path: `${process.env.OUT}/publish-check.png` });

  // «Ir» lleva a la cita rota y cierra.
  await section(page, "Citas a referencias que no existen")
    .getByRole("button", { name: /^Ir/ })
    .click();
  await expect(dialog(page)).toBeHidden();
  await expect(editor(page).locator(".citation-broken.ProseMirror-selectednode")).toHaveCount(1);
});

test("un documento sin problemas lo dice", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await paste(page, "<h1>Primera ley</h1><p>La energía se conserva.</p>");
  await openCheck(page);
  await expect(dialog(page).getByRole("status")).toHaveText("No se encontró nada que corregir.");
  await dialog(page).getByRole("button", { name: "Cerrar", exact: true }).last().click();
  await expect(dialog(page)).toBeHidden();
});
