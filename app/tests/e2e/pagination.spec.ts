import { test, expect, type Page } from "@playwright/test";

/**
 * M05 — paginación de vista (docs/DOCUMENT_DESIGN.md §Paginación).
 *
 * Contrato: el contenido se reparte en hojas del tamaño real del formato;
 * ninguna unidad (párrafo, título, elemento de lista) queda cortada por el
 * borde de una hoja ni dentro de sus márgenes, salvo que sea más alta que
 * el área útil; la paginación no toca el documento (ni formato ni
 * contenido); el salto de página manual (Ctrl+Enter) lleva lo que sigue a
 * la hoja siguiente; la barra de estado dice "Página X de N".
 */

const PX_PER_MM = 96 / 25.4;
const slot = (page: Page) => page.locator(".editor-slot.active");
const indicator = (page: Page) => page.getByTestId("page-indicator");

async function newDoc(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready]")).toBeVisible();
  await page.getByRole("button", { name: "Nuevo documento", exact: true }).click();
  await expect(slot(page).locator(".tiptap")).toBeFocused();
}

/** Pega HTML como lo haría el portapapeles real (ProseMirror lo procesa). */
async function pasteHtml(page: Page, html: string) {
  await page.locator(".editor-slot.active .tiptap").evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
}

const paragraphs = (n: number, prefix = "Párrafo") =>
  Array.from(
    { length: n },
    (_, i) =>
      `<p>${prefix} ${i + 1}: la constante de tiempo del circuito RC se mide sobre la curva de carga del capacitor con el osciloscopio.</p>`,
  ).join("");

/** Comprueba que cada unidad cae dentro del área útil de alguna hoja. */
async function unitsInsideSheets(page: Page, marginMm: number) {
  return slot(page).evaluate((s, margin) => {
    const sheets = [...s.querySelectorAll(".page-sheet")].map((el) => el.getBoundingClientRect());
    // Escala del zoom: ancho en pantalla / ancho A4 a 96 ppp.
    const scale = s.getBoundingClientRect().width / ((210 * 96) / 25.4);
    const m = margin * scale;
    const units = [
      ...s.querySelectorAll(".tiptap > :not(ul):not(ol), .tiptap > ul > li, .tiptap > ol > li"),
    ];
    const bad: string[] = [];
    for (const u of units) {
      const r = u.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(u).paddingTop) * scale;
      const top = r.top + (u.classList.contains("page-start") ? pad : 0);
      const ok = sheets.some((sh) => top >= sh.top + m - 1 && r.bottom <= sh.bottom - m + 1);
      if (!ok) bad.push((u.textContent ?? "").slice(0, 20));
    }
    return { sheets: sheets.length, units: units.length, bad };
  }, marginMm * PX_PER_MM);
}

test.use({ viewport: { width: 1600, height: 900 } });

test("un documento corto es una sola hoja A4", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.type("Hola");
  await expect(indicator(page)).toHaveText("Página 1 de 1");
  await expect(slot(page).locator(".page-sheet")).toHaveCount(1);
  const h = await slot(page)
    .locator(".page-sheet")
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(Math.abs(h - 297 * PX_PER_MM)).toBeLessThanOrEqual(1);
});

test("el contenido largo se reparte en hojas sin cortar ningún párrafo", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, `<h1>Informe</h1>${paragraphs(70)}`);
  await expect(indicator(page)).toHaveText(/de [3-9]$/);
  const n = Number((await indicator(page).textContent())!.match(/de (\d+)/)![1]);
  await expect(slot(page).locator(".page-sheet")).toHaveCount(n);
  const r = await unitsInsideSheets(page, 25.4);
  expect(r.units).toBe(71);
  expect(r.bad).toEqual([]);
  // La paginación es de vista: el texto del documento no cambia.
  await expect(slot(page).locator(".tiptap > p")).toHaveCount(70);
  await expect(page.getByRole("combobox", { name: "Márgenes" })).toHaveValue("normal");
});

test("la barra de estado sigue al cursor de página en página", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, paragraphs(70));
  await expect(indicator(page)).toHaveText(/de [3-9]$/);
  const n = (await indicator(page).textContent())!.match(/de (\d+)/)![1];
  // ProseMirror deshace a propósito un salto al inicio del documento en
  // los 200 ms siguientes a enfocarse (lo toma por el reinicio de
  // selección que hace el navegador al enfocar); un usuario no llega a
  // eso, la prueba sí.
  await page.waitForTimeout(250);
  await page.keyboard.press("Control+End");
  await expect(indicator(page)).toHaveText(`Página ${n} de ${n}`);
  await page.keyboard.press("Control+Home");
  await expect(indicator(page)).toHaveText(`Página 1 de ${n}`);
});

test("escribir al final de una hoja pasa a la siguiente sin perder teclas", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, paragraphs(70));
  await expect(indicator(page)).toHaveText(/de [3-9]$/);
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Conclusión escrita al final", { delay: 5 });
  await expect(slot(page).locator(".tiptap > p").last()).toHaveText("Conclusión escrita al final");
  const r = await unitsInsideSheets(page, 25.4);
  expect(r.bad).toEqual([]);
});

test("los elementos de una lista larga se reparten entre hojas", async ({ page }) => {
  await newDoc(page);
  const items = Array.from(
    { length: 60 },
    (_, i) =>
      `<li><p>Paso ${i + 1}: conectar la sonda del canal ${i % 2 ? "B" : "A"} y medir.</p></li>`,
  ).join("");
  await pasteHtml(page, `<p>Procedimiento:</p><ol>${items}</ol>`);
  await expect(indicator(page)).toHaveText(/de [2-9]$/);
  const r = await unitsInsideSheets(page, 25.4);
  expect(r.units).toBeGreaterThanOrEqual(61); // + el párrafo vacío que deja el pegado
  expect(r.bad).toEqual([]);
});

test("Ctrl+Enter inserta un salto de página: lo que sigue empieza en la hoja siguiente", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("Portada");
  await page.keyboard.press("Control+Enter");
  await page.keyboard.type("Capítulo 1");
  await expect(indicator(page)).toHaveText("Página 2 de 2");
  const sep = slot(page).getByRole("separator", { name: "Salto de página" });
  await expect(sep).toBeVisible();
  // Ni salto de línea (Mayús+Enter / HardBreak) ni texto perdido.
  await expect(slot(page).locator(".tiptap br")).toHaveCount(0);
  await expect(slot(page).locator(".tiptap > p")).toHaveText(["Portada", "Capítulo 1"]);
  // "Capítulo 1" arranca en el área útil de la hoja 2.
  const pos = await slot(page).evaluate((s) => {
    const sheet = s.querySelectorAll(".page-sheet")[1].getBoundingClientRect();
    const p = s.querySelectorAll(".tiptap > p")[1];
    const pad = parseFloat(getComputedStyle(p).paddingTop);
    return p.getBoundingClientRect().top + pad - sheet.top;
  });
  expect(Math.abs(pos - 25.4 * PX_PER_MM)).toBeLessThanOrEqual(1.5);

  // Deshacer lo quita y vuelve a una hoja.
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect(sep).toHaveCount(0);
  await expect(indicator(page)).toHaveText("Página 1 de 1");
});

test("Ctrl+Enter en medio de un párrafo lo divide, como Word", async ({ page }) => {
  await newDoc(page);
  await page.keyboard.type("antesdespués");
  // Ctrl+Enter justo tras las flechas, sin esperar: antes el comando veía
  // la posición previa a la última flecha (syncSelectionFromDOM).
  for (let i = 0; i < "después".length; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Control+Enter");
  await expect(slot(page).locator(".tiptap > p")).toHaveText(["antes", "después"]);
  await expect(indicator(page)).toHaveText("Página 2 de 2");
});

test("el salto de página no está disponible dentro de una lista (con su motivo)", async ({
  page,
}) => {
  await newDoc(page);
  await page.keyboard.type("- elemento");
  await expect(slot(page).locator(".tiptap > ul > li")).toHaveText("elemento");
  await page.keyboard.press("Control+Enter");
  await expect(slot(page).getByRole("separator", { name: "Salto de página" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Insertar" }).click();
  const cmd = page.getByRole("button", { name: /Salto de página/ });
  await expect(cmd).toBeDisabled();
  await expect(cmd).toHaveAttribute("title", /no dentro de listas/);
  await expect(slot(page).getByRole("separator", { name: "Salto de página" })).toHaveCount(0);
});

test("un salto guardado en el HTML se reconoce al abrir (pegar) el contenido", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, "<p>uno</p><div data-page-break></div><p>dos</p>");
  await expect(slot(page).getByRole("separator", { name: "Salto de página" })).toHaveCount(1);
  await expect(indicator(page)).toHaveText(/de 2$/);
});

test("cambiar los márgenes o el tamaño recalcula las hojas", async ({ page }) => {
  await newDoc(page);
  await pasteHtml(page, paragraphs(70));
  await expect(indicator(page)).toHaveText(/de [3-9]$/);
  // Número del primer párrafo de la hoja 2: más área útil = cabe más.
  const firstOfPage2 = async () =>
    Number(
      (await slot(page).locator(".tiptap > .page-start").first().textContent())!.match(
        /Párrafo (\d+)/,
      )![1],
    );
  const normal = await firstOfPage2();
  await page.getByRole("combobox", { name: "Márgenes" }).selectOption("narrow");
  await expect.poll(firstOfPage2).toBeGreaterThan(normal);
  expect((await unitsInsideSheets(page, 12.7)).bad).toEqual([]);
  await page.getByRole("combobox", { name: "Márgenes" }).selectOption("wide");
  await expect.poll(firstOfPage2).toBeLessThan(normal);
  expect((await unitsInsideSheets(page, 38.1)).bad).toEqual([]);
  // Carta es más baja que A4: con márgenes anchos, aún menos por hoja.
  const wideA4 = await firstOfPage2();
  await page.getByRole("combobox", { name: "Tamaño de página" }).selectOption("letter");
  await expect.poll(firstOfPage2).toBeLessThan(wideA4);
});

test("un párrafo más alto que una hoja sobresale (límite conocido) y lo siguiente cae en una hoja", async ({
  page,
}) => {
  await newDoc(page);
  const huge = "medición ".repeat(1400);
  await pasteHtml(page, `<p>Inicio</p><p>${huge}</p><p>Después del párrafo largo</p>`);
  await expect(indicator(page)).toHaveText(/de [3-9]$/);
  const r = await unitsInsideSheets(page, 25.4);
  // Solo el párrafo enorme queda fuera; el resto, dentro del área útil.
  expect(r.bad).toHaveLength(1);
  expect(r.bad[0]).toMatch(/^medición/);
});

test("con zoom las hojas y los cortes se mantienen (es la misma vista escalada)", async ({
  page,
}) => {
  await newDoc(page);
  await pasteHtml(page, paragraphs(70));
  await expect(indicator(page)).toHaveText(/de [3-9]$/);
  const n = await slot(page).locator(".page-sheet").count();
  for (const z of ["50", "150"]) {
    const input = page.getByRole("textbox", { name: "Porcentaje de zoom" });
    await input.fill(z);
    await input.press("Enter");
    await expect(slot(page)).toHaveAttribute("data-zoom", z);
    await expect(slot(page).locator(".page-sheet")).toHaveCount(n);
    expect((await unitsInsideSheets(page, 25.4)).bad).toEqual([]);
  }
});
