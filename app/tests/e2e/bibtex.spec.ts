import { test, expect, type Page } from "@playwright/test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { newDocument } from "./ribbonTestUtils";

/**
 * Importar BibTeX (ADR-0076): las entradas de un .bib se agregan a la
 * bibliografía como referencias escritas; las citas numéricas y de
 * autor-año las leen igual que a una escrita a mano.
 */

const editor = (page: Page) => page.locator(".editor-slot.active .tiptap");

const BIB = String.raw`
% Exportado de un gestor de referencias
@string{mgh = "McGraw-Hill"}
@comment{Esto no es una referencia}
@book{cengel2015,
  author    = {\c{C}engel, Yunus A. and Michael A. Boles},
  title     = {Termodin{\'a}mica},
  edition   = {8},
  publisher = mgh,
  address   = {M{\'e}xico},
  year      = 2015
}
@article{carnot,
  author  = "Carnot, Sadi and Clapeyron, {\'E}mile and others",
  title   = {Sur la puissance motrice du feu},
  journal = {Annales de Chimie},
  volume  = {12},
  number  = 3,
  pages   = {1--40},
  year    = {1824},
  doi     = {10.1000/xyz123}
}
@inproceedings{lopez,
  author    = {L{\'o}pez de la Torre, Mar{\'\i}a},
  title     = {Ciclos combinados},
  booktitle = {Congreso de Energ{\'\i}a},
  pages     = {10--20},
  year      = {2020}
}
`;

async function importBib(page: Page, text: string) {
  await page.getByRole("tab", { name: "Referencias", exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Importar BibTeX…", exact: true }).click();
  await (
    await chooser
  ).setFiles({ name: "refs.bib", mimeType: "text/plain", buffer: Buffer.from(text) });
}

test("importa un .bib a la bibliografía, sin repetir, y las citas lo leen", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Ver ");
  await importBib(page, BIB);
  await expect(page.getByText("Se agregaron 3 referencias a la bibliografía.")).toBeVisible();
  const entries = editor(page).locator(".bib-entry");
  await expect(entries).toHaveText([
    "Çengel, Y. A. y Boles, M. A. (2015). Termodinámica (8.ª ed.). McGraw-Hill, México.",
    "Carnot, S., Clapeyron, É. et al. (1824). Sur la puissance motrice du feu. Annales de Chimie, 12(3), 1–40. https://doi.org/10.1000/xyz123",
    "López de la Torre, M. (2020). Ciclos combinados. En Congreso de Energía (pp. 10–20).",
  ]);
  // El título del libro y la revista, en cursiva.
  await expect(entries.nth(0).locator("em")).toHaveText("Termodinámica");
  await expect(entries.nth(1).locator("em")).toHaveText("Annales de Chimie");

  // Otra vez el mismo archivo: nada nuevo.
  await importBib(page, BIB);
  await expect(page.getByText("El archivo no tiene referencias nuevas.")).toBeVisible();
  await expect(entries).toHaveCount(3);

  // Citar la segunda: [2]; en autor-año, «(Carnot et al., 1824)».
  await editor(page).locator("p", { hasText: "Ver" }).click();
  await page.keyboard.press("End");
  await page.getByRole("button", { name: "Cita", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Referencia").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Insertar", exact: true }).click();
  const cite = editor(page).locator("span.citation");
  await expect(cite).toHaveCSS("--cite-label", '"[2]"');
  await entries.first().click();
  await page.getByLabel("Estilo de citas").selectOption({ label: "Autor-año" });
  await expect(cite).toHaveCSS("--cite-label", '"(Carnot et al., 1824)"');
});

const dir = mkdtempSync(join(tmpdir(), "ink-bib-"));

async function exportLatex(page: Page): Promise<JSZip> {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("dialog", { name: "Archivo" })
    .getByRole("button", { name: "Exportar a LaTeX", exact: true })
    .click();
  const d = await download;
  const path = join(process.env.OUT ?? dir, `${Date.now()}-${d.suggestedFilename()}`);
  await d.saveAs(path);
  return JSZip.loadAsync(readFileSync(path));
}

async function citeSecond(page: Page) {
  await editor(page).locator("p", { hasText: "Ver" }).click();
  await page.keyboard.press("End");
  await page.getByRole("button", { name: "Cita", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Referencia").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Insertar", exact: true }).click();
}

/** Espera a que la selección del editor sea la que muestra la página. */
async function pmSelectionSettled(page: Page) {
  await expect
    .poll(() =>
      editor(page).evaluate((el) => {
        type View = {
          state: { selection: { head: number } };
          posAtDOM(node: Node, offset: number): number;
        };
        const view = (el as unknown as { editor: { view: View } }).editor.view;
        const sel = window.getSelection();
        if (!sel?.focusNode) return false;
        return view.posAtDOM(sel.focusNode, sel.focusOffset) === view.state.selection.head;
      }),
    )
    .toBe(true);
}

test("a LaTeX: \\cite con la clave del .bib, references.bib y BibTeX en el orden de la hoja", async ({
  page,
}) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  await page.keyboard.type("Ver ");
  await importBib(page, BIB);
  await expect(editor(page).locator(".bib-entry")).toHaveCount(3);
  // La entrada se guarda con la referencia (esquema 44).
  await expect(editor(page).locator(".bib-entry").nth(1)).toHaveAttribute(
    "data-bibtex",
    /^@article\{carnot,/,
  );
  await citeSecond(page);

  let zip = await exportLatex(page);
  let tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\cite{carnot}");
  expect(tex).toContain("\\nocite{*}");
  expect(tex).toContain("\\bibliographystyle{babunsrt}\n\\bibliography{references}");
  expect(tex).not.toContain("thebibliography");
  // En español (ADR-0082).
  expect(tex).toContain("\\usepackage{babelbib}\n\\selectbiblanguage{spanish}");
  const bib = await zip.file("references.bib")!.async("string");
  // Las tres, en el orden de la hoja, con su LaTeX; @string ya aplicada.
  expect([...bib.matchAll(/^@(\w+)\{([^,]+),/gm)].map((x) => `${x[1]}:${x[2]}`)).toEqual([
    "book:cengel2015",
    "article:carnot",
    "inproceedings:lopez",
  ]);
  expect(bib).toContain("author = {\\c{C}engel, Yunus A. and Michael A. Boles},");
  expect(bib).toContain("publisher = {McGraw-Hill},");

  // Autor-año: natbib y \\citep.
  await editor(page).locator(".bib-entry").first().click();
  await page.getByLabel("Estilo de citas").selectOption({ label: "Autor-año" });
  zip = await exportLatex(page);
  tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\usepackage[round]{natbib}");
  expect(tex).toContain("\\citep{carnot}");
  // En español, con su propio estilo dentro del paquete (ADR-0086).
  expect(tex).toContain("\\bibliographystyle{plainnat-es}");
  const bst = await zip.file("plainnat-es.bst")!.async("string");
  expect(bst).toContain("Versión MODIFICADA");
  expect(bst).toContain('"Tesis doctoral"');

  // Una escrita a mano: la lista la escribe el .tex, con la clave del .bib
  // en las que la tienen.
  await page.getByLabel("Estilo de citas").selectOption({ label: "Numérico [1]" });
  await editor(page).locator(".bib-entry").last().click();
  await page.keyboard.press("End");
  // El cursor que mueven el clic y Fin le llega al editor con el evento
  // selectionchange, después de la tecla: con la máquina cargada, el Enter
  // (que lee el estado, no el DOM) todavía lo veía en la primera entrada.
  await pmSelectionSettled(page);
  await page.keyboard.press("Enter");
  await page.keyboard.type("Apuntes del curso de termodinámica.");
  await expect(editor(page).locator(".bib-entry")).toHaveCount(4);
  await expect(editor(page).locator(".bib-entry").last()).toHaveText(
    "Apuntes del curso de termodinámica.",
  );
  zip = await exportLatex(page);
  tex = await zip.file("main.tex")!.async("string");
  expect(tex).toContain("\\begin{thebibliography}");
  expect(tex).toContain("\\bibitem{carnot}");
  expect(tex).toContain("\\cite{carnot}");
  expect(tex).not.toContain("\\nocite");
  expect(zip.file("references.bib")).not.toBeNull();
});

test("reimportar le pone su entrada BibTeX a una referencia importada antes", async ({ page }) => {
  await page.goto("/");
  await newDocument(page);
  await editor(page).click();
  // Como en un archivo del esquema 43: la referencia, sin su entrada.
  await editor(page).evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      "text/html",
      '<div data-bibliography><p data-ref-id="r1">Çengel, Y. A. y Boles, M. A. (2015). <em>Termodinámica</em> (8.ª ed.). McGraw-Hill, México.</p></div>',
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  const entries = editor(page).locator(".bib-entry");
  await expect(entries).toHaveCount(1);
  await expect(entries.first()).not.toHaveAttribute("data-bibtex");
  await importBib(page, BIB);
  await expect(entries).toHaveCount(3);
  await expect(entries.first()).toHaveAttribute("data-bibtex", /^@book\{cengel2015,/);
});
