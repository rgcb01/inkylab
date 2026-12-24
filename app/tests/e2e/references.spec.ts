import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newDocument } from "./ribbonTestUtils";

/**
 * Notas al pie, bibliografía con citas y dos columnas (ADR-0020).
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

async function toEnd(page: Page) {
  await editor(page).locator(":scope > p").last().click();
  await page.keyboard.press("End");
}

async function footnote(page: Page, text: string) {
  await command(page, "Referencias", "Nota al pie");
  const field = inspector(page).locator("#inspector-footnote-text");
  await expect(field).toBeFocused();
  await field.fill(text);
  await editor(page).click({ position: { x: 5, y: 5 } });
}

/** Número de hoja (1, 2…) en que se dibuja cada nota al pie. */
const notesBySheet = (page: Page) =>
  slot(page)
    .locator(".page-sheet")
    .evaluateAll((sheets) =>
      sheets.map((s) => [...s.querySelectorAll(".page-footnote")].map((n) => n.textContent)),
    );

test("la nota al pie se numera sola y su texto sale al pie de su hoja", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Primero");
  await footnote(page, "Nota del primero.");
  await toEnd(page);
  await page.keyboard.type(" y segundo");
  await footnote(page, "Nota del segundo.");

  const marks = editor(page).locator("sup.footnote-ref");
  await expect(marks).toHaveCount(2);
  await expect(marks.nth(0)).toHaveAttribute("data-footnote-number", "1");
  await expect(marks.nth(1)).toHaveAttribute("data-footnote-number", "2");
  await expect(marks.nth(0)).toHaveAttribute("aria-label", "Nota 1: Nota del primero.");
  await expect
    .poll(() => notesBySheet(page))
    .toEqual([["1 Nota del primero.", "2 Nota del segundo."]]);

  // Una nota nueva antes de las dos renumera las siguientes.
  await editor(page).locator(":scope > p").first().click();
  await page.keyboard.press("Home");
  await footnote(page, "Nota inicial.");
  await expect(marks.nth(1)).toHaveAttribute("data-footnote-number", "2");
  await expect
    .poll(() => notesBySheet(page))
    .toEqual([["1 Nota inicial.", "2 Nota del primero.", "3 Nota del segundo."]]);

  // Deshacer la quita (lo seguido puede ir en un mismo paso del historial).
  for (let i = 0; i < 4 && (await marks.count()) > 2; i++) await page.keyboard.press("Control+z");
  await expect(marks).toHaveCount(2);
  await expect
    .poll(() => notesBySheet(page))
    .toEqual([["1 Nota del primero.", "2 Nota del segundo."]]);
});

// ADR-0021: el texto de la nota con formato y ecuaciones, desde el Inspector.
test("la nota al pie lleva negrita, subíndice y una ecuación", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Calor");
  await command(page, "Referencias", "Nota al pie");
  const field = inspector(page).locator("#inspector-footnote-text");
  await expect(field).toBeFocused();
  await page.keyboard.type("Ver ");
  const bold = inspector(page).getByRole("button", { name: "Negrita", exact: true });
  await bold.click();
  await expect(bold).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.type("Çengel");
  // Ctrl+B es del editor de la nota (no del documento): la nota sigue
  // seleccionada y la negrita se apaga.
  await page.keyboard.press("Control+b");
  await expect(bold).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.type(", con Q");
  await page.keyboard.press("Control+,");
  await page.keyboard.type("H");
  await page.keyboard.press("Control+,");
  await page.keyboard.type(" y ");
  // El historial junta lo escrito con menos de medio segundo entre medio:
  // así la ecuación queda en un paso propio de deshacer.
  await page.waitForTimeout(700);
  await inspector(page).getByRole("button", { name: "Ecuación", exact: true }).click();
  await expect(field.locator("math-field")).toBeFocused();
  await page.keyboard.type("x^2");

  const note = slot(page).locator(".page-footnote");
  await expect(note.locator("strong")).toHaveText("Çengel");
  await expect(note.locator("sub")).toHaveText("H");
  await expect(note.locator("math-span")).toHaveText("x^2");
  await expect(note).toContainText("1 Ver Çengel, con QH y");
  await page.waitForTimeout(700);
  // Enter no parte la nota.
  await field.locator("p").click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(field.locator("p")).toHaveCount(1);

  // Deshacer en el documento también deshace la nota, y el Inspector la
  // sigue.
  await editor(page).locator("p").first().click();
  await page.keyboard.press("Control+z");
  await expect(note.locator("math-span")).toHaveCount(0);
  await expect(note.locator("strong")).toHaveText("Çengel");
  await editor(page).locator("sup.footnote-ref").click();
  await expect(field.locator("math-field")).toHaveCount(0);
  await expect(field.locator("strong")).toHaveText("Çengel");
});

test("las notas reservan su alto: el texto pasa de hoja antes de pisarlas", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  // Casi una hoja de párrafos; luego una nota larga en el último.
  for (let i = 0; i < 30; i++) {
    await page.keyboard.type(`Párrafo ${i + 1}.`);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.type("Con nota");
  await footnote(page, "Una nota larga. ".repeat(40));

  // La nota está en la hoja de su número, y el texto de esa hoja termina
  // por encima de la raya de las notas.
  const layout = await slot(page).evaluate((root) => {
    const sheets = [...root.querySelectorAll<HTMLElement>(".page-sheet")];
    const mark = root.querySelector<HTMLElement>("sup.footnote-ref")!.getBoundingClientRect();
    const sheetOf = (y: number) =>
      sheets.findIndex((s) => {
        const r = s.getBoundingClientRect();
        return y >= r.top && y < r.bottom;
      });
    const notes = [...root.querySelectorAll<HTMLElement>(".page-footnotes")];
    const notesRect = notes[0]?.getBoundingClientRect();
    const markSheet = sheetOf(mark.top);
    const sheetRect = sheets[markSheet].getBoundingClientRect();
    const textBottoms = [...root.querySelectorAll<HTMLElement>(".tiptap > p")]
      .map((p) => p.getBoundingClientRect())
      .filter((r) => r.bottom > sheetRect.top && r.top < sheetRect.bottom)
      .map((r) => r.bottom);
    return {
      notesSheet: sheets.findIndex((s) => s.contains(notes[0])),
      markSheet,
      lastTextBottom: Math.max(...textBottoms),
      notesTop: notesRect?.top ?? 0,
    };
  });
  expect(layout.notesSheet).toBe(layout.markSheet);
  expect(layout.lastTextBottom).toBeLessThanOrEqual(layout.notesTop + 1);
});

test("la cita muestra el número de su referencia y lo sigue", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Según la tabla");
  // Sin bibliografía no hay a qué citar.
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await expect(page.getByRole("tabpanel").getByRole("button", { name: "Cita" })).toBeDisabled();

  // Va después del párrafo del cursor; el foco vuelve al texto en el
  // cuadro siguiente.
  await command(page, "Referencias", "Bibliografía");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("Çengel, Y. A., Termodinámica, McGraw-Hill, 2019.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Hayt, W., Análisis de circuitos, 2012.");
  const entries = editor(page).locator(".bib-entry");
  await expect(entries).toHaveCount(2);
  // Enter en una referencia vacía al final sale de la bibliografía.
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(entries).toHaveCount(2);
  await page.keyboard.type("Después.");
  await expect(editor(page).locator(".bibliography + p")).toHaveText("Después.");
  // Una sola bibliografía por documento.
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Bibliografía" }),
  ).toBeDisabled();

  await editor(page).locator(":scope > p").first().click();
  await page.keyboard.press("End");
  await command(page, "Referencias", "Cita");
  const dialog = page.getByRole("dialog", { name: "Insertar cita" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("combobox", { name: "Referencia" }).selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Insertar" }).click();
  const cite = editor(page).locator("span.citation");
  await expect(cite).toHaveCSS("--cite-label", '"[2]"');

  // Una referencia nueva antes de la citada la renumera, y la cita la
  // sigue (Enter al principio de una referencia no le quita su id).
  await entries.nth(0).click();
  await page.keyboard.press("Home");
  // El cursor que mueve Inicio le llega al editor con el evento
  // selectionchange, después de la tecla: sin esta espera, el Enter de la
  // prueba (un atajo, que lee el estado y no el DOM) lo veía al final.
  await page.waitForTimeout(150);
  await page.keyboard.press("Enter");
  await page.keyboard.type("Callen, H., Termodinámica, 1985.");
  await expect(entries).toHaveCount(3);
  await expect(entries.nth(1)).toContainText("Çengel");
  await expect(cite).toHaveCSS("--cite-label", '"[3]"');
  await page.keyboard.press("Control+z");
  await expect(entries).toHaveCount(2);
  await expect(cite).toHaveCSS("--cite-label", '"[2]"');
  // (Una cita cuya referencia ya no existe se prueba en project.spec.ts.)
});

test("dos columnas reparte el texto y se quita en un paso", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Antes");
  await command(page, "Disposición", "Dos columnas");
  await expect(editor(page)).toBeFocused();
  const cols = editor(page).locator(".two-columns");
  await expect(cols).toHaveCount(1);
  for (let i = 1; i <= 8; i++) {
    await page.keyboard.type(`Problema ${i}: calcular la presión.`);
    if (i < 8) await page.keyboard.press("Enter");
  }
  await expect(cols.locator("p")).toHaveCount(8);
  // Los párrafos se reparten en dos columnas: el último queda a la derecha
  // del primero.
  const firstLeft = await cols
    .locator("p")
    .first()
    .evaluate((p) => p.getBoundingClientRect().left);
  const lastLeft = await cols
    .locator("p")
    .last()
    .evaluate((p) => p.getBoundingClientRect().left);
  expect(lastLeft).toBeGreaterThan(firstLeft + 100);
  // Nunca dos columnas dentro de dos columnas.
  await page.getByRole("tab", { name: "Disposición", exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Dos columnas" }),
  ).toBeDisabled();

  await inspector(page).getByRole("button", { name: "Volver a una columna" }).click();
  await expect(cols).toHaveCount(0);
  await expect(editor(page).locator(":scope > p")).toHaveCount(10);
  await page.keyboard.press("Control+z");
  await expect(cols).toHaveCount(1);
});

// ADR-0021: un tramo a dos columnas más largo que una hoja sigue en la
// siguiente, con dos columnas parejas en cada hoja.
test("dos columnas largas siguen en la hoja siguiente", async ({ page }) => {
  // Escribe 40 párrafos tecla por tecla: de 22 a 25 s sola, más con la
  // suite completa en paralelo; al borde del límite por defecto.
  test.setTimeout(60_000);
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await command(page, "Disposición", "Dos columnas");
  await expect(editor(page)).toBeFocused();
  for (let i = 1; i <= 40; i++) {
    await page.keyboard.type(`Problema ${i}. Un gas ideal se expande desde 2 bar hasta 1 bar.`);
    if (i < 40) await page.keyboard.press("Enter");
  }
  const cols = editor(page).locator(".two-columns");
  await expect(cols.locator(":scope > p")).toHaveCount(40);
  await expect(cols.locator(":scope > p.page-start-break")).toHaveCount(1);
  const layout = await slot(page).evaluate((root) => {
    const sheets = [...root.querySelectorAll<HTMLElement>(".page-sheet")].map((s) => {
      const r = s.getBoundingClientRect();
      const margin = parseFloat(getComputedStyle(s).getPropertyValue("--sheet-margin"));
      return { top: r.top, textTop: r.top + margin, textBottom: r.bottom - margin };
    });
    const ps = [...root.querySelectorAll<HTMLElement>(".two-columns > p")].map((p) => {
      const r = p.getBoundingClientRect();
      const top = r.top + parseFloat(getComputedStyle(p).paddingTop);
      return {
        top,
        bottom: r.bottom,
        left: r.left,
        right: p.classList.contains("col-right"),
        sheet: sheets.findLastIndex((s) => s.top <= top + 1),
      };
    });
    return { sheets, ps };
  });
  for (const sheet of [0, 1]) {
    const here = layout.ps.filter((p) => p.sheet === sheet);
    const left = here.filter((p) => !p.right);
    const right = here.filter((p) => p.right);
    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBeGreaterThan(0);
    // Las dos columnas empiezan a la misma altura, la derecha más a la
    // derecha, y ninguna se mete en el margen de abajo.
    expect(Math.abs(left[0].top - right[0].top)).toBeLessThan(1);
    expect(right[0].left).toBeGreaterThan(left[0].left + 100);
    for (const p of here) expect(p.bottom).toBeLessThanOrEqual(layout.sheets[sheet].textBottom + 1);
  }
  // En la hoja 2, la izquierda empieza en el margen de arriba.
  const first2 = layout.ps.find((p) => p.sheet === 1)!;
  expect(Math.abs(first2.top - layout.sheets[1].textTop)).toBeLessThan(2);
  // El orden de lectura sigue el documento: columna izquierda, luego la
  // derecha, hoja por hoja.
  const order = layout.ps.map((p) => `${p.sheet}${p.right ? "R" : "L"}`).join("");
  expect(order).toMatch(/^(0L)+(0R)+(1L)+(1R)+$/);
});

// ADR-0022: notas al final del capítulo.
test("con «Notas al final», las notas del capítulo se juntan ahí", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Primero");
  await footnote(page, "Nota del primero.");
  await toEnd(page);
  await page.keyboard.type(" y segundo");
  await footnote(page, "Nota del segundo.");
  await expect
    .poll(() => notesBySheet(page))
    .toEqual([["1 Nota del primero.", "2 Nota del segundo."]]);

  await toEnd(page);
  await page.keyboard.press("Enter");
  await command(page, "Referencias", "Notas al final");
  const block = editor(page).locator(".chapter-notes");
  await expect(block.getByRole("heading", { name: "Notas" })).toBeVisible();
  await expect(block.locator(".chapter-note-number")).toHaveText(["1", "2"]);
  await expect(block.locator(".chapter-note-text")).toHaveText([
    "Nota del primero.",
    "Nota del segundo.",
  ]);
  // Ya no van al pie de la hoja.
  await expect.poll(() => notesBySheet(page)).toEqual([[]]);
  const marks = editor(page).locator("sup.footnote-ref");
  await expect(marks.nth(0)).toHaveAttribute(
    "aria-label",
    "Nota 1, al final del capítulo: Nota del primero.",
  );
  // Uno por capítulo.
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByRole("button", { name: "Notas al final" }),
  ).toBeDisabled();

  // Un clic en una nota de la lista la abre en el Inspector para editarla.
  await block.locator(".chapter-note-link").nth(1).click();
  const field = inspector(page).locator("#inspector-footnote-text");
  await expect(field).toBeFocused();
  await expect(inspector(page).getByText("Nota al final 2", { exact: true })).toBeVisible();
  await page.keyboard.press("End");
  await page.keyboard.type(" Editada.");
  await expect(block.locator(".chapter-note-text").nth(1)).toHaveText("Nota del segundo. Editada.");

  // Otro capítulo sin bloque: sus notas van al pie de la hoja y empiezan en 1.
  await toEnd(page);
  await command(page, "Insertar", "Capítulo nuevo");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("Tercero");
  await footnote(page, "Nota del capítulo 2.");
  await expect(marks.nth(2)).toHaveAttribute("data-footnote-number", "1");
  await expect.poll(() => notesBySheet(page)).toEqual([[], ["1 Nota del capítulo 2."]]);
  await expect(block.locator(".chapter-note")).toHaveCount(2);
});

// ADR-0022: una lista de notas más larga que lo que queda de hoja sigue
// en la siguiente, entre dos notas (como un índice largo).
test("las notas al final que no caben siguen en la hoja siguiente", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  const long =
    "Se supone flujo estacionario, sin pérdidas de calor al ambiente y con propiedades evaluadas a la temperatura media del fluido.";
  const html =
    Array.from(
      { length: 30 },
      (_, i) =>
        `<p>Párrafo ${i + 1}<sup data-footnote-id="aaaaaaaa-0000-4000-8000-${String(i).padStart(12, "0")}"><span class="footnote-body">${long}</span></sup>.</p>`,
    ).join("") + `<div data-chapter-notes=""></div><p>Fin.</p>`;
  await editor(page).evaluate((el, h) => {
    const dt = new DataTransfer();
    dt.setData("text/html", h);
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, html);
  const notes = editor(page).locator(".chapter-note");
  await expect(notes).toHaveCount(30);
  await expect(editor(page).locator(".chapter-note.page-start-break")).toHaveCount(1);
  const layout = await slot(page).evaluate((root) => {
    const sheets = [...root.querySelectorAll<HTMLElement>(".page-sheet")].map((s) => {
      const r = s.getBoundingClientRect();
      const margin = parseFloat(getComputedStyle(s).getPropertyValue("--sheet-margin"));
      return { top: r.top, textTop: r.top + margin, textBottom: r.bottom - margin };
    });
    const items = [...root.querySelectorAll<HTMLElement>(".chapter-note")].map((li) => {
      const r = li.getBoundingClientRect();
      const top = r.top + parseFloat(getComputedStyle(li).paddingTop);
      return {
        top,
        bottom: r.bottom,
        sheet: sheets.findLastIndex((s) => s.top <= top + 1),
        start: li.classList.contains("page-start-break"),
      };
    });
    return { sheets, items };
  });
  for (const it of layout.items)
    expect(it.bottom).toBeLessThanOrEqual(layout.sheets[it.sheet].textBottom + 1);
  const first = layout.items.find((it) => it.start)!;
  expect(Math.abs(first.top - layout.sheets[first.sheet].textTop)).toBeLessThan(2);
  // Ninguna nota al pie de la hoja: todas van al final.
  await expect(slot(page).locator(".page-footnote")).toHaveCount(0);
});

// ADR-0022: citas autor-año.
test("citas autor-año: (Moran et al., 2014) y el autor en el texto", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Según");
  await command(page, "Referencias", "Bibliografía");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("Çengel, Y. A. y Boles, M. A. (2015). Termodinámica. McGraw-Hill.");
  await page.keyboard.press("Enter");
  await page.keyboard.type(
    "Moran, M. J., Shapiro, H. N., Boettner, D. D. y Bailey, M. B. (2014). Fundamentals.",
  );
  await page.keyboard.press("Enter");
  await page.keyboard.type("Çengel, Y. A. y Boles, M. A. (2015). Thermodynamics.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Manual de vapor, sin fecha.");

  const style = inspector(page).getByLabel("Estilo de citas");
  await expect(style).toHaveValue("numeric");
  await style.selectOption("authorYear");
  const bib = editor(page).locator(".bibliography");
  await expect(bib).toHaveClass(/bib-author-year/);

  await editor(page).locator(":scope > p").first().click();
  await page.keyboard.press("End");
  await command(page, "Referencias", "Cita");
  const dialog = page.getByRole("dialog", { name: "Insertar cita" });
  const target = dialog.getByRole("combobox", { name: "Referencia" });
  // Mismos autores y año: a y b, en el orden de la lista.
  await expect(target.locator("option").first()).toHaveText(/^Çengel y Boles, 2015a — /);
  await dialog.getByRole("checkbox", { name: /Autor en el texto/ }).check();
  await dialog.getByRole("button", { name: "Insertar" }).click();
  const cites = editor(page).locator("span.citation");
  await expect(cites.nth(0)).toHaveCSS("--cite-label", '"Çengel y Boles (2015a)"');

  await page.keyboard.type(" dice");
  for (const [index, label] of [
    [1, "(Moran et al., 2014)"],
    [2, "(Çengel y Boles, 2015b)"],
    [3, "(Manual de vapor, s. f.)"],
  ] as const) {
    await command(page, "Referencias", "Cita");
    await target.selectOption({ index });
    await dialog.getByRole("button", { name: "Insertar" }).click();
    await expect(cites.nth(index)).toHaveCSS("--cite-label", `"${label}"`);
  }

  // Seleccionada, la cita se cambia en el Inspector.
  await cites.nth(0).click();
  const narrative = inspector(page).getByRole("checkbox", { name: /Autor en el texto/ });
  await expect(narrative).toBeChecked();
  await narrative.uncheck();
  await expect(cites.nth(0)).toHaveCSS("--cite-label", '"(Çengel y Boles, 2015a)"');

  // De vuelta al estilo numérico.
  await bib.locator(".bib-entry").first().click();
  await style.selectOption("numeric");
  await expect(cites.nth(0)).toHaveCSS("--cite-label", '"[1]"');
  await expect(cites.nth(1)).toHaveCSS("--cite-label", '"[2]"');
});

// ADR-0022: principio del libro en romanos.
test("principio del libro en romanos: i, ii… y el capítulo 1 empieza en 1", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.press("Control+Alt+1");
  await page.keyboard.type("Prólogo");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Texto del prólogo.");
  await page.keyboard.press("Enter");
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  await page.getByRole("tabpanel").getByRole("button", { name: "Índices", exact: true }).click();
  await page.getByRole("menuitem", { name: "Contenido" }).click();

  const panel = page.getByRole("tabpanel");
  const pageNumberMenu = async () => {
    await page.getByRole("tab", { name: "Insertar", exact: true }).click();
    await panel.getByRole("button", { name: "Número de página", exact: true }).click();
  };
  const roman = page.getByRole("menuitemcheckbox", { name: /Principio en romanos/ });
  // Sin capítulos no hay principio que numerar aparte.
  await pageNumberMenu();
  await expect(roman).toBeDisabled();
  await page.getByRole("menuitemcheckbox", { name: /Abajo, centrado$/ }).click();

  await toEnd(page);
  await command(page, "Insertar", "Capítulo nuevo");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("Primer capítulo.");
  const footers = slot(page).locator(".page-footer .center");
  await expect(footers).toHaveText(["1", "2"]);
  const indexPages = editor(page).locator(".document-index-page");
  await expect(indexPages).toHaveText(["1", "2"]);

  await pageNumberMenu();
  await roman.click();
  await expect(footers).toHaveText(["i", "1"]);
  // El índice usa los mismos números.
  await expect(indexPages).toHaveText(["i", "1"]);
  await pageNumberMenu();
  await expect(roman).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
});

test("notas, bibliografía y columnas sin problemas de accesibilidad", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Texto");
  await footnote(page, "Una nota.");
  await toEnd(page);
  await page.keyboard.press("Enter");
  await command(page, "Referencias", "Bibliografía");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("Autor, Libro, 2020.");
  await toEnd(page);
  await command(page, "Disposición", "Dos columnas");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("En columnas.");
  const results = await new AxeBuilder({ page }).include(".editor-slot.active").analyze();
  expect(results.violations).toEqual([]);
});
