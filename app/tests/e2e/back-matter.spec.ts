import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Índice alfabético, nomenclatura, glosario y bibliografía ordenada
 * (ADR-0023).
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");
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

/** Escribe `before`, luego `word` y lo marca como entrada del índice. */
async function markWord(page: Page, before: string, word: string, after: string) {
  await page.keyboard.type(before + word);
  for (let i = 0; i < word.length; i++) await page.keyboard.press("Shift+ArrowLeft");
  await command(page, "Referencias", "Marcar entrada");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.type(after);
}

test("índice alfabético: términos por letra con sus hojas", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  // Sin nada seleccionado no hay qué marcar.
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Marcar entrada" }),
  ).toBeDisabled();
  await editor(page).click();

  await markWord(page, "La ", "entalpía", " de un gas ideal depende de la ");
  // En pantalla, la marca se ve (subrayado de puntos); al imprimir, no.
  await expect(editor(page).locator(".index-term").first()).toHaveCSS(
    "text-decoration-style",
    "dotted",
  );
  // El término se corrige en el Inspector: «entalpía» entra como «Entalpía».
  await editor(page).locator(".index-term").first().click();
  const term = inspector(page).getByRole("textbox", { name: "Término" });
  await expect(term).toHaveValue("entalpía");
  await term.fill("Entalpía");
  await expect(editor(page).locator(".index-term").first()).toHaveAttribute(
    "data-index-term",
    "Entalpía",
  );
  await editor(page).locator("p").first().click();
  await page.keyboard.press("End");
  await markWord(page, "", "temperatura", ".");

  await command(page, "Insertar", "Salto de página");
  await expect(editor(page)).toBeFocused();
  await markWord(page, "En la hoja 2: ", "entalpía", " otra vez, y la ");
  await markWord(page, "", "entalpía de formación", ".");
  await editor(page).locator(".index-term").last().click();
  await term.fill("Entalpía: de formación");

  await editor(page).locator("p").last().click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await command(page, "Referencias", "Índices");
  await page.getByRole("menuitem", { name: "Índice alfabético" }).click();
  const index = editor(page).locator('.document-index[data-document-index="terms"]');
  await expect(index.getByRole("heading", { name: "Índice alfabético" })).toBeVisible();
  await expect(index.locator(".document-index-letter")).toHaveText(["E", "T"]);
  await expect(index.locator(".document-index-term")).toHaveText([
    "Entalpía, 1, 2",
    "temperatura, 1",
  ]);
  await expect(index.locator(".document-index-subterm")).toHaveText(["de formación, 2"]);

  // Un número lleva a esa aparición.
  await index.getByRole("button", { name: "Entalpía, página 2" }).click();
  await expect(editor(page)).toBeFocused();
  // Esa aparición se marcó como «entalpía»: se agrupa con «Entalpía» sin
  // distinguir mayúsculas.
  await expect(term).toHaveValue("entalpía");

  // Quitar una entrada la saca del índice (el texto queda).
  await inspector(page).getByRole("button", { name: "Quitar del índice" }).click();
  await expect(index.locator(".document-index-term").first()).toHaveText("Entalpía, 1");
  await expect(editor(page)).toContainText("En la hoja 2: entalpía otra vez");
});

test("nomenclatura: el símbolo en su columna y orden latino y luego griego", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await command(page, "Referencias", "Nomenclatura");
  const list = editor(page).locator('.term-list[data-term-list="symbols"]');
  await expect(list.locator(".term-entry")).toHaveCount(1);
  // Una por documento.
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Nomenclatura" }),
  ).toBeDisabled();

  const entry = (latex: string, text: string) =>
    `<p data-term-entry=""><span data-math-inline="" data-latex="${latex}"></span> ${text}</p>`;
  await editor(page).locator(":scope > p").last().click();
  await paste(
    page,
    `<div data-term-list="symbols">` +
      entry("\\rho", "densidad, kg/m³") +
      entry("T", "temperatura, K") +
      entry("c_p", "calor específico a presión constante, kJ/(kg·K)") +
      entry("\\dot{Q}", "flujo de calor, kW") +
      entry("\\alpha", "difusividad térmica, m²/s") +
      entry("P", "presión, kPa") +
      `</div>`,
  );
  const pasted = editor(page).locator('.term-list[data-term-list="symbols"]').last();
  await expect(pasted.locator(".term-entry")).toHaveCount(6);
  // El historial junta cambios a menos de 500 ms: el orden, paso aparte.
  await page.waitForTimeout(700);
  await pasted
    .locator(".term-entry")
    .first()
    .click({ position: { x: 300, y: 8 } });
  await inspector(page).getByRole("button", { name: "Ordenar alfabéticamente" }).click();
  const order = () =>
    pasted
      .locator(".term-entry")
      .evaluateAll((ps) =>
        ps.map(
          (p) => (p.querySelector(".math-inline-field") as HTMLElement & { value?: string })?.value,
        ),
      );
  await expect.poll(order).toEqual(["c_p", "P", "\\dot{Q}", "T", "\\alpha", "\\rho"]);
  // Un solo paso de deshacer.
  await editor(page).focus();
  await page.keyboard.press("Control+z");
  await expect.poll(order).toEqual(["\\rho", "T", "c_p", "\\dot{Q}", "\\alpha", "P"]);
});

test("glosario: Enter agrega términos y se ordenan alfabéticamente", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await command(page, "Referencias", "Glosario");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("Entropía: medida del desorden de un sistema.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Calor: energía en tránsito por una diferencia de temperatura.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Ártico: (prueba de acentos).");
  const entries = editor(page).locator('.term-list[data-term-list="glossary"] .term-entry');
  await expect(entries).toHaveCount(3);
  // Enter en una entrada vacía al final sale de la lista.
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(entries).toHaveCount(3);
  await entries.first().click();
  await inspector(page).getByRole("button", { name: "Ordenar alfabéticamente" }).click();
  await expect(entries).toHaveText([
    "Ártico: (prueba de acentos).",
    "Calor: energía en tránsito por una diferencia de temperatura.",
    "Entropía: medida del desorden de un sistema.",
  ]);
});

test("ordenar la bibliografía: las citas siguen a su referencia", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await paste(
    page,
    `<p>Ver <span data-cite="r3"></span>.</p>` +
      `<div data-bibliography=""><p data-ref-id="r1">Moran, M. J. (2014). Fundamentals.</p>` +
      `<p data-ref-id="r2">Çengel, Y. A. (2015). Termodinámica.</p>` +
      `<p data-ref-id="r3">Callen, H. B. (1985). Thermodynamics.</p></div>`,
  );
  const cite = editor(page).locator("span.citation");
  await expect(cite).toHaveCSS("--cite-label", '"[3]"');
  await editor(page).locator(".bib-entry").first().click();
  await inspector(page).getByRole("button", { name: "Ordenar alfabéticamente" }).click();
  await expect(editor(page).locator(".bib-entry")).toHaveText([
    "Callen, H. B. (1985). Thermodynamics.",
    "Çengel, Y. A. (2015). Termodinámica.",
    "Moran, M. J. (2014). Fundamentals.",
  ]);
  await expect(cite).toHaveCSS("--cite-label", '"[1]"');
});

test("un menú de la cinta junto al borde derecho no se sale de la ventana", async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 1000 });
  await page.goto("/");
  await newDocument(page);
  await page.getByRole("tab", { name: "Insertar", exact: true }).click();
  await page
    .getByRole("tabpanel")
    .getByRole("button", { name: "Número de página", exact: true })
    .click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect
    .poll(() => menu.evaluate((el) => el.getBoundingClientRect().right))
    .toBeLessThanOrEqual(1500);
});

test("índice alfabético y listas sin problemas de accesibilidad", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await markWord(page, "La ", "entalpía", ".");
  await page.keyboard.press("Enter");
  await command(page, "Referencias", "Glosario");
  await page.keyboard.type("Entalpía: h = u + Pv.");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await command(page, "Referencias", "Índices");
  await page.getByRole("menuitem", { name: "Índice alfabético" }).click();
  await expect(editor(page).locator(".document-index-term")).toHaveText(["entalpía, 1"]);
  const results = await new AxeBuilder({ page }).include(".editor-slot.active").analyze();
  expect(results.violations).toEqual([]);
});
