import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * M05 — encabezados, pies y numeración de páginas (docs/DOCUMENT_DESIGN.md
 * §Encabezados y pies). Se dibujan en el margen de cada hoja con sus
 * campos sustituidos; no mueven el texto ni cambian la paginación; se
 * editan en el inspector y desde Insertar › Encabezado y pie.
 */

test.use({ viewport: { width: 1600, height: 900 } });

const slot = (page: Page) => page.locator(".editor-slot.active");
const panel = (page: Page) => page.getByRole("tabpanel");
const footers = (page: Page) => slot(page).locator(".page-footer");
const headers = (page: Page) => slot(page).locator(".page-header");

async function newDoc(page: Page) {
  await page.goto("/");
  await newDocument(page);
  await expect(slot(page).locator(".tiptap")).toBeFocused();
}

/** Contenido de 3 hojas A4 (pegado como el portapapeles real). */
async function threePages(page: Page) {
  const html = Array.from(
    { length: 70 },
    (_, i) => `<p>Párrafo ${i + 1}: medición de la constante de tiempo del circuito RC.</p>`,
  ).join("");
  await slot(page)
    .locator(".tiptap")
    .evaluate((el, h) => {
      const dt = new DataTransfer();
      dt.setData("text/html", h);
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
      );
    }, html);
  await expect(slot(page)).toHaveAttribute("data-pages", /^[3-9]$/);
}

async function pageNumber(page: Page, option: RegExp) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Número de página", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: option }).click();
}

test("número de página abajo centrado: cada hoja muestra el suyo", async ({ page }) => {
  await newDoc(page);
  await threePages(page);
  const pages = Number(await slot(page).getAttribute("data-pages"));
  await pageNumber(page, /Abajo, centrado$/);
  await expect(footers(page)).toHaveCount(pages);
  for (let i = 0; i < pages; i++)
    await expect(footers(page).nth(i).locator(".center")).toHaveText(String(i + 1));
  // Marcado como actual en el menú; el documento queda con cambios.
  await panel(page).getByRole("button", { name: "Número de página", exact: true }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: /Abajo, centrado$/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByText("Cambios sin guardar").first()).toBeVisible();
});

test("«Página X de N» y cambiar de posición nunca deja dos números", async ({ page }) => {
  await newDoc(page);
  await threePages(page);
  const pages = Number(await slot(page).getAttribute("data-pages"));
  await pageNumber(page, /Página X de N/);
  await expect(footers(page).nth(1).locator(".center")).toHaveText(`Página 2 de ${pages}`);
  await pageNumber(page, /Arriba, a la derecha/);
  await expect(headers(page).first().locator(".right")).toHaveText("1");
  await expect(footers(page)).toHaveCount(0); // el del pie se quitó
  // Quitar.
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Número de página", exact: true }).click();
  await page.getByRole("menuitem", { name: "Quitar números de página" }).click();
  await expect(headers(page)).toHaveCount(0);
});

test("Encabezado lleva al inspector; el texto y {título} se dibujan en todas las hojas", async ({
  page,
}) => {
  await newDoc(page);
  await threePages(page);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Encabezado", exact: true }).click();
  const center = page.getByRole("textbox", { name: "Encabezado, centro" });
  await expect(center).toBeFocused();
  await center.fill("Informe — {título}");
  const title = await page.getByLabel("Título", { exact: true }).inputValue();
  await expect(headers(page).first().locator(".center")).toHaveText(`Informe — ${title}`);
  await expect(headers(page)).toHaveCount(Number(await slot(page).getAttribute("data-pages")));
  await expect(page.getByText("Cambios sin guardar").first()).toBeVisible();
});

test("primera página diferente: la portada no lleva encabezado ni pie", async ({ page }) => {
  await newDoc(page);
  await threePages(page);
  await pageNumber(page, /Abajo, a la derecha/);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Pie de página", exact: true }).click();
  await page.getByText("Primera página diferente").click();
  await expect(footers(page).first()).toHaveAttribute("data-page", "2");
  await expect(footers(page).first().locator(".right")).toHaveText("2");
});

test("el encabezado vive en el margen: no mueve el texto ni cambia la paginación", async ({
  page,
}) => {
  await newDoc(page);
  await threePages(page);
  const before = await slot(page).getAttribute("data-pages");
  const firstTop = await slot(page).locator(".tiptap p").first().boundingBox();
  await pageNumber(page, /Página X de N/);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Encabezado", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Encabezado, izquierda" })
    .fill("Laboratorio de circuitos");
  await expect(headers(page).first()).toBeVisible();
  expect(await slot(page).getAttribute("data-pages")).toBe(before);
  expect((await slot(page).locator(".tiptap p").first().boundingBox())!.y).toBe(firstTop!.y);
  // Y queda dentro del margen superior de la hoja.
  const [sheet, header] = await Promise.all([
    slot(page).locator(".page-sheet").first().boundingBox(),
    headers(page).first().boundingBox(),
  ]);
  const text = await slot(page).locator(".tiptap p").first().boundingBox();
  expect(header!.y).toBeGreaterThanOrEqual(sheet!.y);
  expect(header!.y + header!.height).toBeLessThanOrEqual(text!.y + 1);
});

test("con la ventana estrecha (inspector oculto), Pie de página lo muestra y enfoca", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await newDoc(page);
  await expect(page.getByRole("complementary", { name: "Propiedades del documento" })).toHaveCount(
    0,
  );
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Pie de página", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Pie de página, centro" })).toBeFocused();
});

test("sin documento, los comandos están deshabilitados con motivo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  const header = panel(page).getByRole("button", { name: "Encabezado", exact: true });
  await expect(header).toBeDisabled();
  await expect(header).toHaveAttribute("title", "No hay documento abierto");
});

test("sin violaciones de axe con encabezado, pie e inspector abiertos", async ({ page }) => {
  await newDoc(page);
  await pageNumber(page, /Página X de N/);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Encabezado", exact: true }).click();
  await page.getByRole("textbox", { name: "Encabezado, centro" }).fill("Informe");
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(r.violations, `${theme}: ${JSON.stringify(r.violations, null, 2)}`).toEqual([]);
  }
});

/** Abre Insertar › Número de página › Empezar la numeración en… y escribe
    el número en el campo del Inspector (ADR-0043). */
async function startAt(page: Page, n: number) {
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Número de página", exact: true }).click();
  await page.getByRole("menuitem", { name: "Empezar la numeración en…", exact: true }).click();
  const field = page.locator("#inspector-page-start");
  await expect(field).toBeFocused();
  await field.fill(String(n));
  await field.press("Enter");
}

test("empezar la numeración en 201: cada hoja sigue desde ahí y {páginas} es la última", async ({
  page,
}) => {
  await newDoc(page);
  await threePages(page);
  const pages = Number(await slot(page).getAttribute("data-pages"));
  await pageNumber(page, /Página X de N/);
  await startAt(page, 201);
  const last = 201 + pages - 1;
  for (let i = 0; i < pages; i++)
    await expect(footers(page).nth(i).locator(".center")).toHaveText(
      `Página ${201 + i} de ${last}`,
    );
  await expect(page.getByText("Cambios sin guardar").first()).toBeVisible();
  // Fuera de rango vuelve a un número válido; 1 deja todo como antes.
  await startAt(page, 1);
  await expect(footers(page).first().locator(".center")).toHaveText(`Página 1 de ${pages}`);
});

test("con el principio en romanos, el primer capítulo empieza en el número pedido", async ({
  page,
}) => {
  await newDoc(page);
  await slot(page)
    .locator(".tiptap")
    .evaluate((el, h) => {
      const dt = new DataTransfer();
      dt.setData("text/html", h);
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
      );
    }, `<div data-document-index="contents"></div><p>Prólogo.</p><div data-page-break></div><div data-chapter-start data-chapter-title="Energía"></div><p>Uno.</p>`);
  await expect(slot(page)).toHaveAttribute("data-pages", "2");
  await pageNumber(page, /Abajo, centrado$/);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await panel(page).getByRole("button", { name: "Número de página", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Principio en romanos (i, ii, iii)" }).click();
  await startAt(page, 57);
  await expect(footers(page).nth(0).locator(".center")).toHaveText("i");
  await expect(footers(page).nth(1).locator(".center")).toHaveText("57");
  // El índice usa el número que muestra cada hoja.
  await expect(slot(page).locator(".document-index")).toContainText("57");
});
